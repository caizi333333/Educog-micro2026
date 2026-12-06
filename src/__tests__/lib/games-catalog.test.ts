import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GAMES_CATALOG } from '@/lib/games-catalog';

const PUBLIC_ROOT = join(__dirname, '../../../public');
const LESSON_NOTES_PAGE = join(__dirname, '../../../src/lib/lesson-notes-catalog.ts');

describe('games catalog integrity', () => {
  it('every game entry points to an existing deployed html file', () => {
    const missing = GAMES_CATALOG.filter(
      (g) => !existsSync(join(PUBLIC_ROOT, g.coursewarePath.replace(/^\//, ''))),
    ).map((g) => g.coursewarePath);
    expect(missing).toEqual([]);
  });

  it('every game slug is registered in lesson-notes GAMES_NOTES', () => {
    const src = readFileSync(LESSON_NOTES_PAGE, 'utf-8');
    const missingFromNotes = GAMES_CATALOG.filter(
      (g) => !src.includes(`file: '${g.slug}'`),
    ).map((g) => g.slug);
    expect(missingFromNotes).toEqual([]);
  });

  it('has unique game slugs and includes both new engines plus existing 3 flagship games', () => {
    const slugs = GAMES_CATALOG.map((g) => g.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs).toEqual(
      expect.arrayContaining([
        'u8-cd4051-wiring-game',
        'u8-adc0809-wiring-game',
        'u7-bus-decoder-game',
        'u2-chip-memory-lab',
        'u5-timer-minesweeper',
        'u5-sfr-ignition-lab',
        'u1-radix-match-game',
      ]),
    );
  });
});
