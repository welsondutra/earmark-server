import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { OPUS_BITRATE_KBPS } from '../audio/opus-encoder.js';
import { publishTime } from '../publish/publish-time.js';
import { OBJECT_STORAGE, type ObjectStorage, randomKey } from '../storage/object-storage.js';
import { PROCESSING_STORE, type DraftEpisode, type ProcessingStore } from './processing-store.js';

export type Encoder = (input: string, output: string) => Promise<void>;
export const AUDIO_ENCODER = Symbol('AUDIO_ENCODER');
export const CLOCK = Symbol('CLOCK');

export interface ProcessSummary {
  ready: string[];
  failed: { episodeId: string; reason: string }[];
}

@Injectable()
export class ProcessService {
  private readonly logger = new Logger(ProcessService.name);

  constructor(
    @Inject(PROCESSING_STORE) private readonly store: ProcessingStore,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
    @Inject(AUDIO_ENCODER) private readonly encode: Encoder,
    @Inject(CLOCK) private readonly now: () => Date,
  ) {}

  /** Encodes every draft. One broken episode is reported and never blocks the others. */
  async processDrafts(): Promise<ProcessSummary> {
    const summary: ProcessSummary = { ready: [], failed: [] };
    for (const draft of await this.store.listDrafts()) {
      try {
        await this.processOne(draft);
        summary.ready.push(draft.id);
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        this.logger.error(`episode ${draft.id} could not be prepared: ${reason}`);
        summary.failed.push({ episodeId: draft.id, reason });
      }
    }
    return summary;
  }

  private async processOne(draft: DraftEpisode): Promise<void> {
    const workDir = await mkdtemp(join(tmpdir(), 'earmark-encode-'));
    try {
      const output = join(workDir, 'episode.ogg');
      await this.encode(join(draft.sourceDir, draft.sourceAudioFile), output);
      const body = await readFile(output);

      const storageKey = randomKey('audio', 'ogg');
      await this.storage.put(storageKey, body, 'audio/ogg');
      const replaced = await this.store.replaceAudio(draft.id, {
        format: 'opus-ogg',
        bitrateKbps: OPUS_BITRATE_KBPS,
        storageKey,
        sizeBytes: body.length,
      });
      // The old file goes only after the new one is recorded, so a failure never leaves the episode without audio.
      if (replaced && replaced !== storageKey) await this.storage.remove(replaced);

      await this.store.markReady(draft.id, publishTime(this.now()));
    } finally {
      await rm(workDir, { recursive: true, force: true });
    }
  }
}
