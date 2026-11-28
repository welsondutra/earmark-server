import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { encodeOpus, opusArguments } from './opus-encoder.js';

function hasOpusSupport(): boolean {
  try {
    return execFileSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' }).includes('libopus');
  } catch {
    return false;
  }
}

describe('opusArguments', () => {
  it('encodes mono Opus at 24 kbps without metadata', () => {
    const args = opusArguments('in.mp3', 'out.ogg');
    expect(args).toEqual(expect.arrayContaining(['-ac', '1', '-c:a', 'libopus', '-b:a', '24k', '-application', 'voip']));
    expect(args.slice(args.indexOf('-map_metadata'), args.indexOf('-map_metadata') + 2)).toEqual(['-map_metadata', '-1']);
    expect(args.at(-1)).toBe('out.ogg');
  });

  it('allows another bitrate', () => {
    expect(opusArguments('in.mp3', 'out.ogg', 32)).toContain('32k');
  });
});

describe('encodeOpus', () => {
  it('runs ffmpeg with the built arguments', async () => {
    const calls: [string, string[]][] = [];
    await encodeOpus('in.mp3', 'out.ogg', async (command, args) => {
      calls.push([command, args]);
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.[0]).toBe('ffmpeg');
    expect(calls[0]?.[1].at(-1)).toBe('out.ogg');
  });

  it('refuses an output that is not an ogg file', async () => {
    await expect(encodeOpus('in.mp3', 'out.mp3', async () => undefined)).rejects.toThrow('.ogg');
  });

  it.runIf(hasOpusSupport())('produces a real file with ffmpeg', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'earmark-opus-'));
    try {
      const input = join(dir, 'tone.wav');
      execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', input]);
      const output = join(dir, 'tone.ogg');
      await encodeOpus(input, output);
      expect((await stat(output)).size).toBeGreaterThan(500);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
