import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import {
  IWorkflowStatsRepository,
  WorkflowCounts,
} from '../../../domain/repositories/workflow-stats.repository.interface';

@Injectable()
export class PrismaWorkflowStatsRepository implements IWorkflowStatsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getCounts(): Promise<WorkflowCounts> {
    const [items, bids, activeAuctions, soldItems] = await Promise.all([
      this.prisma.item.count({ where: { status: { not: 'DRAFT' } } }),
      this.prisma.bid.count(),
      this.prisma.item.count({ where: { status: 'ACTIVE' } }),
      this.prisma.item.count({ where: { status: 'SOLD' } }),
    ]);

    return { items, bids, activeAuctions, soldItems };
  }
}
