import { Controller, Get, Post, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AiService } from '../../../application/services/ai.service';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { Public } from '../decorators/public.decorator';
import { CurrentUser } from '../decorators/current-user.decorator';
import { JwtPayload } from '@procurement/shared-types';

@ApiTags('AI')
@Controller('ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('recommendations/me')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get personalized auction recommendations for the current user' })
  getMyRecommendations(
    @CurrentUser() user: JwtPayload,
    @Query('topK') topK?: string
  ) {
    const parsedTopK = topK ? Math.min(20, Math.max(1, Number(topK) || 6)) : 6;
    return this.aiService.getRecommendationsForUser(user.sub, parsedTopK);
  }

  @Get('recommendations/items/:itemId')
  @Public()
  @ApiOperation({ summary: 'Get similar active auctions for a given item' })
  getSimilarItems(
    @Param('itemId') itemId: string,
    @Query('topK') topK?: string
  ) {
    const parsedTopK = topK ? Math.min(12, Math.max(1, Number(topK) || 4)) : 4;
    return this.aiService.getSimilarItems(itemId, parsedTopK);
  }

  @Post('listing-assist')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Suggest item category and starting price range from title/description' })
  listingAssist(@Body() body: { title?: string; description?: string }) {
    return this.aiService.suggestListingMetadata(
      body?.title ?? '',
      body?.description ?? ''
    );
  }
}
