import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuctionGateway } from '../../infrastructure/realtime/auction.gateway';
import { AuctionStatus } from '@procurement/shared-types';

@Injectable()
export class AuctionSchedulerService {
  private readonly logger = new Logger(AuctionSchedulerService.name);
  private isProcessing = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly auctionGateway: AuctionGateway
  ) {}

  @Cron(CronExpression.EVERY_10_SECONDS)
  async settleExpiredAuctions() {
    if (this.isProcessing) return;
    this.isProcessing = true;

    try {
      const expiredItems = await this.prisma.item.findMany({
        where: {
          status: 'ACTIVE',
          endsAt: { lte: new Date() },
        },
        take: 25,
      });

      for (const item of expiredItems) {
        await this.settleSingleItem(item.id, item.sellerId);
      }
    } catch (error) {
      this.logger.error('Error settling expired auctions', error);
    } finally {
      this.isProcessing = false;
    }
  }

  private async settleSingleItem(itemId: string, sellerId: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<
        Array<{
          id: string;
          sellerId: string;
          status: string;
          endsAt: Date;
        }>
      >`SELECT "id", "sellerId", "status", "endsAt" FROM "Item" WHERE "id" = ${itemId} FOR UPDATE SKIP LOCKED`;
      const current = lockedRows[0];
      if (!current || current.status !== 'ACTIVE' || current.endsAt > new Date()) {
        return null;
      }

      const topBid = await tx.bid.findFirst({
        where: { itemId },
        orderBy: [{ amount: 'desc' }, { createdAt: 'asc' }],
        include: {
          bidder: { select: { id: true, firstName: true, lastName: true } },
        },
      });

      if (!topBid) {
        await tx.item.update({
          where: { id: itemId },
          data: { status: 'ENDED' },
        });
        return {
          status: AuctionStatus.ENDED,
          finalPrice: null,
          winnerId: null,
          winnerName: null,
        };
      }

      await tx.item.update({
        where: { id: itemId },
        data: { status: 'SOLD' },
      });

      await tx.auctionOrder.create({
        data: {
          itemId,
          winningBidId: topBid.id,
          buyerId: topBid.bidderId,
          sellerId,
          finalPrice: topBid.amount,
          status: 'PENDING_PAYMENT',
        },
      });

      return {
        status: AuctionStatus.SOLD,
        finalPrice: Number(topBid.amount),
        winnerId: topBid.bidderId,
        winnerName: `${topBid.bidder.firstName} ${topBid.bidder.lastName}`,
      };
    });

    if (result) {
      this.auctionGateway.emitAuctionClosed(itemId, {
        itemId,
        ...result,
      });
    }
  }
}
