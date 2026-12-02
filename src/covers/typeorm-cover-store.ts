import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In, IsNull } from 'typeorm';
import { Episode } from '../catalog/episode.entity.js';
import { Podcast } from '../catalog/podcast.entity.js';
import type { CoverStore, EpisodeWithoutCover, PodcastWithoutCover } from './cover-store.js';

@Injectable()
export class TypeOrmCoverStore implements CoverStore {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async listPodcastsWithoutCover(): Promise<PodcastWithoutCover[]> {
    const podcasts = await this.dataSource.getRepository(Podcast).find({ where: { coverKey: IsNull() } });
    return podcasts.map(({ id, slug, name }) => ({ id, slug, name }));
  }

  async listEpisodesWithoutCover(): Promise<EpisodeWithoutCover[]> {
    const episodes = await this.dataSource
      .getRepository(Episode)
      .find({ where: { coverKey: IsNull(), status: In(['ready', 'published']) }, order: { episodeDate: 'ASC' } });
    if (episodes.length === 0) return [];
    const podcasts = await this.dataSource.getRepository(Podcast).find();
    const byId = new Map(podcasts.map((podcast) => [podcast.id, podcast]));
    return episodes.map((episode) => ({
      id: episode.id,
      podcastSlug: byId.get(episode.podcastId)?.slug ?? '',
      podcastName: byId.get(episode.podcastId)?.name ?? '',
      number: episode.number,
      date: episode.episodeDate,
      title: episode.title,
    }));
  }

  async setPodcastCover(id: string, key: string): Promise<void> {
    await this.dataSource.getRepository(Podcast).update(id, { coverKey: key });
  }

  async setEpisodeCover(id: string, key: string): Promise<void> {
    await this.dataSource.getRepository(Episode).update(id, { coverKey: key });
  }
}
