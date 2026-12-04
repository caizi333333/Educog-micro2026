export interface GameAttemptRow {
  quizId: string;
  score: number;
  answers: string;
}

function starsFromScore(score: number): number {
  if (score >= 90) return 3;
  if (score >= 75) return 2;
  if (score >= 60) return 1;
  return 0;
}

function parseAttemptStars(answersJson: string, score: number): number {
  try {
    const parsed = JSON.parse(answersJson) as { stars?: unknown; detail?: { stars?: unknown } };
    const raw = parsed?.stars ?? parsed?.detail?.stars;
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      return Math.max(0, Math.min(3, Math.round(raw)));
    }
  } catch {
    // ignore malformed json
  }
  return starsFromScore(score);
}

/**
 * Aggregate per-game best stars from `game:<slug>` QuizAttempt records.
 */
export function summarizeGameAttempts(rows: readonly GameAttemptRow[]): {
  games_cleared: number;
  games_total_stars: number;
  games_three_star_count: number;
} {
  const bestStarsBySlug = new Map<string, number>();

  for (const row of rows) {
    if (!row.quizId.startsWith('game:')) continue;
    const slug = row.quizId.replace(/^game:/, '').split('#')[0]?.trim();
    if (!slug) continue;
    const stars = parseAttemptStars(row.answers, row.score);
    const prev = bestStarsBySlug.get(slug) ?? 0;
    if (stars > prev) {
      bestStarsBySlug.set(slug, stars);
    } else if (!bestStarsBySlug.has(slug)) {
      bestStarsBySlug.set(slug, prev);
    }
  }

  let gamesCleared = 0;
  let gamesTotalStars = 0;
  let gamesThreeStarCount = 0;

  for (const bestStars of bestStarsBySlug.values()) {
    if (bestStars >= 1) gamesCleared += 1;
    if (bestStars === 3) gamesThreeStarCount += 1;
    gamesTotalStars += bestStars;
  }

  return {
    games_cleared: gamesCleared,
    games_total_stars: gamesTotalStars,
    games_three_star_count: gamesThreeStarCount,
  };
}
