import type { CatalogSnapshot } from './catalog-builder.js';

export interface CatalogReader {
  /** Published and archived episodes with their audio and topics, plus every show. */
  snapshot(): Promise<CatalogSnapshot>;
}

export const CATALOG_READER = Symbol('CATALOG_READER');
