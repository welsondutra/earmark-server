export interface DueEpisode {
  id: string;
  podcastSlug: string;
  podcastName: string;
  number: number;
  title: string;
  episodeDate: string;
}

export interface PublishStore {
  /** Ready episodes whose release time has come and that already have a cover, oldest first. */
  listDue(now: Date): Promise<DueEpisode[]>;
  markPublished(episodeId: string): Promise<void>;
}

export const PUBLISH_STORE = Symbol('PUBLISH_STORE');
