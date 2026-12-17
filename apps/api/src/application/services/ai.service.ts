import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { PrismaService } from '../../infrastructure/database/prisma.service';

export interface RecommendedItem {
  itemId: string;
  title: string;
  category: string;
  condition: string;
  startingPrice: number;
  currentHighestBid: number | null;
  buyNowPrice: number | null;
  endsAt: string | null;
  bidCount: number;
  coverImage: string | null;
  score: number;
  reason: string;
}

export interface ListingAssistResult {
  suggestedCategory: string;
  confidence: number;
  suggestedStartingPrice: number | null;
  priceRange: { min: number; max: number } | null;
  comparableCount: number;
  source: 'ai' | 'fallback';
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService
  ) {}

  private get aiBaseUrl(): string {
    return this.configService.get<string>('AI_SERVICE_URL', 'http://127.0.0.1:8000').replace(/\/$/, '');
  }

  async getRecommendationsForUser(
    userId: string,
    topK = 6
  ): Promise<{ userId: string; strategy: string; items: RecommendedItem[] }> {
    try {
      const response = await firstValueFrom(
        this.httpService.get(`${this.aiBaseUrl}/recommendations/users/${userId}`, {
          params: { top_k: topK },
          timeout: 3000,
        })
      );
      return response.data;
    } catch {
      this.logger.warn('AI service unavailable for user recommendations; using DB fallback');
      const items = await this.prisma.item.findMany({
        where: {
          status: 'ACTIVE',
          endsAt: { gt: new Date() },
          sellerId: { not: userId },
        },
        orderBy: { endsAt: 'asc' },
        take: topK,
        include: {
          images: { orderBy: { sortOrder: 'asc' }, take: 1 },
          _count: { select: { bids: true } },
        },
      });
      return {
        userId,
        strategy: 'fallback',
        items: items.map((item) => ({
          itemId: item.id,
          title: item.title,
          category: item.category,
          condition: item.condition,
          startingPrice: Number(item.startingPrice),
          currentHighestBid: item.currentHighestBid ? Number(item.currentHighestBid) : null,
          buyNowPrice: item.buyNowPrice ? Number(item.buyNowPrice) : null,
          endsAt: item.endsAt.toISOString(),
          bidCount: item._count.bids,
          coverImage: item.images[0]?.imageUrl ?? null,
          score: 50,
          reason: 'Ending soon',
        })),
      };
    }
  }

  async getSimilarItems(
    itemId: string,
    topK = 4
  ): Promise<{ itemId: string; items: RecommendedItem[] }> {
    try {
      const response = await firstValueFrom(
        this.httpService.get(`${this.aiBaseUrl}/recommendations/items/${itemId}`, {
          params: { top_k: topK },
          timeout: 3000,
        })
      );
      return response.data;
    } catch {
      this.logger.warn('AI service unavailable for similar items; using DB fallback');
      const target = await this.prisma.item.findUnique({ where: { id: itemId } });
      if (!target) return { itemId, items: [] };

      const items = await this.prisma.item.findMany({
        where: {
          id: { not: itemId },
          status: 'ACTIVE',
          endsAt: { gt: new Date() },
          category: target.category,
        },
        orderBy: { endsAt: 'asc' },
        take: topK,
        include: {
          images: { orderBy: { sortOrder: 'asc' }, take: 1 },
          _count: { select: { bids: true } },
        },
      });

      return {
        itemId,
        items: items.map((item) => ({
          itemId: item.id,
          title: item.title,
          category: item.category,
          condition: item.condition,
          startingPrice: Number(item.startingPrice),
          currentHighestBid: item.currentHighestBid ? Number(item.currentHighestBid) : null,
          buyNowPrice: item.buyNowPrice ? Number(item.buyNowPrice) : null,
          endsAt: item.endsAt.toISOString(),
          bidCount: item._count.bids,
          coverImage: item.images[0]?.imageUrl ?? null,
          score: 60,
          reason: `Similar ${item.category.toLowerCase()} listing`,
        })),
      };
    }
  }

  async suggestListingMetadata(
    title: string,
    description: string
  ): Promise<ListingAssistResult> {
    try {
      const response = await firstValueFrom(
        this.httpService.post(
          `${this.aiBaseUrl}/ai/listing-assist`,
          { title, description },
          { timeout: 3000 }
        )
      );
      return { ...response.data, source: 'ai' };
    } catch {
      this.logger.warn('AI service unavailable for listing assist; using keyword fallback');
      const text = `${title} ${description}`.toLowerCase();
      let suggestedCategory = 'OTHER';
      if (/(car|suv|sedan|bike|motorcycle|truck|van|civic|toyota|honda)/.test(text)) {
        suggestedCategory = 'VEHICLES';
      } else if (/(macbook|laptop|iphone|phone|camera|tv|gpu|monitor|tablet|console)/.test(text)) {
        suggestedCategory = 'ELECTRONICS';
      } else if (/(sofa|table|chair|bed|fridge|kitchen|furniture|mattress)/.test(text)) {
        suggestedCategory = 'HOUSEHOLD';
      } else if (/(watch|shoe|sneaker|bag|jacket|guitar|jewelry)/.test(text)) {
        suggestedCategory = 'LIFESTYLE';
      } else if (/(land|acre|perch|plot|property)/.test(text)) {
        suggestedCategory = 'LAND';
      }
      return {
        suggestedCategory,
        confidence: 55,
        suggestedStartingPrice: null,
        priceRange: null,
        comparableCount: 0,
        source: 'fallback',
      };
    }
  }
}
