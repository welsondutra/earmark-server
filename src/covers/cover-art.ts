import sharp from 'sharp';

export interface CoverTheme {
  accent: string;
  /** Short motif lines drawn in the top band. The first line is the "old" one, the second the "new" one. */
  motif: [string, string];
}

/** One look per show. Both are made of text and flat color, so nothing external is needed to render them. */
export const THEMES: Record<string, CoverTheme> = {
  tech: { accent: '#5bde86', motif: ['- yesterday', '+ today'] },
  rest: { accent: '#f2b84b', motif: ['- the headline', '+ the rest'] },
};

export interface CoverContent {
  podcastName: string;
  /** Present for an episode cover, absent for the show cover. */
  episode?: { number: number; date: string; title: string };
}

const SIZE = 1024;
const FONT = "DejaVu Sans Mono, Liberation Mono, monospace";

export function escapeXml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char] ?? char);
}

/** Breaks a title into at most `maxLines` lines of `width` characters, cutting with an ellipsis if it does not fit. */
export function wrapTitle(title: string, width: number, maxLines: number): string[] {
  const lines: string[] = [];
  let current = '';
  for (const word of title.trim().split(/\s+/)) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= width) {
      current = next;
      continue;
    }
    if (current) lines.push(current);
    current = word.length > width ? `${word.slice(0, width - 1)}…` : word;
  }
  if (current) lines.push(current);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  const last = kept[maxLines - 1] ?? '';
  kept[maxLines - 1] = `${last.slice(0, Math.max(0, width - 1)).trimEnd()}…`;
  return kept;
}

export function coverSvg(theme: CoverTheme, content: CoverContent): string {
  const [oldLine, newLine] = theme.motif;
  const name = content.podcastName.toUpperCase();
  const [first = '', ...rest] = name.split(' ');
  const second = rest.join(' ');

  const titleLines = content.episode ? wrapTitle(content.episode.title, 26, 4) : [];
  const title = titleLines
    .map((line, index) => `<text x="72" y="${560 + index * 52}" font-size="40" fill="#e6edf3">${escapeXml(line)}</text>`)
    .join('');
  const footer = content.episode
    ? `<text x="72" y="952" font-size="38" fill="#8b98a5">EP ${content.episode.number}  ·  ${escapeXml(content.episode.date)}</text>`
    : '';
  const nameY = content.episode ? 820 : 640;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}" font-family="${FONT}" font-weight="bold">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a0e14"/><stop offset="1" stop-color="#12283f"/></linearGradient></defs>
<rect width="${SIZE}" height="${SIZE}" fill="url(#g)"/>
<rect x="60" y="110" width="${SIZE - 120}" height="80" fill="#2a1111"/>
<text x="90" y="163" font-size="44" fill="#e05a5a">${escapeXml(oldLine)}</text>
<rect x="60" y="210" width="${SIZE - 120}" height="80" fill="#0f2a18"/>
<text x="90" y="263" font-size="44" fill="${theme.accent}">${escapeXml(newLine)}</text>
${title}
<text x="72" y="${nameY}" font-size="${content.episode ? 64 : 120}" fill="#f0f4f8">${escapeXml(first)}</text>
<text x="72" y="${nameY + (content.episode ? 76 : 140)}" font-size="${content.episode ? 64 : 120}" fill="${theme.accent}">${escapeXml(second)}</text>
${footer}
</svg>`;
}

export async function renderCover(svg: string): Promise<Buffer> {
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
}
