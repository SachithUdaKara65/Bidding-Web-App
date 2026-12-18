import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  GenerateSignedUrlParams,
  IStorageService,
  PutObjectBufferParams,
  VerifiedObjectMetadata,
} from '../../application/ports/storage.port';

@Injectable()
export class S3StorageService implements IStorageService {
  private readonly logger = new Logger(S3StorageService.name);
  private readonly s3Client: S3Client;
  private readonly defaultBucket: string;
  private readonly region: string;
  private readonly cdnBaseUrl: string | undefined;
  private readonly hasCustomEndpoint: boolean;

  constructor(private readonly configService: ConfigService) {
    this.region = this.configService.get<string>('AWS_REGION', 'us-east-1');
    this.defaultBucket = this.configService.get<string>(
      'S3_BUCKET_NAME',
      'bidding-platform-item-images'
    );
    this.cdnBaseUrl = this.configService
      .get<string>('CDN_BASE_URL')
      ?.replace(/\/+$/, '');

    const endpoint = this.configService.get<string>('S3_ENDPOINT');
    this.hasCustomEndpoint = Boolean(endpoint);
    const forcePathStyle =
      this.configService.get<string>('S3_FORCE_PATH_STYLE', 'false') === 'true';
    const accessKeyId = this.configService.get<string>('AWS_ACCESS_KEY_ID');
    const secretAccessKey = this.configService.get<string>('AWS_SECRET_ACCESS_KEY');

    this.s3Client = new S3Client({
      region: this.region,
      ...(endpoint ? { endpoint } : {}),
      forcePathStyle,
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
      ...(accessKeyId && secretAccessKey
        ? { credentials: { accessKeyId, secretAccessKey } }
        : {}),
    });
  }

  resolveBucket(logicalBucket?: string): string {
    if (!logicalBucket || logicalBucket === 'item-images') {
      return this.defaultBucket;
    }
    return logicalBucket;
  }

  async generateUploadUrl(params: GenerateSignedUrlParams): Promise<string> {
    const bucket = this.resolveBucket(params.bucket);
    const expiresIn = params.expiresInSeconds ?? 300; // 5 mins default

    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: params.fileKey,
      ...(params.fileType ? { ContentType: params.fileType } : {}),
      ...(params.fileSize ? { ContentLength: params.fileSize } : {}),
    });

    return getSignedUrl(this.s3Client, command, { expiresIn });
  }

  async generateDownloadUrl(params: GenerateSignedUrlParams): Promise<string> {
    const bucket = this.resolveBucket(params.bucket);
    const expiresIn = params.expiresInSeconds ?? 3600; // 1 hour default

    const command = new GetObjectCommand({
      Bucket: bucket,
      Key: params.fileKey,
    });

    return getSignedUrl(this.s3Client, command, { expiresIn });
  }

  async verifyObjectExists(
    bucket: string,
    fileKey: string
  ): Promise<VerifiedObjectMetadata> {
    const resolvedBucket = this.resolveBucket(bucket);
    try {
      const res = await this.s3Client.send(
        new HeadObjectCommand({
          Bucket: resolvedBucket,
          Key: fileKey,
        })
      );
      return {
        contentType: res.ContentType ?? 'application/octet-stream',
        contentLength: res.ContentLength ?? 0,
      };
    } catch (err: any) {
      this.logger.warn(`S3 HeadObject failed for ${fileKey}: ${err?.message}`);
      throw new BadRequestException(
        `Uploaded image not found in storage: ${fileKey}`
      );
    }
  }

  async getObjectBuffer(bucket: string, fileKey: string): Promise<Buffer> {
    const resolvedBucket = this.resolveBucket(bucket);
    try {
      const res = await this.s3Client.send(
        new GetObjectCommand({
          Bucket: resolvedBucket,
          Key: fileKey,
        })
      );
      if (!res.Body) {
        throw new BadRequestException(`Empty object body for ${fileKey}`);
      }
      const bytes = await res.Body.transformToByteArray();
      return Buffer.from(bytes);
    } catch (err: any) {
      if (err instanceof BadRequestException) throw err;
      this.logger.warn(`S3 GetObject failed for ${fileKey}: ${err?.message}`);
      throw new BadRequestException(`Could not read uploaded image: ${fileKey}`);
    }
  }

  async putObjectBuffer(params: PutObjectBufferParams): Promise<void> {
    const resolvedBucket = this.resolveBucket(params.bucket);
    await this.s3Client.send(
      new PutObjectCommand({
        Bucket: resolvedBucket,
        Key: params.fileKey,
        Body: params.body,
        ContentType: params.contentType,
        ContentLength: params.body.length,
        CacheControl: params.cacheControl ?? 'public, max-age=31536000, immutable',
        ...(!this.hasCustomEndpoint ? { ServerSideEncryption: 'AES256' } : {}),
      })
    );
  }

  async deleteObject(bucket: string, fileKey: string): Promise<void> {
    const resolvedBucket = this.resolveBucket(bucket);
    try {
      await this.s3Client.send(
        new DeleteObjectCommand({
          Bucket: resolvedBucket,
          Key: fileKey,
        })
      );
    } catch (err: any) {
      this.logger.warn(`S3 DeleteObject failed for ${fileKey}: ${err?.message}`);
    }
  }

  getPublicUrl(bucket: string, fileKey: string): string {
    const resolvedBucket = this.resolveBucket(bucket);
    const normalizedKey = fileKey.replace(/^\/+/, '');
    if (this.cdnBaseUrl) {
      return `${this.cdnBaseUrl}/${normalizedKey}`;
    }
    return `https://${resolvedBucket}.s3.${this.region}.amazonaws.com/${normalizedKey}`;
  }
}
