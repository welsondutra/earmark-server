import { Controller, Get, Inject, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { PipelineService, type PipelineSummary } from '../pipeline/pipeline.service.js';
import { OBJECT_STORAGE, type ObjectStorage } from '../storage/object-storage.js';
import { AdminGuard } from './admin.guard.js';
import { STATUS_STORE, type StatusStore } from './status.store.js';

export interface AdminStatus {
  episodes: Record<string, number>;
  storageBytes: number;
}

@Controller('admin')
@UseGuards(AdminGuard)
@Throttle({ default: { limit: 20, ttl: 60_000 } })
export class AdminController {
  constructor(
    @Inject(STATUS_STORE) private readonly status: StatusStore,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
    private readonly pipeline: PipelineService,
  ) {}

  @Get('status')
  async overview(): Promise<AdminStatus> {
    return { episodes: await this.status.countByStatus(), storageBytes: await this.storage.usedBytes() };
  }

  /** Runs one full pass now instead of waiting for the timer. */
  @Post('pipeline/run')
  run(): Promise<PipelineSummary> {
    return this.pipeline.run();
  }
}
