#!/usr/bin/env node
// 部署清单：本地备课 HTML → 线上 courseware。
// 按「部署差异清单」执行：剥 course-ui（本地入口）/ 剥 __QUIZ_PDF_FONTS__ 字体块（14MB→自测引擎自带，
// 线上用身份桥隐藏「下载PDF*」按钮）/ 校验身份桥在。文件名改 uN-* 由 MANIFEST 的 dest 决定。
// 用法：
//   node scripts/deploy-courseware.mjs            # 全量部署（默认根 = ../Drsun/备课）
//   node scripts/deploy-courseware.mjs --check    # 漂移检测：线上件 ≠ 源件加工结果时报告
//   node scripts/deploy-courseware.mjs --root /path/to/备课
// 新增页面：在 courseware-map.mjs 的 MANIFEST 加一行，并在 src/lib/lesson-notes.ts 注册 NOTES 条目（kind:'quiz' 等）。

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { MANIFEST, COURSEWARE, DEFAULT_SRC_ROOT } from './courseware-map.mjs';

const args = process.argv.slice(2);
const CHECK = args.includes('--check');
const srcRoot = args.includes('--root')
  ? resolve(args[args.indexOf('--root') + 1])
  : DEFAULT_SRC_ROOT;

const CUI_RE = /<script src="[^"]*course-ui\.js[^"]*"[^>]*><\/script>\s*/g;
const FONT_RE = /<script>\s*window\.__QUIZ_PDF_FONTS__\s*=\s*\{[\s\S]*?<\/script>\s*/;
const QUIZPDF_RE = /<script>\s*var QuizPdf=[\s\S]*?\n<\/script>\s*/;

function process_(html, rel, patches = []) {
  let out = html.replace(CUI_RE, '').replace(FONT_RE, '');
  for (const p of patches) {
    if (p === 'STRIP_QUIZPDF') { out = out.replace(QUIZPDF_RE, ''); continue; }
    const [find, repl] = p;
    if (!out.includes(find)) console.warn(`  ⚠ ${rel}: 补丁锚点未命中: ${String(find).slice(0, 60)}`);
    out = out.split(find).join(repl);
  }
  if (out.includes('id="sid"') && !out.includes('考核身份桥'))
    console.warn(`  ⚠ ${rel}: 有 id="sid" 身份栏但缺考核身份桥`);
  return out;
}

let ok = 0, drift = 0, missing = 0;
for (const [src, dst, patches] of MANIFEST) {
  const sp = join(srcRoot, src), dp = join(COURSEWARE, dst);
  if (!existsSync(sp)) { console.error(`  ✗ 源缺失: ${src}`); missing++; continue; }
  const processed = process_(readFileSync(sp, 'utf-8'), dst, patches);
  if (CHECK) {
    if (!existsSync(dp)) { console.error(`  ✗ 未部署: ${dst}`); missing++; continue; }
    if (readFileSync(dp, 'utf-8') !== processed) { console.warn(`  ~ 漂移: ${dst}`); drift++; continue; }
    ok++; continue;
  }
  mkdirSync(dirname(dp), { recursive: true });
  writeFileSync(dp, processed);
  ok++;
  console.log(`  + ${dst} (${(processed.length / 1024).toFixed(0)}KB)`);
}
console.log(CHECK
  ? `check: ${ok} 一致 / ${drift} 漂移 / ${missing} 缺失`
  : `deploy: ${ok} 已写入 / ${missing} 源缺失 —— 新条目记得注册 NOTES + 跑 lesson-notes-catalog 自检`);
process.exit(missing ? 1 : 0);
