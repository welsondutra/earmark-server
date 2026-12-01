import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import type { CatalogSnapshot } from './catalog-builder.js';
import type { CatalogReader } from './catalog.reader.js';
import { EpisodeAudio } from './episode-audio.entity.js';
import { EpisodeTopic } from './episode-topic.entity.js';
import { Episode } from './episode.entity.js';
import { Podcast } from './podcast.entity.js';

@Injectable()
export class TypeOrmCatalogReader implements CatalogReader {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async snapshot(): Promise<CatalogSnapshot> {
    const podcasts = await this.dataSource.getRepository(Podcast).find();
    const episodes = await this.dataSource.getRepository(Episode).find({ where: { status: In(['published', 'archived']) } });
    const ids = episodes.map((episode) => episode.id);
    const audio = ids.length ? await this.dataSource.getRepository(EpisodeAudio).find({ where: { episodeId: In(ids) } }) : [];
    const topics = ids.length
      ? await this.dataSource.getRepository(EpisodeTopic).find({ where: { episodeId: In(ids) }, order: { position: 'ASC' } })
      : [];
    const slugById = new Map(podcasts.map((podcast) => [podcast.id, podcast.slug]));

    return {
      podcasts: podcasts.map(({ slug, name, description, language, coverKey, sortOrder }) => ({
        slug,
        name,
        description,
        language,
        coverKey,
        sortOrder,
      })),
      episodes: episodes.map((episode) => ({
        id: episode.id,
        podcastSlug: slugById.get(episode.podcastId) ?? '',
        number: episode.number,
        title: episode.title,
        episodeDate: episode.episodeDate,
        synopsis: episode.synopsis,
        durationSec: episode.durationSec,
        tags: episode.tags,
        coverKey: episode.coverKey,
        status: episode.status === 'archived' ? 'archived' : 'published',
        audio: audio
          .filter((item) => item.episodeId === episode.id)
          .map((item) => ({
            format: item.format,
            bitrateKbps: item.bitrateKbps,
            storageKey: item.storageKey,
            sizeBytes: Number(item.sizeBytes),
          })),
        topics: topics
          .filter((topic) => topic.episodeId === episode.id)
          .map((topic) => ({ title: topic.title, sourceUrl: topic.sourceUrl })),
      })),
    };
  }
}
