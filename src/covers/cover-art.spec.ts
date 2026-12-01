import { THEMES, coverSvg, escapeXml, renderCover, wrapTitle } from './cover-art.js';

describe('wrapTitle', () => {
  it('wraps at word boundaries', () => {
    expect(wrapTitle('Signal limita capturas de tela por causa de agentes de IA', 26, 4)).toEqual([
      'Signal limita capturas de',
      'tela por causa de agentes',
      'de IA',
    ]);
  });

  it('cuts with an ellipsis when there are too many lines', () => {
    const lines = wrapTitle('one two three four five six seven eight nine ten', 10, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1]?.endsWith('…')).toBe(true);
  });

  it('shortens a single very long word', () => {
    expect(wrapTitle('supercalifragilisticexpialidocious', 10, 2)).toEqual(['supercali…']);
  });
});

describe('coverSvg', () => {
  it('escapes markup in titles', () => {
    const svg = coverSvg(THEMES.tech!, { podcastName: 'Daily Diff', episode: { number: 1, date: '2026-11-23', title: 'A <b> & "c"' } });
    expect(svg).toContain('A &lt;b&gt; &amp; &quot;c&quot;');
    expect(svg).not.toContain('<b>');
    expect(escapeXml("it's")).toBe('it&apos;s');
  });

  it('puts the episode number and date on an episode cover only', () => {
    const show = coverSvg(THEMES.tech!, { podcastName: 'Daily Diff' });
    const episode = coverSvg(THEMES.tech!, { podcastName: 'Daily Diff', episode: { number: 7, date: '2026-11-23', title: 'T' } });
    expect(show).not.toContain('EP 7');
    expect(episode).toContain('EP 7');
    expect(episode).toContain('2026-11-23');
  });

  it('gives every show its own accent', () => {
    expect(THEMES.tech?.accent).not.toBe(THEMES.rest?.accent);
  });
});

describe('renderCover', () => {
  it('renders a square PNG', async () => {
    const png = await renderCover(coverSvg(THEMES.rest!, { podcastName: 'Loose Ends' }));
    expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(png.length).toBeGreaterThan(2000);
  });
});
