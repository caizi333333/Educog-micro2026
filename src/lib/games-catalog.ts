export type GameCategory = 'wiring' | 'hardware' | 'minesweeper' | 'ignition' | 'match';

export interface GameEntry {
  slug: string;
  title: string;
  series: string;
  chapterId: number;
  chapterLabel: string;
  category: GameCategory;
  categoryLabel: string;
  levelsLabel: string;
  tagline: string;
  skills: readonly string[];
  coursewarePath: string;
  lessonNoteHref: string;
  pointId: string;
  isNew?: boolean;
}

export const GAME_CATEGORY_META: Readonly<Record<'all' | GameCategory, { label: string }>> = {
  all: { label: '全部闯关' },
  wiring: { label: '电路连线' },
  hardware: { label: '芯片与存储' },
  minesweeper: { label: '排障扫雷' },
  ignition: { label: '寄存器点火' },
  match: { label: '数制译码' },
};

export const GAMES_CATALOG: readonly GameEntry[] = [
  {
    slug: 'u8-cd4051-wiring-game',
    title: 'CD4051 模拟通道闯关实验室',
    series: '芯连线',
    chapterId: 8,
    chapterLabel: '第8章 · 多路开关',
    category: 'wiring',
    categoryLabel: '电路连线',
    levelsLabel: '6 关闯关',
    tagline: '1 变 16/32/64 拖拽布线 · 门电路与 74LS139/138 双版本 · 实时示波器波形与故障排雷',
    skills: ['INH 片选', '74LS138/139', '模拟多路扩展'],
    coursewarePath: '/resources/course/courseware/u8/u8-cd4051-wiring-game.html',
    lessonNoteHref: '/lesson-notes?note=u8-cd4051-wiring-game',
    pointId: '8',
  },
  {
    slug: 'u8-adc0809-wiring-game',
    title: 'ADC0809 × 80C51 接口闯关实验室',
    series: '芯连线',
    chapterId: 8,
    chapterLabel: '第8章 · A/D 接口',
    category: 'wiring',
    categoryLabel: '电路连线',
    levelsLabel: '4 关闯关',
    tagline: 'P0/A0-A2/ALE/START/EOC/OE 真实引脚拖拽接线 · 查询式与中断式双模式 · 三步巡检示波',
    skills: ['总线锁存', '查询 vs 中断', 'EOC/OE 时序'],
    coursewarePath: '/resources/course/courseware/u8/u8-adc0809-wiring-game.html',
    lessonNoteHref: '/lesson-notes?note=u8-adc0809-wiring-game',
    pointId: '8.3',
    isNew: true,
  },
  {
    slug: 'u7-bus-decoder-game',
    title: '74LS138 地址译码与三总线连线实验室',
    series: '芯总线',
    chapterId: 7,
    chapterLabel: '第7章 · 并行与系统扩展',
    category: 'wiring',
    categoryLabel: '电路连线',
    levelsLabel: '4 关闯关',
    tagline: '74LS373 锁存 + 74LS138 译码 + 2764/6264/8255A 混合扩展 · 实时 64KB 映射表与总线冲突警报',
    skills: ['74LS373 锁存', '74LS138 译码', '/PSEN vs /RD'],
    coursewarePath: '/resources/course/courseware/u7/u7-bus-decoder-game.html',
    lessonNoteHref: '/lesson-notes?note=u7-bus-decoder-game',
    pointId: '2.6',
    isNew: true,
  },
  {
    slug: 'u2-chip-memory-lab',
    title: '80C51 DIP-40 引脚与片内存储装配台',
    series: '芯封装',
    chapterId: 2,
    chapterLabel: '第2章 · 基本结构与存储',
    category: 'hardware',
    categoryLabel: '芯片与存储',
    levelsLabel: '4 关闯关',
    tagline: 'DIP-40 最小系统晶振/复位拖拽接线 + P3 第二功能贴装 + 00H-FFH 存储大厦 + 重号总线脉冲调度',
    skills: ['DIP-40 引脚', '位寻址 20H-2FH', 'MOV/MOVX/MOVC'],
    coursewarePath: '/resources/course/courseware/u2/u2-chip-memory-lab.html',
    lessonNoteHref: '/lesson-notes?note=u2-chip-memory-lab',
    pointId: '2.2',
    isNew: true,
  },
  {
    slug: 'u5-timer-minesweeper',
    title: '80C51 定时器内部电路探针排障实验室',
    series: '芯排雷',
    chapterId: 5,
    chapterLabel: '第5章 · 中断与定时',
    category: 'minesweeper',
    categoryLabel: '排障扫雷',
    levelsLabel: '3 大故障场景',
    tagline: '真实 SVG 定时器内部逻辑框图探针（TP1-TP12）· 信号断流脉冲 + CRT 示波器 · 3 选 1 根因拆雷',
    skills: ['TR0/EA 排障', '方式1重装陷阱', 'GATE门控锁死'],
    coursewarePath: '/resources/course/courseware/u5/u5-timer-minesweeper.html',
    lessonNoteHref: '/lesson-notes?note=u5-timer-minesweeper',
    pointId: '6.2',
    isNew: true,
  },
  {
    slug: 'u5-sfr-ignition-lab',
    title: '80C51 寄存器拨码点火台',
    series: '芯点火',
    chapterId: 5,
    chapterLabel: '第5章 · SFR 拨码',
    category: 'ignition',
    categoryLabel: '寄存器点火',
    levelsLabel: '6 关 + 同桌 PK',
    tagline: 'TMOD/TCON/IE/IP/SCON/PCON 实体拨码点火 · 实时中断抢占波形 · 汇编自动生成',
    skills: ['SFR 位定义', '中断优先级', '串口控制字'],
    coursewarePath: '/resources/course/courseware/u5/u5-sfr-ignition-lab.html',
    lessonNoteHref: '/lesson-notes?note=u5-sfr-ignition-lab',
    pointId: '5',
  },
  {
    slug: 'u1-radix-match-game',
    title: '80C51 数制与编码速配实验室',
    series: '芯译码',
    chapterId: 1,
    chapterLabel: '第1章 · 数制编码',
    category: 'match',
    categoryLabel: '数制译码',
    levelsLabel: '3 种模式闯关',
    tagline: '进制端子连线 + 16 宫格 BCD/补码消除 + 翻牌记忆 · 参数化防抄种子 · 8-Bit 位权验算器',
    skills: ['二/十/十六进制', '8421 BCD 码', '8位补码'],
    coursewarePath: '/resources/course/courseware/u1/u1-radix-match-game.html',
    lessonNoteHref: '/lesson-notes?note=u1-radix-match-game',
    pointId: '1.1',
    isNew: true,
  },
] as const;
