import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { EpisodeAudio } from '../catalog/episode-audio.entity.js';
import { Episode } from '../catalog/episode.entity.js';
import type { AudioRendition, DraftEpisode, ProcessingStore } from './processing-store.js';

@Injectable()
export class TypeOrmProcessingStore implements ProcessingStore {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async listDrafts(): Promise<DraftEpisode[]> {
    const drafts = await this.dataSource.getRepository(Episode).find({ where: { status: 'draft' }, order: { episodeDate: 'ASC' } });
    return drafts.map(({ id, sourceDir, sourceAudioFile }) => ({ id, sourceDir, sourceAudioFile }));
  }

  async replaceAudio(episodeId: string, audio: AudioRendition): Promise<string | null> {
    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(EpisodeAudio);
      const existing = await repository.findOneBy({ episodeId, format: audio.format });
      const values = { bitrateKbps: audio.bitrateKbps, storageKey: audio.storageKey, sizeBytes: String(audio.sizeBytes) };
      if (existing) {
        await repository.update(existing.id, values);
        return existing.storageKey;
      }
      await repository.save(repository.create({ episodeId, format: audio.format, ...values }));
      return null;
    });
  }

  async markReady(episodeId: string, publishAt: Date): Promise<void> {
    await this.dataSource.getRepository(Episode).update(episodeId, { status: 'ready', publishAt });
  }
}
