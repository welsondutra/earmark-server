import { writeFile } from 'node:fs/promises';
import type { ObjectStorage } from '../storage/object-storage.js';
import type { AudioRendition, DraftEpisode, ProcessingStore } from './processing-store.js';
import { ProcessService } from './process.service.js';

class FakeStore implements ProcessingStore {
  ready = new Map<string, Date>();
  audio = new Map<string, AudioRendition>();
  constructor(private readonly drafts: DraftEpisode[]) {}
  async listDrafts() {
    return this.drafts;
  }
  async replaceAudio(episodeId: string, audio: AudioRendition) {
    const previous = this.audio.get(episodeId)?.storageKey ?? null;
    this.audio.set(episodeId, audio);
    return previous;
  }
  async markReady(episodeId: string, publishAt: Date) {
    this.ready.set(episodeId, publishAt);
  }
}

class FakeStorage implements ObjectStorage {
  files = new Map<string, Buffer>();
  async put(key: string, body: Buffer) {
    this.files.set(key, body);
  }
  async remove(key: string) {
    this.files.delete(key);
  }
  publicUrl(key: string) {
    return `https://x/${key}`;
  }
  async usedBytes() {
    return 0;
  }
}

const draft = (id: string): DraftEpisode => ({ id, sourceDir: '/out/2026-11-23', sourceAudioFile: 'episode.mp3' });
const encoder = async (_input: string, output: string) => writeFile(output, 'ogg-bytes');
// 02:30 in Sao Paulo
const night = () => new Date('2026-11-23T05:30:00Z');

describe('ProcessService', () => {
  it('encodes, stores and schedules a draft', async () => {
    const store = new FakeStore([draft('e1')]);
    const storage = new FakeStorage();
    const summary = await new ProcessService(store, storage, encoder, night).processDrafts();

    expect(summary).toEqual({ ready: ['e1'], failed: [] });
    const audio = store.audio.get('e1')!;
    expect(audio).toMatchObject({ format: 'opus-ogg', bitrateKbps: 24, sizeBytes: 9 });
    expect(audio.storageKey).toMatch(/^audio\/[0-9a-f]{32}\.ogg$/);
    expect(storage.files.get(audio.storageKey)?.toString()).toBe('ogg-bytes');
    expect(store.ready.get('e1')?.toISOString()).toBe('2026-11-23T12:05:00.000Z');
  });

  it('removes the previous file after replacing the audio', async () => {
    const store = new FakeStore([draft('e1')]);
    const storage = new FakeStorage();
    const service = new ProcessService(store, storage, encoder, night);
    await service.processDrafts();
    const first = store.audio.get('e1')!.storageKey;
    await service.processDrafts();
    expect(storage.files.has(first)).toBe(false);
    expect(storage.files.size).toBe(1);
  });

  it('reports a failing episode and keeps going', async () => {
    const store = new FakeStore([draft('bad'), draft('good')]);
    let calls = 0;
    const flaky = async (input: string, output: string) => {
      calls += 1;
      if (calls === 1) throw new Error('ffmpeg exited with 1');
      return encoder(input, output);
    };
    const summary = await new ProcessService(store, new FakeStorage(), flaky, night).processDrafts();
    expect(summary.failed).toEqual([{ episodeId: 'bad', reason: 'ffmpeg exited with 1' }]);
    expect(summary.ready).toEqual(['good']);
    expect(store.ready.has('bad')).toBe(false);
  });
});
