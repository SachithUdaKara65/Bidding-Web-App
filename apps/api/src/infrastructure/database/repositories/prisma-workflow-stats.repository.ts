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
    const [tenders, bids, evaluations, awards] = await Promise.all([
      this.prisma.tender.count({ where: { status: { not: 'DRAFT' } } }),
      this.prisma.bid.count(),
      this.prisma.bidEvaluation.count(),
      this.prisma.tenderAward.count(),
    ]);

    return { tenders, bids, evaluations, awards };
  }
}
