import { Inject, Injectable, Logger } from '@nestjs/common';
import { OBJECT_STORAGE, type ObjectStorage, randomKey } from '../storage/object-storage.js';
import { THEMES, coverSvg, renderCover } from './cover-art.js';
import { COVER_STORE, type CoverStore } from './cover-store.js';

export interface CoverSummary {
  podcasts: number;
  episodes: number;
  failed: string[];
}

const FALLBACK_THEME = THEMES.tech!;

@Injectable()
export class CoverService {
  private readonly logger = new Logger(CoverService.name);

  constructor(
    @Inject(COVER_STORE) private readonly store: CoverStore,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
  ) {}

  /** Renders every cover that is missing. A failure is reported and the rest still run. */
  async ensureCovers(): Promise<CoverSummary> {
    const summary: CoverSummary = { podcasts: 0, episodes: 0, failed: [] };

    for (const podcast of await this.store.listPodcastsWithoutCover()) {
      await this.attempt(`podcast ${podcast.slug}`, summary, async () => {
        const key = await this.render(coverSvg(THEMES[podcast.slug] ?? FALLBACK_THEME, { podcastName: podcast.name }));
        await this.store.setPodcastCover(podcast.id, key);
        summary.podcasts += 1;
      });
    }

    for (const episode of await this.store.listEpisodesWithoutCover()) {
      await this.attempt(`episode ${episode.id}`, summary, async () => {
        const theme = THEMES[episode.podcastSlug] ?? FALLBACK_THEME;
        const key = await this.render(
          coverSvg(theme, {
            podcastName: episode.podcastName,
            episode: { number: episode.number, date: episode.date, title: episode.title },
          }),
        );
        await this.store.setEpisodeCover(episode.id, key);
        summary.episodes += 1;
      });
    }
    return summary;
  }

  private async render(svg: string): Promise<string> {
    const key = randomKey('covers', 'png');
    await this.storage.put(key, await renderCover(svg), 'image/png');
    return key;
  }

  private async attempt(label: string, summary: CoverSummary, work: () => Promise<void>): Promise<void> {
    try {
      await work();
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.error(`cover for ${label} failed: ${reason}`);
      summary.failed.push(`${label}: ${reason}`);
    }
  }
}
