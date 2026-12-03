import { Module } from '@nestjs/common';
import { CoversModule } from '../covers/covers.module.js';
import { IngestModule } from '../ingest/ingest.module.js';
import { ProcessModule } from '../process/process.module.js';
import { PublishModule } from '../publish/publish.module.js';
import { PIPELINE_CLOCK, PipelineService } from './pipeline.service.js';

@Module({
  imports: [IngestModule, ProcessModule, CoversModule, PublishModule],
  providers: [PipelineService, { provide: PIPELINE_CLOCK, useValue: () => new Date() }],
  exports: [PipelineService],
})
export class PipelineModule {}
