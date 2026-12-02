import type { ObjectStorage } from '../storage/object-storage.js';
import { CoverService } from './cover.service.js';
import type { CoverStore, EpisodeWithoutCover, PodcastWithoutCover } from './cover-store.js';

class FakeStore implements CoverStore {
  podcastCovers = new Map<string, string>();
  episodeCovers = new Map<string, string>();
  constructor(
    private readonly podcasts: PodcastWithoutCover[],
    private readonly episodes: EpisodeWithoutCover[],
  ) {}
  async listPodcastsWithoutCover() {
    return this.podcasts.filter((p) => !this.podcastCovers.has(p.id));
  }
  async listEpisodesWithoutCover() {
    return this.episodes.filter((e) => !this.episodeCovers.has(e.id));
  }
  async setPodcastCover(id: string, key: string) {
    this.podcastCovers.set(id, key);
  }
  async setEpisodeCover(id: string, key: string) {
    this.episodeCovers.set(id, key);
  }
}

function fakeStorage(files: Map<string, Buffer>, failOn?: string): ObjectStorage {
  return {
    put: async (key: string, body: Buffer) => {
      if (failOn && key.startsWith(failOn)) throw new Error('disk full');
      files.set(key, body);
    },
    remove: async () => undefined,
    publicUrl: (key: string) => key,
    usedBytes: async () => 0,
  };
}

const podcast: PodcastWithoutCover = { id: 'p1', slug: 'tech', name: 'Daily Diff' };
const episode: EpisodeWithoutCover = { id: 'e1', podcastSlug: 'tech', podcastName: 'Daily Diff', number: 3, date: '2026-11-23', title: 'A title' };

describe('CoverService', () => {
  it('renders and stores the missing covers', async () => {
    const files = new Map<string, Buffer>();
    const store = new FakeStore([podcast], [episode]);
    const summary = await new CoverService(store, fakeStorage(files)).ensureCovers();

    expect(summary).toEqual({ podcasts: 1, episodes: 1, failed: [] });
    expect(store.podcastCovers.get('p1')).toMatch(/^covers\/[0-9a-f]{32}\.png$/);
    expect(files.size).toBe(2);
    expect([...files.values()].every((png) => png.subarray(1, 4).toString() === 'PNG')).toBe(true);
  });

  it('does nothing when every cover exists', async () => {
    const files = new Map<string, Buffer>();
    const store = new FakeStore([podcast], [episode]);
    const service = new CoverService(store, fakeStorage(files));
    await service.ensureCovers();
    const second = await service.ensureCovers();
    expect(second).toEqual({ podcasts: 0, episodes: 0, failed: [] });
    expect(files.size).toBe(2);
  });

  it('reports a failure and carries on', async () => {
    const files = new Map<string, Buffer>();
    const store = new FakeStore([podcast], [episode]);
    const summary = await new CoverService(store, fakeStorage(files, 'covers/')).ensureCovers();
    expect(summary.failed).toHaveLength(2);
    expect(summary.failed[0]).toContain('disk full');
    expect(store.podcastCovers.size).toBe(0);
  });
});
