import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CatalogModule } from './catalog/catalog.module.js';
import { validateEnv } from './config/env.validation.js';
import { CoversModule } from './covers/covers.module.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthController } from './health/health.controller.js';
import { IngestModule } from './ingest/ingest.module.js';
import { ProcessModule } from './process/process.module.js';
import { PipelineModule } from './pipeline/pipeline.module.js';
import { PublishModule } from './publish/publish.module.js';
import { PushModule } from './push/push.module.js';
import { StorageModule } from './storage/storage.module.js';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }), DatabaseModule, StorageModule, IngestModule, ProcessModule, CatalogModule, CoversModule, PushModule, PublishModule, PipelineModule],
  controllers: [HealthController],
})
export class AppModule {}
