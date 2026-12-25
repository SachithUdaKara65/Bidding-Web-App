import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { OrdersService } from '../../../application/services/orders.service';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { CurrentUser } from '../decorators/current-user.decorator';
import { ZodValidationPipe } from '../pipes/zod-validation.pipe';
import {
  cancelOrderSchema,
  CancelOrderInput,
} from '@procurement/shared-validation';
import { JwtPayload, UserRole } from '@procurement/shared-types';

@ApiTags('Orders')
@Controller('orders')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get('my')
  @ApiOperation({ summary: 'Get auctions won and items sold by the current user' })
  getMyOrders(@CurrentUser() user: JwtPayload) {
    return this.ordersService.getMyOrders(user.sub);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get details for a specific order (buyer, seller, or admin only)' })
  @ApiParam({ name: 'id', description: 'Order UUID' })
  @ApiResponse({ status: 200, description: 'Order details' })
  @ApiResponse({ status: 403, description: 'Not authorized to view this order' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  getOrderById(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.ordersService.getOrderById(
      id,
      user.sub,
      user.role === UserRole.ADMIN
    );
  }

  @Post(':id/pay')
  @ApiOperation({ summary: 'Simulate payment for a pending order (winning buyer only)' })
  @ApiParam({ name: 'id', description: 'Order UUID' })
  @ApiResponse({ status: 201, description: 'Order marked paid/completed' })
  @ApiResponse({ status: 400, description: 'Order is not in PENDING_PAYMENT status' })
  @ApiResponse({ status: 403, description: 'Only the winning buyer can pay for this order' })
  payOrder(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.ordersService.payOrder(id, user.sub);
  }

  @Post(':id/complete')
  @ApiOperation({ summary: 'Confirm fulfillment/completion for a pending order' })
  @ApiParam({ name: 'id', description: 'Order UUID' })
  @ApiResponse({ status: 201, description: 'Order marked as completed' })
  @ApiResponse({ status: 400, description: 'Order is not in PENDING_PAYMENT status' })
  @ApiResponse({ status: 403, description: 'Not authorized to complete this order' })
  completeOrder(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.ordersService.completeOrder(
      id,
      user.sub,
      user.role === UserRole.ADMIN
    );
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'Cancel a pending order (buyer, seller, or admin)' })
  @ApiParam({ name: 'id', description: 'Order UUID' })
  @ApiResponse({ status: 201, description: 'Order marked as cancelled' })
  @ApiResponse({ status: 400, description: 'Order is not in PENDING_PAYMENT status' })
  @ApiResponse({ status: 403, description: 'Not authorized to cancel this order' })
  @UsePipes(new ZodValidationPipe(cancelOrderSchema))
  cancelOrder(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: CancelOrderInput
  ) {
    return this.ordersService.cancelOrder(
      id,
      user.sub,
      user.role === UserRole.ADMIN,
      body?.reason
    );
  }
}
