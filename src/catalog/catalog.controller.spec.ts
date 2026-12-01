import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { OBJECT_STORAGE } from '../storage/object-storage.js';
import type { CatalogSnapshot } from './catalog-builder.js';
import { CatalogController } from './catalog.controller.js';
import { CATALOG_READER } from './catalog.reader.js';

const TOKEN = 't'.repeat(32);

const snapshot: CatalogSnapshot = {
  podcasts: [{ slug: 'tech', name: 'Daily Diff', description: '', language: 'pt-BR', coverKey: null, sortOrder: 0 }],
  episodes: [
    {
      id: 'e1',
      podcastSlug: 'tech',
      number: 1,
      title: 'Title',
      episodeDate: '2026-11-23',
      synopsis: 'Summary',
      durationSec: 600,
      tags: ['ia'],
      coverKey: null,
      status: 'published',
      audio: [{ format: 'opus-ogg', bitrateKbps: 24, storageKey: 'audio/a.ogg', sizeBytes: 10 }],
      topics: [],
    },
  ],
};

describe('CatalogController', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [CatalogController],
      providers: [
        { provide: CATALOG_READER, useValue: { snapshot: async () => snapshot } },
        { provide: OBJECT_STORAGE, useValue: { publicUrl: (key: string) => `https://pc.example.ts.net/media/${key}` } },
        { provide: ConfigService, useValue: { get: () => TOKEN } },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves the index under the secret path', async () => {
    const response = await request(app.getHttpServer()).get(`/catalog/${TOKEN}/index.json`).expect(200);
    expect(response.body.podcasts[0]).toMatchObject({ slug: 'tech', episodeCount: 1, months: ['2026-11'] });
    expect(response.headers['cache-control']).toBe('no-cache');
  });

  it('serves one month of a show', async () => {
    const response = await request(app.getHttpServer()).get(`/catalog/${TOKEN}/tech/2026-11.json`).expect(200);
    expect(response.body.episodes[0]).toMatchObject({
      title: 'Title',
      available: true,
      audio: [{ url: 'https://pc.example.ts.net/media/audio/a.ogg' }],
    });
  });

  it('answers 404 for a wrong token', async () => {
    await request(app.getHttpServer()).get(`/catalog/${'x'.repeat(32)}/index.json`).expect(404);
    await request(app.getHttpServer()).get('/catalog/short/index.json').expect(404);
  });

  it('answers 404 for a malformed month or show', async () => {
    await request(app.getHttpServer()).get(`/catalog/${TOKEN}/tech/november.json`).expect(404);
    await request(app.getHttpServer()).get(`/catalog/${TOKEN}/Tech!/2026-11.json`).expect(404);
  });
});
