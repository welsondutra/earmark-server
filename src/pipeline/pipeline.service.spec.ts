import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PipelineService } from './pipeline.service.js';

const SHA = 'c'.repeat(64);

describe('PipelineService', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'earmark-pipeline-'));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  async function episode(date: string, ready = true) {
    const folder = join(dir, date);
    await mkdir(folder);
    await writeFile(
      join(folder, 'meta.json'),
      JSON.stringify({ date, topic: 'tech', title: 'T', synopsis: 'S', duration_sec: 60, audio: { file: 'episode.mp3', sha256: SHA } }),
    );
    await writeFile(join(folder, 'episode.mp3'), 'x');
    if (ready) await writeFile(join(folder, 'READY'), '');
  }

  function build(episodesDir: string | null) {
    const calls: string[] = [];
    const service = new PipelineService(
      { ingest: async () => void calls.push('ingest') } as never,
      { processDrafts: async () => (calls.push('process'), { ready: ['a'], failed: [] }) } as never,
      { ensureCovers: async () => (calls.push('covers'), { podcasts: 1, episodes: 0, failed: [] }) } as never,
      { publishDue: async () => (calls.push('publish'), { published: ['a'], pushFailed: [] }) } as never,
      { get: () => episodesDir } as never,
      () => new Date('2026-11-23T12:10:00Z'),
    );
    return { service, calls };
  }

  it('runs every step in order for each finished episode', async () => {
    await episode('2026-11-22');
    await episode('2026-11-23');
    const { service, calls } = build(dir);
    const summary = await service.run();
    expect(calls).toEqual(['ingest', 'ingest', 'process', 'covers', 'publish']);
    expect(summary.discovered).toBe(2);
    expect(summary.publish.published).toEqual(['a']);
  });

  it('skips episodes that are still being built', async () => {
    await episode('2026-11-23', false);
    const { service, calls } = build(dir);
    expect((await service.run()).discovered).toBe(0);
    expect(calls).toEqual(['process', 'covers', 'publish']);
  });

  it('reports a broken folder without stopping the pass', async () => {
    await mkdir(join(dir, '2026-11-23'));
    await writeFile(join(dir, '2026-11-23', 'meta.json'), '{ broken');
    await writeFile(join(dir, '2026-11-23', 'READY'), '');
    const { service, calls } = build(dir);
    const summary = await service.run();
    expect(summary.ingestProblems).toHaveLength(1);
    expect(calls).toContain('publish');
  });

  it('explains what is missing when the episodes folder is not set', async () => {
    await expect(build(null).service.run()).rejects.toThrow('EPISODES_DIR is not set');
  });
});
