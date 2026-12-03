import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { PipelineService } from '../pipeline/pipeline.service.js';
import { OBJECT_STORAGE } from '../storage/object-storage.js';
import { AdminController } from './admin.controller.js';
import { AdminGuard } from './admin.guard.js';
import { STATUS_STORE } from './status.store.js';

const TOKEN = 'k'.repeat(40);

describe('AdminController', () => {
  let app: INestApplication;
  const run = vi.fn(async () => ({ discovered: 1 }));

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 1000 }])],
      controllers: [AdminController],
      providers: [
        AdminGuard,
        { provide: ConfigService, useValue: { get: () => TOKEN } },
        { provide: STATUS_STORE, useValue: { countByStatus: async () => ({ published: 3, draft: 1 }) } },
        { provide: OBJECT_STORAGE, useValue: { usedBytes: async () => 1234 } },
        { provide: PipelineService, useValue: { run } },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects a request without a token', async () => {
    await request(app.getHttpServer()).get('/admin/status').expect(401);
    expect(run).not.toHaveBeenCalled();
  });

  it('rejects a wrong or malformed token', async () => {
    await request(app.getHttpServer()).get('/admin/status').set('Authorization', 'Bearer nope').expect(401);
    await request(app.getHttpServer()).get('/admin/status').set('Authorization', TOKEN).expect(401);
    await request(app.getHttpServer()).post('/admin/pipeline/run').set('Authorization', `Bearer ${'x'.repeat(40)}`).expect(401);
  });

  it('reports episode counts and storage used', async () => {
    const response = await request(app.getHttpServer()).get('/admin/status').set('Authorization', `Bearer ${TOKEN}`).expect(200);
    expect(response.body).toEqual({ episodes: { published: 3, draft: 1 }, storageBytes: 1234 });
  });

  it('runs a pass on demand', async () => {
    const response = await request(app.getHttpServer()).post('/admin/pipeline/run').set('Authorization', `Bearer ${TOKEN}`).expect(201);
    expect(response.body).toEqual({ discovered: 1 });
    expect(run).toHaveBeenCalledTimes(1);
  });
});
