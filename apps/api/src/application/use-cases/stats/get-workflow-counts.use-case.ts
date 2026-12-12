import { Inject, Injectable } from '@nestjs/common';
import {
  IWorkflowStatsRepository,
  WORKFLOW_STATS_REPOSITORY,
} from '../../../domain/repositories/workflow-stats.repository.interface';

@Injectable()
export class GetWorkflowCountsUseCase {
  constructor(
    @Inject(WORKFLOW_STATS_REPOSITORY)
    private readonly workflowStatsRepository: IWorkflowStatsRepository
  ) {}

  execute() {
    return this.workflowStatsRepository.getCounts();
  }
}
