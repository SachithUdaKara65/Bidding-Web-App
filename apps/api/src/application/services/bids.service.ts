import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuctionGateway } from '../../infrastructure/realtime/auction.gateway';
import { AuditLogService } from './audit-log.service';
import {
  AuctionOrderDto,
  AuctionStatus,
  AuditAction,
  BidDto,
  OrderStatus,
} from '@procurement/shared-types';

const ANTI_SNIPE_WINDOW_MS = 30_000;
const ANTI_SNIPE_EXTENSION_MS = 30_000;

@Injectable()
export class BidsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auctionGateway: AuctionGateway,
    private readonly auditLogService: AuditLogService
  ) {}

  async placeBid(itemId: string, bidderId: string, amount: number): Promise<{
    bid: BidDto;
    currentHighestBid: number;
    endsAt: string;
    extended: boolean;
  }> {
    const result = await this.prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<
        Array<{
          id: string;
          sellerId: string;
          status: string;
          endsAt: Date;
          startingPrice: Prisma.Decimal;
          minBidIncrement: Prisma.Decimal;
          currentHighestBid: Prisma.Decimal | null;
        }>
      >`SELECT "id", "sellerId", "status", "endsAt", "startingPrice", "minBidIncrement", "currentHighestBid" FROM "Item" WHERE "id" = ${itemId} FOR UPDATE`;
      const item = lockedRows[0];
      if (!item) {
        throw new NotFoundException('Item not found');
      }
      if (item.status !== 'ACTIVE') {
        throw new BadRequestException('This auction is not currently active');
      }

      const now = new Date();
      if (item.endsAt <= now) {
        throw new BadRequestException('This auction has already ended');
      }
      if (item.sellerId === bidderId) {
        throw new ForbiddenException('You cannot bid on your own listing');
      }

      const currentHighest = item.currentHighestBid ? Number(item.currentHighestBid) : null;
      const minRequired =
        currentHighest !== null
          ? currentHighest + Number(item.minBidIncrement)
          : Number(item.startingPrice);

      if (amount < minRequired) {
        throw new BadRequestException(
          `Bid must be at least LKR ${minRequired.toFixed(2)}`
        );
      }

      // Anti-sniping: extend endsAt by 30s if bid arrives within the final 30s
      const remainingMs = item.endsAt.getTime() - now.getTime();
      const extended = remainingMs <= ANTI_SNIPE_WINDOW_MS;
      const newEndsAt = extended
        ? new Date(item.endsAt.getTime() + ANTI_SNIPE_EXTENSION_MS)
        : item.endsAt;

      const createdBid = await tx.bid.create({
        data: {
          itemId,
          bidderId,
          amount: new Prisma.Decimal(amount),
        },
        include: {
          bidder: { select: { id: true, firstName: true, lastName: true } },
        },
      });

      await tx.item.update({
        where: { id: itemId },
        data: {
          currentHighestBid: new Prisma.Decimal(amount),
          ...(extended ? { endsAt: newEndsAt } : {}),
        },
      });

      const bidCount = await tx.bid.count({ where: { itemId } });

      return {
        bid: {
          id: createdBid.id,
          itemId: createdBid.itemId,
          bidderId: createdBid.bidderId,
          bidder: createdBid.bidder,
          amount: Number(createdBid.amount),
          createdAt: createdBid.createdAt.toISOString(),
        } satisfies BidDto,
        currentHighestBid: amount,
        bidCount,
        endsAt: newEndsAt.toISOString(),
        extended,
      };
    });

    await this.auditLogService.log(
      AuditAction.BID_PLACE,
      'Bid',
      result.bid.id,
      bidderId,
      `Placed bid of LKR ${amount} on item ${itemId}`
    );

    this.auctionGateway.emitBidPlaced(itemId, {
      itemId,
      bid: result.bid,
      currentHighestBid: result.currentHighestBid,
      bidCount: result.bidCount,
      endsAt: result.endsAt,
      extended: result.extended,
    });

    return {
      bid: result.bid,
      currentHighestBid: result.currentHighestBid,
      endsAt: result.endsAt,
      extended: result.extended,
    };
  }

  async buyNow(itemId: string, buyerId: string): Promise<AuctionOrderDto> {
    const { order, buyerName } = await this.prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<
        Array<{
          id: string;
          sellerId: string;
          status: string;
          endsAt: Date;
          buyNowPrice: Prisma.Decimal | null;
        }>
      >`SELECT "id", "sellerId", "status", "endsAt", "buyNowPrice" FROM "Item" WHERE "id" = ${itemId} FOR UPDATE`;
      const item = lockedRows[0];
      if (!item) {
        throw new NotFoundException('Item not found');
      }
      if (item.status !== 'ACTIVE' || item.endsAt <= new Date()) {
        throw new BadRequestException('This auction is no longer active');
      }
      if (!item.buyNowPrice) {
        throw new BadRequestException('Buy Now is not available for this item');
      }
      if (item.sellerId === buyerId) {
        throw new ForbiddenException('You cannot buy your own listing');
      }

      const finalPrice = Number(item.buyNowPrice);

      await tx.item.update({
        where: { id: itemId },
        data: {
          status: 'SOLD',
          currentHighestBid: new Prisma.Decimal(finalPrice),
        },
      });

      const createdOrder = await tx.auctionOrder.create({
        data: {
          itemId,
          buyerId,
          sellerId: item.sellerId,
          finalPrice: new Prisma.Decimal(finalPrice),
          status: 'PENDING_PAYMENT',
        },
        include: {
          buyer: { select: { id: true, firstName: true, lastName: true } },
          seller: { select: { id: true, firstName: true, lastName: true } },
        },
      });

      return {
        order: createdOrder,
        buyerName: `${createdOrder.buyer.firstName} ${createdOrder.buyer.lastName}`,
      };
    });

    await this.auditLogService.log(
      AuditAction.BUY_NOW,
      'AuctionOrder',
      order.id,
      buyerId,
      `Bought item ${itemId} via Buy Now for LKR ${Number(order.finalPrice)}`
    );

    this.auctionGateway.emitAuctionClosed(itemId, {
      itemId,
      status: AuctionStatus.SOLD,
      finalPrice: Number(order.finalPrice),
      winnerId: buyerId,
      winnerName: buyerName,
    });

    return {
      id: order.id,
      itemId: order.itemId,
      winningBidId: order.winningBidId,
      buyerId: order.buyerId,
      sellerId: order.sellerId,
      finalPrice: Number(order.finalPrice),
      status: order.status as OrderStatus,
      createdAt: order.createdAt.toISOString(),
      buyer: order.buyer,
      seller: order.seller,
    };
  }

  async getMyBids(bidderId: string): Promise<BidDto[]> {
    const bids = await this.prisma.bid.findMany({
      where: { bidderId },
      orderBy: { createdAt: 'desc' },
      include: {
        item: {
          include: {
            images: { orderBy: { sortOrder: 'asc' }, take: 1 },
          },
        },
      },
    });

    return bids.map((b) => ({
      id: b.id,
      itemId: b.itemId,
      bidderId: b.bidderId,
      amount: Number(b.amount),
      createdAt: b.createdAt.toISOString(),
      item: {
        id: b.item.id,
        title: b.item.title,
        status: b.item.status as AuctionStatus,
        currentHighestBid:
          b.item.currentHighestBid !== null ? Number(b.item.currentHighestBid) : null,
        endsAt: b.item.endsAt.toISOString(),
        images: b.item.images.map((img) => ({
          id: img.id,
          imageUrl: img.imageUrl,
          sortOrder: img.sortOrder,
          createdAt: img.createdAt.toISOString(),
        })),
      },
    }));
  }

  async getMyOrders(userId: string): Promise<{
    won: AuctionOrderDto[];
    sold: AuctionOrderDto[];
  }> {
    const [wonRecords, soldRecords] = await Promise.all([
      this.prisma.auctionOrder.findMany({
        where: { buyerId: userId },
        orderBy: { createdAt: 'desc' },
        include: {
          buyer: { select: { id: true, firstName: true, lastName: true } },
          seller: { select: { id: true, firstName: true, lastName: true } },
          item: {
            include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } },
          },
        },
      }),
      this.prisma.auctionOrder.findMany({
        where: { sellerId: userId },
        orderBy: { createdAt: 'desc' },
        include: {
          buyer: { select: { id: true, firstName: true, lastName: true } },
          seller: { select: { id: true, firstName: true, lastName: true } },
          item: {
            include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } },
          },
        },
      }),
    ]);

    const mapOrder = (o: any): AuctionOrderDto => ({
      id: o.id,
      itemId: o.itemId,
      winningBidId: o.winningBidId,
      buyerId: o.buyerId,
      sellerId: o.sellerId,
      finalPrice: Number(o.finalPrice),
      status: o.status as OrderStatus,
      createdAt: o.createdAt.toISOString(),
      buyer: o.buyer,
      seller: o.seller,
      item: o.item
        ? {
            id: o.item.id,
            sellerId: o.item.sellerId,
            title: o.item.title,
            description: o.item.description,
            category: o.item.category,
            condition: o.item.condition,
            startingPrice: Number(o.item.startingPrice),
            minBidIncrement: Number(o.item.minBidIncrement),
            currentHighestBid:
              o.item.currentHighestBid !== null ? Number(o.item.currentHighestBid) : null,
            buyNowPrice: o.item.buyNowPrice !== null ? Number(o.item.buyNowPrice) : null,
            status: o.item.status,
            startsAt: o.item.startsAt.toISOString(),
            endsAt: o.item.endsAt.toISOString(),
            images: o.item.images?.map((img: any) => ({
              id: img.id,
              imageUrl: img.imageUrl,
              sortOrder: img.sortOrder,
              createdAt: img.createdAt.toISOString(),
            })),
            createdAt: o.item.createdAt.toISOString(),
            updatedAt: o.item.updatedAt.toISOString(),
          }
        : undefined,
    });

    return {
      won: wonRecords.map(mapOrder),
      sold: soldRecords.map(mapOrder),
    };
  }
}
