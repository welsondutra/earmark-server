import { Module } from '@nestjs/common';
import { CoverService } from './cover.service.js';
import { COVER_STORE } from './cover-store.js';
import { TypeOrmCoverStore } from './typeorm-cover-store.js';

@Module({
  providers: [CoverService, { provide: COVER_STORE, useClass: TypeOrmCoverStore }],
  exports: [CoverService],
})
export class CoversModule {}
