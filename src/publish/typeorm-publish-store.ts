import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, IsNull, LessThanOrEqual, Not } from 'typeorm';
import { Episode } from '../catalog/episode.entity.js';
import { Podcast } from '../catalog/podcast.entity.js';
import type { DueEpisode, PublishStore } from './publish-store.js';

@Injectable()
export class TypeOrmPublishStore implements PublishStore {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async listDue(now: Date): Promise<DueEpisode[]> {
    const episodes = await this.dataSource.getRepository(Episode).find({
      where: { status: 'ready', publishAt: LessThanOrEqual(now), coverKey: Not(IsNull()) },
      order: { episodeDate: 'ASC' },
    });
    if (episodes.length === 0) return [];
    const podcasts = new Map((await this.dataSource.getRepository(Podcast).find()).map((podcast) => [podcast.id, podcast]));
    return episodes.map((episode) => ({
      id: episode.id,
      podcastSlug: podcasts.get(episode.podcastId)?.slug ?? '',
      podcastName: podcasts.get(episode.podcastId)?.name ?? '',
      number: episode.number,
      title: episode.title,
      episodeDate: episode.episodeDate,
    }));
  }

  async markPublished(episodeId: string): Promise<void> {
    await this.dataSource.getRepository(Episode).update(episodeId, { status: 'published' });
  }
}
