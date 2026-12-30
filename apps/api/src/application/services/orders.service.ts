import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditLogService } from './audit-log.service';
import {
  AuctionOrderDto,
  AuditAction,
  OrderStatus,
} from '@procurement/shared-types';

const ORDER_INCLUDE = {
  buyer: { select: { id: true, firstName: true, lastName: true } },
  seller: { select: { id: true, firstName: true, lastName: true } },
  item: {
    include: { images: { orderBy: { sortOrder: 'asc' as const }, take: 1 } },
  },
};

type OrderWithRelations = Prisma.AuctionOrderGetPayload<{
  include: typeof ORDER_INCLUDE;
}>;

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService
  ) {}

  private mapOrder(o: OrderWithRelations): AuctionOrderDto {
    return {
      id: o.id,
      itemId: o.itemId,
      winningBidId: o.winningBidId,
      buyerId: o.buyerId,
      sellerId: o.sellerId,
      finalPrice: Number(o.finalPrice),
      status: o.status as OrderStatus,
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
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
              o.item.currentHighestBid !== null
                ? Number(o.item.currentHighestBid)
                : null,
            buyNowPrice:
              o.item.buyNowPrice !== null ? Number(o.item.buyNowPrice) : null,
            status: o.item.status,
            startsAt: o.item.startsAt.toISOString(),
            endsAt: o.item.endsAt.toISOString(),
            images: o.item.images?.map((img) => ({
              id: img.id,
              imageUrl: img.imageUrl,
              fileKey: img.fileKey ?? null,
              thumbnailUrl: img.thumbnailUrl ?? null,
              sortOrder: img.sortOrder,
              createdAt: img.createdAt.toISOString(),
            })),
            createdAt: o.item.createdAt.toISOString(),
            updatedAt: o.item.updatedAt.toISOString(),
          }
        : undefined,
    };
  }

  private assertParticipantOrAdmin(
    order: { buyerId: string; sellerId: string },
    userId: string,
    isAdmin: boolean
  ) {
    if (order.buyerId !== userId && order.sellerId !== userId && !isAdmin) {
      throw new ForbiddenException('You are not authorized to access this order');
    }
  }

  async getMyOrders(userId: string): Promise<{
    won: AuctionOrderDto[];
    sold: AuctionOrderDto[];
  }> {
    const [wonRecords, soldRecords] = await Promise.all([
      this.prisma.auctionOrder.findMany({
        where: { buyerId: userId },
        orderBy: { createdAt: 'desc' },
        include: ORDER_INCLUDE,
      }),
      this.prisma.auctionOrder.findMany({
        where: { sellerId: userId },
        orderBy: { createdAt: 'desc' },
        include: ORDER_INCLUDE,
      }),
    ]);

    return {
      won: wonRecords.map((o) => this.mapOrder(o)),
      sold: soldRecords.map((o) => this.mapOrder(o)),
    };
  }

  async getOrderById(
    orderId: string,
    userId: string,
    isAdmin: boolean
  ): Promise<AuctionOrderDto> {
    const order = await this.prisma.auctionOrder.findUnique({
      where: { id: orderId },
      include: ORDER_INCLUDE,
    });
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    this.assertParticipantOrAdmin(order, userId, isAdmin);
    return this.mapOrder(order);
  }

  async payOrder(orderId: string, buyerId: string): Promise<AuctionOrderDto> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<
        Array<{ id: string; buyerId: string; status: string }>
      >`SELECT "id", "buyerId", "status" FROM "AuctionOrder" WHERE "id" = ${orderId} FOR UPDATE`;

      const order = locked[0];
      if (!order) {
        throw new NotFoundException('Order not found');
      }
      if (order.buyerId !== buyerId) {
        throw new ForbiddenException('Only the winning buyer can pay for this order');
      }
      if (order.status !== 'PENDING_PAYMENT') {
        throw new BadRequestException(
          `Cannot pay an order with status ${order.status}`
        );
      }

      return tx.auctionOrder.update({
        where: { id: orderId },
        data: { status: 'COMPLETED' },
        include: ORDER_INCLUDE,
      });
    });

    await this.auditLogService.log(
      AuditAction.ORDER_PAY,
      'AuctionOrder',
      orderId,
      buyerId,
      `Simulated payment completed for order ${orderId} (LKR ${Number(updated.finalPrice).toFixed(2)})`
    );

    return this.mapOrder(updated);
  }

  async completeOrder(
    orderId: string,
    userId: string,
    isAdmin: boolean
  ): Promise<AuctionOrderDto> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<
        Array<{ id: string; buyerId: string; sellerId: string; status: string }>
      >`SELECT "id", "buyerId", "sellerId", "status" FROM "AuctionOrder" WHERE "id" = ${orderId} FOR UPDATE`;

      const order = locked[0];
      if (!order) {
        throw new NotFoundException('Order not found');
      }
      this.assertParticipantOrAdmin(order, userId, isAdmin);
      if (order.status !== 'PENDING_PAYMENT') {
        throw new BadRequestException(
          `Cannot complete an order with status ${order.status}`
        );
      }

      return tx.auctionOrder.update({
        where: { id: orderId },
        data: { status: 'COMPLETED' },
        include: ORDER_INCLUDE,
      });
    });

    await this.auditLogService.log(
      AuditAction.ORDER_COMPLETE,
      'AuctionOrder',
      orderId,
      userId,
      `Order ${orderId} marked as completed`
    );

    return this.mapOrder(updated);
  }

  async cancelOrder(
    orderId: string,
    userId: string,
    isAdmin: boolean,
    reason?: string
  ): Promise<AuctionOrderDto> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<
        Array<{ id: string; buyerId: string; sellerId: string; status: string }>
      >`SELECT "id", "buyerId", "sellerId", "status" FROM "AuctionOrder" WHERE "id" = ${orderId} FOR UPDATE`;

      const order = locked[0];
      if (!order) {
        throw new NotFoundException('Order not found');
      }
      this.assertParticipantOrAdmin(order, userId, isAdmin);
      if (order.status !== 'PENDING_PAYMENT') {
        throw new BadRequestException(
          `Cannot cancel an order with status ${order.status}`
        );
      }

      return tx.auctionOrder.update({
        where: { id: orderId },
        data: { status: 'CANCELLED' },
        include: ORDER_INCLUDE,
      });
    });

    await this.auditLogService.log(
      AuditAction.ORDER_CANCEL,
      'AuctionOrder',
      orderId,
      userId,
      reason ? `Order ${orderId} cancelled: ${reason}` : `Order ${orderId} cancelled`
    );

    return this.mapOrder(updated);
  }
}
