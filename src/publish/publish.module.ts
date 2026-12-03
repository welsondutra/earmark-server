import { Module } from '@nestjs/common';
import { PublishService } from './publish.service.js';
import { PUBLISH_STORE } from './publish-store.js';
import { TypeOrmPublishStore } from './typeorm-publish-store.js';

@Module({
  providers: [PublishService, { provide: PUBLISH_STORE, useClass: TypeOrmPublishStore }],
  exports: [PublishService],
})
export class PublishModule {}
