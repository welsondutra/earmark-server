export interface SnapshotPodcast {
  slug: string;
  name: string;
  description: string;
  language: string;
  coverKey: string | null;
  sortOrder: number;
}

export interface SnapshotEpisode {
  id: string;
  podcastSlug: string;
  number: number;
  title: string;
  episodeDate: string;
  synopsis: string;
  durationSec: number;
  tags: string[];
  coverKey: string | null;
  /** archived means the local audio was removed, the episode stays listed. */
  status: 'published' | 'archived';
  audio: { format: string; bitrateKbps: number; storageKey: string; sizeBytes: number }[];
  topics: { title: string; sourceUrl: string | null }[];
}

export interface CatalogSnapshot {
  podcasts: SnapshotPodcast[];
  episodes: SnapshotEpisode[];
}

export type UrlFor = (key: string) => string;

export interface CatalogIndex {
  version: 1;
  generatedAt: string;
  podcasts: {
    slug: string;
    name: string;
    description: string;
    language: string;
    coverUrl: string | null;
    episodeCount: number;
    months: string[];
    tags: string[];
  }[];
}

export interface CatalogMonth {
  version: 1;
  podcast: string;
  month: string;
  episodes: {
    id: string;
    number: number;
    title: string;
    date: string;
    synopsis: string;
    durationSec: number;
    tags: string[];
    coverUrl: string | null;
    available: boolean;
    audio: { format: string; bitrateKbps: number; url: string; sizeBytes: number }[];
    topics: { title: string; sourceUrl: string | null }[];
  }[];
}

const monthOf = (date: string) => date.slice(0, 7);

/** Small file the app opens first: shows, how many episodes, which months exist and the tags in use. */
export function buildIndex(snapshot: CatalogSnapshot, urlFor: UrlFor, now: Date): CatalogIndex {
  const podcasts = [...snapshot.podcasts].sort((a, b) => a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug));
  return {
    version: 1,
    generatedAt: now.toISOString(),
    podcasts: podcasts.map((podcast) => {
      const episodes = snapshot.episodes.filter((episode) => episode.podcastSlug === podcast.slug);
      const months = [...new Set(episodes.map((episode) => monthOf(episode.episodeDate)))].sort().reverse();
      const tags = [...new Set(episodes.flatMap((episode) => episode.tags))].sort((a, b) => a.localeCompare(b));
      return {
        slug: podcast.slug,
        name: podcast.name,
        description: podcast.description,
        language: podcast.language,
        coverUrl: podcast.coverKey ? urlFor(podcast.coverKey) : null,
        episodeCount: episodes.length,
        months,
        tags,
      };
    }),
  };
}

/** One month of one show, newest first. Old months never change, so the app can cache them for good. */
export function buildMonth(snapshot: CatalogSnapshot, podcast: string, month: string, urlFor: UrlFor): CatalogMonth {
  const episodes = snapshot.episodes
    .filter((episode) => episode.podcastSlug === podcast && monthOf(episode.episodeDate) === month)
    .sort((a, b) => b.episodeDate.localeCompare(a.episodeDate));
  return {
    version: 1,
    podcast,
    month,
    episodes: episodes.map((episode) => ({
      id: episode.id,
      number: episode.number,
      title: episode.title,
      date: episode.episodeDate,
      synopsis: episode.synopsis,
      durationSec: episode.durationSec,
      tags: episode.tags,
      coverUrl: episode.coverKey ? urlFor(episode.coverKey) : null,
      available: episode.status === 'published' && episode.audio.length > 0,
      audio: episode.status === 'published'
        ? episode.audio.map((audio) => ({
            format: audio.format,
            bitrateKbps: audio.bitrateKbps,
            url: urlFor(audio.storageKey),
            sizeBytes: audio.sizeBytes,
          }))
        : [],
      topics: episode.topics,
    })),
  };
}
