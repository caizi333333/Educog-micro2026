import { summarizeGameAttempts } from '@/lib/game-medals';

describe('summarizeGameAttempts', () => {
  it('ignores non-game attempts and counts best stars per unique slug', () => {
    const result = summarizeGameAttempts([
      { quizId: 'quiz-ch1', score: 100, answers: '{}' },
      { quizId: 'static:u4-quiz-51', score: 92, answers: '{}' },
      { quizId: 'game:u8-cd4051-wiring-game#v1', score: 78, answers: JSON.stringify({ stars: 2 }) },
      { quizId: 'game:u8-cd4051-wiring-game#v1', score: 95, answers: JSON.stringify({ stars: 3 }) },
      { quizId: 'game:u5-timer-minesweeper#v2', score: 80, answers: JSON.stringify({ detail: { stars: 2 } }) },
      { quizId: 'game:u1-radix-match-game#v1', score: 50, answers: JSON.stringify({ stars: 0 }) },
      { quizId: 'game:u7-bus-decoder-game', score: 92, answers: 'invalid-json' },
    ]);

    expect(result).toEqual({
      games_cleared: 3,
      games_total_stars: 8,
      games_three_star_count: 2,
    });
  });

  it('returns zeros when no game attempts exist', () => {
    expect(summarizeGameAttempts([])).toEqual({
      games_cleared: 0,
      games_total_stars: 0,
      games_three_star_count: 0,
    });
  });
});
