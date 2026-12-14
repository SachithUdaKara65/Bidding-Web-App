import { Controller, Get, Header, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { GetWorkflowCountsUseCase } from '../../../application/use-cases/stats/get-workflow-counts.use-case';
import { Public } from '../decorators/public.decorator';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';

@ApiTags('Public stats')
@Controller('stats')
@UseGuards(JwtAuthGuard)
export class WorkflowStatsController {
  constructor(private readonly getWorkflowCountsUseCase: GetWorkflowCountsUseCase) {}

  @Get('workflow')
  @Public()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Get live public tender workflow totals' })
  @ApiResponse({ status: 200, description: 'Current counts of published tenders, bids, evaluations, and awards' })
  getWorkflowCounts() {
    return this.getWorkflowCountsUseCase.execute();
  }
}
