import { DeleteObjectCommand, ListObjectsV2Command, PutObjectCommand } from '@aws-sdk/client-s3';
import { S3ObjectStorage, randomKey } from './object-storage.js';

const config = { bucket: 'earmark-audio', publicBaseUrl: 'https://pub-1.r2.dev' };

describe('randomKey', () => {
  it('builds an unguessable key inside a folder', () => {
    const key = randomKey('audio', 'ogg');
    expect(key).toMatch(/^audio\/[0-9a-f]{32}\.ogg$/);
    expect(randomKey('audio', 'ogg')).not.toBe(key);
  });

  it('rejects unsafe folders and extensions', () => {
    expect(() => randomKey('../x', 'ogg')).toThrow('folder');
    expect(() => randomKey('audio', 'o/g')).toThrow('extension');
  });
});

describe('S3ObjectStorage', () => {
  it('uploads with a long cache lifetime by default', async () => {
    const sent: unknown[] = [];
    const storage = new S3ObjectStorage({ send: async (command: unknown) => void sent.push(command) } as never, config);
    await storage.put('audio/a.ogg', Buffer.from('x'), 'audio/ogg');
    const command = sent[0] as PutObjectCommand;
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect(command.input).toMatchObject({
      Bucket: 'earmark-audio',
      Key: 'audio/a.ogg',
      ContentType: 'audio/ogg',
      CacheControl: 'public, max-age=31536000, immutable',
    });
  });

  it('deletes an object', async () => {
    const sent: unknown[] = [];
    const storage = new S3ObjectStorage({ send: async (command: unknown) => void sent.push(command) } as never, config);
    await storage.remove('audio/a.ogg');
    expect(sent[0]).toBeInstanceOf(DeleteObjectCommand);
    expect((sent[0] as DeleteObjectCommand).input).toMatchObject({ Bucket: 'earmark-audio', Key: 'audio/a.ogg' });
  });

  it('builds public URLs and encodes each path segment', () => {
    const storage = new S3ObjectStorage({ send: async () => ({}) } as never, config);
    expect(storage.publicUrl('audio/a b.ogg')).toBe('https://pub-1.r2.dev/audio/a%20b.ogg');
  });

  it('sums sizes across paginated listings', async () => {
    const pages = [
      { Contents: [{ Size: 100 }, { Size: 50 }], IsTruncated: true, NextContinuationToken: 'next' },
      { Contents: [{ Size: 25 }], IsTruncated: false },
    ];
    const tokens: (string | undefined)[] = [];
    const storage = new S3ObjectStorage(
      {
        send: async (command: ListObjectsV2Command) => {
          tokens.push(command.input.ContinuationToken);
          return pages.shift();
        },
      } as never,
      config,
    );
    expect(await storage.usedBytes()).toBe(175);
    expect(tokens).toEqual([undefined, 'next']);
  });
});
