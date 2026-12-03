import { Module } from '@nestjs/common';
import { PipelineModule } from '../pipeline/pipeline.module.js';
import { AdminController } from './admin.controller.js';
import { AdminGuard } from './admin.guard.js';
import { STATUS_STORE } from './status.store.js';
import { TypeOrmStatusStore } from './typeorm-status-store.js';

@Module({
  imports: [PipelineModule],
  controllers: [AdminController],
  providers: [AdminGuard, { provide: STATUS_STORE, useClass: TypeOrmStatusStore }],
})
export class AdminModule {}
