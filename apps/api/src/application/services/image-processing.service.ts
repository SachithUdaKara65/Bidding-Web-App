import { BadRequestException, Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import sharp, { type Metadata, type Sharp } from 'sharp';
import {
  IStorageService,
  STORAGE_SERVICE,
} from '../../application/ports/storage.port';
import { StorageBucket } from '@procurement/shared-types';

export interface ProcessedImageResult {
  fileKey: string;
  imageUrl: string;
  thumbnailUrl: string | null;
}

interface FormatSpec {
  ext: string;
  contentType: string;
  encode: (pipeline: Sharp) => Sharp;
}

const FORMAT_SPECS: Record<string, FormatSpec> = {
  jpeg: {
    ext: 'jpg',
    contentType: 'image/jpeg',
    encode: (pipeline) => pipeline.jpeg({ quality: 85, mozjpeg: true }),
  },
  png: {
    ext: 'png',
    contentType: 'image/png',
    encode: (pipeline) => pipeline.png({ compressionLevel: 9 }),
  },
  webp: {
    ext: 'webp',
    contentType: 'image/webp',
    encode: (pipeline) => pipeline.webp({ quality: 85 }),
  },
  gif: {
    ext: 'gif',
    contentType: 'image/gif',
    encode: (pipeline) => pipeline.gif(),
  },
};

const MAX_PIXEL_DIMENSION = 8000;
const MAX_RAW_BYTES = 10 * 1024 * 1024;

@Injectable()
export class ImageProcessingService {
  private readonly logger = new Logger(ImageProcessingService.name);
  private readonly keyPrefix: string;

  constructor(
    @Inject(STORAGE_SERVICE) private readonly storageService: IStorageService,
    private readonly configService: ConfigService
  ) {
    this.keyPrefix =
      this.configService
        .get<string>('S3_KEY_PREFIX', 'items')
        .replace(/^\/+|\/+$/g, '') || 'items';
  }

  /**
   * Validates a raw uploaded S3 object with Sharp, strips all EXIF/GPS/ICC metadata,
   * preserves its original format as a single S3 object, and deletes the raw upload.
   * If the key is already processed, verifies its existence and returns its URL.
   */
  async processOrVerifyItemImage(
    sellerId: string,
    fileKey: string
  ): Promise<ProcessedImageResult> {
    const expectedPrefix = `${this.keyPrefix}/${sellerId}/`;
    if (!fileKey.startsWith(expectedPrefix)) {
      throw new BadRequestException(
        'Image key does not belong to the authenticated seller or configured prefix'
      );
    }

    const bucket = StorageBucket.ITEM_IMAGES;

    // Already processed key (e.g., retained during item update)
    if (!fileKey.includes('/raw/')) {
      const meta = await this.storageService.verifyObjectExists(bucket, fileKey);
      if (!meta.contentType.startsWith('image/')) {
        throw new BadRequestException('Stored object is not a valid image');
      }
      return {
        fileKey,
        imageUrl: this.storageService.getPublicUrl(bucket, fileKey),
        thumbnailUrl: null,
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
      metadata = await sharp(rawBuffer, {
        limitInputPixels: MAX_PIXEL_DIMENSION * MAX_PIXEL_DIMENSION,
      }).metadata();
    } catch {
      await this.storageService.deleteObject(bucket, fileKey);
      throw new BadRequestException('Uploaded file is not a valid or supported image');
    }

    const spec = metadata.format ? FORMAT_SPECS[metadata.format] : undefined;
    if (!spec) {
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

    const sharpOptions = metadata.format === 'gif' ? { animated: true } : undefined;

    // Auto-orient from EXIF before stripping all metadata, then re-encode in original format
    const mainPipeline = sharp(rawBuffer, sharpOptions)
      .rotate()
      .resize({
        width: 1920,
        height: 1920,
        fit: 'inside',
        withoutEnlargement: true,
      });

    const processedBuffer = await spec.encode(mainPipeline).toBuffer();

    // Derive final key: {prefix}/{sellerId}/raw/{uuid}.{ext} -> {prefix}/{sellerId}/{uuid}.{spec.ext}
    const baseKey = fileKey
      .replace('/raw/', '/')
      .replace(/\.(jpg|jpeg|png|webp|gif)$/i, '');
    const finalKey = `${baseKey}.${spec.ext}`;

    await this.storageService.putObjectBuffer({
      bucket,
      fileKey: finalKey,
      body: processedBuffer,
      contentType: spec.contentType,
    });

    // Clean up raw upload
    await this.storageService.deleteObject(bucket, fileKey);
    this.logger.log(`Processed S3 image ${fileKey} -> ${finalKey}`);

    return {
      fileKey: finalKey,
      imageUrl: this.storageService.getPublicUrl(bucket, finalKey),
      thumbnailUrl: null,
    };
  }

  async deleteItemImages(
    images: Array<{ fileKey?: string | null }>
  ): Promise<void> {
    const bucket = StorageBucket.ITEM_IMAGES;
    const deletions = images
      .filter((img): img is { fileKey: string } => Boolean(img.fileKey))
      .map((img) => this.storageService.deleteObject(bucket, img.fileKey));
    await Promise.all(deletions);
  }
}
