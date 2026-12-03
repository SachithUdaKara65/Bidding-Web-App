import { Injectable, Inject } from '@nestjs/common';
import {
  ADMIN_REPOSITORY,
  IAdminRepository,
} from '../../../domain/repositories/admin.repository.interface';
import { WorkflowStatsDto } from '@procurement/shared-types';

@Injectable()
export class GetWorkflowStatsUseCase {
  constructor(
    @Inject(ADMIN_REPOSITORY)
    private readonly adminRepository: IAdminRepository
  ) {}

  async execute(): Promise<WorkflowStatsDto> {
    return this.adminRepository.getWorkflowStats();
  }
}
