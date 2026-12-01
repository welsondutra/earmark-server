import { type CatalogSnapshot, buildIndex, buildMonth } from './catalog-builder.js';

const urlFor = (key: string) => `https://pc.example.ts.net/media/${key}`;

function episode(overrides: Partial<CatalogSnapshot['episodes'][number]> = {}): CatalogSnapshot['episodes'][number] {
  return {
    id: 'e1',
    podcastSlug: 'tech',
    number: 1,
    title: 'Title',
    episodeDate: '2026-11-23',
    synopsis: 'Summary',
    durationSec: 600,
    tags: ['ia'],
    coverKey: 'covers/c.png',
    status: 'published',
    audio: [{ format: 'opus-ogg', bitrateKbps: 24, storageKey: 'audio/a.ogg', sizeBytes: 100 }],
    topics: [{ title: 'Story', sourceUrl: null }],
    ...overrides,
  };
}

const snapshot: CatalogSnapshot = {
  podcasts: [
    { slug: 'rest', name: 'Loose Ends', description: '', language: 'pt-BR', coverKey: null, sortOrder: 1 },
    { slug: 'tech', name: 'Daily Diff', description: 'Tech', language: 'pt-BR', coverKey: 'covers/t.png', sortOrder: 0 },
  ],
  episodes: [
    episode(),
    episode({ id: 'e2', number: 2, episodeDate: '2026-12-01', tags: ['seguranca', 'ia'] }),
    episode({ id: 'e0', episodeDate: '2026-11-02', status: 'archived' }),
  ],
};

describe('buildIndex', () => {
  const index = buildIndex(snapshot, urlFor, new Date('2026-12-01T12:00:00Z'));

  it('orders shows and counts their episodes', () => {
    expect(index.podcasts.map((p) => p.slug)).toEqual(['tech', 'rest']);
    expect(index.podcasts[0]?.episodeCount).toBe(3);
    expect(index.podcasts[1]?.episodeCount).toBe(0);
  });

  it('lists months newest first and tags without duplicates', () => {
    expect(index.podcasts[0]?.months).toEqual(['2026-12', '2026-11']);
    expect(index.podcasts[0]?.tags).toEqual(['ia', 'seguranca']);
  });

  it('turns cover keys into URLs and keeps a missing cover null', () => {
    expect(index.podcasts[0]?.coverUrl).toBe('https://pc.example.ts.net/media/covers/t.png');
    expect(index.podcasts[1]?.coverUrl).toBeNull();
    expect(index.generatedAt).toBe('2026-12-01T12:00:00.000Z');
  });
});

describe('buildMonth', () => {
  it('returns one show and month, newest first, with audio URLs', () => {
    const month = buildMonth(snapshot, 'tech', '2026-11', urlFor);
    expect(month.episodes.map((e) => e.id)).toEqual(['e1', 'e0']);
    expect(month.episodes[0]).toMatchObject({
      title: 'Title',
      date: '2026-11-23',
      available: true,
      coverUrl: 'https://pc.example.ts.net/media/covers/c.png',
    });
    expect(month.episodes[0]?.audio[0]?.url).toBe('https://pc.example.ts.net/media/audio/a.ogg');
  });

  it('keeps an archived episode listed but not playable', () => {
    const archived = buildMonth(snapshot, 'tech', '2026-11', urlFor).episodes[1];
    expect(archived).toMatchObject({ id: 'e0', available: false, audio: [] });
  });

  it('returns an empty list for a month without episodes', () => {
    expect(buildMonth(snapshot, 'tech', '2025-01', urlFor).episodes).toEqual([]);
  });
});
