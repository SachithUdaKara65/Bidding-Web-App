import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BidsService } from '../../../application/services/bids.service';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { CurrentUser } from '../decorators/current-user.decorator';
import { JwtPayload } from '@procurement/shared-types';

@ApiTags('Orders')
@Controller('orders')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
export class OrdersController {
  constructor(private readonly bidsService: BidsService) {}

  @Get('my')
  @ApiOperation({ summary: 'Get auctions won and items sold by the current user' })
  getMyOrders(@CurrentUser() user: JwtPayload) {
    return this.bidsService.getMyOrders(user.sub);
  }
}
