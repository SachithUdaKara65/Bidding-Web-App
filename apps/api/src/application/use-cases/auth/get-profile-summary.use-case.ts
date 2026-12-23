import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { AuctionStatus, UserProfileSummaryDto } from '@procurement/shared-types';

@Injectable()
export class GetProfileSummaryUseCase {
  constructor(private readonly prisma: PrismaService) {}

  async execute(userId: string): Promise<UserProfileSummaryDto> {
    const [listedCount, bidsCount, activeBidsCount, wonCount, soldCount] =
      await Promise.all([
        this.prisma.item.count({
          where: { sellerId: userId },
        }),
        this.prisma.bid.count({
          where: { bidderId: userId },
        }),
        this.prisma.bid.count({
          where: {
            bidderId: userId,
            item: {
              status: AuctionStatus.ACTIVE,
            },
          },
        }),
        this.prisma.auctionOrder.count({
          where: { buyerId: userId },
        }),
        this.prisma.auctionOrder.count({
          where: { sellerId: userId },
        }),
      ]);

    return {
      listedCount,
      bidsCount,
      activeBidsCount,
      wonCount,
      soldCount,
      rating: null,
    };
  }
}
