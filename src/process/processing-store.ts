import type { AudioFormat } from '../catalog/episode-audio.entity.js';

export interface DraftEpisode {
  id: string;
  sourceDir: string;
  sourceAudioFile: string;
}

export interface AudioRendition {
  format: AudioFormat;
  bitrateKbps: number;
  storageKey: string;
  sizeBytes: number;
}

/** What encoding and storing an episode needs from persistence. */
export interface ProcessingStore {
  listDrafts(): Promise<DraftEpisode[]>;
  /** Stores the rendition and returns the storage key it replaced, if any. */
  replaceAudio(episodeId: string, audio: AudioRendition): Promise<string | null>;
  markReady(episodeId: string, publishAt: Date): Promise<void>;
}

export const PROCESSING_STORE = Symbol('PROCESSING_STORE');
