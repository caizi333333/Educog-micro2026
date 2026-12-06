import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ALL_LESSON_NOTES } from '@/lib/lesson-notes-catalog';

// 目录自检防线：登记条目无重复、每个 file 在 courseware 里真实存在同名 .html。
// 数据源为 src/lib/lesson-notes-catalog.ts（单一事实源）；
// 磁盘全量对账（含子资源/应用直达声明）由 lesson-notes-inventory.test.ts 负责。

const COURSEWARE = join(__dirname, '../../../public/resources/course/courseware');

function diskIndex(): Set<string> {
  // 全目录扫描建立文件名索引，避免按前缀推断目录（中文文件名/跨目录游戏页不适用）。
  const { readdirSync, statSync } = require('node:fs');
  const files = new Set<string>();
  for (const dir of readdirSync(COURSEWARE)) {
    const dirPath = join(COURSEWARE, dir);
    if (!statSync(dirPath).isDirectory()) continue;
    for (const f of readdirSync(dirPath)) {
      if (f.endsWith('.html')) files.add(f.slice(0, -5));
    }
  }
  return files;
}

describe('lesson-notes catalog self-check', () => {
  it('has no duplicate registered files', () => {
    const files = ALL_LESSON_NOTES.map((n) => n.file);
    const dup = files.filter((f, i) => files.indexOf(f) !== i);
    expect(dup).toEqual([]);
  });

  it('every registered note file exists on disk', () => {
    const disk = diskIndex();
    const missing = ALL_LESSON_NOTES.map((n) => n.file).filter((f) => !disk.has(f));
    expect(missing).toEqual([]);
  });

  it('registry covers a sane minimum of deployed pages', () => {
    expect(ALL_LESSON_NOTES.length).toBeGreaterThanOrEqual(48);
  });
});
