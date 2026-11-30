import { Controller, Get, Inject, NotFoundException, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { LocalDiskStorage } from './local-disk-storage.js';
import { OBJECT_STORAGE, type ObjectStorage } from './object-storage.js';

const MEDIA_TYPES: Record<string, string> = {
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  png: 'image/png',
  json: 'application/json',
};

/** Keys are 128 random bits, so only a client that was given the URL can ask for a file. */
const FILE_NAME = /^[0-9a-f]{32}\.(ogg|m4a|png)$/;
const FOLDERS = new Set(['audio', 'covers']);

@Controller('media')
export class MediaController {
  constructor(@Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage) {}

  /** sendFile answers HTTP Range requests, which is what lets the app seek and resume. */
  @Get(':folder/:file')
  async serve(@Param('folder') folder: string, @Param('file') file: string, @Res() response: Response): Promise<void> {
    const storage = this.storage;
    if (!(storage instanceof LocalDiskStorage) || !FOLDERS.has(folder) || !FILE_NAME.test(file)) {
      throw new NotFoundException();
    }
    const key = `${folder}/${file}`;
    if (!(await storage.exists(key))) throw new NotFoundException();
    const extension = file.split('.').pop() ?? '';
    await new Promise<void>((resolve, reject) => {
      response.sendFile(
        storage.pathFor(key),
        {
          acceptRanges: true,
          immutable: true,
          maxAge: '365d',
          dotfiles: 'deny',
          headers: { 'Content-Type': MEDIA_TYPES[extension] ?? 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' },
        },
        (error) => (error ? reject(error) : resolve()),
      );
    });
  }
}
