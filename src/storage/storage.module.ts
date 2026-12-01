import { S3Client } from '@aws-sdk/client-s3';
import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.validation.js';
import { LocalDiskStorage } from './local-disk-storage.js';
import { MediaController } from './media.controller.js';
import { OBJECT_STORAGE, type ObjectStorage, S3ObjectStorage } from './object-storage.js';

/** Stands in when no storage is configured, so the server still boots and says what is missing on first use. */
const unconfigured: ObjectStorage = {
  put: async () => {
    throw new Error('storage is not configured: set STORAGE_DIR and PUBLIC_BASE_URL');
  },
  publicUrl: () => {
    throw new Error('storage is not configured: set STORAGE_DIR and PUBLIC_BASE_URL');
  },
  remove: async () => undefined,
  usedBytes: async () => 0,
};

@Global()
@Module({
  controllers: [MediaController],
  providers: [
    {
      provide: OBJECT_STORAGE,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): ObjectStorage => {
        const storage = config.get('STORAGE', { infer: true });
        if (!storage) return unconfigured;
        if (storage.driver === 'local') return new LocalDiskStorage(storage.dir, storage.publicBaseUrl);
        const client = new S3Client({
          endpoint: storage.endpoint,
          region: storage.region,
          credentials: { accessKeyId: storage.accessKeyId, secretAccessKey: storage.secretAccessKey },
          forcePathStyle: true,
        });
        return new S3ObjectStorage(client, storage);
      },
    },
  ],
  exports: [OBJECT_STORAGE],
})
export class StorageModule {}
