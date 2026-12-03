import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { GetWorkflowStatsUseCase } from '../../../application/use-cases/stats/get-workflow-stats.use-case';
import { Public } from '../decorators/public.decorator';
import { WorkflowStatsDto } from '@procurement/shared-types';

@ApiTags('Stats')
@Controller('stats')
export class StatsController {
  constructor(
    private readonly getWorkflowStatsUseCase: GetWorkflowStatsUseCase
  ) {}

  @Get('workflow')
  @Public()
  @ApiOperation({
    summary: 'Get live public workflow totals (tenders, bids, evaluated offers, awarded contracts)',
  })
  @ApiResponse({
    status: 200,
    description: 'Live workflow counts from the database',
  })
  async getWorkflowStats(): Promise<WorkflowStatsDto> {
    return this.getWorkflowStatsUseCase.execute();
  }
}
