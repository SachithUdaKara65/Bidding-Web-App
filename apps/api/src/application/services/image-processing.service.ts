import { BadRequestException, Inject, Injectable, Logger } from '@nestjs/common';
import sharp, { type Metadata } from 'sharp';
import {
  IStorageService,
  STORAGE_SERVICE,
} from '../../application/ports/storage.port';
import { StorageBucket } from '@procurement/shared-types';

export interface ProcessedImageResult {
  fileKey: string;
  imageUrl: string;
  thumbnailKey: string;
  thumbnailUrl: string;
}

const ALLOWED_SHARP_FORMATS = new Set(['jpeg', 'png', 'webp', 'gif']);
const MAX_PIXEL_DIMENSION = 8000;
const MAX_RAW_BYTES = 10 * 1024 * 1024;

@Injectable()
export class ImageProcessingService {
  private readonly logger = new Logger(ImageProcessingService.name);

  constructor(
    @Inject(STORAGE_SERVICE) private readonly storageService: IStorageService
  ) {}

  /**
   * Validates a raw uploaded S3 object with Sharp, strips all EXIF/GPS/ICC metadata,
   * converts to normalized WebP (main + 400x400 thumbnail), uploads both, and deletes raw.
   * If the key is already a processed `.webp` key, verifies its existence and returns URLs.
   */
  async processOrVerifyItemImage(
    sellerId: string,
    fileKey: string
  ): Promise<ProcessedImageResult> {
    const expectedPrefix = `items/${sellerId}/`;
    if (!fileKey.startsWith(expectedPrefix)) {
      throw new BadRequestException(
        'Image key does not belong to the authenticated seller'
      );
    }

    const bucket = StorageBucket.ITEM_IMAGES;

    // Already processed key (e.g., retained during item update)
    if (!fileKey.includes('/raw/')) {
      const meta = await this.storageService.verifyObjectExists(bucket, fileKey);
      if (!meta.contentType.startsWith('image/')) {
        throw new BadRequestException('Stored object is not a valid image');
      }
      const thumbnailKey = fileKey.replace(/\.webp$/i, '_thumb.webp');
      return {
        fileKey,
        imageUrl: this.storageService.getPublicUrl(bucket, fileKey),
        thumbnailKey,
        thumbnailUrl: this.storageService.getPublicUrl(bucket, thumbnailKey),
      };
    }

    const head = await this.storageService.verifyObjectExists(bucket, fileKey);
    if (head.contentLength <= 0 || head.contentLength > MAX_RAW_BYTES) {
      await this.storageService.deleteObject(bucket, fileKey);
      throw new BadRequestException('Uploaded image exceeds maximum allowed size (10MB)');
    }

    const rawBuffer = await this.storageService.getObjectBuffer(bucket, fileKey);

    let metadata: Metadata;
    try {
      metadata = await sharp(rawBuffer, { limitInputPixels: MAX_PIXEL_DIMENSION * MAX_PIXEL_DIMENSION }).metadata();
    } catch {
      await this.storageService.deleteObject(bucket, fileKey);
      throw new BadRequestException('Uploaded file is not a valid or supported image');
    }

    if (!metadata.format || !ALLOWED_SHARP_FORMATS.has(metadata.format)) {
      await this.storageService.deleteObject(bucket, fileKey);
      throw new BadRequestException(
        `Unsupported image format: ${metadata.format ?? 'unknown'}`
      );
    }

    if (
      !metadata.width ||
      !metadata.height ||
      metadata.width > MAX_PIXEL_DIMENSION ||
      metadata.height > MAX_PIXEL_DIMENSION
    ) {
      await this.storageService.deleteObject(bucket, fileKey);
      throw new BadRequestException('Image dimensions exceed maximum allowed limits');
    }

    // Auto-orient from EXIF before stripping all metadata, then encode to WebP
    const processedBuffer = await sharp(rawBuffer)
      .rotate()
      .resize({
        width: 1920,
        height: 1920,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 85 })
      .toBuffer();

    const thumbBuffer = await sharp(rawBuffer)
      .rotate()
      .resize({
        width: 480,
        height: 480,
        fit: 'cover',
        position: 'centre',
      })
      .webp({ quality: 80 })
      .toBuffer();

    // Derive final keys: items/{sellerId}/raw/{uuid}.{ext} -> items/{sellerId}/{uuid}.webp
    const baseKey = fileKey
      .replace('/raw/', '/')
      .replace(/\.(jpg|jpeg|png|webp|gif)$/i, '');
    const finalKey = `${baseKey}.webp`;
    const thumbnailKey = `${baseKey}_thumb.webp`;

    await Promise.all([
      this.storageService.putObjectBuffer({
        bucket,
        fileKey: finalKey,
        body: processedBuffer,
        contentType: 'image/webp',
      }),
      this.storageService.putObjectBuffer({
        bucket,
        fileKey: thumbnailKey,
        body: thumbBuffer,
        contentType: 'image/webp',
      }),
    ]);

    // Clean up raw upload
    await this.storageService.deleteObject(bucket, fileKey);
    this.logger.log(`Processed S3 image ${fileKey} -> ${finalKey} & ${thumbnailKey}`);

    return {
      fileKey: finalKey,
      imageUrl: this.storageService.getPublicUrl(bucket, finalKey),
      thumbnailKey,
      thumbnailUrl: this.storageService.getPublicUrl(bucket, thumbnailKey),
    };
  }

  async deleteItemImages(
    images: Array<{ fileKey?: string | null }>
  ): Promise<void> {
    const bucket = StorageBucket.ITEM_IMAGES;
    const deletions: Promise<void>[] = [];
    for (const img of images) {
      if (!img.fileKey) continue;
      deletions.push(this.storageService.deleteObject(bucket, img.fileKey));
      if (img.fileKey.endsWith('.webp')) {
        const thumbKey = img.fileKey.replace(/\.webp$/i, '_thumb.webp');
        deletions.push(this.storageService.deleteObject(bucket, thumbKey));
      }
    }
    await Promise.all(deletions);
  }
}
