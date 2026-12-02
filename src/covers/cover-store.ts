export interface PodcastWithoutCover {
  id: string;
  slug: string;
  name: string;
}

export interface EpisodeWithoutCover {
  id: string;
  podcastSlug: string;
  podcastName: string;
  number: number;
  date: string;
  title: string;
}

export interface CoverStore {
  listPodcastsWithoutCover(): Promise<PodcastWithoutCover[]>;
  /** Only episodes that are ready or published need a cover. */
  listEpisodesWithoutCover(): Promise<EpisodeWithoutCover[]>;
  setPodcastCover(id: string, key: string): Promise<void>;
  setEpisodeCover(id: string, key: string): Promise<void>;
}

export const COVER_STORE = Symbol('COVER_STORE');
