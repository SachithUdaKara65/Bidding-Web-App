import {
  Body,
  Controller,
  ForbiddenException,
  Inject,
  NotFoundException,
  Post,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import {
  IStorageService,
  STORAGE_SERVICE,
} from '../../../application/ports/storage.port';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { CurrentUser } from '../decorators/current-user.decorator';
import { ZodValidationPipe } from '../pipes/zod-validation.pipe';
import {
  GenerateUploadUrlInput,
  generateUploadUrlSchema,
} from '@procurement/shared-validation';
import {
  JwtPayload,
  StorageBucket,
  UploadUrlResponseDto,
} from '@procurement/shared-types';

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

@ApiTags('Storage')
@Controller('storage')
@UseGuards(JwtAuthGuard)
export class StorageController {
  private readonly keyPrefix: string;

  constructor(
    @Inject(STORAGE_SERVICE) private readonly storageService: IStorageService,
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService
  ) {
    this.keyPrefix =
      this.configService
        .get<string>('S3_KEY_PREFIX', 'items')
        .replace(/^\/+|\/+$/g, '') || 'items';
  }

  @Post('upload-url')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Generate a short-lived pre-signed S3 PUT URL for item image upload',
  })
  @UsePipes(new ZodValidationPipe(generateUploadUrlSchema))
  async generateUploadUrl(
    @CurrentUser() user: JwtPayload,
    @Body() body: GenerateUploadUrlInput
  ): Promise<UploadUrlResponseDto> {
    if (body.itemId) {
      const item = await this.prisma.item.findUnique({
        where: { id: body.itemId },
        select: { id: true, sellerId: true },
      });
      if (!item) {
        throw new NotFoundException('Item not found');
      }
      if (item.sellerId !== user.sub) {
        throw new ForbiddenException('Only the seller can upload images for this item');
      }
    }

    const normalizedMime = body.fileType.toLowerCase();
    const ext = MIME_TO_EXT[normalizedMime] ?? 'jpg';
    const fileKey = `${this.keyPrefix}/${user.sub}/raw/${crypto.randomUUID()}.${ext}`;
    const expiresIn = 300; // 5 minutes

    const uploadUrl = await this.storageService.generateUploadUrl({
      bucket: body.bucket,
      fileKey,
      fileType: normalizedMime,
      fileSize: body.fileSize,
      expiresInSeconds: expiresIn,
    });

    const publicUrl = this.storageService.getPublicUrl(body.bucket, fileKey);

    return {
      uploadUrl,
      fileKey,
      publicUrl,
      bucket: StorageBucket.ITEM_IMAGES,
      expiresIn,
    };
  }
}
