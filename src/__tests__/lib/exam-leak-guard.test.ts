import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * 期末真题泄漏防线：docs/考试锚点 题库只允许教师侧使用，
 * 任何 24 字窗口（步长 8）不得出现在学生可见的 src/lib、
 * /final-prep 页面与 public/resources 课件里。
 * 归一化：去掉全部空白与中英文标点，只比对文字骨架。
 */

const REPO_ROOT = join(__dirname, '../../..');
const EXAM_JSON = join(REPO_ROOT, 'docs/考试锚点/2026秋_微控制器期末统一总题库_全量版.json');

const WINDOW = 24;
const STEP = 8;

function normalize(text: string): string {
  return text.replace(/[^\p{L}\p{N}]/gu, '');
}

function collectFiles(dir: string, predicate: (name: string) => boolean, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      collectFiles(full, predicate, out);
    } else if (predicate(entry)) {
      out.push(full);
    }
  }
  return out;
}

type ExamQuestion = {
  stem?: unknown;
  choices?: unknown;
};

function examTexts(): string[] {
  const raw = JSON.parse(readFileSync(EXAM_JSON, 'utf8')) as { questions?: ExamQuestion[] };
  const texts: string[] = [];
  for (const q of raw.questions ?? []) {
    if (typeof q.stem === 'string') texts.push(q.stem);
    if (q.choices && typeof q.choices === 'object') {
      for (const value of Object.values(q.choices as Record<string, unknown>)) {
        if (typeof value === 'string') texts.push(value);
      }
    }
  }
  return texts;
}

function examWindows(): Set<string> {
  const windows = new Set<string>();
  for (const text of examTexts()) {
    const normalized = normalize(text);
    for (let i = 0; i + WINDOW <= normalized.length; i += STEP) {
      windows.add(normalized.slice(i, i + WINDOW));
    }
  }
  return windows;
}

const hasExamJson = existsSync(EXAM_JSON);
const describeOrSkip = hasExamJson ? describe : describe.skip;

describeOrSkip('exam leak guard', () => {
  jest.setTimeout(120_000);

  it('src/lib、/final-prep 与 public/resources 中不出现题库题干窗口', () => {
    const windows = examWindows();
    expect(windows.size).toBeGreaterThan(0);

    const files = [
      ...collectFiles(join(REPO_ROOT, 'src/lib'), (name) => name.endsWith('.ts')),
      ...collectFiles(join(REPO_ROOT, 'src/app/final-prep'), (name) => /\.(ts|tsx)$/.test(name)),
      ...collectFiles(join(REPO_ROOT, 'public/resources'), (name) => name.endsWith('.html')),
    ];
    expect(files.length).toBeGreaterThan(0);

    const corpus = files.map((file) => normalize(readFileSync(file, 'utf8'))).join('\n');

    const hits: string[] = [];
    for (const window of windows) {
      if (corpus.includes(window)) hits.push(window);
      if (hits.length >= 10) break;
    }
    expect(hits).toEqual([]);
  });
});
