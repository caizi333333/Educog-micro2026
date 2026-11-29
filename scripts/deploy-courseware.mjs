#!/usr/bin/env node
// 部署清单：本地备课 HTML → 线上 courseware。
// 按「部署差异清单」执行：剥 course-ui（本地入口）/ 剥 __QUIZ_PDF_FONTS__ 字体块（14MB→自测引擎自带，
// 线上用身份桥隐藏「下载PDF*」按钮）/ 校验身份桥在。文件名改 uN-* 由本表 dest 决定。
// 用法：
//   node scripts/deploy-courseware.mjs            # 全量部署（默认根 = ../Drsun/备课）
//   node scripts/deploy-courseware.mjs --check    # 漂移检测：线上件 ≠ 源件加工结果时报告
//   node scripts/deploy-courseware.mjs --root /path/to/备课
// 新增页面：在 MANIFEST 加一行，并在 src/app/lesson-notes/page.tsx 注册 NOTES 条目（kind:'quiz' 等）。

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_REPO = dirname(fileURLToPath(import.meta.url)) + '/..';
const DEFAULT_SRC_ROOT = resolve(ROOT_REPO, '../Drsun/备课');
const COURSEWARE = join(ROOT_REPO, 'public/resources/course/courseware');

// [本地源（相对备课根）, 线上目标（相对 courseware）, 可选补丁 [[find,repl]…]]
const BANNER = (pdf) =>
  `<div class="no-print" style="background:#eff6ff;border-bottom:1px solid #bfdbfe;padding:7px 14px;font-size:12.5px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;color:#1e3a8a;font-family:PingFang SC,Microsoft YaHei,sans-serif;"><span><strong>芯智育才在线随堂测</strong> · 实时判分与四选项详解（支持手机/电脑直接作答）</span><span><a href="/resources/course/courseware/u8/${pdf}" target="_blank" rel="noopener noreferrer" style="color:#0369a1;font-weight:700;text-decoration:none;border:1px solid #7dd3fc;background:#fff;padding:3px 9px;border-radius:6px;">下载纸质打印卷 PDF ↗</a></span></div>`;
const HEAD_OPEN = '</style></head><body><div class="wrap">';
const HEAD_PATCH = (pdf) => [[
  HEAD_OPEN,
  '\n@media print { .no-print { display: none !important; } }\n</style></head><body>\n' + BANNER(pdf) + '<div class="wrap">',
]];
// part1/part2 部署件采用精简策略：PDF 引擎整体剥除，导出走 window.print()
const EXPORT_PDF_ORIG = 'function exportPdf() {\n    var sub = state.submitted && canUnlockAnswers();\n    var list = sub ? getFullQuestionsIfUnlocked() : activeQuestions();\n    var scored = sub ? scoreFromAnswers(state.answers, list) : null;\n    var fonts = window.__QUIZ_PDF_FONTS__ || {};\n    var pdfQs = list.map(function (q) { return Object.assign({}, q, { explain: sub ? formatFullExplainForPdf(q.explain, q.optionNotes, q.anchor) : "" }); });\n    var fn = EXPORT_PREFIX + "_" + safeFilenamePart(state.profile.klass) + "_" + safeFilenamePart(state.profile.sid) + "_" + safeFilenamePart(state.profile.name) + ".pdf";\n    window.QuizPdf.buildAnswerPdf({ profile: state.profile, answers: state.answers, submitted: sub, questions: pdfQs, score: scored, frozenElapsedMs: sub ? state.frozenElapsedMs : null, exportedAt: beijingStamp(), isSample: false, fontSerifBytes: b64ToBytes(fonts.serif), fontMonoBytes: b64ToBytes(fonts.mono), coverage: new Set(fonts.coverage || []) })\n      .then(function (res) { downloadBytes(fn, res.bytes, "application/pdf"); });\n  }';
const PRINT_PATCH = (pdf) => [...HEAD_PATCH(pdf), [EXPORT_PDF_ORIG, 'function exportPdf() {\n    window.print();\n  }'], 'STRIP_QUIZPDF'];

const MANIFEST = [
  ['04_第04章_汇编程序设计/00_0872_第4章后半与复习测试课包/03_学生复习测试/0872_复习测试51题_第1-5章_学生作答交卷版.html', 'u4/u4-quiz-51.html'],
  ['04_第04章_汇编程序设计/00_0872_第4章后半与复习测试课包/03_学生复习测试/0872_综合复习测试50题_重点版_学生作答交卷版.html', 'u4/u4-quiz-50.html'],
  ['04_第04章_汇编程序设计/00_0872_第4章后半与复习测试课包/03_学生复习测试/0872_综合复习测试81题_第1-6章_学生作答交卷版.html', 'u4/u4-quiz-81.html'],
  ['04_第04章_汇编程序设计/00_0872_第4章后半与复习测试课包/03_学生复习测试/微控制器应用技术_复习测试.html', 'u4/u4-quiz-mock.html'],
  ['05_第05章_中断与定时器/00_0872_中断与定时器两课合集/02_今晚_中断系统/课堂小测_学生用/微控制器应用技术_中断系统课堂小测.html', 'u5/u5-quiz-interrupt.html'],
  ['05_第05章_中断与定时器/00_0872_中断与定时器两课合集/03_明天_定时器/课堂小测_学生用/微控制器应用技术_定时器课堂小测.html', 'u5/u5-quiz-timer.html'],
  ['06_第06章_串行通信/00_0872_第6章串行通信完整课包/03_课堂小测与课后练习_学生用/0872_第6章_串口_随堂小测_交互版.html', 'u6/u6-quiz.html'],
  ['06_第06章_串行通信/04_作业与测试/第6章_波特率计算专项测试/01_学生用_现场发卷/第6章_波特率计算_3题_学生作答交卷版.html', 'u6/u6-quiz-baud3.html'],
  ['06_第06章_串行通信/04_作业与测试/第6章_波特率计算专项测试/01_学生用_现场发卷/第6章_串口波特率计算专项_334题_学生现场交互作答版.html', 'u6/u6-quiz-baud334.html'],
  ['08_第08章_外接模拟通道（多路开关与AD-DA）/00_3084_机电2402_第8章备课包/03_考题包_学生用/3084_第8章_模拟量接口课堂小测_机考互动版.html', 'u8/u8-quiz.html'],
  ['08_第08章_外接模拟通道（多路开关与AD-DA）/00_明天上课直接用_0872智工1-2班/发给学生/A1_上节测试10题_多分一与一分多（双击作答）.html', 'u8/u8-quiz-part1.html', PRINT_PATCH('u8-quiz-part1-paper.pdf')],
  ['08_第08章_外接模拟通道（多路开关与AD-DA）/00_明天上课直接用_0872智工1-2班/发给学生/A2_下节测试10题_DA与AD转换（双击作答）.html', 'u8/u8-quiz-part2.html', PRINT_PATCH('u8-quiz-part2-paper.pdf')],
  ['08_第08章_外接模拟通道（多路开关与AD-DA）/00_3084_机电2402_第8章备课包/03_考题包_学生用/3084_第1~6章_前置期中复习测试_机考互动版.html', 'u8/u8-quiz-midterm.html'],
  ['08_第08章_外接模拟通道（多路开关与AD-DA）/00_3084_机电2402_第8章备课包/03_考题包_学生用/3084_第1~11章_备考大题库_交互刷题与抽卷版.html', 'u8/3084_第1~11章_备考大题库_交互刷题与抽卷版.html', [[
    'href="../02_交互演示_课堂共用/3084_第8章_模拟量接口_交互学习全览_单文件.html"',
    'href="3084_第8章_模拟量接口_交互学习全览_单文件.html"',
  ]]],
  ['09_第09章_人机交互接口（LED·按键·蜂鸣器·LCD）/04_作业与测试/3084_机电2402_分卷测试（人机必考+ADDA选考）/01_学生可发包/卷一_必考_第9章人机接口/机电2402_卷一必考_第9章人机接口_学生作答交卷版.html', 'u9/u9-quiz-paper1.html'],
  ['09_第09章_人机交互接口（LED·按键·蜂鸣器·LCD）/04_作业与测试/3084_机电2402_分卷测试（人机必考+ADDA选考）/01_学生可发包/卷二_选考_第8章ADDA模拟量接口/机电2402_卷二选考_第8章ADDA模拟量接口_学生作答交卷版.html', 'u9/u9-quiz-paper2.html'],
];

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
