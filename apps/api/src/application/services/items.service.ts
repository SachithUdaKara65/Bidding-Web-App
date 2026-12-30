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
  ImageProcessingService,
  ProcessedImageResult,
} from './image-processing.service';
import {
  AuctionStatus,
  AuditAction,
  CreateItemDto,
  ItemCategory,
  ItemCondition,
  ItemDto,
  PublicItemQueryDto,
  UpdateItemDto,
} from '@procurement/shared-types';

@Injectable()
export class ItemsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
    private readonly imageProcessingService: ImageProcessingService
  ) {}

  private mapItem(record: any): ItemDto {
    return {
      id: record.id,
      sellerId: record.sellerId,
      seller: record.seller
        ? {
            id: record.seller.id,
            firstName: record.seller.firstName,
            lastName: record.seller.lastName,
          }
        : undefined,
      title: record.title,
      description: record.description,
      category: record.category as ItemCategory,
      condition: record.condition as ItemCondition,
      startingPrice: Number(record.startingPrice),
      minBidIncrement: Number(record.minBidIncrement),
      currentHighestBid:
        record.currentHighestBid !== null && record.currentHighestBid !== undefined
          ? Number(record.currentHighestBid)
          : null,
      buyNowPrice:
        record.buyNowPrice !== null && record.buyNowPrice !== undefined
          ? Number(record.buyNowPrice)
          : null,
      status: record.status as AuctionStatus,
      startsAt: record.startsAt.toISOString(),
      endsAt: record.endsAt.toISOString(),
      images: record.images?.map((img: any) => ({
        id: img.id,
        imageUrl: img.imageUrl,
        fileKey: img.fileKey ?? null,
        thumbnailUrl: img.thumbnailUrl ?? null,
        sortOrder: img.sortOrder,
        createdAt: img.createdAt.toISOString(),
      })),
      bidCount: record._count?.bids,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  }

  private async resolveItemImages(
    sellerId: string,
    imageKeys?: string[],
    imageUrls?: string[]
  ): Promise<
    Array<{
      imageUrl: string;
      fileKey: string | null;
      thumbnailUrl: string | null;
      sortOrder: number;
    }>
  > {
    if (imageKeys && imageKeys.length > 0) {
      const processed: ProcessedImageResult[] = await Promise.all(
        imageKeys.map((key) =>
          this.imageProcessingService.processOrVerifyItemImage(sellerId, key)
        )
      );
      return processed.map((img, idx) => ({
        imageUrl: img.imageUrl,
        fileKey: img.fileKey,
        thumbnailUrl: img.thumbnailUrl,
        sortOrder: idx,
      }));
    }

    if (imageUrls && imageUrls.length > 0) {
      throw new BadRequestException(
        'Direct external image URLs are disabled. Please upload images using S3 upload-url and pass imageKeys.'
      );
    }

    return [];
  }

  async createItem(sellerId: string, dto: CreateItemDto): Promise<ItemDto> {
    const resolvedImages = await this.resolveItemImages(
      sellerId,
      dto.imageKeys,
      dto.imageUrls
    );
    const status = dto.publishNow ? AuctionStatus.ACTIVE : AuctionStatus.DRAFT;
    const item = await this.prisma.item.create({
      data: {
        sellerId,
        title: dto.title,
        description: dto.description,
        category: dto.category as any,
        condition: dto.condition as any,
        startingPrice: new Prisma.Decimal(dto.startingPrice),
        minBidIncrement: new Prisma.Decimal(dto.minBidIncrement ?? 330),
        buyNowPrice: dto.buyNowPrice ? new Prisma.Decimal(dto.buyNowPrice) : null,
        status: status as any,
        startsAt: new Date(),
        endsAt: new Date(dto.endsAt),
        images: resolvedImages.length
          ? {
              create: resolvedImages,
            }
          : undefined,
      },
      include: {
        seller: { select: { id: true, firstName: true, lastName: true } },
        images: { orderBy: { sortOrder: 'asc' } },
        _count: { select: { bids: true } },
      },
    });

    await this.auditLogService.log(
      dto.publishNow ? AuditAction.ITEM_PUBLISH : AuditAction.ITEM_CREATE,
      'Item',
      item.id,
      sellerId,
      `Created item "${item.title}" (${status})`
    );

    return this.mapItem(item);
  }

  async updateItem(itemId: string, userId: string, dto: UpdateItemDto): Promise<ItemDto> {
    const existing = await this.prisma.item.findUnique({
      where: { id: itemId },
      include: {
        images: true,
        _count: { select: { bids: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException('Item not found');
    }
    if (existing.sellerId !== userId) {
      throw new ForbiddenException('Only the seller can edit this listing');
    }
    if (existing._count.bids > 0) {
      throw new BadRequestException('Cannot edit a listing after bids have been placed');
    }
    if (existing.status === 'SOLD' || existing.status === 'ENDED' || existing.status === 'CANCELLED') {
      throw new BadRequestException('Cannot edit a closed or cancelled listing');
    }

    const shouldReplaceImages = dto.imageKeys !== undefined || dto.imageUrls !== undefined;
    const resolvedImages = shouldReplaceImages
      ? await this.resolveItemImages(userId, dto.imageKeys, dto.imageUrls)
      : undefined;

    const updated = await this.prisma.$transaction(async (tx) => {
      if (shouldReplaceImages) {
        await tx.itemImage.deleteMany({ where: { itemId } });
      }
      return tx.item.update({
        where: { id: itemId },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          ...(dto.category !== undefined ? { category: dto.category as any } : {}),
          ...(dto.condition !== undefined ? { condition: dto.condition as any } : {}),
          ...(dto.startingPrice !== undefined
            ? { startingPrice: new Prisma.Decimal(dto.startingPrice) }
            : {}),
          ...(dto.minBidIncrement !== undefined
            ? { minBidIncrement: new Prisma.Decimal(dto.minBidIncrement) }
            : {}),
          ...(dto.buyNowPrice !== undefined
            ? {
                buyNowPrice:
                  dto.buyNowPrice !== null ? new Prisma.Decimal(dto.buyNowPrice) : null,
              }
            : {}),
          ...(dto.endsAt !== undefined ? { endsAt: new Date(dto.endsAt) } : {}),
          ...(resolvedImages && resolvedImages.length > 0
            ? {
                images: {
                  create: resolvedImages,
                },
              }
            : {}),
        },
        include: {
          seller: { select: { id: true, firstName: true, lastName: true } },
          images: { orderBy: { sortOrder: 'asc' } },
          _count: { select: { bids: true } },
        },
      });
    });

    if (shouldReplaceImages) {
      const keptKeys = new Set((resolvedImages ?? []).map((i) => i.fileKey).filter(Boolean));
      const removed = existing.images.filter(
        (img) => img.fileKey && !keptKeys.has(img.fileKey)
      );
      if (removed.length > 0) {
        await this.imageProcessingService.deleteItemImages(removed);
      }
    }

    await this.auditLogService.log(AuditAction.ITEM_UPDATE, 'Item', itemId, userId);

    return this.mapItem(updated);
  }

  async publishItem(itemId: string, userId: string): Promise<ItemDto> {
    const existing = await this.prisma.item.findUnique({ where: { id: itemId } });
    if (!existing) throw new NotFoundException('Item not found');
    if (existing.sellerId !== userId) {
      throw new ForbiddenException('Only the seller can publish this listing');
    }
    if (existing.status !== 'DRAFT') {
      throw new BadRequestException('Only draft listings can be published');
    }
    if (existing.endsAt <= new Date()) {
      throw new BadRequestException('Auction end time must be in the future before publishing');
    }

    const updated = await this.prisma.item.update({
      where: { id: itemId },
      data: { status: 'ACTIVE', startsAt: new Date() },
      include: {
        seller: { select: { id: true, firstName: true, lastName: true } },
        images: { orderBy: { sortOrder: 'asc' } },
        _count: { select: { bids: true } },
      },
    });

    await this.auditLogService.log(AuditAction.ITEM_PUBLISH, 'Item', itemId, userId);

    return this.mapItem(updated);
  }

  async cancelItem(itemId: string, userId: string, isAdmin: boolean): Promise<ItemDto> {
    const existing = await this.prisma.item.findUnique({
      where: { id: itemId },
      include: { _count: { select: { bids: true } } },
    });
    if (!existing) throw new NotFoundException('Item not found');
    if (existing.sellerId !== userId && !isAdmin) {
      throw new ForbiddenException('Not authorized to cancel this listing');
    }
    if (existing._count.bids > 0 && !isAdmin) {
      throw new BadRequestException('Cannot cancel an active auction that already has bids');
    }
    if (existing.status === 'SOLD' || existing.status === 'ENDED') {
      throw new BadRequestException('Auction is already finished');
    }

    const updated = await this.prisma.item.update({
      where: { id: itemId },
      data: { status: 'CANCELLED' },
      include: {
        seller: { select: { id: true, firstName: true, lastName: true } },
        images: { orderBy: { sortOrder: 'asc' } },
        _count: { select: { bids: true } },
      },
    });

    await this.auditLogService.log(AuditAction.ITEM_CANCEL, 'Item', itemId, userId);

    return this.mapItem(updated);
  }

  async listPublicItems(query: PublicItemQueryDto): Promise<{ items: ItemDto[]; total: number }> {
    const where: Prisma.ItemWhereInput = {
      status: query.status ? (query.status as any) : { in: ['ACTIVE', 'SOLD', 'ENDED'] },
      ...(query.category ? { category: query.category as any } : {}),
      ...(query.condition ? { condition: query.condition as any } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(query.minPrice !== undefined || query.maxPrice !== undefined
        ? {
            startingPrice: {
              ...(query.minPrice !== undefined ? { gte: new Prisma.Decimal(query.minPrice) } : {}),
              ...(query.maxPrice !== undefined ? { lte: new Prisma.Decimal(query.maxPrice) } : {}),
            },
          }
        : {}),
    };

    let orderBy: Prisma.ItemOrderByWithRelationInput = { endsAt: 'asc' };
    if (query.sort === 'newest') orderBy = { createdAt: 'desc' };
    else if (query.sort === 'price_asc') orderBy = { startingPrice: 'asc' };
    else if (query.sort === 'price_desc') orderBy = { startingPrice: 'desc' };

    const [total, records] = await Promise.all([
      this.prisma.item.count({ where }),
      this.prisma.item.findMany({
        where,
        orderBy,
        take: query.limit ?? 24,
        skip: query.offset ?? 0,
        include: {
          seller: { select: { id: true, firstName: true, lastName: true } },
          images: { orderBy: { sortOrder: 'asc' } },
          _count: { select: { bids: true } },
        },
      }),
    ]);

    return {
      items: records.map((r) => this.mapItem(r)),
      total,
    };
  }

  async getMyListings(sellerId: string): Promise<ItemDto[]> {
    const records = await this.prisma.item.findMany({
      where: { sellerId },
      orderBy: { createdAt: 'desc' },
      include: {
        seller: { select: { id: true, firstName: true, lastName: true } },
        images: { orderBy: { sortOrder: 'asc' } },
        _count: { select: { bids: true } },
      },
    });
    return records.map((r) => this.mapItem(r));
  }

  async getItemDetails(itemId: string) {
    const record = await this.prisma.item.findUnique({
      where: { id: itemId },
      include: {
        seller: { select: { id: true, firstName: true, lastName: true } },
        images: { orderBy: { sortOrder: 'asc' } },
        _count: { select: { bids: true } },
        bids: {
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: {
            bidder: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
    });

    if (!record) {
      throw new NotFoundException('Item not found');
    }

    return {
      item: this.mapItem(record),
      bids: record.bids.map((b) => ({
        id: b.id,
        itemId: b.itemId,
        bidderId: b.bidderId,
        bidder: b.bidder,
        amount: Number(b.amount),
        createdAt: b.createdAt.toISOString(),
      })),
    };
  }
}
