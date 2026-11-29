import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// 目录自检防线：NOTES 注册表里每个 file: 必须在 courseware 里真实存在同名 .html。
// page.tsx 是注册表唯一来源——直接读源码提取，避免双份清单再漂移。

const COURSEWARE = join(__dirname, '../../../public/resources/course/courseware');
const PAGE = join(__dirname, '../../app/lesson-notes/page.tsx');

function registeredFiles(): string[] {
  const src = readFileSync(PAGE, 'utf-8');
  return [...src.matchAll(/file:\s*'([a-zA-Z0-9_-]+)'/g)].map((m) => m[1]);
}

function dirFor(file: string): string {
  const unit = /^u(\d+)-/.exec(file);
  if (unit) return `u${unit[1]}`;
  if (file.startsWith('labs-')) return 'labs';
  throw new Error(`unhandled file prefix: ${file} —— 新前缀请在 dirFor() 里登记映射`);
}

describe('lesson-notes catalog self-check', () => {
  it('has no duplicate registered files', () => {
    const files = registeredFiles();
    const dup = files.filter((f, i) => files.indexOf(f) !== i);
    expect(dup).toEqual([]);
  });

  it('every registered note file exists on disk', () => {
    const missing = registeredFiles().filter(
      (f) => !existsSync(join(COURSEWARE, dirFor(f), `${f}.html`)),
    );
    expect(missing).toEqual([]);
  });

  it('registry covers a sane minimum of deployed pages', () => {
    expect(registeredFiles().length).toBeGreaterThanOrEqual(48);
  });
});
