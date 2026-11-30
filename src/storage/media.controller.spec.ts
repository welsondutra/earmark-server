import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { LocalDiskStorage } from './local-disk-storage.js';
import { MediaController } from './media.controller.js';
import { OBJECT_STORAGE } from './object-storage.js';

const NAME = 'a'.repeat(32);

describe('MediaController', () => {
  let dir: string;
  let app: INestApplication;

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'earmark-media-'));
    const storage = new LocalDiskStorage(dir, 'https://pc.example.ts.net');
    await storage.put(`audio/${NAME}.ogg`, Buffer.from('0123456789'));
    const module = await Test.createTestingModule({
      controllers: [MediaController],
      providers: [{ provide: OBJECT_STORAGE, useValue: storage }],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await rm(dir, { recursive: true, force: true });
  });

  it('serves a stored file with the right type and range support', async () => {
    const response = await request(app.getHttpServer()).get(`/media/audio/${NAME}.ogg`).expect(200);
    expect(response.headers['content-type']).toContain('audio/ogg');
    expect(response.headers['accept-ranges']).toBe('bytes');
    expect(response.headers['cache-control']).toContain('immutable');
  });

  it('answers a Range request with 206 so the app can seek', async () => {
    const response = await request(app.getHttpServer())
      .get(`/media/audio/${NAME}.ogg`)
      .set('Range', 'bytes=2-5')
      .expect(206);
    expect(response.headers['content-range']).toBe('bytes 2-5/10');
    expect(response.body.toString()).toBe('2345');
  });

  it('returns 404 for a file that does not exist', async () => {
    await request(app.getHttpServer()).get(`/media/audio/${'b'.repeat(32)}.ogg`).expect(404);
  });

  it('returns 404 for names that are not generated keys', async () => {
    await request(app.getHttpServer()).get('/media/audio/secret.txt').expect(404);
    await request(app.getHttpServer()).get(`/media/other/${NAME}.ogg`).expect(404);
    await request(app.getHttpServer()).get('/media/audio/..%2Fetc%2Fpasswd').expect(404);
  });
});
