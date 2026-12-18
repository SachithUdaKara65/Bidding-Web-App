export const STORAGE_SERVICE = Symbol('STORAGE_SERVICE');

export interface GenerateSignedUrlParams {
  bucket: string;
  fileKey: string;
  fileType?: string;
  fileSize?: number;
  expiresInSeconds?: number;
}

export interface VerifiedObjectMetadata {
  contentType: string;
  contentLength: number;
}

export interface PutObjectBufferParams {
  bucket: string;
  fileKey: string;
  body: Buffer;
  contentType: string;
  cacheControl?: string;
}

export interface IStorageService {
  resolveBucket(logicalBucket?: string): string;
  generateUploadUrl(params: GenerateSignedUrlParams): Promise<string>;
  generateDownloadUrl(params: GenerateSignedUrlParams): Promise<string>;
  verifyObjectExists(bucket: string, fileKey: string): Promise<VerifiedObjectMetadata>;
  getObjectBuffer(bucket: string, fileKey: string): Promise<Buffer>;
  putObjectBuffer(params: PutObjectBufferParams): Promise<void>;
  deleteObject(bucket: string, fileKey: string): Promise<void>;
  getPublicUrl(bucket: string, fileKey: string): string;
}
