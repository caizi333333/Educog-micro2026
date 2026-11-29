#!/usr/bin/env node
// 考题总账生成器：扫描备课区 → 按章索引 → 写回 00_考题总账（按章索引）.md
// 口径（对既有 256 行总账逆向校准，分类一致率 256/256）：
//   根：00_课程总控 + 0N_第N章 章目录；跳 99_/_历史/_backup/.files/lib/
//   扩展名：.html .pdf .docx .md（.doc 旧版不收——有同名 docx 新版）
//   文件名须命中考题关键词；命中但人工判定不入册的边界件在 EXCLUDE 里点名
//   分类优先级：答卷原件→纸面卷；教师用/专用目录或教师名件→教师用；
//             pdf/打印/无答案→纸面卷；html→交互页；其余 docx/md→作业件
// 用法：node scripts/build-exam-ledger.mjs [--root /path/to/备课] [--check]

import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { MANIFEST, DEFAULT_SRC_ROOT } from './courseware-map.mjs';

const args = process.argv.slice(2);
const CHECK = args.includes('--check');
const ROOT = args.includes('--root') ? args[args.indexOf('--root') + 1] : DEFAULT_SRC_ROOT;
const LEDGER_REL = '00_课程总控（大纲·教材·总复习·成绩）/08_期末命题与总题库/00_考题总账（按章索引）.md';

const EXT = new Set(['.html', '.pdf', '.docx', '.md']);
const KW = /测|考|题|卷|作业|练习|判分|达成|命题|刷题|抽卷|发卷|摸底|竞赛|期中|期末/i;
const SKIP_DIR = /(^|\/)(99_|_历史|_backup|_archive|\.files|lib|node_modules)/;

// 命中关键词但人工判定不入册（含理由）：dev 备忘/教案说明/同件 md 双体/汇总展示页
const EXCLUDE = new Set([
  '00_课程总控（大纲·教材·总复习·成绩）/04_综合教案与知识点/重难考点与核心_下周两课_20261019-20.md', // 教案备忘
  '00_课程总控（大纲·教材·总复习·成绩）/06_总复习资料/全课程贯穿式核心知识导图_0872_3084/3_全课程贯穿式核心知识导图_重点难点考点思政全表.md', // 复习导图
  '00_课程总控（大纲·教材·总复习·成绩）/07_期末备考与成绩/0872_智工一班_摸底成绩分析/微控制器应用技术_班级摸底_课堂汇总.html', // 汇总展示页
  '00_课程总控（大纲·教材·总复习·成绩）/07_期末备考与成绩/考试预习/桂林航天工业学院 2024 — 2025 学年第 一 学期（模拟卷）.md', // docx 已收
  '00_课程总控（大纲·教材·总复习·成绩）/08_期末命题与总题库/00_命题总控说明与双向细目表_2026秋.md', // pdf 已收
  '00_课程总控（大纲·教材·总复习·成绩）/08_期末命题与总题库/00_考题总账（按章索引）.md', // 本文件
  '01_第01章_绪论/03_教案与讲义/第1章_重点难点考点讲透方案_20260915.md', // 教案方案
  '03_第03章_指令系统/04_作业与测试/20261020_第3章算术/周五开头课堂小题_微助教_0872_第3章_20261023.md', // docx 已收
  '04_第04章_汇编程序设计/04_作业与测试/0872_第1-4章复习摸底测试/03_一班教师私有档案_勿发给学生/微控制器应用技术_班级摸底_课堂汇总.html', // 汇总展示页
  '05_第05章_中断与定时器/00_0872_中断与定时器两课合集/03_明天_定时器/课堂小测_教师用/课堂练习与答疑安排.html', // 安排页非考题
  '05_第05章_中断与定时器/00_0872_中断与定时器两课合集/定时器计算练习/学生用/微控制器应用技术_定时器计算练习.docx', // 练习包（边界）
  '05_第05章_中断与定时器/00_0872_中断与定时器两课合集/定时器计算练习/学生用/微控制器应用技术_定时器计算练习.html',
  '05_第05章_中断与定时器/00_0872_中断与定时器两课合集/定时器计算练习/学生用/微控制器应用技术_定时器计算练习.pdf',
  '05_第05章_中断与定时器/00_0872_中断与定时器两课合集/定时器计算练习/教师用/定时器计算练习_教师讲解.html',
  '05_第05章_中断与定时器/02_交互演示HTML/主题深浅色_第5章先落地_20261025.md', // dev 备忘
]);

const srcToRoute = new Map(MANIFEST.map(([s, d]) => [s, d.replace(/\.html$/, '').split('/').pop()]));

function classify(rel) {
  const f = basename(rel), d = dirname(rel);
  if ((f.includes('答卷') && !f.includes('不是')) || d.includes('原始收卷')) return '纸面卷';
  if (/教师用|教师专用/.test(d)) return '教师用';
  if (/教师|讲评|掌握分析|答案版|功能测试样例/.test(f)) return '教师用';
  if (/私有档案|勿发/.test(d) && /达成|教师|答案/.test(f)) return '教师用';
  if (f.endsWith('.pdf') || /打印|无答案/.test(f)) return '纸面卷';
  if (f.endsWith('.html')) return '交互页';
  return '作业件';
}

// 元数据：题数/建议时长/有无答案/线上路由
function metaOf(rel) {
  const f = basename(rel);
  const bits = [];
  const full = join(ROOT, rel);
  if (f.endsWith('.html')) {
    let parsed = false;
    try {
      const t = readFileSync(full, 'utf-8');
      const qm = t.match(/__QUIZ__\s*=\s*(\{[^\n]*\})/); // __QUIZ__ 是单行 JSON
      if (qm) {
        const quiz = JSON.parse(qm[1]);
        const n = (quiz.defaultQuestions || quiz.questions || []).length;
        if (n) { bits.push(`${n}题`); parsed = true; }
        const dur = quiz.meta && quiz.meta.durationMin;
        if (dur) bits.push(`建议${dur}分钟`);
        bits.push('自带判分');
      }
    } catch { /* 解析失败走文件名兜底 */ }
    if (!parsed) { const m = f.match(/(\d+)\s*题/); if (m) bits.push(`${m[1]}题`); }
  } else {
    const m = f.match(/(\d+)\s*题/); if (m) bits.push(`${m[1]}题`);
  }
  if (/无答案/.test(f)) bits.push('无答案');
  else if (/答案|评分细则|教师|讲评/.test(f)) bits.push('含答案');
  const route = srcToRoute.get(rel);
  if (route) bits.push(`✅线上 \`${route}\``);
  return bits.length ? '　· ' + bits.join(' · ') : '';
}

function walk(dir, acc) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP_DIR.test(p)) walk(p, acc); continue; }
    const rel = p.slice(ROOT.length + 1);
    if (SKIP_DIR.test(rel)) continue;
    const ext = e.name.slice(e.name.lastIndexOf('.')).toLowerCase();
    if (!EXT.has(ext) || !KW.test(e.name) || EXCLUDE.has(rel)) continue;
    acc.push(rel);
  }
}

const roots = readdirSync(ROOT)
  .filter((d) => d.startsWith('00_课程总控') || /^0\d_第0?\d章/.test(d))
  .map((d) => join(ROOT, d)).filter((d) => statSync(d).isDirectory());

const items = [];
for (const r of roots) walk(r, items);

const sections = new Map(); // chap → rows
for (const rel of items) {
  const m = rel.match(/^0(\d)_第0?\d章/);
  const sec = m ? `第 ${Number(m[1])} 章` : '总控/期末命题区（跨章总库）';
  const disp = rel.replace(/^(0\d|00)_/, ''); // 显示径剥掉编号前缀
  const row = `- \`${classify(rel)}\`　_${disp}_${metaOf(rel)}`;
  (sections.get(sec) || sections.set(sec, []).get(sec)).push(row);
}

const order = (a, b) => a.localeCompare(b, 'zh-Hans-CN');
const counts = { 交互页: 0, 纸面卷: 0, 作业件: 0, 教师用: 0 };
const secKeys = [...sections.keys()].sort((a, b) => {
  const na = a.match(/\d+/), nb = b.match(/\d+/);
  return na && nb ? +na[0] - +nb[0] : na ? -1 : 1;
});

let out = `# 全课程考题总账（按章索引）

> 生成：node scripts/build-exam-ledger.mjs（EduCog-Micro 仓库）· 扫描口径见脚本头注释。
> 规矩：交互作答页住章 \`04_作业与测试/\` 或课包内；线上部署注册 \`kind:'quiz'\` 进 lesson-notes（✅ 标记=线上已部署，只标交互作答件本体）；教师用件与打印卷不上线。
> 在线身份：部署件与本地件共用"考核身份桥"——平台登录态自动带入姓名/学号/班级，提交后自动回写 QuizAttempt 落库；本地手工填写兜底。
`;

for (const sec of secKeys) {
  const rows = sections.get(sec).sort(order);
  const c = { 交互页: 0, 纸面卷: 0, 作业件: 0, 教师用: 0 };
  for (const r of rows) { const t = r.match(/`(.+?)`/)[1]; c[t]++; counts[t]++; }
  out += `\n## ${sec}（${rows.length} 件：交互 ${c['交互页']} / 纸面 ${c['纸面卷']} / 作业 ${c['作业件']} / 教师 ${c['教师用']}）\n\n` + rows.join('\n') + '\n';
}
out += `\n> 全站合计 ${items.length} 件：交互 ${counts['交互页']} / 纸面 ${counts['纸面卷']} / 作业 ${counts['作业件']} / 教师 ${counts['教师用']}。\n`;

const ledgerPath = join(ROOT, LEDGER_REL);
if (CHECK) {
  const cur = existsSync(ledgerPath) ? readFileSync(ledgerPath, 'utf-8') : '';
  console.log(cur === out ? 'check: 总账与扫描一致' : 'check: 总账有漂移——跑不带 --check 重写');
  process.exit(cur === out ? 0 : 1);
}
writeFileSync(ledgerPath, out);
console.log(`写入 ${LEDGER_REL}：${items.length} 件 / ${secKeys.length} 区`);
