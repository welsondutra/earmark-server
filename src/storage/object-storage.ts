import { randomBytes } from 'node:crypto';
import { type S3Client, DeleteObjectCommand, ListObjectsV2Command, PutObjectCommand } from '@aws-sdk/client-s3';
import type { S3StorageEnv } from '../config/env.validation.js';

export interface ObjectStorage {
  put(key: string, body: Buffer, contentType: string, cacheControl?: string): Promise<void>;
  publicUrl(key: string): string;
  remove(key: string): Promise<void>;
  /** Total bytes stored under a prefix, used to warn before the free quota is full. */
  usedBytes(prefix?: string): Promise<number>;
}

export const OBJECT_STORAGE = Symbol('OBJECT_STORAGE');

type Sender = Pick<S3Client, 'send'>;

/** Keys carry 128 random bits, so a URL cannot be guessed from an episode date or title. */
export function randomKey(folder: string, extension: string): string {
  if (!/^[a-z0-9-]+$/.test(folder)) throw new Error('folder must be a lowercase slug');
  if (!/^[a-z0-9]+$/.test(extension)) throw new Error('extension must be alphanumeric');
  return `${folder}/${randomBytes(16).toString('hex')}.${extension}`;
}

export class S3ObjectStorage implements ObjectStorage {
  constructor(
    private readonly client: Sender,
    private readonly config: Pick<S3StorageEnv, 'bucket' | 'publicBaseUrl'>,
  ) {}

  async put(key: string, body: Buffer, contentType: string, cacheControl = 'public, max-age=31536000, immutable'): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.config.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: cacheControl,
      }),
    );
  }

  async remove(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.config.bucket, Key: key }));
  }

  publicUrl(key: string): string {
    return `${this.config.publicBaseUrl}/${key.split('/').map(encodeURIComponent).join('/')}`;
  }

  async usedBytes(prefix = ''): Promise<number> {
    let total = 0;
    let token: string | undefined;
    do {
      const page = await this.client.send(
        new ListObjectsV2Command({ Bucket: this.config.bucket, Prefix: prefix, ContinuationToken: token }),
      );
      total += (page.Contents ?? []).reduce((sum, object) => sum + (object.Size ?? 0), 0);
      token = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (token);
    return total;
  }
}
