import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ItemsService } from '../../../application/services/items.service';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { Public } from '../decorators/public.decorator';
import { CurrentUser } from '../decorators/current-user.decorator';
import { ZodValidationPipe } from '../pipes/zod-validation.pipe';
import {
  createItemSchema,
  updateItemSchema,
  publicItemQuerySchema,
  CreateItemInput,
  UpdateItemInput,
} from '@procurement/shared-validation';
import { JwtPayload, UserRole } from '@procurement/shared-types';

@ApiTags('Items')
@Controller('items')
@UseGuards(JwtAuthGuard)
export class ItemsController {
  constructor(private readonly itemsService: ItemsService) {}

  @Get()
  @Public()
  @ApiOperation({ summary: 'Browse public goods auctions' })
  listPublic(@Query() rawQuery: Record<string, any>) {
    const parsed = publicItemQuerySchema.parse(rawQuery);
    return this.itemsService.listPublicItems(parsed);
  }

  @Get('my/listings')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'List items created by the current user' })
  listMine(@CurrentUser() user: JwtPayload) {
    return this.itemsService.getMyListings(user.sub);
  }

  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'Get item details and bid history' })
  getOne(@Param('id') id: string) {
    return this.itemsService.getItemDetails(id);
  }

  @Post()
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Create a new goods listing' })
  @UsePipes(new ZodValidationPipe(createItemSchema))
  create(@CurrentUser() user: JwtPayload, @Body() body: CreateItemInput) {
    return this.itemsService.createItem(user.sub, body);
  }

  @Patch(':id')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Update a listing before any bids are placed' })
  @UsePipes(new ZodValidationPipe(updateItemSchema))
  update(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: UpdateItemInput
  ) {
    return this.itemsService.updateItem(id, user.sub, body);
  }

  @Post(':id/publish')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Publish a draft listing to start the auction' })
  publish(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.itemsService.publishItem(id, user.sub);
  }

  @Post(':id/cancel')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Cancel an item listing' })
  cancel(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.itemsService.cancelItem(id, user.sub, user.role === UserRole.ADMIN);
  }
}
