import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LocalDiskStorage } from './local-disk-storage.js';

describe('LocalDiskStorage', () => {
  let dir: string;
  let storage: LocalDiskStorage;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'earmark-store-'));
    storage = new LocalDiskStorage(dir, 'https://pc.example.ts.net');
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('writes a file under its key and reads it back', async () => {
    await storage.put('audio/abc.ogg', Buffer.from('opus'));
    expect(await readFile(join(dir, 'audio/abc.ogg'), 'utf8')).toBe('opus');
    expect(await storage.exists('audio/abc.ogg')).toBe(true);
  });

  it('leaves no temporary file behind', async () => {
    await storage.put('audio/abc.ogg', Buffer.from('opus'));
    expect(await storage.exists('audio/abc.ogg.part')).toBe(false);
  });

  it('builds the public URL under /media', () => {
    expect(storage.publicUrl('audio/abc.ogg')).toBe('https://pc.example.ts.net/media/audio/abc.ogg');
  });

  it('refuses keys that could escape the folder', async () => {
    await expect(storage.put('../evil.ogg', Buffer.from('x'))).rejects.toThrow('unsafe');
    await expect(storage.put('audio/../../evil.ogg', Buffer.from('x'))).rejects.toThrow('unsafe');
    expect(() => storage.pathFor('/etc/passwd')).toThrow('unsafe');
  });

  it('removes files and ignores missing ones', async () => {
    await storage.put('covers/a.png', Buffer.from('x'));
    await storage.remove('covers/a.png');
    await storage.remove('covers/a.png');
    expect(await storage.exists('covers/a.png')).toBe(false);
  });

  it('adds up the bytes of everything stored, or of one folder', async () => {
    await storage.put('audio/a.ogg', Buffer.alloc(100));
    await storage.put('audio/b.ogg', Buffer.alloc(50));
    await storage.put('covers/c.png', Buffer.alloc(10));
    expect(await storage.usedBytes()).toBe(160);
    expect(await storage.usedBytes('audio')).toBe(150);
    expect(await new LocalDiskStorage(join(dir, 'missing'), 'https://x.example.com').usedBytes()).toBe(0);
  });
});
