// courseware 部署映射 SSOT：本地备课源 → 线上 courseware 目标。
// deploy-courseware.mjs（部署/漂移检测）与 build-exam-ledger.mjs（考题总账 ✅线上 标记）共用。

import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT_REPO = dirname(fileURLToPath(import.meta.url)) + '/..';
export const DEFAULT_SRC_ROOT = resolve(ROOT_REPO, '../Drsun/备课');
export const COURSEWARE = join(ROOT_REPO, 'public/resources/course/courseware');

// [本地源（相对备课根）, 线上目标（相对 courseware）, 可选补丁 [[find,repl]…|'STRIP_QUIZPDF']]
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

export const MANIFEST = [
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
  ['08_第08章_外接模拟通道（多路开关与AD-DA）/00_3084_机电2402_第8章备课包/03_考题包_学生用/3084_第1~11章_备考大题库_交互刷题与抽卷版.html', 'u8/u8-exam-bank.html', [[
    'href="../02_交互演示_课堂共用/3084_第8章_模拟量接口_交互学习全览_单文件.html"',
    'href="3084_第8章_模拟量接口_交互学习全览_单文件.html"',
  ]]],
  ['09_第09章_人机交互接口（LED·按键·蜂鸣器·LCD）/04_作业与测试/3084_机电2402_分卷测试（人机必考+ADDA选考）/01_学生可发包/卷一_必考_第9章人机接口/机电2402_卷一必考_第9章人机接口_学生作答交卷版.html', 'u9/u9-quiz-paper1.html'],
  ['09_第09章_人机交互接口（LED·按键·蜂鸣器·LCD）/04_作业与测试/3084_机电2402_分卷测试（人机必考+ADDA选考）/01_学生可发包/卷二_选考_第8章ADDA模拟量接口/机电2402_卷二选考_第8章ADDA模拟量接口_学生作答交卷版.html', 'u9/u9-quiz-paper2.html'],
  // 芯闯关 · 趣味游戏馆（7款精品单文件互动游戏）
  ['01_第01章_绪论/02_交互演示HTML/80C51_数制与编码速配实验室.html', 'u1/u1-radix-match-game.html'],
  ['02_第02章_基本结构与存储/02_交互演示HTML/80C51_DIP40引脚与存储空间装配台.html', 'u2/u2-chip-memory-lab.html'],
  ['05_第05章_中断与定时器/02_交互演示HTML/80C51_寄存器拨码点火台_6关闯关与PK.html', 'u5/u5-sfr-ignition-lab.html'],
  ['05_第05章_中断与定时器/02_交互演示HTML/80C51_定时器排障扫雷实验室.html', 'u5/u5-timer-minesweeper.html'],
  ['07_第07章_并行口与系统扩展/02_交互演示HTML/80C51_74LS138地址译码与三总线连线实验室.html', 'u7/u7-bus-decoder-game.html'],
  ['08_第08章_外接模拟通道（多路开关与AD-DA）/02_交互演示HTML/CD4051_1变32与1变64_拖拽连线仿真实验室.html', 'u8/u8-cd4051-wiring-game.html'],
  ['08_第08章_外接模拟通道（多路开关与AD-DA）/02_交互演示HTML/ADC0809接80C51_查询式与中断式_拖拽连线仿真实验室.html', 'u8/u8-adc0809-wiring-game.html'],
];

// 线上路由查询：备课相对源路径 → 'uN/slug'；文件系统绝对路径 → 同上
export function deployedRouteFor(srcRel) {
  const hit = MANIFEST.find(([s]) => s === srcRel);
  return hit ? hit[1].replace(/\.html$/, '') : null;
}
