import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BidsService } from '../../../application/services/bids.service';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { CurrentUser } from '../decorators/current-user.decorator';
import { ZodValidationPipe } from '../pipes/zod-validation.pipe';
import { placeBidSchema, PlaceBidInput } from '@procurement/shared-validation';
import { JwtPayload } from '@procurement/shared-types';

@ApiTags('Bids')
@Controller()
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
export class BidsController {
  constructor(private readonly bidsService: BidsService) {}

  @Post('items/:id/bids')
  @ApiOperation({ summary: 'Place a live bid on an active item auction' })
  @UsePipes(new ZodValidationPipe(placeBidSchema))
  placeBid(
    @Param('id') itemId: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: PlaceBidInput
  ) {
    return this.bidsService.placeBid(itemId, user.sub, body.amount);
  }

  @Post('items/:id/buy-now')
  @ApiOperation({ summary: 'Purchase an active auction item immediately at Buy Now price' })
  buyNow(@Param('id') itemId: string, @CurrentUser() user: JwtPayload) {
    return this.bidsService.buyNow(itemId, user.sub);
  }

  @Get('bids/my')
  @ApiOperation({ summary: 'Get bids placed by the current user' })
  getMyBids(@CurrentUser() user: JwtPayload) {
    return this.bidsService.getMyBids(user.sub);
  }
}
