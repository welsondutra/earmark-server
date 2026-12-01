import { timingSafeEqual } from 'node:crypto';
import { Controller, Get, Header, Inject, NotFoundException, Param } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.validation.js';
import { OBJECT_STORAGE, type ObjectStorage } from '../storage/object-storage.js';
import { type CatalogIndex, type CatalogMonth, buildIndex, buildMonth } from './catalog-builder.js';
import { CATALOG_READER, type CatalogReader } from './catalog.reader.js';

const SLUG = /^[a-z][a-z0-9-]{0,39}$/;
const MONTH_FILE = /^(\d{4}-\d{2})\.json$/;

@Controller('catalog')
export class CatalogController {
  private readonly token: Buffer;

  constructor(
    @Inject(CATALOG_READER) private readonly reader: CatalogReader,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
    config: ConfigService<Env, true>,
  ) {
    this.token = Buffer.from(config.get('CATALOG_TOKEN', { infer: true }));
  }

  /** A wrong token answers 404, the same as a missing page, so the route does not reveal itself. */
  private assertToken(candidate: string): void {
    const given = Buffer.from(candidate);
    if (given.length !== this.token.length || !timingSafeEqual(given, this.token)) throw new NotFoundException();
  }

  @Get(':token/index.json')
  @Header('Cache-Control', 'no-cache')
  async index(@Param('token') token: string): Promise<CatalogIndex> {
    this.assertToken(token);
    return buildIndex(await this.reader.snapshot(), (key) => this.storage.publicUrl(key), new Date());
  }

  @Get(':token/:podcast/:file')
  @Header('Cache-Control', 'no-cache')
  async month(
    @Param('token') token: string,
    @Param('podcast') podcast: string,
    @Param('file') file: string,
  ): Promise<CatalogMonth> {
    this.assertToken(token);
    const month = MONTH_FILE.exec(file)?.[1];
    if (!month || !SLUG.test(podcast)) throw new NotFoundException();
    return buildMonth(await this.reader.snapshot(), podcast, month, (key) => this.storage.publicUrl(key));
  }
}
