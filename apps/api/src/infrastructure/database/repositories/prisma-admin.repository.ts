import { Injectable } from '@nestjs/common';
import {
  IAdminRepository,
} from '../../../domain/repositories/admin.repository.interface';
import { PrismaService } from '../prisma.service';
import {
  PlatformStatsDto,
  AdminUserListQueryDto,
  UserDto,
  UserStatus,
  UserRole,
} from '@procurement/shared-types';
import { Prisma } from '@prisma/client';

@Injectable()
export class PrismaAdminRepository implements IAdminRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getStats(): Promise<PlatformStatsDto> {
    const [totalItems, activeAuctions, soldItems, endedItems, totalBids, totalUsers, orders] =
      await Promise.all([
        this.prisma.item.count(),
        this.prisma.item.count({ where: { status: 'ACTIVE' } }),
        this.prisma.item.count({ where: { status: 'SOLD' } }),
        this.prisma.item.count({ where: { status: 'ENDED' } }),
        this.prisma.bid.count(),
        this.prisma.user.count(),
        this.prisma.auctionOrder.findMany({
          select: { finalPrice: true },
        }),
      ]);

    const totalSalesValue = orders.reduce((sum, order) => sum + Number(order.finalPrice), 0);

    return {
      totalItems,
      activeAuctions,
      soldItems,
      endedItems,
      totalBids,
      totalUsers,
      totalSalesValue,
    };
  }

  async findUsers(query: AdminUserListQueryDto): Promise<{ users: UserDto[]; total: number }> {
    const where: Prisma.UserWhereInput = {
      ...(query.role ? { role: query.role as any } : {}),
      ...(query.status ? { status: query.status as any } : {}),
      ...(query.search
        ? {
            OR: [
              { email: { contains: query.search, mode: 'insensitive' } },
              { firstName: { contains: query.search, mode: 'insensitive' } },
              { lastName: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const total = await this.prisma.user.count({ where });
    const records = await this.prisma.user.findMany({
      where,
      take: query.limit ?? 20,
      skip: query.offset ?? 0,
      orderBy: { createdAt: 'desc' },
    });

    return {
      users: records.map((user) => ({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone ?? null,
        address: user.address ?? null,
        city: user.city ?? null,
        country: user.country ?? null,
        postalCode: user.postalCode ?? null,
        bio: user.bio ?? null,
        avatarUrl: user.avatarUrl ?? null,
        role: user.role as UserRole,
        status: user.status as UserStatus,
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
      })),
      total,
    };
  }

  async updateUserStatus(id: string, status: UserStatus): Promise<UserDto | null> {
    const user = await this.prisma.user.update({
      where: { id },
      data: { status: status as any },
    });
    if (!user) return null;

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone ?? null,
      address: user.address ?? null,
      city: user.city ?? null,
      country: user.country ?? null,
      postalCode: user.postalCode ?? null,
      bio: user.bio ?? null,
      avatarUrl: user.avatarUrl ?? null,
      role: user.role as UserRole,
      status: user.status as UserStatus,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }
}
