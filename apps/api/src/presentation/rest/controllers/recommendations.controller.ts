import {
  Controller,
  Get,
  Param,
  UseGuards,
} from '@nestjs/common';

import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { JwtPayload } from '@procurement/shared-types';

import { GetRecommendationsUseCase } from '../../../application/use-cases/recommendations/get-recommendations.use-case';

import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { CurrentUser } from '../decorators/current-user.decorator';

@ApiTags('AI Tender Recommendation')
@ApiBearerAuth('JWT-auth')
@Controller('recommendations')
@UseGuards(JwtAuthGuard)
export class RecommendationController {
  constructor(
    private readonly getRecommendationsUseCase: GetRecommendationsUseCase,
  ) {}

  @Get('organizations/:organizationId')
  async getRecommendations(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.getRecommendationsUseCase.execute(
      user.sub,
      organizationId,
    );
  }
}