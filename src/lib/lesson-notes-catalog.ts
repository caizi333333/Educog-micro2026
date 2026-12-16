/**
 * 讲解笔记目录台账（数据层）——与展示层 page.tsx 分离，配套盘点测试
 * 保证磁盘课件与目录登记严格对账：
 *   每个登记条目必须存在对应 html；磁盘每个 html 必须三选一——
 *   已登记 / 在 COURSEWARE_SUB_RESOURCES 声明（被登记页内部链接）/
 *   在 COURSEWARE_APP_LINKED 声明（由应用内其他入口直达）。
 * 新增课件未登记会让 lesson-notes-inventory 测试直接失败。
 */

export type NoteKind = 'interactive' | 'video' | 'lab' | 'quiz' | 'cheatsheet' | 'game';

export type LessonNote = {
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

export const U1_NOTES: readonly LessonNote[] = [
  { file: 'u1-overview', title: '第 1 章交互总览', sub: '单片机定位对比 · 二/十/十六进制与位权点击 · 80C51 一口一题', pointId: '1.1', pointName: '单片机概述与数制', kind: 'interactive', recommended: true },
] as const;

export const U2_NOTES: readonly LessonNote[] = [
  { file: 'u2-cpu-structure', title: 'CPU 结构', sub: '运算器、控制器与那几个"记事本"', pointId: '2.1', kind: 'interactive', recommended: true },
  { file: 'u2-memory', title: '存储器组织', sub: '地址会重号，靠指令区分', pointId: '2.2', kind: 'interactive' },
  { file: 'u2-io-port', title: 'I/O 接口', sub: '四张位结构图其实是同一张图', pointId: '2.3', kind: 'interactive' },
  { file: 'u2-clock-timing', title: '时钟与时序', sub: '四种周期是套娃，不是并列', pointId: '2.4', kind: 'interactive' },
  { file: 'u2-reset', title: '复位系统', sub: '一个高电平，把全机拨回原点', pointId: '2.5', kind: 'interactive' },
  { file: 'u2-bus', title: '总线结构', sub: 'P0 为什么要"分时"，P2 为什么不用', pointId: '2.6', kind: 'interactive', recommended: true },
] as const;

export const U3_NOTES: readonly LessonNote[] = [
  { file: 'u3-video', title: '讲解视频', sub: '寻址收官：变址·相对·位，11 分 49 秒', pointId: '3.1', pointName: '寻址方式', kind: 'video', recommended: true },
  { file: 'u3-overview', title: '第 3 章交互总览', sub: '先选第 1–4 次课，再进原子页；#addressing 等旧锚点仍打开原来那一节', pointId: '3', pointName: '指令系统', kind: 'interactive', recommended: true },
  { file: 'u3-review', title: '第 3 章全复习速通', sub: '寻址符号 · 指令设计所以然 · 高频精巧写法一页串讲', pointId: '3', pointName: '指令系统总复习', kind: 'cheatsheet' },
  // 原子页仍在 u3/ 目录。总览只做四次课入口，链过去，不再把全文嵌进 DATA。
  // 旧 ?note=u3-jump 等别名仍打开总览对应锚点（见 NOTE_ALIAS），总览再进原子页。#lesson-a 留给第 5 章，第 3 章课次用 #u3-lesson-a。
] as const;

export const U4_NOTES: readonly LessonNote[] = [
  { file: 'u4-video', title: '讲解视频', sub: '第一讲精讲版：伪指令到查表，约 25 分钟', pointId: '3.5', pointName: '控制转移（前置）', kind: 'video', recommended: true },
  { file: 'u4-classroom', title: '课堂互动台', sub: '先选回炉、两次课或自测；#p-rev / #p-run / #p-quiz 仍打开原屏', pointId: '3.5', pointName: '控制转移（前置）', kind: 'interactive', recommended: true },
  { file: 'u4-structures', title: '第 2 次课 · 4.3 基本程序结构', sub: '分支判断、JMP @A+DPTR 散转、DJNZ 循环与子程序专题步进演练', pointId: '3.5', pointName: '4.3 程序结构', kind: 'interactive' },
  { file: 'u4-quiz-mock', title: '第 1–4 章复习摸底测试', sub: '31题 · 第1–4章摸底（0872） · 判分+逐题解析', pointId: '3.5', pointName: '汇编程序设计', kind: 'quiz', track: '0872' },
  { file: 'u4-quiz-51', title: '复习测试 51 题（第 1–5 章）', sub: '51题 · 第1–5章复习（0872） · 判分+薄弱点诊断', pointId: '3.5', pointName: '汇编程序设计', kind: 'quiz', track: '0872' },
  { file: 'u4-quiz-50', title: '综合复习测试 50 题 · 重点版', sub: '50题 · 高频考点重点版（0872） · 判分+解析', pointId: '3.5', pointName: '汇编程序设计', kind: 'quiz', track: '0872' },
  { file: 'u4-quiz-81', title: '综合复习测试 81 题（第 1–6 章）', sub: '81题 · 第1–6章综合（0872） · 判分+逐题解析', pointId: '3.5', pointName: '汇编程序设计', kind: 'quiz', track: '0872' },
] as const;

export const U5_NOTES: readonly LessonNote[] = [
  { file: 'u5-overview', title: '第 5 章交互总览', sub: '先选中断或定时，再进第 1–3 次课；⑭装值见课堂页 #hex-split', pointId: '5', pointName: '中断系统', kind: 'interactive', recommended: true },
  { file: 'u5-knowledge', title: '知识导览', sub: '三次课入口与媒资；#int-2 等深链仍回总览', pointId: '5', pointName: '中断系统', kind: 'cheatsheet' },
  { file: 'u5-lesson-3', title: '第 3 次课 · 定时与收口', sub: '⑭装值起；÷256 拆字节在 #hex-split', pointId: '6.3', pointName: '定时器应用', kind: 'interactive', recommended: true },
  { file: 'u5-timer-reload', title: '定时器计数与重装互动台', sub: '实时观测 TH/TL 加 1 溢出、方式 1 十六位初值与方式 2 自动重装', pointId: '6.2', pointName: '定时器工作方式', kind: 'interactive' },
  { file: 'u5-quiz-interrupt', title: '中断系统课堂小测', sub: '10题 · 中断当堂（0872） · 判分+逐题解析', pointId: '5', pointName: '中断系统', kind: 'quiz', track: '0872' },
  { file: 'u5-quiz-timer', title: '定时器课堂小测', sub: '10题 · 定时器当堂（0872） · 装值/方式/溢出判分', pointId: '6.2', pointName: '定时器工作方式', kind: 'quiz', track: '0872' },
] as const;

export const U6_NOTES: readonly LessonNote[] = [
  { file: 'u6-overview', title: '第 6 章串口交互台', sub: '帧动画（低位在前）· SCON/PCON(87H) · 波特率精算 · 多机点名 · B机找茬', pointId: '7', pointName: '串行通信', kind: 'interactive', recommended: true },
  { file: 'u6-lab', title: '串行通信工程应用实验室', sub: '双机收发握手、11.0592MHz 波特率误差对比与典型工程调试沙盒', pointId: '7.3', pointName: '串口工程应用', kind: 'lab' },
  { file: 'u6-quiz', title: '随堂 15 题自诊', sub: '15题 · 串口随堂自诊 · 10单选+5填空实时判分', pointId: '7.2', pointName: '89C51串口', kind: 'quiz' },
  { file: 'u6-quiz-baud3', title: '波特率计算 3 题', sub: '3题 · 波特率精算入门（0872） · 分步判分+解析', pointId: '7.2', pointName: '89C51串口', kind: 'quiz', track: '0872' },
  { file: 'u6-quiz-baud334', title: '波特率专项题库 334 题', sub: '334题 · 波特率专项题库（0872） · 题组抽练判分', pointId: '7.2', pointName: '89C51串口', kind: 'quiz', track: '0872' },
  { file: 'u6-cheatsheet', title: '核心考点一页通（静态打印）', sub: '零动态依赖！旧浏览器/手机/考前冲刺一键看全公式、模板、多机4拍与避坑', pointId: '7', pointName: '串行通信', kind: 'cheatsheet' },
  { file: 'u6-directory', title: '本章目录 · 全件索引', sub: '串口交互台/工程实验室/三套测验/一页通——第 6 章 6 件一页导览', pointId: '7', pointName: '串行通信', kind: 'cheatsheet' },
] as const;

export const U7_NOTES: readonly LessonNote[] = [
  { file: 'u7-overview', title: '第 7 章并行扩展总览', sub: '三总线复用、74LS373 地址锁存、74LS138 译码片选与一口一题', pointId: '2.6', pointName: '并行扩展与三总线', kind: 'interactive', recommended: true, track: '0872 第 8 章' },
] as const;

export const U8_NOTES: readonly LessonNote[] = [
  { file: '3084_第8章_模拟量接口_交互学习全览_单文件', base: '/resources/course/courseware/u8', title: '第 8 章交互学习全览（3084）', sub: '模拟量输入/输出通道接口技术全章主线 · 3084 第 8 章核心课件', pointId: '8', pointName: 'A/D与D/A转换', kind: 'interactive', recommended: true, track: '3084' },
  { file: '3084_第8章_模拟量接口_虚拟仿真实验台_单文件', base: '/resources/course/courseware/u8', title: '模拟量接口虚拟仿真实验台（3084）', sub: 'CD4051/DAC0832/ADC0809 虚拟连线与转换过程仿真', pointId: '8.3', pointName: 'DAC0832与ADC0809', kind: 'lab', track: '3084' },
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

export const U9_NOTES: readonly LessonNote[] = [
  { file: 'u9-overview', title: '第 9 章人机接口总览', sub: '矩阵键盘行列扫描、LED/数码管动态消影与一口一题', pointId: '8', pointName: '人机交互接口', kind: 'interactive', recommended: true, track: '0872 删减 / 3084' },
  { file: 'u9-quiz-paper1', title: '卷一 · 必考：人机接口', sub: '21题 · 卷一必考人机接口（3084） · 判分+逐题解析', pointId: '8', pointName: '人机交互接口', kind: 'quiz', track: '3084' },
  { file: 'u9-quiz-paper2', title: '卷二 · 选考：AD/DA 模拟量接口', sub: '20题 · 卷二选考 ADDA（3084） · 判分+逐题解析', pointId: '8', pointName: 'A/D与D/A转换', kind: 'quiz', track: '3084' },
] as const;

export const U10_NOTES: readonly LessonNote[] = [
  { file: 'u10-motor-control', title: '第 10 章电机控制与外部电路交互台', sub: '续流二极管护管 · 直流PWM与H桥红线 · 步进错齿四拍/八拍动画 · 实验八接线与5题快测', pointId: '8', pointName: '电机控制与外部电路', kind: 'interactive', recommended: true, track: '3084' },
] as const;

export const LABS_NOTES: readonly LessonNote[] = [
  { file: 'labs-exp2-lsd1', title: '实验二 · 流水灯 LSD1 仿真器', sub: '在线演练 RL/RR 移位、低电平点亮极性与软件延时节拍', pointId: '2.3', pointName: '实验二流水灯', kind: 'lab', recommended: true },
  { file: 'labs-exp2-guide', title: '实验二 · 流水灯课堂实操指导', sub: 'EM3 / 普中-6 实物接线图、JP10/JP11 跳线核对与上机排错单', pointId: '2.3', pointName: '实验二接线指导', kind: 'lab', recommended: true },
  { file: 'labs-exp3-guide', title: '实验三 · 定时器方波课堂指导', sub: 'B1E0H 定时初值核对、实物接线图与示波器测频要点', pointId: '6.2', pointName: '实验三定时器', kind: 'lab', recommended: true },
  { file: 'labs-exp8-motor', title: '实验八 · 电机控制仿真台', sub: 'Keil 风格四相八拍步进拍序与 PWM 调速教学仿真', pointId: '9', pointName: '实验八电机控制', kind: 'lab', track: '3084' },
  { file: 'labs-directory', title: '实验专区目录 · 全件索引', sub: '实验二仿真与接线指导/实验三定时器/实验八电机仿真——一页导览', pointId: '9', pointName: '实验专区', kind: 'cheatsheet' },
] as const;

export const GAMES_NOTES: readonly LessonNote[] = [
  { file: 'u8-cd4051-wiring-game', base: '/resources/course/courseware/u8', title: '芯连线 · CD4051 模拟通道闯关实验室（6关）', sub: '1变16/32/64 拖拽连线 · 门电路与74LS139/138双版本 · 实时示波器波形 · 随机抽查与故障排雷', pointId: '8', pointName: '多路开关与S/H', kind: 'game', recommended: true },
  { file: 'u8-adc0809-wiring-game', base: '/resources/course/courseware/u8', title: '芯连线 · ADC0809×80C51 接口闯关实验室（4关）', sub: 'P0/ABC/ALE/START/EOC/OE 真实引脚拖拽连线 · 查询与中断双模式 · 8路三步巡检示波', pointId: '8.3', pointName: 'DAC0832与ADC0809', kind: 'game', recommended: true },
  { file: 'u7-bus-decoder-game', base: '/resources/course/courseware/u7', title: '芯总线 · 74LS138 地址译码与三总线连线实验室（4关）', sub: '74LS373锁存 · 74LS138译码 · 2764/6264/8255A扩展 · 实时64KB映射与冲突排雷', pointId: '2.6', pointName: '并行扩展与三总线', kind: 'game', recommended: true },
  { file: 'u2-chip-memory-lab', base: '/resources/course/courseware/u2', title: '芯封装 · 80C51 DIP-40 引脚与片内存储装配台（4关）', sub: '最小系统晶振复位接线 · P3第二功能贴装 · 00H-FFH存储大厦与重号总线调度', pointId: '2.2', pointName: '存储器与引脚结构', kind: 'game', recommended: true },
  { file: 'u5-timer-minesweeper', base: '/resources/course/courseware/u5', title: '芯排雷 · 定时器内部电路探针排障实验室（3场景）', sub: '定时器内部逻辑框图探针（TP1-TP12）· 示波器断流追踪 · TR0/EA/重装/GATE 故障排查', pointId: '6.2', pointName: '定时器工作方式', kind: 'game', recommended: true },
  { file: 'u5-sfr-ignition-lab', base: '/resources/course/courseware/u5', title: '芯点火 · 80C51 寄存器拨码点火台（6关+PK）', sub: 'TMOD/TCON/IE/IP/SCON/PCON 实体拨码 · 实时示波器/抢占/多机演示 · 汇编实时生成 · 同桌6位挑战码PK', pointId: '5', pointName: '中断与定时核心死穴', kind: 'game', recommended: true },
  { file: 'u1-radix-match-game', base: '/resources/course/courseware/u1', title: '芯译码 · 数制与编码速配实验室（3模式）', sub: '二/十/十六进制连线 + 16宫格BCD/补码消除 + 翻牌记忆 · 随机出题 · 8-Bit位权验算器', pointId: '1.1', pointName: '单片机概述与数制', kind: 'game', recommended: true },
] as const;

/** 单元号 → 笔记数组（实验专区沿用 page.tsx 的 11 号惯例）。 */
export const NOTE_ARRAYS_BY_UNIT: Readonly<Record<string, readonly LessonNote[]>> = {
  U1: U1_NOTES, U2: U2_NOTES, U3: U3_NOTES, U4: U4_NOTES, U5: U5_NOTES,
  U6: U6_NOTES, U7: U7_NOTES, U8: U8_NOTES, U9: U9_NOTES, U10: U10_NOTES,
  LABS: LABS_NOTES, GAMES: GAMES_NOTES,
};

export const ALL_LESSON_NOTES: readonly LessonNote[] = [
  ...U1_NOTES, ...U2_NOTES, ...U3_NOTES, ...U4_NOTES, ...U5_NOTES,
  ...U6_NOTES, ...U7_NOTES, ...U8_NOTES, ...U9_NOTES, ...U10_NOTES,
  ...LABS_NOTES, ...GAMES_NOTES,
];

/**
 * 子资源：不单独登记，由已登记页面内部链接可达。
 * 键为子资源文件名（不含扩展名），值为链接它的登记页文件名。
 * u3 原子页群由 u3-overview（四次课入口）与 u3-classroom 链入并互相串联；
 * u4/u5 课次页由本单元总览/课堂台链入；u8 例题演示台由 u8-exam-pack 链入。
 */
export const COURSEWARE_SUB_RESOURCES: Readonly<Record<string, string>> = {
  // u3 原子页群（19 件：寻址/算术/位操作/转移/逻辑等，随 u3-overview 课次链入）
  'u3-addressing': 'u3-overview',
  'u3-addressing-design': 'u3-overview',
  'u3-arith-design': 'u3-overview',
  'u3-arith': 'u3-overview',
  'u3-bit': 'u3-overview',
  'u3-classroom': 'u3-overview',
  'u3-isa-design': 'u3-overview',
  'u3-isa-map': 'u3-overview',
  'u3-jump-design': 'u3-overview',
  'u3-jump': 'u3-overview',
  'u3-logic-design': 'u3-overview',
  'u3-logic': 'u3-overview',
  'u3-machine-cycle': 'u3-overview',
  'u3-mov-design': 'u3-overview',
  'u3-movx-movc': 'u3-overview',
  'u3-stack-push-pop': 'u3-overview',
  'u3-transfer': 'u3-overview',
  'u3-xch': 'u3-overview',
  'u3-第3章总览_单文件': 'u3-overview',
  'u4-第4章总览_单文件': 'u4-structures',
  'u4-第4章_4.3_考试题_单文件': 'u4-structures',
  'u5-interrupt-classroom': 'u5-overview',
  'u5-lesson-1': 'u5-overview',
  'u5-lesson-2': 'u5-overview',
  'u5-hex-split': 'u5-overview',
  'u5-524-例53整页_单文件': 'u5-overview',
  'da-ad-programs-stepper': 'u8-exam-pack',
};

/** 由应用内其他入口直达的课件（不属于讲解笔记目录，但属正常公开资源）。 */
export const COURSEWARE_APP_LINKED: readonly string[] = [
  'course-core-mindmap', // 核心导图页 CoreCourseMindmapView 直达
];

/** 盘点时对全文件名校验，禁止把未声明的磁盘文件静默留在课目录。 */
export const LESSON_NOTE_TRACK_VALUES = ['0872', '3084', '0872 第 8 章', '0872 删减 / 3084'] as const;
