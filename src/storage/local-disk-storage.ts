import { mkdir, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import type { ObjectStorage } from './object-storage.js';

/** Keys look like audio/<32 hex>.ogg. Anything else never touches the disk. */
const SAFE_KEY = /^[a-z0-9-]+\/[a-z0-9._-]+$/;

export class LocalDiskStorage implements ObjectStorage {
  private readonly root: string;

  constructor(
    dir: string,
    private readonly publicBaseUrl: string,
  ) {
    this.root = resolve(dir);
  }

  /** Absolute path of a key, refusing anything that could leave the storage folder. */
  pathFor(key: string): string {
    if (!SAFE_KEY.test(key) || key.includes('..')) throw new Error(`unsafe storage key: ${key}`);
    const path = resolve(this.root, key);
    if (!path.startsWith(this.root + sep)) throw new Error(`unsafe storage key: ${key}`);
    return path;
  }

  /** Written to a temporary name first so a crash never leaves a half written episode behind. */
  async put(key: string, body: Buffer): Promise<void> {
    const path = this.pathFor(key);
    await mkdir(dirname(path), { recursive: true });
    const temporary = `${path}.part`;
    await writeFile(temporary, body);
    await rename(temporary, path);
  }

  async exists(key: string): Promise<boolean> {
    try {
      return (await stat(this.pathFor(key))).isFile();
    } catch {
      return false;
    }
  }

  async remove(key: string): Promise<void> {
    await rm(this.pathFor(key), { force: true });
  }

  publicUrl(key: string): string {
    this.pathFor(key);
    return `${this.publicBaseUrl}/media/${key}`;
  }

  async usedBytes(prefix = ''): Promise<number> {
    return this.sizeOf(prefix ? this.pathFor(`${prefix.replace(/\/$/, '')}/x`).replace(/\/x$/, '') : this.root);
  }

  private async sizeOf(dir: string): Promise<number> {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return 0;
    }
    let total = 0;
    for (const entry of entries) {
      const path = join(dir, entry.name);
      total += entry.isDirectory() ? await this.sizeOf(path) : (await stat(path)).size;
    }
    return total;
  }
}
