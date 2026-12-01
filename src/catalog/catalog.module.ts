import { Module } from '@nestjs/common';
import { CatalogController } from './catalog.controller.js';
import { CATALOG_READER } from './catalog.reader.js';
import { TypeOrmCatalogReader } from './typeorm-catalog-reader.js';

@Module({
  controllers: [CatalogController],
  providers: [{ provide: CATALOG_READER, useClass: TypeOrmCatalogReader }],
  exports: [CATALOG_READER],
})
export class CatalogModule {}
