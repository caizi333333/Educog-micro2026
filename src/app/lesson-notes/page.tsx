'use client';

// 讲解笔记（试运行）
// ---------------------------------------------------------------------------
// 平台已有"图谱定位 → 动画学习 → 专项测评 → 薄弱补学 → 仿真实践 → 复测"的闭环，
// 缺的是闭环里 STEP 02 那一环的"讲透"：把单元 2 的硬件结构、单元 3 的指令系统
// 按知识点逐条拆开，每篇含讲解 / 疑点 / 自测三栏。
//
// 内容本身是自包含的静态 HTML，按单元放在 /resources/course/courseware/u2/、u3/ 下，
// 与既有的 lab-report PDF、diagrams SVG 同级。本页只做外壳：单元切换 + 页签 + 同源 iframe。
// 这样讲解页可以单独迭代、单独深链，不进入平台构建，也不与平台的样式和全局 id
// 发生任何耦合。
//
// 同源 iframe 在平台现有安全头下是允许的：CSP frame-src 'self'，
// 且 /resources/* 被显式放宽为 X-Frame-Options: SAMEORIGIN（见 next.config.ts）。
//
// 讲解笔记只对已登录且已加入班级的学生，以及教师、管理员开放。
// 登录后由 AppLayout 提供侧边栏，本页只出内容，不重复顶栏。
//
// 讲解页里指向别篇的链接（含跨单元，如第 3 章指向第 2 章的 P0~P3 口），嵌在这里时
// 由讲解页 postMessage {type:'lesson-note:open', file, hash} 交给外壳切单元、切页签，
// 不在 iframe 里再套一层讲解页。只收同源消息，只认下面登记过的篇目。
// 深链：/lesson-notes?note=u3-jump 直接打开某一篇，?unit=5#int-2 打开第 5 章总览的那一节。
// ?unit=5#hex-split 与 ?note=u5-lesson-3#hex-split 打开第 3 次课，iframe 保留 #hex-split。
// 第 2 章 ?unit=2#u2-lesson-b 打开第 2 次课的第一篇，?note=u2-memory 仍打开存储器。
// ?unit=2#bus 与 ?note=u2-bus#bus 打开总线结构。练一练默认折叠，学生再展开。
// ?unit=4#s-map 打开课堂互动台的 111 条全景。练一练默认折叠。
// 深链 hash 写进 iframe；外壳没有同名锚点，进页后把课件区滚进视口。
// 页内 hash 要写进 iframe 的地址；外壳自己吃掉 hash 时，#int-2 会停在本章主线，对比短片不出现。
// 当前位置写成「章 › 课次 › 小节」。点上一层回到那一层；「回课次」仍回课次入口，不靠浏览器后退。
// ---------------------------------------------------------------------------

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Maximize2, Minimize2, NotebookPen, Share2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { CellSwitch, CellSwitchItem, CoursewareSeam, SurfaceKicker, cellSurfaceClass } from '@/components/shared/Cell';
import { PublicSiteHeader } from '@/components/shared/PublicSiteChrome';
import {
  readEmbeddedSection,
  resolveLessonDeepLink,
  resolveLessonVisit,
  standaloneCoursewareHref,
} from '@/lib/classroom-sections';
import {
  lessonEntryHref,
  lessonEntryTarget,
  lessonPlace,
  lessonPlaceHref,
  observeCoursewareInput,
  scrollLessonCoursewareIntoView,
  type LessonPlaceCrumb,
} from '@/lib/lesson-shell';
import { scrollLeftForChip } from '@/lib/reveal-horizontal-chip';
import { U2_LESSONS, u2LessonForFile } from '@/lib/u2-lessons';
import { useLearningPresence } from '@/hooks/useLearningPresence';
import { cn } from '@/lib/utils';
import { DragMatchPractice } from '@/components/practice/DragMatchPractice';
import { ADDRESSING_MODE_BOARD, CPU_STRUCTURE_BOARD, EXTERNAL_BUS_BOARD, INSTRUCTION_TEAMS_BOARD, INTERRUPT_IE_ENABLE_BOARD, INTERRUPT_PRIORITY_BOARD, INTERRUPT_SOURCE_FLAG_BOARD, INTERRUPT_VECTOR_BOARD, MEMORY_REGION_BOARD, SERIAL_BAUD_TH1_BOARD, SERIAL_SCON_BITS_BOARD, TCON_CONTROL_BITS_BOARD, TIMER_TMOD_BOARD, type MatchBoard } from '@/lib/practice-match';

type NoteKind = 'interactive' | 'video' | 'lab' | 'quiz' | 'cheatsheet' | 'game';
type CatalogFilter = 'all' | 'recommended' | NoteKind;

const NOTE_KIND_META: Readonly<Record<NoteKind, { label: string; short: string; badgeClass: string }>> = {
  interactive: {
    label: '交互演示',
    short: '⚡ 交互演示',
    badgeClass: 'border-cyan-400/35 bg-cyan-400/12 text-cyan-200',
  },
  video: {
    label: '讲解视频',
    short: '🎬 讲解视频',
    badgeClass: 'border-violet-400/35 bg-violet-400/15 text-violet-200',
  },
  lab: {
    label: '实验仿真',
    short: '🔬 实验仿真',
    badgeClass: 'border-emerald-400/35 bg-emerald-400/15 text-emerald-200',
  },
  quiz: {
    label: '随堂测验',
    short: '📝 随堂测验',
    badgeClass: 'border-rose-400/35 bg-rose-400/15 text-rose-200',
  },
  cheatsheet: {
    label: '速查资料',
    short: '📄 速查资料',
    badgeClass: 'border-amber-300/35 bg-amber-300/14 text-amber-200',
  },
  game: {
    label: '趣味闯关',
    short: '🎮 趣味闯关',
    badgeClass: 'border-fuchsia-400/35 bg-fuchsia-400/15 text-fuchsia-200',
  },
};

type LessonNote = {
  /** 静态文件名（不含扩展名），同时用作 tab key */
  file: string;
  /** 跨章聚合专区（如趣味游戏馆）可指定各自真实目录 */
  base?: string;
  title: string;
  /** 一句话点出这一篇要破的那个误解 */
  sub: string;
  /** 对应 knowledge-points.ts 中的知识点 id，用于回跳图谱 */
  pointId: string;
  /** 图谱按钮上显示的知识点名，缺省同 title */
  pointName?: string;
  /** 资源类型：用于全课目录筛选与卡片徽章 */
  kind: NoteKind;
  /** 课堂主讲推荐 */
  recommended?: boolean;
  /** 口径标签（如 0872 / 3084） */
  track?: string;
};

type LessonUnit = {
  /** 单元号，同时是教材章号（实验专区使用 11） */
  id: number;
  name: string;
  /** 顶部单元条显示名，缺省为 `单元 ${id} · ${name}` */
  chipLabel?: string;
  /** 页脚教材说明，缺省为教材对应章 */
  textbookLabel?: string;
  base: string;
  notes: readonly LessonNote[];
  /** 试运行横幅中间那句 */
  bannerMid: React.ReactNode;
  intro: string;
  figures: string;
};

const U1_NOTES: readonly LessonNote[] = [
  { file: 'u1-overview', title: '第 1 章交互总览', sub: '单片机定位对比 · 二/十/十六进制与位权点击 · 80C51 一口一题', pointId: '1.1', pointName: '单片机概述与数制', kind: 'interactive', recommended: true },
] as const;

const U2_NOTES: readonly LessonNote[] = [
  { file: 'u2-cpu-structure', title: 'CPU 结构', sub: '运算器、控制器与那几个"记事本"', pointId: '2.1', kind: 'interactive', recommended: true },
  { file: 'u2-memory', title: '存储器组织', sub: '地址会重号，靠指令区分', pointId: '2.2', kind: 'interactive' },
  { file: 'u2-io-port', title: 'I/O 接口', sub: '四张位结构图其实是同一张图', pointId: '2.3', kind: 'interactive' },
  { file: 'u2-clock-timing', title: '时钟与时序', sub: '四种周期是套娃，不是并列', pointId: '2.4', kind: 'interactive' },
  { file: 'u2-reset', title: '复位系统', sub: '一个高电平，把全机拨回原点', pointId: '2.5', kind: 'interactive' },
  { file: 'u2-bus', title: '总线结构', sub: 'P0 为什么要"分时"，P2 为什么不用', pointId: '2.6', kind: 'interactive', recommended: true },
] as const;

const U3_NOTES: readonly LessonNote[] = [
  { file: 'u3-video', title: '讲解视频', sub: '寻址收官：变址·相对·位，11 分 49 秒', pointId: '3.1', pointName: '寻址方式', kind: 'video', recommended: true },
  { file: 'u3-overview', title: '第 3 章交互总览', sub: '先选第 1–4 次课，再进原子页；#addressing 等旧锚点仍打开原来那一节', pointId: '3', pointName: '指令系统', kind: 'interactive', recommended: true },
  { file: 'u3-review', title: '第 3 章全复习速通', sub: '寻址符号 · 指令设计所以然 · 高频精巧写法一页串讲', pointId: '3', pointName: '指令系统总复习', kind: 'cheatsheet' },
  // 原子页仍在 u3/ 目录。总览只做四次课入口，链过去，不再把全文嵌进 DATA。
  // 旧 ?note=u3-jump 等别名仍打开总览对应锚点（见 NOTE_ALIAS），总览再进原子页。#lesson-a 留给第 5 章，第 3 章课次用 #u3-lesson-a。
] as const;

const U4_NOTES: readonly LessonNote[] = [
  { file: 'u4-video', title: '讲解视频', sub: '第一讲精讲版：伪指令到查表，约 25 分钟', pointId: '3.5', pointName: '控制转移（前置）', kind: 'video', recommended: true },
  { file: 'u4-classroom', title: '课堂互动台', sub: '先选回炉、两次课或自测；#p-rev / #p-run / #p-quiz 仍打开原屏', pointId: '3.5', pointName: '控制转移（前置）', kind: 'interactive', recommended: true },
  { file: 'u4-structures', title: '第 2 次课 · 4.3 基本程序结构', sub: '分支判断、JMP @A+DPTR 散转、DJNZ 循环与子程序专题步进演练', pointId: '3.5', pointName: '4.3 程序结构', kind: 'interactive' },
  { file: 'u4-quiz-mock', title: '第 1–4 章复习摸底测试', sub: '31题 · 第1–4章摸底（0872） · 判分+逐题解析', pointId: '3.5', pointName: '汇编程序设计', kind: 'quiz', track: '0872' },
  { file: 'u4-quiz-51', title: '复习测试 51 题（第 1–5 章）', sub: '51题 · 第1–5章复习（0872） · 判分+薄弱点诊断', pointId: '3.5', pointName: '汇编程序设计', kind: 'quiz', track: '0872' },
  { file: 'u4-quiz-50', title: '综合复习测试 50 题 · 重点版', sub: '50题 · 高频考点重点版（0872） · 判分+解析', pointId: '3.5', pointName: '汇编程序设计', kind: 'quiz', track: '0872' },
  { file: 'u4-quiz-81', title: '综合复习测试 81 题（第 1–6 章）', sub: '81题 · 第1–6章综合（0872） · 判分+逐题解析', pointId: '3.5', pointName: '汇编程序设计', kind: 'quiz', track: '0872' },
] as const;

const U5_NOTES: readonly LessonNote[] = [
  { file: 'u5-overview', title: '第 5 章交互总览', sub: '先选中断或定时，再进第 1–3 次课；⑭装值见课堂页 #hex-split', pointId: '5', pointName: '中断系统', kind: 'interactive', recommended: true },
  { file: 'u5-knowledge', title: '知识导览', sub: '三次课入口与媒资；#int-2 等深链仍回总览', pointId: '5', pointName: '中断系统', kind: 'cheatsheet' },
  { file: 'u5-lesson-3', title: '第 3 次课 · 定时与收口', sub: '⑭装值起；÷256 拆字节在 #hex-split', pointId: '6.3', pointName: '定时器应用', kind: 'interactive', recommended: true },
  { file: 'u5-timer-reload', title: '定时器计数与重装互动台', sub: '实时观测 TH/TL 加 1 溢出、方式 1 十六位初值与方式 2 自动重装', pointId: '6.2', pointName: '定时器工作方式', kind: 'interactive' },
  { file: 'u5-quiz-interrupt', title: '中断系统课堂小测', sub: '10题 · 中断当堂（0872） · 判分+逐题解析', pointId: '5', pointName: '中断系统', kind: 'quiz', track: '0872' },
  { file: 'u5-quiz-timer', title: '定时器课堂小测', sub: '10题 · 定时器当堂（0872） · 装值/方式/溢出判分', pointId: '6.2', pointName: '定时器工作方式', kind: 'quiz', track: '0872' },
] as const;

const U6_NOTES: readonly LessonNote[] = [
  { file: 'u6-overview', title: '第 6 章串口交互台', sub: '帧动画（低位在前）· SCON/PCON(87H) · 波特率精算 · 多机点名 · B机找茬', pointId: '7', pointName: '串行通信', kind: 'interactive', recommended: true },
  { file: 'u6-lab', title: '串行通信工程应用实验室', sub: '双机收发握手、11.0592MHz 波特率误差对比与典型工程调试沙盒', pointId: '7.3', pointName: '串口工程应用', kind: 'lab' },
  { file: 'u6-quiz', title: '随堂 15 题自诊', sub: '15题 · 串口随堂自诊 · 10单选+5填空实时判分', pointId: '7.2', pointName: '89C51串口', kind: 'quiz' },
  { file: 'u6-quiz-baud3', title: '波特率计算 3 题', sub: '3题 · 波特率精算入门（0872） · 分步判分+解析', pointId: '7.2', pointName: '89C51串口', kind: 'quiz', track: '0872' },
  { file: 'u6-quiz-baud334', title: '波特率专项题库 334 题', sub: '334题 · 波特率专项题库（0872） · 题组抽练判分', pointId: '7.2', pointName: '89C51串口', kind: 'quiz', track: '0872' },
  { file: 'u6-cheatsheet', title: '核心考点一页通（静态打印）', sub: '零动态依赖！旧浏览器/手机/考前冲刺一键看全公式、模板、多机4拍与避坑', pointId: '7', pointName: '串行通信', kind: 'cheatsheet' },
  { file: 'u6-directory', title: '本章目录 · 全件索引', sub: '串口交互台/工程实验室/三套测验/一页通——第 6 章 6 件一页导览', pointId: '7', pointName: '串行通信', kind: 'cheatsheet' },
] as const;

const U7_NOTES: readonly LessonNote[] = [
  { file: 'u7-overview', title: '第 7 章并行扩展总览', sub: '三总线复用、74LS373 地址锁存、74LS138 译码片选与一口一题', pointId: '2.6', pointName: '并行扩展与三总线', kind: 'interactive', recommended: true, track: '0872 第 8 章' },
] as const;

const U8_NOTES: readonly LessonNote[] = [
  { file: 'u8-da-ad-stepper', title: '5 段程序单步演示台', sub: 'DAC单/双缓冲 · 例8-1三角↔锯齿波 · ADC 8路查询 · 例8-2中断（含原课件Bug对比）', pointId: '8.3', pointName: 'D/A与A/D程序', kind: 'interactive', recommended: true },
  { file: 'u8-3d-workbench', title: '3D 交互演示与试教台', sub: 'CD4051 64路扩展 · LF198 定格 · DAC双曲线实时拖 · ADC 8步天平 · 图8-17联动', pointId: '8', pointName: 'A/D与D/A转换', kind: 'interactive', recommended: true },
  { file: 'u8-quiz-part1', title: '上节随堂测 10 题（多路开关）', sub: '10题 · A1 多路开关随堂测 · 互动判分+附纸质卷', pointId: '8', pointName: '多路开关与S/H', kind: 'quiz' },
  { file: 'u8-quiz-part2', title: '下节随堂测 10 题（D/A 与 A/D）', sub: '10题 · A2 DAC/ADC 随堂测 · 互动判分+附纸质卷', pointId: '8.3', pointName: 'DAC0832与ADC0809', kind: 'quiz' },
  { file: 'u8-exam-pack', title: '压轴大题与速查资料包', sub: '精选2道期末大题、5段程序一页速查卡、A3全课导图与实验一二上机单 PDF 一站下载', pointId: '8', pointName: '期末压轴资料', kind: 'cheatsheet', recommended: true },
  { file: 'u8-cheatsheet', title: '核心考点一页通（静态打印）', sub: '10秒口地址破译 · CD4051 32路直连INH · DAC公式与INC DPH · ADC双模板', pointId: '8', pointName: 'A/D与D/A转换', kind: 'cheatsheet' },
  { file: 'u8-overview', title: '三芯真DIP引脚交互台', sub: '三芯真DIP引脚透视 · 口地址拼图 · R-2R与双道船闸 · 图8-17慢动作与计算器', pointId: '8', pointName: 'A/D与D/A转换', kind: 'interactive' },
  { file: 'u8-quiz', title: '综合 10 题小测（3084）', sub: '10题 · 模拟量接口综合（3084） · 判分+解析', pointId: '8', pointName: 'A/D与D/A转换', kind: 'quiz', track: '3084' },
  { file: 'u8-quiz-midterm', title: '第 1–6 章前置期中复习测试', sub: '50题 · 第1–6章期中复习（3084） · 判分+逐题解析', pointId: '8', pointName: '期中复习测试', kind: 'quiz', track: '3084' },
  { file: 'u8-directory', title: '本章目录 · 全件索引', sub: '3D试教台/5段程序单步/五套测验/速查包——第 8 章 10 件一页导览', pointId: '8', pointName: 'A/D与D/A转换', kind: 'cheatsheet' },
  { file: 'u8-exam-bank', title: '备考大题库 700 题', sub: '700题 · 第1–11章刷题+随机抽卷（3084） · 判分+抽卷引擎', pointId: '8', pointName: '备考大题库', kind: 'quiz', track: '3084' },
] as const;

const U9_NOTES: readonly LessonNote[] = [
  { file: 'u9-overview', title: '第 9 章人机接口总览', sub: '矩阵键盘行列扫描、LED/数码管动态消影与一口一题', pointId: '8', pointName: '人机交互接口', kind: 'interactive', recommended: true, track: '0872 删减 / 3084' },
  { file: 'u9-quiz-paper1', title: '卷一 · 必考：人机接口', sub: '21题 · 卷一必考人机接口（3084） · 判分+逐题解析', pointId: '8', pointName: '人机交互接口', kind: 'quiz', track: '3084' },
  { file: 'u9-quiz-paper2', title: '卷二 · 选考：AD/DA 模拟量接口', sub: '20题 · 卷二选考 ADDA（3084） · 判分+逐题解析', pointId: '8', pointName: 'A/D与D/A转换', kind: 'quiz', track: '3084' },
] as const;

const LABS_NOTES: readonly LessonNote[] = [
  { file: 'labs-exp2-lsd1', title: '实验二 · 流水灯 LSD1 仿真器', sub: '在线演练 RL/RR 移位、低电平点亮极性与软件延时节拍', pointId: '2.3', pointName: '实验二流水灯', kind: 'lab', recommended: true },
  { file: 'labs-exp2-guide', title: '实验二 · 流水灯课堂实操指导', sub: 'EM3 / 普中-6 实物接线图、JP10/JP11 跳线核对与上机排错单', pointId: '2.3', pointName: '实验二接线指导', kind: 'lab', recommended: true },
  { file: 'labs-exp3-guide', title: '实验三 · 定时器方波课堂指导', sub: 'B1E0H 定时初值核对、实物接线图与示波器测频要点', pointId: '6.2', pointName: '实验三定时器', kind: 'lab', recommended: true },
  { file: 'labs-exp8-motor', title: '实验八 · 电机控制仿真台', sub: 'Keil 风格四相八拍步进拍序与 PWM 调速教学仿真', pointId: '9', pointName: '实验八电机控制', kind: 'lab', track: '3084' },
  { file: 'labs-directory', title: '实验专区目录 · 全件索引', sub: '实验二仿真与接线指导/实验三定时器/实验八电机仿真——一页导览', pointId: '9', pointName: '实验专区', kind: 'cheatsheet' },
] as const;

const GAMES_NOTES: readonly LessonNote[] = [
  { file: 'u8-cd4051-wiring-game', base: '/resources/course/courseware/u8', title: '芯连线 · CD4051 模拟通道闯关实验室（6关）', sub: '1变16/32/64 拖拽连线 · 门电路与74LS139/138双版本 · 实时示波器波形 · 随机抽查与故障排雷', pointId: '8', pointName: '多路开关与S/H', kind: 'game', recommended: true },
  { file: 'u8-adc0809-wiring-game', base: '/resources/course/courseware/u8', title: '芯连线 · ADC0809×80C51 接口闯关实验室（4关）', sub: 'P0/ABC/ALE/START/EOC/OE 真实引脚拖拽连线 · 查询与中断双模式 · 8路三步巡检示波', pointId: '8.3', pointName: 'DAC0832与ADC0809', kind: 'game', recommended: true },
  { file: 'u7-bus-decoder-game', base: '/resources/course/courseware/u7', title: '芯总线 · 74LS138 地址译码与三总线连线实验室（4关）', sub: '74LS373锁存 · 74LS138译码 · 2764/6264/8255A扩展 · 实时64KB映射与冲突排雷', pointId: '2.6', pointName: '并行扩展与三总线', kind: 'game', recommended: true },
  { file: 'u2-chip-memory-lab', base: '/resources/course/courseware/u2', title: '芯封装 · 80C51 DIP-40 引脚与片内存储装配台（4关）', sub: '最小系统晶振复位接线 · P3第二功能贴装 · 00H-FFH存储大厦与重号总线调度', pointId: '2.2', pointName: '存储器与引脚结构', kind: 'game', recommended: true },
  { file: 'u5-timer-minesweeper', base: '/resources/course/courseware/u5', title: '芯排雷 · 定时器内部电路探针排障实验室（3场景）', sub: 'SVG定时器内部框图探针(TP1-TP12) · 信号断流脉冲与CRT示波 · TR0/EA/重装/GATE排障', pointId: '6.2', pointName: '定时器工作方式', kind: 'game', recommended: true },
  { file: 'u5-sfr-ignition-lab', base: '/resources/course/courseware/u5', title: '芯点火 · 80C51 寄存器拨码点火台（6关+PK）', sub: 'TMOD/TCON/IE/IP/SCON/PCON 实体拨码 · 实时示波器/抢占/多机演示 · 汇编实时生成 · 同桌6位挑战码PK', pointId: '5', pointName: '中断与定时核心死穴', kind: 'game', recommended: true },
  { file: 'u1-radix-match-game', base: '/resources/course/courseware/u1', title: '芯译码 · 数制与编码速配实验室（3模式）', sub: '二/十/十六进制连线 + 16宫格BCD/补码消除 + 翻牌记忆 · 参数化防抄种子 · 8-Bit位权验算器', pointId: '1.1', pointName: '单片机概述与数制', kind: 'game', recommended: true },
] as const;

const LESSON_UNITS: readonly LessonUnit[] = [
  {
    id: 1,
    name: '绪论与数制',
    base: '/resources/course/courseware/u1',
    notes: U1_NOTES,
    bannerMid: (
      <>
        建立芯片全景与进制直觉：<b className="font-semibold text-amber-100">单片机定位 · 二/十六进制位权 · 一口一题</b>
      </>
    ),
    intro: '第 1 章从“为什么工业控制用单片机而不用通用 PC”切入，配套交互式数制转换与位权点击演示，帮零基础同学快速建立 8 位机字节、十六进制（H 后缀）和 BCD 码直觉。',
    figures: '第 1 章绪论：二进制/十六进制换算、BCD 码与 80C51 家族谱系',
  },
  {
    id: 2,
    name: '硬件结构',
    base: '/resources/course/courseware/u2',
    notes: U2_NOTES,
    bannerMid: (
      <>
        先选课次再进篇：<b className="font-semibold text-amber-100">片子里面 · 口和总线 · 节拍和开机</b>
      </>
    ),
    intro: '第 2 章六篇都还在，先分成三次课。每次只显示这一课的两篇，手机上不用横着滑。旧链接 ?note=u2-memory 仍打开原来那一篇。每篇仍是讲解、疑点和自测。CPU 结构这一篇可以练一练：把 6 块碎片放回运算器、控制器和其他寄存器。存储器组织这一篇也可以练一练：把片内四个区和片外数据存储器对上地址或访问方式。总线结构这一篇也可以练一练：把 P0、P2、ALE、PSEN、EA 和 RD/WR 对上各自的作用。',
    figures: '图 2-1 / 2-3 / 2-5~2-10，表 2-2 / 2-3 / 2-7',
  },
  {
    id: 3,
    name: '指令系统',
    base: '/resources/course/courseware/u3',
    notes: U3_NOTES,
    bannerMid: (
      <>
        先选课次再进小节：<b className="font-semibold text-amber-100">数在哪 · 怎么搬 · 怎么算 · 怎么跳 · 全复习速通</b>
      </>
    ),
    intro: '指令系统难在“看不见”：数从哪取、往哪去、为什么要这样设计。第 3 章总览先出四次课，再进原来的原子页，并新增「第 3 章全复习速通」一页串讲 111 条指令的核心逻辑。旧链接 ?note=u3-jump、#addressing 仍打开原来的那一节。',
    figures: '表 3-2~3-6 / 3-13 / 3-14，例 3-1~3-26',
  },
  {
    id: 4,
    name: '汇编语言程序设计',
    base: '/resources/course/courseware/u4',
    notes: U4_NOTES,
    bannerMid: (
      <>
        先选互动再进小节：<b className="font-semibold text-amber-100">讲解视频 · 课堂互动台 · 4.3 基本程序结构专练</b>
      </>
    ),
    intro: '第 4 章配套讲解视频、课堂互动台与 4.3 程序结构专题页。互动台先选一种练法：回炉（判对错、七种寻址、111 条）、第 1 次课（顺序与查表）、第 2 次课的分支散转、第 2 次课的循环与子程序、当堂自测。旧链接 #p-rev、#p-run、#p-quiz 仍分别落到判对错、例 4-7、自测。',
    figures: '例 4-1~4-16，伪指令 ORG / DB / DW / EQU / DATA / BIT',
  },
  {
    id: 5,
    name: '中断系统与定时器',
    base: '/resources/course/courseware/u5',
    notes: U5_NOTES,
    bannerMid: (
      <>
        先选课次再进小节：<b className="font-semibold text-amber-100">第 1 次课入门 · 第 2 次课案例 · 第 3 次课收口 · 定时器重装互动</b>
      </>
    ),
    intro: '第 5 章先选门：中断或定时。中断按三次课打开——第 1 次课入门（①–⑧）、第 2 次课案例（⑨–⑬）、第 3 次课装值与收口（⑭起），新增独立「定时器计数与重装互动台」。旧链接 #int-2 仍打开总览里的那一节；?unit=5#hex-split 打开第 3 次课里的 ÷256 拆字节。',
    figures: '课件第5章例5-1~5-9（无5-7）；向量 0003H/000BH/0013H/001BH/0023H',
  },
  {
    id: 6,
    name: '串行通信技术',
    base: '/resources/course/courseware/u6',
    notes: U6_NOTES,
    bannerMid: (
      <>
        五大互动模块 + 工程实验室：<b className="font-semibold text-amber-100">异步帧 · SCON/PCON(87H) · 波特率误差 · 多机点名 · 工程实验室</b>
      </>
    ),
    intro: '第 6 章（0872 大纲对应第 7 章 / 平台知识树单元 7）聚焦 80C51 串行通信：先在交互台逐位看清“低位 D0 在前”的 10/11 位异步帧，再动手拼 SCON（98H）并牢记 PCON=87H 不可位寻址，现已新增「串行通信工程应用实验室」用于双机握手与排错演练。',
    figures: 'SCON(98H) / SBUF(99H) / PCON(87H)；FDH(9600)·FAH(4800)·F4H(2400)·E8H(1200)',
  },
  {
    id: 7,
    name: '并行口与系统扩展',
    base: '/resources/course/courseware/u7',
    notes: U7_NOTES,
    bannerMid: (
      <>
        0872 智工核心重点：<b className="font-semibold text-amber-100">三总线复用 · 74LS373 地址锁存 · 74LS138 译码片选</b>
      </>
    ),
    intro: '第 7 章（0872 大纲对应第 8 章并行扩展；已修正本地历史命名错位）系统打通片外扩展三总线：P0 分时复用为何必须配 74LS373 + ALE 锁存低 8 位地址，P2 高位如何通过 74LS138/线选法译码出互不撞号的片选口地址，为第 8 章 ADC/DAC 口地址破译铺平道路。',
    figures: 'P0/P2/ALE/PSEN/RD/WR；74LS373 锁存器 · 74LS138 译码器 · 地址范围推算',
  },
  {
    id: 8,
    name: '模拟量接口（0872/3084）',
    base: '/resources/course/courseware/u8',
    notes: U8_NOTES,
    bannerMid: (
      <>
        零模电恐惧直通期末：<b className="font-semibold text-amber-100">5 段程序单步台 · 3D 交互台 · 上/下节各 10 题测 · 2 道压轴大题包</b>
      </>
    ),
    intro: '第 8 章（0872 智工与 3084 机电共用重讲升级版）以“黑盒化 + 单步演示”彻底打通多路开关（CD4051 64路/MT8816）、采样保持（LF198）、D/A（DAC0832 单/双缓冲与三角/锯齿波）及 A/D（ADC0809 8路查询与例 8-2 中断接力）。下方所有 8 个页签已按角色清晰标明，免横向拖动。',
    figures: '图 8-1 / 8-4 / 8-7 / 8-10~8-13 / 8-16 / 8-17；7FFFH · 0DFFFH · 0BFFFH · 7FF8H~7FFFH',
  },
  {
    id: 9,
    name: '人机交互接口',
    base: '/resources/course/courseware/u9',
    notes: U9_NOTES,
    bannerMid: (
      <>
        输入与显示闭环：<b className="font-semibold text-amber-100">矩阵键盘行列扫描 · LED/数码管动态消影 · 一口一题</b>
      </>
    ),
    intro: '第 9 章聚焦人机交互接口（0872 按删减口径主讲键盘与 LED，3084 覆盖数码管动态扫描与完整接口），通过交互示意拆解行列翻转/逐行扫描去抖与动态显示余晖原理。',
    figures: '独立按键消抖 · 4×4 矩阵键盘扫描 · 共阴/共阳数码管段码与动态消影',
  },
  {
    id: 11,
    name: '实验 1–8 仿真与指导',
    chipLabel: '实验专区 · 实验 1–8',
    textbookLabel: '配套实验一～实验八 · EM3 / 普中-6 80C51 教学实验台',
    base: '/resources/course/courseware/labs',
    notes: LABS_NOTES,
    bannerMid: (
      <>
        理论直通实验台：<b className="font-semibold text-amber-100">实验二流水灯仿真与接线 · 实验三定时器方波 · 实验八电机控制</b>
      </>
    ),
    intro: '将散落在备课文件夹里的实验交互网页统一收拢到此专区：课前可用 LSD1 仿真器与电机仿真台预演程序效果，上机时对照带高清实物图的课堂指导书核对跳线与波形。',
    figures: 'EM3 / 普中-6 实物接线图 · JP10/JP11 跳线 · B1E0H 定时初值 · 步进拍序',
  },
  {
    id: 12,
    name: '芯闯关 · 趣味游戏馆',
    chipLabel: '🎮 趣味闯关 · 芯游戏馆',
    textbookLabel: '全课程「芯系列」互动游戏馆 · 电路连线 · 排障扫雷 · 拨码点火 · 数制译码',
    base: '/resources/course/courseware/u8',
    notes: GAMES_NOTES,
    bannerMid: (
      <>
        玩中学透硬核考点：<b className="font-semibold text-amber-100">芯连线电路补全 · 芯排雷故障反推 · 芯点火寄存器 · 芯译码速配</b>
      </>
    ),
    intro: '统一深色实验室视觉与机理同构玩法，把数制编码、寄存器配置、定时器排障与 AD/多路开关硬件接线做成多关卡闯关挑战，玩过就能上手实操与应试。',
    figures: 'CD4051 / ADC0809 原理图连线 · 定时器示波排障 · SFR 拨码表 · 8-Bit 位权LED',
  },
] as const;

const DEFAULT_UNIT = LESSON_UNITS.find((unit) => unit.id === 2) ?? LESSON_UNITS[0]!;
const TOTAL_NOTES_COUNT = LESSON_UNITS.reduce((sum, unit) => sum + unit.notes.length, 0);

/**
 * Chapter 2 entry. Three lessons stay on screen; only the open lesson's two pages are tabs.
 *
 * @param props.activeFile - courseware file currently shown
 * @param props.onOpen - opens that file in the lesson-notes shell
 */
function Unit2ChapterNav({
  activeFile,
  onOpen,
}: {
  activeFile: string;
  onOpen: (file: string) => void;
}): React.JSX.Element {
  const lesson = u2LessonForFile(activeFile) ?? U2_LESSONS[0]!;
  const notesByFile = new Map(U2_NOTES.map((note) => [note.file, note]));
  return (
    <div className="flex max-w-full min-w-0 flex-col gap-[var(--space-2)]" data-u2-nav="chapter">
      <p className="text-xs leading-5 text-slate-500">先选第几次课。三次课都在这一屏，不用横着滑。</p>
      <div role="group" aria-label="第 2 章课次" className="grid grid-cols-2 gap-[var(--space-2)] min-[760px]:grid-cols-3">
        {U2_LESSONS.map((item) => {
          const selected = item.id === lesson.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                if (item.pages.some((page) => page.file === activeFile)) return;
                onOpen(item.pages[0].file);
              }}
              data-tone={selected ? 'notes' : 'shell'}
              data-state={selected ? 'active' : 'idle'}
              className={cellSurfaceClass({
                compact: true,
                active: selected,
                interactive: true,
                className: cn(
                  'flex min-h-11 min-w-0 flex-col items-start justify-center gap-[var(--space-1)] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60',
                  selected ? 'text-amber-50' : 'text-slate-300 hover:text-amber-100',
                ),
              })}
            >
              <span className="text-sm font-semibold leading-5">{item.title}</span>
              <span className="text-xs leading-4 opacity-70">{item.topics}</span>
            </button>
          );
        })}
      </div>
      <div role="tablist" aria-label="这一课的篇" className="grid grid-cols-2 gap-[var(--space-2)]">
        {lesson.pages.map((page) => {
          const note = notesByFile.get(page.file);
          if (!note) return null;
          const selected = note.file === activeFile;
          return (
            <button
              key={note.file}
              type="button"
              role="tab"
              id={`note-tab-${note.file}`}
              aria-selected={selected}
              aria-controls={`note-panel-${note.file}`}
              onClick={() => onOpen(note.file)}
              data-tone={selected ? 'course' : 'shell'}
              data-state={selected ? 'active' : 'idle'}
              className={cellSurfaceClass({
                compact: true,
                active: selected,
                interactive: true,
                className: cn(
                  'flex min-h-11 min-w-0 flex-col justify-center gap-[var(--space-1)] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60',
                  selected ? 'text-cyan-50' : 'text-slate-300 hover:text-cyan-100',
                ),
              })}
            >
              <span className="text-sm font-semibold leading-5">{note.title}</span>
              <span className="hidden text-xs leading-4 opacity-70 sm:block">{note.sub}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * 「章 › 课次 › 小节」 plus the explicit return to the lesson entry.
 * Ancestors are buttons. The last crumb is the screen the student is on.
 *
 * @param props.crumbs - trail from `lessonPlace`
 * @param props.onOpen - opens an ancestor in the shell
 * @param props.onReturn - 「回课次」, same destination as before this trail existed
 */
function LessonPlaceBar({
  crumbs,
  onOpen,
  onReturn,
  fullscreen,
}: {
  crumbs: readonly LessonPlaceCrumb[];
  onOpen: (crumb: LessonPlaceCrumb) => void;
  onReturn: () => void;
  fullscreen?: { active: boolean; onToggle: () => void };
}): React.JSX.Element {
  return (
    <div className="lesson-shell__where">
      <nav aria-label="当前位置" className="lesson-shell__crumbs">
        {crumbs.map((crumb, index) => {
          const here = index === crumbs.length - 1;
          const canOpen = !here && Boolean(crumb.file);
          return (
            <span key={crumb.id} className="lesson-shell__crumb">
              {index > 0 ? (
                <span aria-hidden="true" className="px-[var(--space-1)] text-sm text-slate-500">›</span>
              ) : null}
              {canOpen ? (
                <button
                  type="button"
                  onClick={() => onOpen(crumb)}
                  className="inline-flex min-h-11 max-w-full items-center rounded-md px-[var(--space-2)] text-left text-sm leading-5 text-slate-300 transition hover:bg-white/[0.05] hover:text-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
                >
                  <span className="sr-only">返回</span>
                  {crumb.label}
                </button>
              ) : (
                <span
                  aria-current={here ? 'page' : undefined}
                  className="inline-flex min-h-11 max-w-full items-center px-[var(--space-2)] text-left text-sm font-semibold leading-5 text-amber-50"
                >
                  {crumb.label}
                </span>
              )}
            </span>
          );
        })}
      </nav>
      <div className="flex shrink-0 items-center gap-[var(--space-2)]">
        {fullscreen ? (
          <button
            type="button"
            onClick={fullscreen.onToggle}
            title={fullscreen.active ? '退出全屏（Esc）' : '课件全屏显示'}
            aria-pressed={fullscreen.active}
            className="inline-flex min-h-11 items-center gap-[var(--space-1)] rounded-md border border-white/[0.1] bg-white/[0.04] px-[var(--space-3)] text-sm font-semibold text-slate-100 transition hover:border-cyan-300/40 hover:bg-cyan-300/[0.08] hover:text-cyan-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/70"
          >
            {fullscreen.active ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {fullscreen.active ? '退出全屏' : '全屏'}
          </button>
        ) : null}
        <button
          type="button"
          onClick={onReturn}
          title="回到本章课次入口，不使用浏览器后退"
          className="inline-flex min-h-11 items-center rounded-md border border-white/[0.1] bg-white/[0.04] px-[var(--space-3)] text-sm font-semibold text-slate-100 transition hover:border-amber-300/40 hover:bg-amber-300/[0.08] hover:text-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
        >
          回课次
        </button>
      </div>
    </div>
  );
}

function findNote(file: string): { unit: LessonUnit; note: LessonNote } | undefined {
  for (const unit of LESSON_UNITS) {
    const note = unit.notes.find((item) => item.file === file);
    if (note) return { unit, note };
  }
  return undefined;
}

// 历史文件名别名（如早期第 8 章程序演示台旧链接 ?note=da-ad-programs-stepper）
const FILE_ALIAS: Readonly<Record<string, string>> = {
  'da-ad-programs-stepper': 'u8-da-ad-stepper',
};

// 第 3 章原单页已并入总览：旧链接（?note=u3-classroom、页内跳转）改开总览对应一节
const NOTE_ALIAS: Readonly<Record<string, string>> = {
  // 整合后：七种寻址、课堂互动台、机器周期并入“寻址方式与机器周期”；29 条总表并入 MOV（原页在总览“备用资料”）
  'u3-isa-map': '#isa-map', 'u3-isa-design': '#isa-map', 'u3-addressing': '#addressing', 'u3-addressing-design': '#addressing',
  'u3-classroom': '#addressing', 'u3-machine-cycle': '#addressing', 'u3-transfer': '#transfer', 'u3-stack-push-pop': '#stack',
  'u3-mov-design': '#transfer', 'u3-movx-movc': '#movx-movc', 'u3-xch': '#xch',
  'u3-arith': '#arith', 'u3-logic': '#logic', 'u3-jump': '#jump', 'u3-bit': '#bit',
};

// 讲解页传来的 hash 只用于页内定位（如 #m=bit、#i=…），格式不对就丢掉
const HASH_PATTERN = /^#[\w=%.~-]{1,160}$/;
// 课件在 load 后还会延迟执行锚点滚动；留出时间再调整外壳。
const ANCHOR_SETTLE_MS = 200;
const ANCHOR_MAX_WAIT_MS = 10_000;

/**
 * One match cell above the iframe. Unit 2 mounts the CPU puzzle on
 * `u2-cpu-structure`, the memory map on `u2-memory`, and the external-bus
 * roles on `u2-bus`. Unit 4 mounts the instruction-team board on
 * `u4-classroom`. Unit 5 hosts six boards on the same note:
 * `#int-2` shows the vector board; `#int-4` shows the TCON bit board;
 * `#int-5` shows the IE enable board; `#int-6` shows the IP priority
 * board; other interrupt sections keep the source/flag board. The strip
 * stays collapsed until the student opens it. The timer door (`tmr-*`)
 * swaps in the TMOD board, including 动手练③ (`#tmr-hand`).
 */
function practiceBoardForNote(file: string, sectionId: string): MatchBoard | null {
  if (file === 'u6-overview') {
    if (sectionId === 'uart-baud') return SERIAL_BAUD_TH1_BOARD;
    return SERIAL_SCON_BITS_BOARD;
  }
  if (file === 'u5-overview') {
    if (sectionId.startsWith('tmr-')) return TIMER_TMOD_BOARD;
    if (sectionId === INTERRUPT_VECTOR_BOARD.sectionId) return INTERRUPT_VECTOR_BOARD;
    if (sectionId === TCON_CONTROL_BITS_BOARD.sectionId) return TCON_CONTROL_BITS_BOARD;
    if (sectionId === INTERRUPT_IE_ENABLE_BOARD.sectionId) return INTERRUPT_IE_ENABLE_BOARD;
    if (sectionId === INTERRUPT_PRIORITY_BOARD.sectionId) return INTERRUPT_PRIORITY_BOARD;
    return INTERRUPT_SOURCE_FLAG_BOARD;
  }
  if (file === 'u4-classroom') return INSTRUCTION_TEAMS_BOARD;
  if (file === 'u3-overview') return ADDRESSING_MODE_BOARD;
  if (file === 'u2-cpu-structure') return CPU_STRUCTURE_BOARD;
  if (file === 'u2-memory') return MEMORY_REGION_BOARD;
  if (file === 'u2-bus') return EXTERNAL_BUS_BOARD;
  return null;
}

export default function LessonNotesPage(): React.JSX.Element {
  const { user } = useAuth();
  const [activeFile, setActiveFile] = useState<string>(DEFAULT_UNIT.notes[0]!.file);
  // 已经打开过的篇目保持挂载：切回去时图上的端口、模式、自测进度都还在。
  const [mounted, setMounted] = useState<readonly string[]>([DEFAULT_UNIT.notes[0]!.file]);
  // 首次挂载时带上的页内定位；已挂载的篇目改 hash 走 frames 直接设
  const [initialHash, setInitialHash] = useState<Readonly<Record<string, string>>>({});
  // 每个单元上次看到哪一篇，切回该单元时回到那里
  const [lastInUnit, setLastInUnit] = useState<Readonly<Record<number, string>>>({});
  const [sectionId, setSectionId] = useState('');
  const [frameReady, setFrameReady] = useState<Readonly<Record<string, boolean>>>({});
  // Collapsed until the student opens 练一练. Deep links do not expand it.
  const [practiceOpen, setPracticeOpen] = useState(false);
  // 全课目录总览抽屉：默认收起保持沉浸阅读，点「全课目录总览」一键按类型筛选与检索
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogFilter, setCatalogFilter] = useState<CatalogFilter>('all');
  const [catalogQuery, setCatalogQuery] = useState('');
  // Bumped after a deep link or 「回课次」 so the courseware scrolls into view.
  const [coursewareScroll, setCoursewareScroll] = useState(0);
  const [courseFullscreen, setCourseFullscreen] = useState(false);
  const [fullscreenSupported, setFullscreenSupported] = useState(false);
  const frames = useRef(new Map<string, HTMLIFrameElement>());
  const unitStripRef = useRef<HTMLDivElement>(null);
  const coursewareRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setFullscreenSupported(Boolean(document.fullscreenEnabled));
    const sync = (): void => setCourseFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  const toggleCourseFullscreen = useCallback((): void => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void coursewareRef.current?.requestFullscreen();
    }
  }, []);
  const lastNavigationHref = useRef('');
  const activeFileRef = useRef(activeFile);
  const pendingAnchorAlignment = useRef<{ file: string; href: string } | null>(null);
  const frameInputCleanup = useRef<(() => void) | null>(null);
  activeFileRef.current = activeFile;

  const cancelAnchorAlignment = useCallback((): void => {
    pendingAnchorAlignment.current = null;
    frameInputCleanup.current?.();
    frameInputCleanup.current = null;
  }, []);

  const watchFrameInput = useCallback((frame: HTMLIFrameElement | null): void => {
    frameInputCleanup.current?.();
    frameInputCleanup.current = pendingAnchorAlignment.current
      ? observeCoursewareInput(frame, cancelAnchorAlignment)
      : null;
  }, [cancelAnchorAlignment]);

  const alignAfterAnchor = useCallback((file: string): void => {
    const request = pendingAnchorAlignment.current;
    if (!request || request.file !== file) return;
    // Some courseware performs its own anchor scroll after loading, which can
    // also scroll the outer page beneath the sticky location bar.
    window.setTimeout(() => {
      if (pendingAnchorAlignment.current !== request) return;
      if (activeFileRef.current !== file || window.location.href !== request.href) {
        cancelAnchorAlignment();
        return;
      }
      scrollLessonCoursewareIntoView(coursewareRef.current);
      cancelAnchorAlignment();
    }, ANCHOR_SETTLE_MS);
  }, [cancelAnchorAlignment]);

  const requestAnchorAlignment = useCallback((file: string): void => {
    const request = { file, href: window.location.href };
    pendingAnchorAlignment.current = request;
    // A frame may never finish loading; do not keep its observers indefinitely.
    window.setTimeout(() => {
      if (pendingAnchorAlignment.current === request) cancelAnchorAlignment();
    }, ANCHOR_MAX_WAIT_MS);
    watchFrameInput(frames.current.get(file) ?? null);
    try {
      if (frames.current.get(file)?.contentWindow?.location.pathname.endsWith(`/${file}.html`)) {
        alignAfterAnchor(file);
      }
    } catch { /* wait for the same-origin frame to load */ }
  }, [alignAfterAnchor, cancelAnchorAlignment, watchFrameInput]);

  useEffect(() => {
    window.addEventListener('wheel', cancelAnchorAlignment, { passive: true });
    window.addEventListener('touchstart', cancelAnchorAlignment, { passive: true });
    window.addEventListener('pointerdown', cancelAnchorAlignment, { passive: true });
    window.addEventListener('keydown', cancelAnchorAlignment);
    return () => {
      window.removeEventListener('wheel', cancelAnchorAlignment);
      window.removeEventListener('touchstart', cancelAnchorAlignment);
      window.removeEventListener('pointerdown', cancelAnchorAlignment);
      window.removeEventListener('keydown', cancelAnchorAlignment);
    };
  }, [cancelAnchorAlignment]);

  useEffect(() => {
    watchFrameInput(frames.current.get(activeFile) ?? null);
    return () => {
      frameInputCleanup.current?.();
      frameInputCleanup.current = null;
    };
  }, [activeFile, mounted, watchFrameInput]);

  const openNote = useCallback((rawFile: string, rawHash = '', mode: 'keep' | 'entry' = 'keep'): void => {
    const mappedFile = FILE_ALIAS[rawFile] ?? rawFile;
    const aliasHash = NOTE_ALIAS[mappedFile];
    const file = aliasHash ? 'u3-overview' : mappedFile;
    const hash = aliasHash ?? rawHash;
    const hit = findNote(file);
    if (!hit) return;
    const sectionFromHash = hash.startsWith('#') ? hash.slice(1) : '';
    if (/^[\w=%.~-]{1,64}$/.test(sectionFromHash)) setSectionId(sectionFromHash);
    else if (mode === 'entry') setSectionId('');
    if (file !== activeFileRef.current || mode === 'entry') setPracticeOpen(false);
    setActiveFile(file);
    setLastInUnit((prev) => (prev[hit.unit.id] === file ? prev : { ...prev, [hit.unit.id]: file }));
    // 「回课次」drops the section hash. openUnit still passes mode "keep", so
    // switching units does not wipe the section the student was reading.
    if (mode === 'entry' && !hash) {
      const frame = frames.current.get(file);
      let loadedHere = false;
      try {
        const win = frame?.contentWindow;
        loadedHere = Boolean(win && win.location.pathname.endsWith(`/${file}.html`));
        // A hub may navigate its existing frame to another courseware file.
        if (win && !loadedHere && win.location.pathname.startsWith('/resources/course/courseware/')) {
          win.location.replace(`${hit.note.base ?? hit.unit.base}/${file}.html`);
        }
        if (loadedHere && win?.location.hash) {
          const here = `${win.location.pathname}${win.location.search}`;
          const oldURL = win.location.href;
          const entryHash = file === 'u4-classroom' ? '#p-rev' : file === 'u5-lesson-3' ? '#p14' : '#home';
          // Select the entry through the courseware's existing hash handler,
          // then clear the URL without reloading and losing its answers.
          win.history.replaceState(win.history.state, '', `${here}${entryHash}`);
          win.dispatchEvent(new HashChangeEvent('hashchange', { oldURL, newURL: win.location.href }));
          win.history.replaceState(win.history.state, '', here);
          win.scrollTo(0, 0);
        }
      } catch {
        // 同源页面不会走到这里；src 去掉 hash 仍会重新打开课次入口。
      }
      if (!loadedHere) {
        setInitialHash((prev) => {
          if (!(file in prev)) return prev;
          const next = { ...prev };
          delete next[file];
          return next;
        });
      }
      if (!mounted.includes(file)) {
        setMounted((prev) => (prev.includes(file) ? prev : [...prev, file]));
      }
      return;
    }
    if (mounted.includes(file)) {
      const frame = frames.current.get(file);
      const win = hash ? frame?.contentWindow : null;
      let loadedHere = false;
      if (win) {
        try {
          loadedHere = win.location.pathname.endsWith(`/${file}.html`);
          // As with an entry without a hash, a hub frame may currently be on
          // a different courseware document despite retaining its old src.
          if (!loadedHere && win.location.pathname.startsWith('/resources/course/courseware/')) {
            win.location.replace(`${hit.note.base ?? hit.unit.base}/${file}.html${hash}`);
            return;
          }
        } catch {
          loadedHere = false;
        }
      }
      if (win && loadedHere) {
        try {
          // 用 replace 改 hash：不在浏览器历史里留一串页内跳转，"后退"仍是离开本页。
          // 相对地址会按外壳页解析（会把外壳整页套进框里），所以拼成讲解页自己的路径。
          // 同一个 hash 再点一次不会触发 hashchange，先清一下再设。
          // 同一篇换节靠课件自己的 hashchange 切页签。有的环境 replace 只改
          // location、不派发事件，#hex-split → #gate 就会只换面包屑。
          const here = `${win.location.pathname}${win.location.search}`;
          if (win.location.hash === hash) win.location.replace(`${here}#`);
          const oldURL = win.location.href;
          let hashNotified = false;
          const markHashNotified = (): void => { hashNotified = true; };
          win.addEventListener('hashchange', markHashNotified);
          try {
            win.location.replace(`${here}${hash}`);
            if (!hashNotified) {
              win.dispatchEvent(new HashChangeEvent('hashchange', { oldURL, newURL: win.location.href }));
            }
          } finally {
            win.removeEventListener('hashchange', markHashNotified);
          }
        } catch {
          // 同源页面不会走到这里；万一跨源就放弃定位，只切页签
        }
        // src 跟着当前 hash，避免属性停在第一次挂上的锚点。
        if (hash) setInitialHash((prev) => (prev[file] === hash ? prev : { ...prev, [file]: hash }));
        return;
      }
      // 默认篇在首屏就已经挂上，这时框里还是空白页。把 hash 写进 src，
      // 避免对空白页 replace，也让 #cpu 这类入口能滚到图 2-3。
      if (hash) setInitialHash((prev) => (prev[file] === hash ? prev : { ...prev, [file]: hash }));
      return;
    }
    if (hash) setInitialHash((prev) => ({ ...prev, [file]: hash }));
    setMounted((prev) => (prev.includes(file) ? prev : [...prev, file]));
  }, [mounted]);

  const openUnit = useCallback((unit: LessonUnit): void => {
    openNote(lastInUnit[unit.id] ?? unit.notes[0]!.file);
  }, [lastInUnit, openNote]);

  const returnToLesson = useCallback((): void => {
    const hit = findNote(activeFileRef.current);
    if (!hit) return;
    const entry = lessonEntryTarget(hit.unit.id, hit.note.file);
    setPracticeOpen(false);
    if (entry.hash) openNote(entry.file, entry.hash);
    else openNote(entry.file, '', 'entry');
    window.history.replaceState({}, '', lessonEntryHref(hit.unit.id, entry.hash));
    lastNavigationHref.current = window.location.href;
    if (entry.hash) requestAnchorAlignment(entry.file);
    setCoursewareScroll((generation) => generation + 1);
  }, [openNote, requestAnchorAlignment]);

  const openPlace = useCallback((crumb: LessonPlaceCrumb): void => {
    if (!crumb.file) return;
    const hit = findNote(crumb.file);
    if (!hit) return;
    const hash = crumb.hash ?? '';
    setPracticeOpen(false);
    if (hash) openNote(crumb.file, hash);
    else openNote(crumb.file, '', 'entry');
    window.history.replaceState({}, '', lessonPlaceHref(hit.unit.id, crumb.file, hash));
    lastNavigationHref.current = window.location.href;
    if (hash) requestAnchorAlignment(crumb.file);
    setCoursewareScroll((generation) => generation + 1);
  }, [openNote, requestAnchorAlignment]);

  // 讲解页里点了别篇的链接
  useEffect(() => {
    const onMessage = (event: MessageEvent): void => {
      if (event.origin !== window.location.origin) return;
      const data: unknown = event.data;
      if (typeof data !== 'object' || data === null) return;
      const { type, file, hash } = data as { type?: unknown; file?: unknown; hash?: unknown };
      if (type !== 'lesson-note:open' || typeof file !== 'string') return;
      openNote(file, typeof hash === 'string' && HASH_PATTERN.test(hash) ? hash : '');
    };
    window.addEventListener('message', onMessage);
    return (): void => window.removeEventListener('message', onMessage);
  }, [openNote]);

  useEffect(() => {
    let stopped = false;
    const read = (): void => {
      if (stopped) return;
      const frame = frames.current.get(activeFile);
      let loaded = false;
      try {
        const path = frame?.contentWindow?.location?.pathname ?? '';
        loaded = path.endsWith(`/${activeFile}.html`)
          || (activeFile === 'u3-overview' && path.startsWith('/resources/course/courseware/u3/') && path.endsWith('.html'));
      } catch {
        loaded = false;
      }
      // An unread frame has an empty hash. Keep the deep-link section until it loads.
      if (!loaded) return;
      const next = readEmbeddedSection(frame);
      setSectionId((previous) => (previous === next ? previous : next));
    };
    read();
    const timer = window.setInterval(read, 2000);
    return (): void => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [activeFile, mounted]);

  // 首访和浏览器前进、后退或同页 hash 切换都解析课件位置。
  const deepLinkRead = useRef(false);
  useEffect(() => {
    const readLocation = (initial = false): void => {
      const params = new URLSearchParams(window.location.search);
      const unitParam = params.get('unit');
      const unitId = unitParam != null && /^\d+$/.test(unitParam) ? Number(unitParam) : null;
      const hash = window.location.hash;
      const rawNote = params.get('note');
      const note = rawNote ? (FILE_ALIAS[rawNote] ?? rawNote) : null;
      if (!initial && hash) {
        let shellId = hash.slice(1);
        try { shellId = decodeURIComponent(shellId); } catch { /* keep raw id */ }
        if (shellId === 'main-content' || document.getElementById(shellId)) return;
      }
      const target = resolveLessonDeepLink({
        note,
        unitId,
        hash,
        alias: NOTE_ALIAS,
        notesInUnit: (id) => LESSON_UNITS.find((item) => item.id === id)?.notes.map((item) => item.file) ?? [],
        isKnownNote: (file) => Boolean(findNote(file)),
      });
      const explicitNote = Boolean(note && (findNote(note) || Object.prototype.hasOwnProperty.call(NOTE_ALIAS, note)));
      if (!target || (!initial && hash && !target.hash && !explicitNote)) return;
      openNote(target.file, target.hash);
      if (target.hash) {
        requestAnchorAlignment(target.file);
        setCoursewareScroll((generation) => generation + 1);
      }
    };
    const onNavigation = (): void => {
      // A single history traversal can emit both events for the same URL.
      if (lastNavigationHref.current === window.location.href) return;
      lastNavigationHref.current = window.location.href;
      readLocation();
    };
    if (!deepLinkRead.current) {
      deepLinkRead.current = true;
      lastNavigationHref.current = window.location.href;
      readLocation(true);
    }
    window.addEventListener('hashchange', onNavigation);
    window.addEventListener('popstate', onNavigation);
    return () => {
      window.removeEventListener('hashchange', onNavigation);
      window.removeEventListener('popstate', onNavigation);
    };
  }, [openNote, requestAnchorAlignment]);

  // The shell URL keeps the courseware hash. Nothing on this page has that id,
  // so the window stays at scrollY 0 until we move the frame into view.
  useEffect(() => {
    if (coursewareScroll === 0) return;
    scrollLessonCoursewareIntoView(coursewareRef.current);
  }, [coursewareScroll]);

  // 窄屏单元条横滑。深链落到靠后的单元时，把当前芯片滚进可视区。
  useEffect(() => {
    const strip = unitStripRef.current;
    const narrow = window.matchMedia?.('(max-width: 639px)')?.matches ?? false;
    if (!strip || !narrow) return;
    const chip = strip.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!chip) return;
    const stripBox = strip.getBoundingClientRect();
    const chipBox = chip.getBoundingClientRect();
    const next = scrollLeftForChip(
      {
        scrollLeft: strip.scrollLeft,
        clientWidth: strip.clientWidth,
        scrollWidth: strip.scrollWidth,
        stripLeft: stripBox.left,
      },
      { left: chipBox.left, width: chipBox.width },
    );
    if (next !== strip.scrollLeft) strip.scrollLeft = next;
  }, [activeFile]);

  const { unit: activeUnit, note: active } = findNote(activeFile) ?? { unit: DEFAULT_UNIT, note: DEFAULT_UNIT.notes[0]! };
  const practiceBoard = practiceBoardForNote(active.file, sectionId);
  const place = lessonPlace({
    unitId: activeUnit.id,
    unitName: activeUnit.name,
    noteFile: active.file,
    noteTitle: active.title,
    sectionId,
  });
  const practiceExpanded = Boolean(practiceBoard) && practiceOpen;
  const lessonVisit = resolveLessonVisit({
    unitId: activeUnit.id,
    noteFile: active.file,
    pointId: active.pointId,
    sectionId,
  });
  useLearningPresence('section', user?.role === 'STUDENT' ? {
    eventType: 'SECTION_VISIT',
    targetType: 'KNOWLEDGE_POINT',
    targetId: lessonVisit.targetId,
    moduleId: lessonVisit.moduleId,
    chapterId: lessonVisit.chapterId,
    metadata: {
      source: 'lesson-notes',
      route: '/lesson-notes',
      sectionId: lessonVisit.sectionId,
      noteFile: active.file,
      knowledgePointId: lessonVisit.knowledgePointId,
    },
  } : null);
  const mountedNotes = LESSON_UNITS.flatMap((unit) =>
    unit.notes.filter((note) => mounted.includes(note.file)).map((note) => ({ unit, note })));
  const isPublicShell = !user;
  const ContentLandmark: 'main' | 'div' = isPublicShell ? 'main' : 'div';

  // 知识图谱要登录才能进。访客直接给登录入口并带上 from，按平台既有写法
  // （见 HyperCoursesPage 的 SampleLessonPanel）——否则点进去会被中间件
  // 静默弹回登录页，访客也不知道为什么。
  const graphChapterId =
    activeUnit.id === 12
      ? Number.parseInt(active.pointId.split('.')[0] ?? '8', 10) || 8
      : activeUnit.id;
  const graphHref = `/knowledge-graph?chapter=${graphChapterId}&node=${encodeURIComponent(active.pointId)}`;
  const graphLinkHref = isPublicShell
    ? `/login?role=student&from=${encodeURIComponent(graphHref)}`
    : graphHref;

  const catalogCounts = useMemo(() => {
    const counts: Record<CatalogFilter, number> = {
      all: 0,
      recommended: 0,
      interactive: 0,
      game: 0,
      video: 0,
      lab: 0,
      quiz: 0,
      cheatsheet: 0,
    };
    for (const unit of LESSON_UNITS) {
      for (const note of unit.notes) {
        counts.all += 1;
        if (note.recommended) counts.recommended += 1;
        counts[note.kind] += 1;
      }
    }
    return counts;
  }, []);

  const filteredCatalog = useMemo(() => {
    const q = catalogQuery.trim().toLowerCase();
    return LESSON_UNITS.map((unit) => {
      const matched = unit.notes.filter((note) => {
        if (catalogFilter === 'recommended' && !note.recommended) return false;
        if (catalogFilter !== 'all' && catalogFilter !== 'recommended' && note.kind !== catalogFilter) return false;
        if (!q) return true;
        const hay = `${unit.name} ${unit.chipLabel ?? ''} ${note.title} ${note.sub} ${note.file} ${note.track ?? ''}`.toLowerCase();
        return hay.includes(q);
      });
      return { unit, notes: matched };
    }).filter((group) => group.notes.length > 0);
  }, [catalogFilter, catalogQuery]);

  const filteredCatalogTotal = filteredCatalog.reduce((sum, group) => sum + group.notes.length, 0);

  const openFromCatalog = useCallback((noteFile: string): void => {
    openNote(noteFile);
    setCatalogOpen(false);
    window.history.replaceState({}, '', `/lesson-notes?note=${noteFile}`);
    lastNavigationHref.current = window.location.href;
    setCoursewareScroll((generation) => generation + 1);
  }, [openNote]);

  return (
    <div
      className={cn(
        'animate-fade-in bg-[#070a0d] text-slate-100',
        isPublicShell ? 'min-h-screen' : '-m-4 min-h-[calc(100vh-3.5rem)] sm:-m-6',
      )}
    >
      {isPublicShell && (
        <>
          <a
            href="#main-content"
            className="fixed left-4 top-3 z-[100] inline-flex min-h-11 -translate-y-20 items-center rounded-md bg-cyan-200 px-4 text-sm font-semibold text-[#001014] shadow-xl transition-transform focus:translate-y-0 focus:outline-none focus:ring-2 focus:ring-cyan-50"
          >
            跳到主要内容
          </a>
          <PublicSiteHeader active="notes" />
        </>
      )}

      <ContentLandmark
        id={isPublicShell ? 'main-content' : undefined}
        tabIndex={isPublicShell ? -1 : undefined}
        className={isPublicShell ? 'outline-none' : undefined}
      >
        {/* 试运行标识：讲清楚这是什么、从哪来，不冒充正式栏目 */}
        <div className="border-b border-amber-300/20 bg-amber-300/[0.06]">
          <div className="lesson-shell__banner-inner">
            <span className="rounded-sm bg-amber-300 px-[var(--space-2)] py-[var(--space-1)] font-mono text-xs font-bold tracking-[0.14em] text-[#1a1206]">
              全课工作台
            </span>
            <p className="min-w-0 text-xs leading-5 text-slate-300 line-clamp-2 sm:line-clamp-none">
              {activeUnit.id === 11
                ? `实验专区「${activeUnit.name}」`
                : activeUnit.id === 12
                  ? `趣味专区「${activeUnit.name}」`
                  : `单元 ${activeUnit.id}「${activeUnit.name}」`}{' '}
              <b className="font-semibold text-amber-100">{activeUnit.notes.length} 篇</b>
              <span className="mx-[var(--space-2)] text-slate-600">·</span>
              {activeUnit.bannerMid}
              <span className="mx-[var(--space-2)] text-slate-600">·</span>
              全课程已统一收拢 9 章 + 实验/游戏专区共 {TOTAL_NOTES_COUNT} 项交互课件与视频
            </p>
          </div>
        </div>

        <div className="lesson-shell__column">
          <div className="lesson-shell__title-row">
            <div className="lesson-shell__title">
              <SurfaceKicker tone="notes">
                <NotebookPen aria-hidden="true" className="h-3.5 w-3.5" />
                {activeUnit.id === 11
                  ? `LABS · 实验专区 · ${activeUnit.name}`
                  : activeUnit.id === 12
                    ? `GAMES · 趣味闯关 · ${activeUnit.name}`
                    : `LESSON NOTES · 单元 ${activeUnit.id} · ${activeUnit.name}`}
              </SurfaceKicker>
              <h1 className="heading-gradient text-2xl font-semibold tracking-tight md:text-3xl">讲解笔记与交互课件中心</h1>
              <p className="hidden max-w-3xl text-sm leading-6 text-slate-400 sm:block">
                {activeUnit.intro}
                每篇都能单独读完，也能从知识图谱里的对应节点直接进来。
              </p>
            </div>
            <div className="lesson-shell__actions flex">
              <button
                type="button"
                aria-expanded={catalogOpen}
                onClick={() => setCatalogOpen((prev) => !prev)}
                className={cn(
                  'inline-flex min-h-11 shrink-0 items-center gap-[var(--space-2)] self-start rounded-md border px-[var(--space-3)] text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70',
                  catalogOpen
                    ? 'border-amber-300/60 bg-amber-300/18 text-amber-100'
                    : 'border-amber-300/35 bg-amber-300/[0.08] text-amber-100 hover:border-amber-300/60 hover:bg-amber-300/15',
                )}
              >
                <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5 fill-none stroke-current" strokeWidth="1.6">
                  <rect x="2" y="2" width="5" height="5" rx="1" />
                  <rect x="9" y="2" width="5" height="5" rx="1" />
                  <rect x="2" y="9" width="5" height="5" rx="1" />
                  <rect x="9" y="9" width="5" height="5" rx="1" />
                </svg>
                {catalogOpen ? '收起全课目录' : `全课目录总览 · ${TOTAL_NOTES_COUNT} 项`}
              </button>
              <Link
                href={graphLinkHref}
                className="hidden min-h-11 shrink-0 items-center gap-[var(--space-2)] self-start rounded-md border border-white/[0.1] bg-white/[0.04] px-[var(--space-3)] text-xs text-slate-200 transition hover:border-cyan-300/30 hover:bg-cyan-300/[0.06] hover:text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60 sm:inline-flex"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                在知识图谱中查看 {active.pointId} {active.pointName ?? active.title}
                {isPublicShell && <span className="text-slate-400">（需登录）</span>}
              </Link>
            </div>
          </div>

          {catalogOpen && (
            <section
              aria-label="全课交互资源目录"
              className="rounded-xl border border-amber-300/25 bg-[#0c1218] p-[var(--space-3)] shadow-2xl sm:p-[var(--space-4)]"
            >
              <div className="flex flex-col gap-[var(--space-3)] border-b border-white/[0.08] pb-[var(--space-3)]">
                <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
                  <div>
                    <h2 className="text-base font-semibold text-amber-50">全课程交互课件 · 讲解视频 · 实验仿真总目录</h2>
                    <p className="text-xs text-slate-400">
                      按章与角色分类整理，点击任意卡片即刻切换下方沉浸放映台（当前匹配 {filteredCatalogTotal} / {TOTAL_NOTES_COUNT} 项）。
                    </p>
                  </div>
                  <input
                    type="search"
                    value={catalogQuery}
                    onChange={(event) => setCatalogQuery(event.target.value)}
                    placeholder="搜索章节、芯片或关键词（如 DAC0832 / 波特率 / 流水灯）"
                    aria-label="搜索全课交互资源"
                    className="w-full rounded-lg border border-white/[0.12] bg-black/40 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-300/50 focus:outline-none sm:w-80"
                  />
                </div>
                <div className="flex flex-wrap gap-[var(--space-2)]" role="group" aria-label="按资源类型筛选">
                  {(
                    [
                      ['all', `全部 (${catalogCounts.all})`],
                      ['recommended', `⭐ 上课主推 (${catalogCounts.recommended})`],
                      ['interactive', `⚡ 交互演示 (${catalogCounts.interactive})`],
                      ['game', `🎮 趣味闯关 (${catalogCounts.game})`],
                      ['video', `🎬 讲解视频 (${catalogCounts.video})`],
                      ['lab', `🔬 实验仿真 (${catalogCounts.lab})`],
                      ['quiz', `📝 随堂测验 (${catalogCounts.quiz})`],
                      ['cheatsheet', `📄 速查资料 (${catalogCounts.cheatsheet})`],
                    ] as const
                  ).map(([key, label]) => {
                    const on = catalogFilter === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setCatalogFilter(key)}
                        className={cn(
                          'rounded-full border px-3 py-1.5 text-xs font-medium transition',
                          on
                            ? 'border-cyan-300/60 bg-cyan-300/15 text-cyan-100'
                            : 'border-white/[0.1] bg-white/[0.03] text-slate-300 hover:border-white/[0.25] hover:text-white',
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredCatalog.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-400">没有匹配的课件，试试清空关键词或切换筛选类别。</p>
              ) : (
                <div className="mt-[var(--space-3)] flex max-h-[60vh] flex-col gap-[var(--space-4)] overflow-y-auto pr-1">
                  {filteredCatalog.map(({ unit, notes }) => (
                    <div key={unit.id} className="flex flex-col gap-[var(--space-2)]">
                      <div className="flex items-center justify-between border-b border-white/[0.06] pb-1">
                        <h3 className="text-xs font-semibold tracking-wide text-amber-200">
                          {unit.id === 11
                            ? `实验专区 · ${unit.name}`
                            : unit.id === 12
                              ? `趣味闯关 · ${unit.name}`
                              : `第 ${unit.id} 章 · ${unit.name}`}
                        </h3>
                        <span className="font-mono text-[11px] text-slate-500">{notes.length} 项</span>
                      </div>
                      <div className="grid grid-cols-1 gap-[var(--space-2)] sm:grid-cols-2 lg:grid-cols-3">
                        {notes.map((note) => {
                          const isCurrent = note.file === activeFile;
                          const kindMeta = NOTE_KIND_META[note.kind];
                          return (
                            <button
                              key={note.file}
                              type="button"
                              onClick={() => openFromCatalog(note.file)}
                              className={cn(
                                'flex flex-col gap-1.5 rounded-lg border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60',
                                isCurrent
                                  ? 'border-cyan-300/60 bg-cyan-400/[0.1] text-cyan-50'
                                  : 'border-white/[0.08] bg-white/[0.025] text-slate-200 hover:border-amber-300/40 hover:bg-white/[0.05]',
                              )}
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className={cn('rounded border px-1.5 py-0.5 text-[10px] font-semibold', kindMeta.badgeClass)}>
                                  {kindMeta.short}
                                </span>
                                {note.recommended && (
                                  <span className="rounded border border-amber-300/40 bg-amber-300/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                                    ⭐ 主推
                                  </span>
                                )}
                                {note.track && (
                                  <span className="rounded border border-white/[0.12] bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-slate-300">
                                    {note.track}
                                  </span>
                                )}
                                {isCurrent && (
                                  <span className="ml-auto font-mono text-[10px] text-cyan-300">当前放映</span>
                                )}
                              </div>
                              <span className="text-sm font-semibold leading-5">{note.title}</span>
                              <span className="line-clamp-2 text-xs leading-4 text-slate-400">{note.sub}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          <LessonPlaceBar
            crumbs={place}
            onOpen={openPlace}
            onReturn={returnToLesson}
            fullscreen={fullscreenSupported ? { active: courseFullscreen, onToggle: toggleCourseFullscreen } : undefined}
          />

          <div className="lesson-shell__nav">
            {/* 单元切换：笔记色。覆盖第 1–9 章 + 实验专区；窄屏横滑，宽屏整洁折行。 */}
            <div className="lesson-shell__unit">
              <p className="font-mono text-xs text-slate-500 sm:hidden">左右滑动切换章节或实验专区</p>
              <CellSwitch ref={unitStripRef} label="选择单元" className="max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:pb-[var(--space-1)]">
                {LESSON_UNITS.map((unit) => {
                  const selected = unit.id === activeUnit.id;
                  return (
                    <CellSwitchItem
                      key={unit.id}
                      pressed={selected}
                      tone="notes"
                      onClick={() => openUnit(unit)}
                      className="inline-flex shrink-0 items-center gap-[var(--space-2)] text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60"
                    >
                      {unit.chipLabel ?? `单元 ${unit.id} · ${unit.name}`}
                      <span className="font-mono opacity-60">{unit.notes.length} 篇</span>
                    </CellSwitchItem>
                  );
                })}
              </CellSwitch>
            </div>

            {activeUnit.id === 2 ? (
              <Unit2ChapterNav activeFile={activeFile} onOpen={openNote} />
            ) : (
              <div
                role="tablist"
                aria-label={`单元 ${activeUnit.id} 讲解笔记`}
                className={cn(
                  'grid gap-[var(--space-2)]',
                  activeUnit.notes.length === 1
                    ? 'grid-cols-1'
                    : activeUnit.notes.length === 2
                      ? 'grid-cols-1 sm:grid-cols-2'
                      : activeUnit.notes.length === 4
                        ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
                        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
                )}
              >
                {activeUnit.notes.map((note) => {
                  const selected = note.file === activeFile;
                  const kindMeta = NOTE_KIND_META[note.kind];
                  return (
                    <button
                      key={note.file}
                      type="button"
                      role="tab"
                      id={`note-tab-${note.file}`}
                      aria-selected={selected}
                      aria-controls={`note-panel-${note.file}`}
                      onClick={() => openNote(note.file)}
                      data-tone={selected ? 'course' : 'shell'}
                      data-state={selected ? 'active' : 'idle'}
                      className={cellSurfaceClass({
                        compact: true,
                        active: selected,
                        interactive: true,
                        className: cn(
                          'flex min-h-11 min-w-0 flex-col justify-center gap-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60',
                          selected ? 'text-cyan-50' : 'text-slate-300 hover:text-cyan-100',
                        ),
                      })}
                    >
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className={cn('rounded border px-1.5 py-0.5 text-[10px] font-semibold leading-none', kindMeta.badgeClass)}>
                          {kindMeta.short}
                        </span>
                        {note.recommended && (
                          <span className="rounded border border-amber-300/35 bg-amber-300/12 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-amber-200">
                            ⭐ 主推
                          </span>
                        )}
                        {note.track && (
                          <span className="rounded border border-white/[0.12] bg-white/[0.05] px-1.5 py-0.5 text-[10px] leading-none text-slate-300">
                            {note.track}
                          </span>
                        )}
                      </span>
                      <span className="text-sm font-semibold leading-5">{note.title}</span>
                      <span className="line-clamp-2 text-xs leading-4 opacity-70">{note.sub}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className={cn('lesson-shell__stage', practiceExpanded && 'is-practice')}>
            {practiceBoard && (
              <DragMatchPractice
                key={practiceBoard.id}
                board={practiceBoard}
                expanded={practiceOpen}
                onExpandedChange={setPracticeOpen}
                onOpenSection={() => {
                  setPracticeOpen(true);
                  openNote(practiceBoard.moduleId, `#${practiceBoard.sectionId}`);
                }}
              />
            )}

            {/* 内容区：同源 iframe。缝先占住高度，避免外壳和课件之间闪一下空框。 */}
            <div ref={coursewareRef} className="lesson-shell__courseware">
              <button
                type="button"
                onClick={toggleCourseFullscreen}
                className="lesson-shell__fs-exit"
              >
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                退出全屏
              </button>
              <CoursewareSeam ready={Boolean(frameReady[activeFile])} label="这一篇正在打开，版面高度保持不变。">
                {mountedNotes.map(({ unit, note }) => (
                  <div
                    key={note.file}
                    role="tabpanel"
                    id={`note-panel-${note.file}`}
                    aria-labelledby={`note-tab-${note.file}`}
                    hidden={note.file !== activeFile}
                  >
                    <iframe
                      ref={(el) => {
                        if (el) frames.current.set(note.file, el);
                        else frames.current.delete(note.file);
                      }}
                      src={`${note.base ?? unit.base}/${note.file}.html${initialHash[note.file] ?? ''}`}
                      title={`${note.title} · 讲解笔记`}
                      loading={note.file === activeFile ? 'eager' : 'lazy'}
                      tabIndex={frameReady[note.file] ? 0 : -1}
                      onLoad={() => {
                        setFrameReady((previous) => (previous[note.file] ? previous : { ...previous, [note.file]: true }));
                        if (activeFileRef.current !== note.file) return;
                        watchFrameInput(frames.current.get(note.file) ?? null);
                        alignAfterAnchor(note.file);
                        const next = readEmbeddedSection(frames.current.get(note.file));
                        setSectionId((previous) => (previous === next ? previous : next));
                      }}
                      className="block h-[calc(100dvh-14rem)] w-full border-0 sm:h-[min(78dvh,860px)]"
                    />
                  </div>
                ))}
              </CoursewareSeam>
            </div>
          </div>

          <div className="lesson-shell__meta font-mono text-xs text-slate-500">
            <span>
              教材　<b className="font-semibold text-slate-300">{activeUnit.textbookLabel ?? `韩兴国《微控制器原理及接口控制技术》第 ${activeUnit.id} 章`}</b>
            </span>
            <span>
              图表　<b className="font-semibold text-slate-300">{activeUnit.figures}</b>
            </span>
            <Link
              href={graphLinkHref}
              className="inline-flex min-h-11 items-center rounded px-[var(--space-1)] text-cyan-200 hover:text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60 sm:hidden"
            >
              知识图谱 · {active.pointId}
              {isPublicShell && <span className="text-slate-400">（需登录）</span>}
            </Link>
            <a
              href={standaloneCoursewareHref(active.base ?? activeUnit.base, active.file, sectionId)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-[var(--space-2)] rounded px-[var(--space-1)] text-cyan-200 hover:text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              在新标签单独打开本篇
            </a>
          </div>
        </div>
      </ContentLandmark>
    </div>
  );
}
