import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import GamesHubPage from '@/app/games/page';
import { GAMES_CATALOG } from '@/lib/games-catalog';

jest.mock('next/link', () => {
  return function MockLink({ children, href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
    return <a href={href} {...props}>{children}</a>;
  };
});

jest.mock('lucide-react', () => {
  const Icon = (props: React.SVGProps<SVGSVGElement>) => <svg {...props} />;
  return new Proxy({} as Record<string, unknown>, {
    get(target, key) {
      if (typeof key === 'string' && /^[A-Z]/.test(key) && !(key in target)) {
        target[key] = Icon;
      }
      return target[key as string];
    },
  });
});

describe('GamesHubPage', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    window.history.replaceState({}, '', '/games');
  });

  afterEach(() => {
    cleanup();
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('renders all 7 games and displays loaded progress stats', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        progress: {
          'u8-cd4051-wiring-game': {
            bestScore: 95,
            bestStars: 3,
            attempts: 2,
            lastPlayedAt: '2026-12-03T00:00:00.000Z',
          },
        },
      }),
    }) as jest.Mock;

    render(<GamesHubPage />);

    const grid = screen.getByLabelText('趣味闯关项目列表');
    expect(within(grid).getAllByRole('button')).toHaveLength(GAMES_CATALOG.length);

    await waitFor(() => {
      expect(screen.getByText('1/7')).toBeInTheDocument();
      expect(screen.getByText('★ 3/21')).toBeInTheDocument();
      expect(screen.getByText(/最高 95 分/)).toBeInTheDocument();
    });
  });

  it('honors ?game=<slug> query parameter on initial load', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ progress: {} }),
    }) as jest.Mock;

    window.history.replaceState({}, '', '/games?game=u7-bus-decoder-game');
    render(<GamesHubPage />);

    const iframe = await screen.findByTitle('芯总线 · 74LS138 地址译码与三总线连线实验室');
    expect(iframe).toHaveAttribute('src', '/resources/course/courseware/u7/u7-bus-decoder-game.html');
  });

  it('filters cards by category and updates iframe + URL on card selection', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ progress: {} }),
    }) as jest.Mock;

    render(<GamesHubPage />);

    const filterGroup = screen.getByRole('group', { name: '游戏分类筛选' });
    fireEvent.click(within(filterGroup).getByRole('button', { name: '排障扫雷' }));

    const grid = screen.getByLabelText('趣味闯关项目列表');
    const filteredCards = within(grid).getAllByRole('button');
    expect(filteredCards).toHaveLength(1);

    fireEvent.click(filteredCards[0]!);

    const iframe = await screen.findByTitle('芯排雷 · 80C51 定时器内部电路探针排障实验室');
    expect(iframe).toHaveAttribute('src', '/resources/course/courseware/u5/u5-timer-minesweeper.html');
    expect(window.location.search).toBe('?game=u5-timer-minesweeper');
  });

  it('re-fetches progress on same-origin edu-game:attempt message and updates stars', async () => {
    let progressCalls = 0;
    const firstProgress = {
      'u8-cd4051-wiring-game': {
        bestScore: 95,
        bestStars: 3,
        attempts: 2,
        lastPlayedAt: '2026-12-03T00:00:00.000Z',
      },
    };
    const secondProgress = {
      ...firstProgress,
      'u7-bus-decoder-game': {
        bestScore: 100,
        bestStars: 3,
        attempts: 1,
        lastPlayedAt: '2026-12-03T00:05:00.000Z',
      },
    };
    const fetchMock = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/course-scope')) {
        return {
          ok: true,
          json: async () => ({ data: { courseCode: null } }),
        };
      }
      if (url.includes('/api/games/progress')) {
        progressCalls += 1;
        return {
          ok: true,
          json: async () => ({
            progress: progressCalls === 1 ? firstProgress : secondProgress,
          }),
        };
      }
      return { ok: false, json: async () => ({}) };
    });
    global.fetch = fetchMock as unknown as jest.Mock;

    render(<GamesHubPage />);

    await waitFor(() => {
      expect(screen.getByText('★ 3/21')).toBeInTheDocument();
    });

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          data: {
            type: 'edu-game:attempt',
            slug: 'u7-bus-decoder-game',
            score: 100,
            stars: 3,
          },
        }),
      );
    });

    await waitFor(() => {
      expect(progressCalls).toBe(2);
      expect(screen.getByText('2/7')).toBeInTheDocument();
      expect(screen.getByText('★ 6/21')).toBeInTheDocument();
      expect(screen.getByText(/最高 100 分/)).toBeInTheDocument();
    });
  });
});
