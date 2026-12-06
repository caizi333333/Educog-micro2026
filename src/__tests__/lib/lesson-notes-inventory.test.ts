/**
 * 讲解笔记台账盘点测试：磁盘课件与目录登记严格对账。
 * 任一 html 文件若未登记、未声明为子资源、未声明为应用直达，则测试失败——
 * 新增课件必须走登记流程，杜绝"做了课件事后忘了挂"的管理漏洞。
 */
import fs from 'fs';
import path from 'path';
import {
  ALL_LESSON_NOTES,
  COURSEWARE_APP_LINKED,
  COURSEWARE_SUB_RESOURCES,
  LESSON_NOTE_TRACK_VALUES,
} from '@/lib/lesson-notes-catalog';

const COURSEWARE_ROOT = path.join(process.cwd(), 'public/resources/course/courseware');

function diskHtmlFiles(): Map<string, string> {
  // 文件名(不含扩展名) → 所在目录名
  const map = new Map<string, string>();
  for (const dir of fs.readdirSync(COURSEWARE_ROOT)) {
    const dirPath = path.join(COURSEWARE_ROOT, dir);
    if (!fs.statSync(dirPath).isDirectory()) continue;
    for (const file of fs.readdirSync(dirPath)) {
      if (file.endsWith('.html')) map.set(file.slice(0, -5), dir);
    }
  }
  return map;
}

describe('lesson-notes 台账盘点', () => {
  const disk = diskHtmlFiles();
  const registered = new Set(ALL_LESSON_NOTES.map((n) => n.file));

  it('登记条目无重复 file', () => {
    const seen = new Set<string>();
    const dup: string[] = [];
    for (const n of ALL_LESSON_NOTES) {
      if (seen.has(n.file)) dup.push(n.file);
      seen.add(n.file);
    }
    expect(dup).toEqual([]);
  });

  it('每个登记条目在磁盘存在对应 html', () => {
    const missing = ALL_LESSON_NOTES.filter((n) => !disk.has(n.file)).map((n) => n.file);
    expect(missing).toEqual([]);
  });

  it('磁盘每个 html 均已登记或显式声明归属', () => {
    const unaccounted: string[] = [];
    for (const [file] of disk) {
      if (registered.has(file)) continue;
      if (file in COURSEWARE_SUB_RESOURCES) continue;
      if (COURSEWARE_APP_LINKED.includes(file)) continue;
      unaccounted.push(file);
    }
    expect(unaccounted.sort()).toEqual([]);
  });

  it('子资源声明的父页必须已登记', () => {
    const bad = Object.values(COURSEWARE_SUB_RESOURCES).filter((parent) => !registered.has(parent));
    expect(bad).toEqual([]);
  });

  it('track 口径标签在规范枚举内', () => {
    const bad = ALL_LESSON_NOTES.filter(
      (n) => n.track !== undefined && !(LESSON_NOTE_TRACK_VALUES as readonly string[]).includes(n.track),
    ).map((n) => `${n.file}:${n.track}`);
    expect(bad).toEqual([]);
  });
});
