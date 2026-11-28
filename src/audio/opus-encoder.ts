import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

/** Speech at 24 kbps mono sounds fine in Opus and keeps four years of daily episodes inside 10 GB. */
export const OPUS_BITRATE_KBPS = 24;

export type CommandRunner = (command: string, args: string[]) => Promise<unknown>;

export function opusArguments(input: string, output: string, bitrateKbps = OPUS_BITRATE_KBPS): string[] {
  return [
    '-v', 'error',
    '-y',
    '-i', input,
    '-vn',
    '-map_metadata', '-1',
    '-ac', '1',
    '-c:a', 'libopus',
    '-b:a', `${bitrateKbps}k`,
    '-application', 'voip',
    '-vbr', 'on',
    output,
  ];
}

export async function encodeOpus(
  input: string,
  output: string,
  runner: CommandRunner = (command, args) => run(command, args),
): Promise<void> {
  if (!output.endsWith('.ogg')) throw new Error('Opus output must use the .ogg extension');
  await runner('ffmpeg', opusArguments(input, output));
}
