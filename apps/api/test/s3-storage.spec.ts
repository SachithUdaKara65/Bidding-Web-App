import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import sharp from 'sharp';
import { S3StorageService } from '../src/infrastructure/storage/s3-storage.service';
import { ImageProcessingService } from '../src/application/services/image-processing.service';
import { StorageController } from '../src/presentation/rest/controllers/storage.controller';
import { IStorageService } from '../src/application/ports/storage.port';
import { StorageBucket, UserRole } from '@procurement/shared-types';

describe('S3StorageService', () => {
  it('generates presigned upload URL with S3 endpoint and resolves public CDN URL', async () => {
    const config = new ConfigService({
      AWS_REGION: 'us-east-1',
      AWS_ACCESS_KEY_ID: 'minioadmin',
      AWS_SECRET_ACCESS_KEY: 'minioadmin',
      S3_BUCKET_NAME: 'test-bucket',
      CDN_BASE_URL: 'https://d123.cloudfront.net/',
      S3_ENDPOINT: 'http://localhost:9000',
      S3_FORCE_PATH_STYLE: 'true',
    });

    const service = new S3StorageService(config);
    const uploadUrl = await service.generateUploadUrl({
      bucket: StorageBucket.ITEM_IMAGES,
      fileKey: 'items/user-1/raw/img-1.jpg',
      fileType: 'image/jpeg',
      fileSize: 1024,
      expiresInSeconds: 300,
    });

    assert.ok(uploadUrl.startsWith('http://localhost:9000/test-bucket/items/user-1/raw/img-1.jpg'));
    assert.ok(uploadUrl.includes('X-Amz-Signature='));
    assert.ok(uploadUrl.includes('X-Amz-SignedHeaders='));

    const publicUrl = service.getPublicUrl(StorageBucket.ITEM_IMAGES, 'items/user-1/img-1.webp');
    assert.equal(publicUrl, 'https://d123.cloudfront.net/items/user-1/img-1.webp');
  });
});

describe('ImageProcessingService', () => {
  it('rejects keys that do not belong to the authenticated seller', async () => {
    const mockStorage = {} as IStorageService;
    const processor = new ImageProcessingService(mockStorage);

    await assert.rejects(
      () => processor.processOrVerifyItemImage('seller-1', 'items/other-seller/raw/abc.jpg'),
      BadRequestException
    );
  });

  it('processes valid raw image, strips metadata, generates WebP & thumbnail, and deletes raw', async () => {
    const pngBuffer = await sharp({
      create: {
        width: 100,
        height: 80,
        channels: 3,
        background: { r: 66, g: 96, b: 78 },
      },
    })
      .png()
      .toBuffer();

    const putCalls: Array<{ fileKey: string; contentType: string; size: number }> = [];
    const deletedKeys: string[] = [];

    const mockStorage: IStorageService = {
      resolveBucket: (b) => b ?? 'test-bucket',
      generateUploadUrl: async () => '',
      generateDownloadUrl: async () => '',
      verifyObjectExists: async () => ({
        contentType: 'image/png',
        contentLength: pngBuffer.length,
      }),
      getObjectBuffer: async () => pngBuffer,
      putObjectBuffer: async (params) => {
        putCalls.push({
          fileKey: params.fileKey,
          contentType: params.contentType,
          size: params.body.length,
        });
      },
      deleteObject: async (_bucket, key) => {
        deletedKeys.push(key);
      },
      getPublicUrl: (_bucket, key) => `https://cdn.example.com/${key}`,
    };

    const processor = new ImageProcessingService(mockStorage);
    const result = await processor.processOrVerifyItemImage(
      'seller-1',
      'items/seller-1/raw/123e4567-e89b-12d3-a456-426614174000.png'
    );

    assert.equal(result.fileKey, 'items/seller-1/123e4567-e89b-12d3-a456-426614174000.webp');
    assert.equal(result.thumbnailKey, 'items/seller-1/123e4567-e89b-12d3-a456-426614174000_thumb.webp');
    assert.equal(putCalls.length, 2);
    assert.ok(putCalls.every((c) => c.contentType === 'image/webp' && c.size > 0));
    assert.deepEqual(deletedKeys, ['items/seller-1/raw/123e4567-e89b-12d3-a456-426614174000.png']);
  });
});

describe('StorageController', () => {
  it('forbids generating an upload URL for another seller item', async () => {
    const mockStorage = {} as IStorageService;
    const mockPrisma = {
      item: {
        findUnique: async () => ({ id: 'item-1', sellerId: 'other-user' }),
      },
    } as any;

    const controller = new StorageController(mockStorage, mockPrisma);

    await assert.rejects(
      () =>
        controller.generateUploadUrl(
          { sub: 'user-1', email: 'a@b.com', role: UserRole.USER },
          {
            bucket: StorageBucket.ITEM_IMAGES,
            fileName: 'photo.jpg',
            fileType: 'image/jpeg',
            fileSize: 2048,
            itemId: 'item-1',
          }
        ),
      ForbiddenException
    );
  });
});
