// ============================================================================
// 80C51 微控制器全课程贯穿式核心知识导图（聚焦实干版 · SSOT）
// 同步对象：芯智育才（EduCog-Micro / sunyancai.top） & 0872/3084 备课总控
// 口径：80C51 / AT89C51 / STC89C52RC · 纯汇编主线 · 普中 HC6800-EM3 实验箱
// 架构：一根工程主线（芯→语→时→通→控）· 5 阶段 · 9 模块 · 36 个做实核心节点
// 四维融合：⭐重点 · 🔥难点破冰 · 🎯真题考点 · 🚩桂航“航天品质”三维思政
// ============================================================================

export type CourseTrackTag = 'shared' | '0872' | '3084';
export type ExamPriority = '高频大题' | '核心必考' | '常考客观';
export type IdeologyDimension = '价值观念' | '品格素养' | '家国情怀';

export interface MindmapPlatformLink {
  label: string;
  href: string;
  kind: 'notes' | 'quiz' | 'subjective' | 'simulation' | 'graph';
}

export interface CoreMindmapIdeology {
  code: string;                 // 对应思政元素库/图谱编号（如 S2.1 / SZ-GJ-05）
  dimension: IdeologyDimension; // 桂航“航天品质”三维育人体系
  theme: string;                // 育人主题（如 工匠精神·严谨务实 / 技术自立 / 航天品质）
  caseTitle: string;            // 课堂“盐溶于水”融入案例
  quote: string;                // 课堂可直接点睛的一句话金句
  outcome: string;              // 预期育人效果
}

export interface CoreMindmapNode {
  id: string;                   // 如 '1.1', '2.1', '8.4'
  title: string;                // 精炼核心标题
  tagline: string;              // 一句话看懂核心本质
  stageId: string;              // 'S1'..'S5'
  moduleId: string;             // 'M1'..'M9'
  chapterLabel: string;         // 教材与双轨章号说明
  track: CourseTrackTag;        // 'shared' | '0872' | '3084'
  hours: string;                // 参考学时
  labs: string[];               // 关联实验（实验一~实验八）
  examPriority: ExamPriority;
  examScoreHint: string;        // 分值与题型提示
  prereqs: string[];            // 显性先修依赖节点 ID
  keyPoints: string[];          // ⭐ 重点（原理/寄存器/指令/公式）
  difficulties: string[];       // 🔥 难点（学生卡点 + 破冰类比/口诀）
  examPoints: string[];         // 🎯 考点（真题题型/高频陷阱/得分模板）
  ideology: CoreMindmapIdeology;// 🚩 思政要点（航天品质三维育人）
  platformLinks: MindmapPlatformLink[];
}

export interface CoreMindmapStage {
  id: string;
  order: number;
  shortTag: string;             // 芯 / 语 / 时 / 通 / 控
  title: string;
  subtitle: string;
  engineeringRole: string;      // 在整条工程闭环中承担的角色
  color: string;
  moduleIds: string[];
}

export interface CoreMindmapModule {
  id: string;
  stageId: string;
  title: string;
  chapterRef: string;
  track: CourseTrackTag;
  coreQuestion: string;         // 本模块回答的终极工程问题
}

export interface CrossChapterChain {
  id: string;
  title: string;
  summary: string;
  color: string;
  nodeIds: string[];
}

// ---------------------------------------------------------------------------
// 5 大贯穿阶段（从芯片内部到真实工业闭环的一条主线）
// ---------------------------------------------------------------------------
export const CORE_MINDMAP_STAGES: readonly CoreMindmapStage[] = [
  {
    id: 'S1',
    order: 1,
    shortTag: '芯',
    title: '阶段一 · 识芯筑基',
    subtitle: '第 1–2 章 · 80C51 硬件内核与三总线',
    engineeringRole: '看清单片机内部有哪些“房间、引脚与节拍”，建立硬件空间观',
    color: '#0284c7',
    moduleIds: ['M1'],
  },
  {
    id: 'S2',
    order: 2,
    shortTag: '语',
    title: '阶段二 · 汇编达意',
    subtitle: '第 3–4 章 + 实验一/二 · 指令与程序骨架',
    engineeringRole: '学会用 80C51 汇编指挥硬件搬数据、算数值、做判断、跑循环',
    color: '#059669',
    moduleIds: ['M2', 'M3'],
  },
  {
    id: 'S3',
    order: 3,
    shortTag: '时',
    title: '阶段三 · 实时脉搏',
    subtitle: '第 5–6 章 + 实验三/四 · 中断与定时核心',
    engineeringRole: '让单片机既能精准打拍子，又能随叫随到响应外部突发事件',
    color: '#d97706',
    moduleIds: ['M4', 'M5'],
  },
  {
    id: 'S4',
    order: 4,
    shortTag: '通',
    title: '阶段四 · 互联扩容',
    subtitle: '第 7 章串行通信 + 并行扩展（0872重点）',
    engineeringRole: '打通单片机对外“对话”（串口）与“扩房间”（片选三总线）能力',
    color: '#7c3aed',
    moduleIds: ['M6', 'M7'],
  },
  {
    id: 'S5',
    order: 5,
    shortTag: '控',
    title: '阶段五 · 感知闭环',
    subtitle: '第 8–10 章 + 实验五~八 · 模拟通道·人机·电机',
    engineeringRole: '连接真实物理世界的温度/压力与执行器，完成工业闭环控制',
    color: '#dc2626',
    moduleIds: ['M8', 'M9'],
  },
];

// ---------------------------------------------------------------------------
// 9 大聚焦核心模块
// ---------------------------------------------------------------------------
export const CORE_MINDMAP_MODULES: readonly CoreMindmapModule[] = [
  {
    id: 'M1',
    stageId: 'S1',
    title: 'M1 · 绪论与 80C51 硬件架构',
    chapterRef: '第 1–2 章（共用 · 6–8h）',
    track: 'shared',
    coreQuestion: '一片 40 脚芯片里，程序放哪、数据放哪、引脚怎么动、时钟怎么走？',
  },
  {
    id: 'M2',
    stageId: 'S2',
    title: 'M2 · 指令系统与七种寻址',
    chapterRef: '第 3 章（共用 · 8–10h）',
    track: 'shared',
    coreQuestion: '同样搬一个数，怎么告诉 CPU “这是数字本身，还是房间门牌号”？',
  },
  {
    id: 'M3',
    stageId: 'S2',
    title: 'M3 · 汇编程序设计 + 实验一/二',
    chapterRef: '第 4 章 + 实验一/二（共用）',
    track: 'shared',
    coreQuestion: '怎么把单条指令拼成分支、循环、查表和子程序，并点亮真实流水灯？',
  },
  {
    id: 'M4',
    stageId: 'S3',
    title: 'M4 · 中断系统（实时响应）',
    chapterRef: '第 5 章（共用 · 2–3h）',
    track: 'shared',
    coreQuestion: '主程序正忙着干活，外部突发紧急信号怎么立刻暂停、处理完再无缝回去？',
  },
  {
    id: 'M5',
    stageId: 'S3',
    title: 'M5 · 定时/计数器 + 实验三/四',
    chapterRef: '第 5/6 章 + 实验三/四（共用分验收）',
    track: 'shared',
    coreQuestion: '不用死循环傻等，怎么靠硬件计数器精准算出 1ms / 50ms / 6s 节拍？',
  },
  {
    id: 'M6',
    stageId: 'S4',
    title: 'M6 · 串行通信技术（UART / RS-485）',
    chapterRef: '第 6/7 章（共用 · 4h）',
    track: 'shared',
    coreQuestion: '两台设备只用 2 根线怎么按统一“说话语速（波特率）”可靠传数据？',
  },
  {
    id: 'M7',
    stageId: 'S4',
    title: 'M7 · 并行扩展与地址译码片选',
    chapterRef: '0872 第 8 章（4h）',
    track: '0872',
    coreQuestion: '片内存储不够用时，怎么用 P0/P2/ALE + 74LS373 + 74LS138 外挂大房间且不撞号？',
  },
  {
    id: 'M8',
    stageId: 'S5',
    title: 'M8 · 模拟量通道（多路开关与 AD/DA）',
    chapterRef: '第 8 章（0872/3084 核心重难点 · 4h）',
    track: 'shared',
    coreQuestion: '单片机只懂 0 和 1，怎么用 CD4051 + LF198 + ADC0809 + DAC0832 读写连续电压？',
  },
  {
    id: 'M9',
    stageId: 'S5',
    title: 'M9 · 人机交互、电机控制与系统闭环',
    chapterRef: '第 9–10 章 + 实验五~八（3084加厚 / 0872精简）',
    track: '3084',
    coreQuestion: '怎么用最小引脚驱动数码管、键盘、蜂鸣器与步进/直流电机，做成可靠工业系统？',
  },
];

// ---------------------------------------------------------------------------
// 36 个做实的核心知识点（每节点四维满配：重点 · 难点 · 考点 · 思政）
// ---------------------------------------------------------------------------
export const CORE_MINDMAP_NODES: readonly CoreMindmapNode[] = [
  // ======================== M1：绪论与 80C51 硬件内核 ========================
  {
    id: '1.1',
    title: '单片机定位与国产自主演进',
    tagline: '把 CPU、内存、定时、串口集成在一颗芯片上的工业微型大脑',
    stageId: 'S1',
    moduleId: 'M1',
    chapterLabel: '第 1 章 绪论',
    track: 'shared',
    hours: '2h',
    labs: [],
    examPriority: '常考客观',
    examScoreHint: '单选/判断 2–4 分（数制转换、补码、BCD 码必考）',
    prereqs: [],
    keyPoints: [
      '微控制器（MCU）= CPU + ROM + RAM + 定时器 + 中断 + I/O 集成单芯片，主打实时测控而非桌面算力。',
      '数制与编码基本功：十进制 ↔ 二进制 ↔ 十六进制互转、8 位有符号数补码（如 −2 = FEH）、压缩 BCD 码（89 → 10001001B）。',
      '架构演进脉络：Intel 80C51 经典内核 → 国产 STC89C52RC（ISP 增强）→ GD32/CH32/RISC-V 国产自主生态。',
    ],
    difficulties: [
      '机械/智工零数电同学容易混淆“负数补码”和“压缩 BCD 码”：速记【补码 = 取反加一；BCD = 每位十进制单独拆成 4 位二进制】。',
      '容易疑惑“都 2026 年了为何先学 80C51”：破冰类比——学手动挡教练车才能摸清离合/挡位原理，寄存器级理解能无痛迁移到任何 32 位 MCU。',
    ],
    examPoints: [
      '2024 秋模拟卷单选 1–3 题连考三道基础编码：有符号数 −2 的补码（FEH）、130 转十六进制（82H）、89 的 BCD 码（10001001B）。',
      '高频陷阱：BCD 码每 4 位只能表示 0~9（不会出现 A~F），注意别直接转成二进制！',
    ],
    ideology: {
      code: 'S1.1 / SZ-JS-02',
      dimension: '家国情怀',
      theme: '技术自立 · 国产芯片由兼容走向自主',
      caseTitle: '国产单片机“由兼容走向自主”（STC / GD32 / CH32 突围史）',
      quote: '以 80C51 为起点读懂芯片底层，更要看清高端工控与车规 MCU 自主可控的时代重任。',
      outcome: '建立“从读懂经典内核到投身核心器件自主化”的专业使命感。',
    },
    platformLinks: [
      { label: '课程知识图谱', href: '/knowledge-graph?chapter=1', kind: 'graph' },
      { label: '第 1 章在线测评', href: '/quiz?chapter=1', kind: 'quiz' },
    ],
  },
  {
    id: '2.1',
    title: '存储器物理分区与地址重号',
    tagline: '哈佛结构程序/数据分开编址，重号靠不同指令精准区分',
    stageId: 'S1',
    moduleId: 'M1',
    chapterLabel: '第 2 章 2.2 存储器组织',
    track: 'shared',
    hours: '2h',
    labs: ['实验一'],
    examPriority: '核心必考',
    examScoreHint: '单选/判断/填空 6–8 分（RAM 三区 + SFR 位寻址必考）',
    prereqs: ['1.1'],
    keyPoints: [
      '片内低 128B RAM 三大分区：00H~1FH 工作寄存器区（4 组 R0~R7，由 PSW 的 RS1/RS0 选择）、20H~2FH 位寻址区（16B = 128 位，位地址 00H~7FH）、30H~7FH 通用数据与堆栈区。',
      '高 128B SFR（80H~FFH）：特殊功能寄存器，凡字节地址能被 8 整除（尾号 0H 或 8H，如 A0H=P2、80H=P0、88H=TCON）既可字节寻址也可位寻址！',
      '三大空间重号区分规则：片内 RAM 用 MOV，片外 RAM（最大 64KB）用 MOVX，ROM 程序区（64KB，由 /EA 决定内外优先）用 MOVC。',
    ],
    difficulties: [
      '学生最大困惑：“片内 RAM 有 00H，片外 RAM 也有 0000H，ROM 也有 0000H，不会打架吗？”→ 类比【三栋不同教学楼都有 101 教室，进哪栋楼看指令 MOV / MOVX / MOVC！】',
      '20H~2FH 字节地址与位地址 00H~7FH 换算易错：速记 20H.0 = 00H，每升高 1 个字节位地址 +8（如 21H.0 = 08H）。',
    ],
    examPoints: [
      '2024 模拟卷单选 5/10、判断 1/3 直接考：片外 RAM 最大扩展 64KB；工作寄存器区 00H~1FH；PC 16 位寻址 64KB ROM；字节地址 A0H 可位寻址（√）。',
      '高频坑：PCON（87H）、TMOD（89H）不能被 8 整除，绝对不可位寻址！',
    ],
    ideology: {
      code: 'S5.1 / SZ-KX-04',
      dimension: '品格素养',
      theme: '系统思维 · 边界清晰各司其职',
      caseTitle: '哈佛结构与冯·诺依曼结构对比：空间分区消除总线冲突',
      quote: '地址重号而不混乱，靠的是严格的访问边界与规则意识。',
      outcome: '养成清晰划分系统资源与接口边界的严谨工程素养。',
    },
    platformLinks: [
      { label: '讲解笔记 · 存储器', href: '/lesson-notes?note=u2-memory', kind: 'notes' },
      { label: '第 2 章测评', href: '/quiz?chapter=2', kind: 'quiz' },
    ],
  },
  {
    id: '2.2',
    title: '四个 I/O 准双向口与三总线',
    tagline: 'P0 分时复用须上拉，P3 身兼八大第二功能，读引脚前必写 1',
    stageId: 'S1',
    moduleId: 'M1',
    chapterLabel: '第 2 章 2.3–2.6 I/O 与总线',
    track: 'shared',
    hours: '2h',
    labs: ['实验二', '实验四'],
    examPriority: '核心必考',
    examScoreHint: '单选/判断/实验接线 4–6 分（后续并行与 AD/DA 的总地基）',
    prereqs: ['2.1'],
    keyPoints: [
      'P0 口：漏极开路结构，作普通 I/O 必须外接上拉电阻；外扩时分时复用低 8 位地址 A0~A7 与数据 D0~D7（靠 ALE 脉冲锁存地址）。',
      'P1 口：纯通用准双向 I/O（内置上拉）；P2 口：通用 I/O 或外扩高 8 位地址 A8~A15。',
      'P3 口第二功能（必背）：P3.0 RXD、P3.1 TXD、P3.2 /INT0、P3.3 /INT1、P3.4 T0、P3.5 T1、P3.6 /WR、P3.7 /RD。',
      '准双向口“读引脚”铁律：先向锁存器写 1（截止下拉场效应管），再去读外部引脚电平，否则永远读到 0！',
    ],
    difficulties: [
      '为什么读引脚之前要先写 1？→ 类比【下拉开关不松手，水管口一直直通下水道，外面送高水压也会被拉成 0V】。',
      'ALE 引脚常态输出什么？记住：正常工作时 ALE 以 fosc/6 频率输出连续正脉冲信号（模拟卷单选原题！）。',
    ],
    examPoints: [
      '2024 模拟卷单选 7：MCS-51 正常工作时 ALE 引脚输出【脉冲信号】。',
      '实操必考：普中 EM3 开发板 LED 共阳接法（低电平 0 点亮）、独立按键一端接地（读按键前先置 1）。',
    ],
    ideology: {
      code: 'S5.1 / SZ-YJ-13',
      dimension: '品格素养',
      theme: '规范意识 · 一脚多用与复用协同',
      caseTitle: '40 脚封装内的极致复用：P0 分时复用与 P3 第二功能协同',
      quote: '有限引脚撑起整套三总线与外设体系，这就是约束条件下追求极致的工程智慧。',
      outcome: '体会资源约束下复用设计与接口规范的工程价值。',
    },
    platformLinks: [
      { label: '讲解笔记 · I/O 口', href: '/lesson-notes?note=u2-io-port', kind: 'notes' },
      { label: '讲解笔记 · 总线', href: '/lesson-notes?note=u2-bus', kind: 'notes' },
    ],
  },
  {
    id: '2.3',
    title: '时钟时序套娃与复位电路',
    tagline: '12MHz 下 1 个机器周期 = 1μs；RST 高电平把全机拨回确定原点',
    stageId: 'S1',
    moduleId: 'M1',
    chapterLabel: '第 2 章 2.4–2.5 时钟与复位',
    track: 'shared',
    hours: '2h',
    labs: ['实验二', '实验三'],
    examPriority: '核心必考',
    examScoreHint: '单选/填空 4–6 分（所有定时器与波特率计算的源头！）',
    prereqs: ['2.2'],
    keyPoints: [
      '四级周期“套娃”关系：振荡周期 Tosc = 1/fosc → 状态周期 = 2 Tosc → 机器周期 Tcy = 12 Tosc → 指令周期 = 1/2/4 Tcy。',
      '黄金换算：fosc = 12 MHz 时 Tcy = 1 μs；fosc = 6 MHz 时 Tcy = 2 μs；fosc = 11.0592 MHz 时专为串口 0% 误差波特率服务。',
      '复位条件与初态：RST（9 脚）保持 ≥ 2 个机器周期高电平；复位后 PC = 0000H、SP = 07H、P0~P3 = FFH、A = 00H、IE/IP/TMOD/TCON/SCON = 00H。',
    ],
    difficulties: [
      '极易把复位后 SP 和 P0~P3 的值全背成 00H！→ 强记忆锚点：【只有 SP=07H（避开 00H~07H 的 0 组 R0~R7）、P0~P3=FFH（准备读输入），其余大多清 00H！】',
    ],
    examPoints: [
      '2024 模拟卷单选 4：单片机复位后累加器 A 的内容是【00H】；高频变式考复位后 SP = 【07H】、PC = 【0000H】。',
      '直接支撑第 6 章定时器初值公式与第 7 章波特率公式中的 `fosc / 12`。',
    ],
    ideology: {
      code: 'S6.3 / SZ-GJ-02',
      dimension: '价值观念',
      theme: '工匠精神 · 航天级时钟精准观',
      caseTitle: '航天器晶振与统一节拍：1 微秒误差决定轨道控制成败',
      quote: '精准的时钟是数字系统的生命线，确定的复位初态是可靠工程的第一道保险。',
      outcome: '树立对时间基准、初始状态和确定性行为的敬畏意识。',
    },
    platformLinks: [
      { label: '讲解笔记 · 时钟时序', href: '/lesson-notes?note=u2-clock-timing', kind: 'notes' },
      { label: '讲解笔记 · 复位', href: '/lesson-notes?note=u2-reset', kind: 'notes' },
    ],
  },

  // ======================== M2：指令系统与七种寻址 ========================
  {
    id: '3.1',
    title: '七种寻址方式与“一个#号”铁律',
    tagline: '找数先分清“给的是数字本身”还是“给的是房间门牌号”',
    stageId: 'S2',
    moduleId: 'M2',
    chapterLabel: '第 3 章 3.1 寻址方式',
    track: 'shared',
    hours: '2h',
    labs: ['实验一'],
    examPriority: '高频大题',
    examScoreHint: '单选/判断/写指令 10–15 分（整章最核心辨析！）',
    prereqs: ['2.1'],
    keyPoints: [
      '七种寻址全景：立即（#data）、直接（direct）、寄存器（Rn）、寄存器间接（仅 @R0/@R1/@DPTR）、变址（@A+DPTR / @A+PC）、相对（rel）、位寻址（bit）。',
      '核心对比：`MOV A, #30H` 送入常数 30H；`MOV A, 30H` 送入片内 30H 单元里存的数！',
      '合法性铁律：片内间接寻址指针只有 `@R0`、`@R1`（绝无 `@R2~@R7`）；8 位寄存器 Rn 不能装 16 位立即数（如 `MOV R5, #5678H` 错！）。',
    ],
    difficulties: [
      '写指令最容易漏写 `#` 号或乱用 `@R7` → 破冰口诀：【有井(#)是真数，无井是门牌；间接只认零和一（@R0/@R1），查表变址 @A+DPTR！】',
    ],
    examPoints: [
      '2024 模拟卷判断 5/8/9 直接考：寄存器间接寻址定义（√）、`MOV R5,#5678H`（×，8 位装不下 16 位数）、`MOV 40H,@R7`（×，不能用 @R7）。',
      '指令改错与写指令大题（20 分）几乎每题都暗藏 `#` 号与寻址空间辨析！',
    ],
    ideology: {
      code: 'S2.1 / S6.1',
      dimension: '价值观念',
      theme: '工匠精神 + 辩证工程思维（课程思政标杆案例）',
      caseTitle: '寻址方式中的“一个#号” & 七种寻址“没有最好、只有最合适”',
      quote: '就差一个 # 号，数据和地址意义天差地别；七种寻址各有所长，面向约束求最优才是真工程。',
      outcome: '深刻领悟“失之毫厘、谬以千里”的工匠严谨与辩证选型思维。',
    },
    platformLinks: [
      { label: '讲解笔记 · 第3章总览', href: '/lesson-notes?unit=3#addressing', kind: 'notes' },
      { label: '图谱定位 · 寻址方式', href: '/knowledge-graph?node=3.1', kind: 'graph' },
    ],
  },
  {
    id: '3.2',
    title: '数据传送铁三角与堆栈指针 SP',
    tagline: 'MOV/MOVX/MOVC 各管一块地；堆栈先进后出，PUSH 必须写 ACC',
    stageId: 'S2',
    moduleId: 'M2',
    chapterLabel: '第 3 章 3.2 数据传送指令',
    track: 'shared',
    hours: '2h',
    labs: ['实验一'],
    examPriority: '高频大题',
    examScoreHint: '单选/判断/写指令大题 12–16 分',
    prereqs: ['2.1', '3.1'],
    keyPoints: [
      '三类传送指令：片内 RAM/SFR 用 `MOV`；片外 RAM 用 `MOVX`（必须经累加器 A 中转：`MOVX A,@DPTR` / `MOVX @DPTR,A`）；查 ROM 常量表用 `MOVC A,@A+DPTR`。',
      '交换指令：`XCH A, Rn/direct/@Ri` 整字节交换；`SWAP A` 半字节（高 4 位与低 4 位）互换。',
      '堆栈动作：`PUSH direct` = 先 `SP+1`，再压入数据；`POP direct` = 先弹出数据，再 `SP-1`；成对使用、先压后弹（LIFO）。',
    ],
    difficulties: [
      '致命易错语法：`PUSH A` / `POP A` 是非法的！必须写直接地址 **`PUSH ACC` / `POP ACC`**！',
      '片外 RAM 之间搬数不能直接 `MOVX 4567H, 3000H`，必须用 `DPTR` 指向源 → 读入 `A` → 改 `DPTR` 指向目标 → 写出 `A`！',
    ],
    examPoints: [
      '2024 模拟卷单选 8（SP=70H 中断压栈 2 字节断点后变 72H）、判断 6/12、写指令大题第 1/2/3 小题（15 分）：XCH 互换、MOVC 查 DATA_TAB 第 5 个数、片外 3000H→4567H 搬运！',
    ],
    ideology: {
      code: 'S3.1 / SZ-YJ-05',
      dimension: '品格素养',
      theme: '规则意识 · 严格遵守指令接口契约',
      caseTitle: 'PUSH ACC 与堆栈成对匹配：不平衡的堆栈必然引发系统跑飞',
      quote: '每一条压栈都必须有对应的出栈，工程系统的稳定性藏在每一次善始善终里。',
      outcome: '养成严格核对操作规范与边界条件的编码习惯。',
    },
    platformLinks: [
      { label: '讲解笔记 · 第3章', href: '/lesson-notes?unit=3', kind: 'notes' },
      { label: '第 3 章测评', href: '/quiz?chapter=3', kind: 'quiz' },
    ],
  },
  {
    id: '3.3',
    title: '算术运算与 PSW 标志位',
    tagline: '加减乘除看清进位 CY 与溢出 OV，BCD 加法紧跟 DA A 修正',
    stageId: 'S2',
    moduleId: 'M2',
    chapterLabel: '第 3 章 3.3 算术运算指令',
    track: 'shared',
    hours: '2h',
    labs: ['实验一'],
    examPriority: '核心必考',
    examScoreHint: '单选/判断/写指令 6–8 分',
    prereqs: ['3.1'],
    keyPoints: [
      '核心指令：`ADD`（不带进位加）、`ADDC`（带进位加，多字节加法必用）、`SUBB`（带借位减，减前常先 `CLR C`）、`INC/DEC`（不影响 CY）、`MUL AB`（积高位在 B 低位在 A）、`DIV AB`（商在 A 余数在 B）。',
      'PSW 四大核心标志：`CY(C)` 无符号进/借位、`AC` 半进位（低 4 位向高 4 位）、`OV` 有符号数溢出（C7⊕C6）、`P` 奇偶标志（A 中 1 的个数为奇数则 P=1）。',
      '十进制调整 `DA A`：只能紧跟在 `ADD` 或 `ADDC` 后修正 BCD 加法结果，绝不能用于减法！',
    ],
    difficulties: [
      '学生总搞混 `CY` 和 `OV`：一句话分清——【无符号数超 255 看 `CY`；有符号数超 −128~+127 看 `OV`！】',
      '写减法老忘记 `SUBB` 会多减一个 `CY`：切记无借位单字节相减前必须先写 `CLR C`！',
    ],
    examPoints: [
      '2024 模拟卷判断 10/11（`ADD A,#20H`、`CLR C`）、写指令第 4 小题（5 分）：R2 与片内 45H 相加存 A（先 `MOV A, R2` 再 `ADD A, 45H`）。',
      '实验一必做：观察 `ADD / SUBB / MUL / DIV` 执行后 `A / B / PSW` 标志位变化。',
    ],
    ideology: {
      code: 'S6.3 / SZ-YJ-10',
      dimension: '品格素养',
      theme: '航天品质 · 数值溢出零容忍',
      caseTitle: '欧洲阿丽亚娜 5 号火箭 37 秒自毁事故：16 位整数溢出未检查',
      quote: '一个被忽略的 OV 溢出标志，在实验室只是错一个数，在火箭上就是数亿美元的代价。',
      outcome: '建立对数值范围、标志位和边界条件的高度警觉。',
    },
    platformLinks: [
      { label: '实验仿真工作台', href: '/simulation', kind: 'simulation' },
      { label: '第 3 章测评', href: '/quiz?chapter=3', kind: 'quiz' },
    ],
  },
  {
    id: '3.4',
    title: '逻辑掩码、移位与位操作',
    tagline: 'ANL 清零、ORL 置一、XRL 取反；RL/RR 驱动经典流水灯',
    stageId: 'S2',
    moduleId: 'M2',
    chapterLabel: '第 3 章 3.4 & 3.6 逻辑与位指令',
    track: 'shared',
    hours: '2h',
    labs: ['实验一', '实验二'],
    examPriority: '核心必考',
    examScoreHint: '单选/读程/实验核心 6–8 分',
    prereqs: ['2.1', '3.1'],
    keyPoints: [
      '掩码三板斧：`ANL`（与 0 清零、与 1 保持）、`ORL`（或 1 置一、或 0 保持）、`XRL`（异或 1 取反、异或 0 保持）。',
      '循环移位：`RL A` / `RR A`（8 位环移，流水灯核心）；`RLC A` / `RRC A`（带进位 CY 的 9 位环移，多字节移位核心）。',
      '位布尔操作：`SETB bit`（置 1）、`CLR bit`（清 0）、`CPL bit`（取反，如 `CPL P1.0` 输出方波！）、`JB / JNB / JBC bit, rel`（按位跳转）。',
    ],
    difficulties: [
      '修改一个寄存器里某几位（如 PCON 或 TMOD）怕误伤其他位：用掩码思想——先 `ANL` 清目标位，再 `ORL` 填新值！',
    ],
    examPoints: [
      '几乎所有硬件控制题都会用到 `CPL P1.0`（方波翻转）、`JB P3.3, HER`（ADC0809 查询等待）、`JNB TI, $`（串口查询等待）、`RL A`（流水灯左移）。',
    ],
    ideology: {
      code: 'S2.1 / SZ-KX-06',
      dimension: '价值观念',
      theme: '精准控制 · 指哪打哪不扰全局',
      caseTitle: '位操作与掩码控制：精准改写 1 个控制位而不破坏其余 7 位状态',
      quote: '优秀的工程修改像外科微创手术——精准操作目标位，绝不误伤系统其他状态。',
      outcome: '培养精准、无副作用的微创式工程控制思维。',
    },
    platformLinks: [
      { label: '讲解笔记 · 第3章', href: '/lesson-notes?unit=3', kind: 'notes' },
      { label: '流水灯仿真', href: '/simulation', kind: 'simulation' },
    ],
  },
  {
    id: '3.5',
    title: '转移控制与循环计数骨架',
    tagline: 'SJMP/LJMP 定去向，CJNE 比大小，DJNZ 扛起所有计数循环',
    stageId: 'S2',
    moduleId: 'M2',
    chapterLabel: '第 3 章 3.5 控制转移指令',
    track: 'shared',
    hours: '2h',
    labs: ['实验一', '实验二'],
    examPriority: '高频大题',
    examScoreHint: '读程/编程大题必备 10+ 分',
    prereqs: ['3.3', '3.4'],
    keyPoints: [
      '无条件转移：`SJMP`（短跳 ±128B）、`AJMP`（2KB 页内）、`LJMP`（全 64KB 长跳，中断入口最稳妥）。',
      '条件转移：`JZ / JNZ`（判 A 为 0）、`CJNE 目的, 源, rel`（不等则跳，且影响 CY：目的 < 源则 CY=1！例 8-1 三角波必用）。',
      '循环神器：`DJNZ Rn/direct, rel`（先减 1，非 0 则跳回，0 结束循环；注意初值写 00H 代表循环 256 次！）。',
    ],
    difficulties: [
      '读程序算循环次数老差 1 次：记住 `DJNZ` 是“先减后判”，初值给 N 就精准执行 N 次（给 00H 执行 256 次）。',
    ],
    examPoints: [
      '定时 6s 方波大题（`DJNZ R7, NEXT` 计 100 次）、ADC0809 8 路巡检（`DJNZ R7, LOOP`）、DAC0832 三角波（`CJNE R7, #WH, UP`）全靠这两条指令搭骨架！',
    ],
    ideology: {
      code: 'S6.2 / SZ-KX-08',
      dimension: '价值观念',
      theme: '科学精神 · 严密逻辑与有界循环',
      caseTitle: '循环终止条件与死循环防范：从 DJNZ 看控制流的可终止性',
      quote: '每写一个循环，都要第一时间确认出口条件——无边界的循环就是失控的开始。',
      outcome: '强化严密逻辑推理与控制流安全意识。',
    },
    platformLinks: [
      { label: '大题特训', href: '/subjective', kind: 'subjective' },
      { label: '第 3 章测评', href: '/quiz?chapter=3', kind: 'quiz' },
    ],
  },

  // ======================== M3：汇编程序设计 + 实验一/二 ========================
  {
    id: '4.1',
    title: '汇编伪指令与标准程序骨架',
    tagline: '伪指令给汇编器下命令，不产生机器码但定住地址与常量表',
    stageId: 'S2',
    moduleId: 'M3',
    chapterLabel: '第 4 章 4.1 伪指令',
    track: 'shared',
    hours: '1h',
    labs: ['实验一', '实验二'],
    examPriority: '核心必考',
    examScoreHint: '单选/判断/程序开头 4–6 分',
    prereqs: ['3.2'],
    keyPoints: [
      '五大必考伪指令：`ORG`（指定程序/数据起始 ROM 地址）、`END`（源文件汇编结束）、`EQU`（给常量/地址起别名，不占空间）、`DB`（在 ROM 中定义字节数据表，如数码管段码表）、`DW`（定义双字节字表，高字节在前）。',
      '标准 80C51 多中断骨架：`ORG 0000H → LJMP MAIN → ORG 中断入口 → LJMP ISR → ORG 0100H → MAIN:`。',
    ],
    difficulties: [
      '学生总把 `ORG 0000H` 当成会被 CPU 执行的指令：类比【书本印刷时的页码标注，告诉排版机从第几页印起，读者念书时不念页码】。',
    ],
    examPoints: [
      '2024 模拟卷单选 9：MCS-51 字节定义伪指令为【DB】；编程大题开头漏写 `ORG 0000H` / `ORG 000BH` 会直接扣分！',
    ],
    ideology: {
      code: 'S3.1 / SZ-GJ-04',
      dimension: '价值观念',
      theme: '工匠精神 · 航天嵌入式编码规范',
      caseTitle: '参照航天软件规范（GJB 5369）写规范的标号、注释与段结构',
      quote: '代码不仅写给单片机跑，更写给队友和未来的自己查——规范就是生产力。',
      outcome: '建立结构化、可审计的工程编码规范意识。',
    },
    platformLinks: [
      { label: '讲解笔记 · 第4章', href: '/lesson-notes?unit=4', kind: 'notes' },
      { label: '第 4 章测评', href: '/quiz?chapter=4', kind: 'quiz' },
    ],
  },
  {
    id: '4.2',
    title: '分支、循环与查表程序实战',
    tagline: '用 MOVC 查表代替复杂公式计算，用嵌套 DJNZ 精算软件延时',
    stageId: 'S2',
    moduleId: 'M3',
    chapterLabel: '第 4 章 4.2–4.3 典型结构',
    track: 'shared',
    hours: '2h',
    labs: ['实验二'],
    examPriority: '高频大题',
    examScoreHint: '读程/写程序 8–10 分',
    prereqs: ['3.5', '4.1'],
    keyPoints: [
      '查表程序三步走：`MOV DPTR, #TAB`（指表首）→ `MOV A, #索引`（从 0 计数！）→ `MOVC A, @A+DPTR`（取出表项）。',
      '软件延时精算：12MHz 下 `DJNZ` 占 2μs，二重循环约 `2 × R6 × R7` μs（如 `R6=200, R7=250 → ≈100ms`），但 CPU 死等效率低——自然引出第 6 章硬件定时器！',
    ],
    difficulties: [
      '查表索引容易从 1 开始数导致错一位！切记表首元素偏移量是 `0`（如模拟卷“取第 5 个数”索引应送 `#04H` 或按题目约定核清起点）。',
    ],
    examPoints: [
      '2024 模拟卷写指令第 2 题：从 `DATA_TAB` 取第 5 个数送 20H；数码管段码显示和步进电机八拍控制码全靠 `DB + MOVC` 查表实现！',
    ],
    ideology: {
      code: 'S4.3 / SZ-CX-08',
      dimension: '价值观念',
      theme: '辩证工程思维 · 空间换时间的权衡智慧',
      caseTitle: '查表法（ROM 空间换 CPU 时间）在实时控制中的经典权衡',
      quote: '在资源受限的嵌入式世界里，用几字节 ROM 换取微秒级实时响应，是最高明的工程取舍。',
      outcome: '学会在时间、空间和复杂度之间做工程最优权衡。',
    },
    platformLinks: [
      { label: '讲解笔记 · 第4章互动台', href: '/lesson-notes?unit=4', kind: 'notes' },
      { label: '大题特训 · 汇编', href: '/subjective?chapter=4', kind: 'subjective' },
    ],
  },
  {
    id: '4.3',
    title: '子程序调用与现场保护机制',
    tagline: 'LCALL 自动压入断点 PC，进门 PUSH 保护、出门逆序 POP 恢复',
    stageId: 'S2',
    moduleId: 'M3',
    chapterLabel: '第 4 章 4.4 子程序',
    track: 'shared',
    hours: '1h',
    labs: ['实验二', '实验四'],
    examPriority: '核心必考',
    examScoreHint: '单选/编程大题规范 4–6 分（直接衔接第 5 章中断 ISR）',
    prereqs: ['3.2', '4.1'],
    keyPoints: [
      '`LCALL sub` 硬件自动做两件事：把下条指令 16 位地址（PC）低字节先、高字节后压入堆栈（SP+2），再跳去子程序；`RET` 弹出断点回主程序。',
      '现场保护铁律：若子程序会改写主程序正在用的 `ACC`、`PSW`、`R0~R7`，必须入口 `PUSH ACC / PUSH PSW`，出口严格逆序 `POP PSW / POP ACC`！',
    ],
    difficulties: [
      '常把出栈顺序写正导致 `ACC` 和 `PSW` 互串！→ 口诀：【穿衣服先穿内衣再穿外套，脱衣服必须先脱外套再脱内衣！】',
    ],
    examPoints: [
      '所有涉及延时子程序、中断服务程序的综合大题均把“成对逆序现场保护 + `RET/RETI`”作为阅卷得分点！',
    ],
    ideology: {
      code: 'S2.2 / SZ-GJ-05',
      dimension: '品格素养',
      theme: '严谨务实 · 现场保护与模块化责任边界',
      caseTitle: '子程序“借用寄存器必归还”：模块间互不污染的工程契约',
      quote: '借用别人的资源用完原样放回，既是做人的修养，更是模块化软件的生存底线。',
      outcome: '培养清晰模块边界与负责任的协同开发习惯。',
    },
    platformLinks: [
      { label: '实验仿真台', href: '/simulation', kind: 'simulation' },
    ],
  },
  {
    id: 'L1-2',
    title: '实验一（指令系统）& 实验二（流水灯）',
    tagline: '从 Keil 寄存器单步观测到普中 EM3 真实硬件点亮的第一公里',
    stageId: 'S2',
    moduleId: 'M3',
    chapterLabel: '实验一 / 实验二（0872 & 3084 共用 · 4h）',
    track: 'shared',
    hours: '4h',
    labs: ['实验一', '实验二'],
    examPriority: '核心必考',
    examScoreHint: '实验成绩 15%/12% 核心组成 + 汇编读程直觉基础',
    prereqs: ['2.2', '3.4', '4.2', '4.3'],
    keyPoints: [
      '实验一（软件仿真）：在 Keil / 芯智育才仿真台单步跟踪 `MOV / ADD / MUL / PUSH ACC / MOVC`，肉眼核对 `A、B、PSW、SP、30H~3FH` 变化。',
      '实验二（硬件实操）：在普中 HC6800-EM3 开发板编写低电平点亮流水灯程序（初值 `FEH = 11111110B` + `RL A` + 延时子程序），编译 `.hex` 烧录验证！',
    ],
    difficulties: [
      '把“亮一盏灯”初值写成 `01H` 结果变成“7 盏亮、1 盏灭”！→ 牢记 EM3 开发板 LED 阳极接 VCC，**写 0 才点亮**！',
    ],
    examPoints: [
      '0872 实验报告 1–4 版必交核心项目；流水灯左/右移 + 按键启停是实验四和期末综合题的直接母体。',
    ],
    ideology: {
      code: 'S2.2 / SZ-YJ-04',
      dimension: '品格素养',
      theme: '求真务实 · 不唯仿真、重视实测验证',
      caseTitle: '仿真通过 ≠ 硬件成功：从软件延时误差到电平极性实测排查',
      quote: '纸上得来终觉浅，唯有把代码烧进真实芯片看到灯按预期亮起，工程闭环才算真正走通。',
      outcome: '养成“理论计算 → 仿真验证 → 硬件实测 → 如实记录”的实证作风。',
    },
    platformLinks: [
      { label: '实验一/二上机操作单 PDF', href: '/resources/course/courseware/labs/lab1-2-guide.pdf', kind: 'notes' },
      { label: '进入 8051 实验仿真台', href: '/simulation', kind: 'simulation' },
    ],
  },

  // ======================== M4：中断系统 ========================
  {
    id: '5.1',
    title: '五大中断源与固定向量入口',
    tagline: '记住 5 个隔 8 字节排开的“急诊室门牌号”，一个字符不能错',
    stageId: 'S3',
    moduleId: 'M4',
    chapterLabel: '第 5 章 5.1 中断结构与入口',
    track: 'shared',
    hours: '1h',
    labs: ['实验四'],
    examPriority: '高频大题',
    examScoreHint: '单选/填空/15分编程大题首行必考！',
    prereqs: ['2.2', '4.1'],
    keyPoints: [
      '5 大中断源及硬件固定入口地址（从 0003H 起每隔 8 字节递增）：`INT0 → 0003H`、`T0 → 000BH`、`INT1 → 0013H`、`T1 → 001BH`、`串行口 RI/TI → 0023H`。',
      '为什么要用中断替代查询？查询让 CPU 死等浪费算力，中断让 CPU 平时安心干主活、事件一来立刻响应，实时性飙升！',
    ],
    difficulties: [
      '5 个入口地址老记串，而且忘了每个入口只有 8 字节空隙！→ 口诀：【3、B、13、1B、23（外0、定0、外1、定1、串口）；门口只有 8 字节，放一条 `LJMP` 赶紧跳去宽敞房间写代码！】',
    ],
    examPoints: [
      '2024 模拟卷单选 6 直接考：定时器 T1 中断入口地址为【001BH】；判断 15 考软件查询报警实时性差（×）。',
      '第 8 章 ADC0809 中断方式（`ORG 0013H / AJMP PINT1`）与第 6 章 6s 方波大题（`ORG 000BH`）均直接判分！',
    ],
    ideology: {
      code: 'S6.2 / SZ-KX-08',
      dimension: '价值观念',
      theme: '科学精神 · 从“死等轮询”到“事件驱动”的跃迁',
      caseTitle: '对比查询与中断：像医院急诊分诊机制一样合理分配有限算力',
      quote: '从傻等轮询升级到事件中断，是工程师学会高效调度系统资源的分水岭。',
      outcome: '建立实时系统的事件驱动思维与全局效率意识。',
    },
    platformLinks: [
      { label: '讲解笔记 · 中断课堂', href: '/lesson-notes?unit=5', kind: 'notes' },
      { label: '第 5 章测评', href: '/quiz?chapter=5', kind: 'quiz' },
    ],
  },
  {
    id: '5.2',
    title: '触发方式与标志清零差异（TCON）',
    tagline: 'IT0/IT1 定电平还是边沿；除了串口 RI/TI，其余中断响应自动清标志',
    stageId: 'S3',
    moduleId: 'M4',
    chapterLabel: '第 5 章 5.2 TCON 控制',
    track: 'shared',
    hours: '0.5h',
    labs: ['实验四'],
    examPriority: '核心必考',
    examScoreHint: '判断/单选高频坑点 4–6 分',
    prereqs: ['5.1'],
    keyPoints: [
      '外部中断触发选择：`IT0/IT1 = 0` 为低电平触发（只要引脚保持低电平就反复请求）；`IT0/IT1 = 1` 为下降沿触发（高→低跳变瞬间锁存 IE0/IE1 = 1）。',
      '中断标志清零铁律：边沿触发 `IE0/IE1` 与定时溢出 `TF0/TF1` 在 CPU 响应进入中断时**硬件自动清 0**；低电平触发 `IE0/IE1` 靠外部撤销低电平；**串口 `RI/TI` 必须软件写 `CLR RI / CLR TI`！**',
    ],
    difficulties: [
      '最易掉坑的判断题：“边沿触发和电平触发的中断标志清零方式相同” → **错！**（边沿触发硬件自动清，电平触发需外设撤除低电平，否则退出中断立刻又重进！）',
    ],
    examPoints: [
      '2024 模拟卷判断 7 原题：两种触发方式清零方式相同（×）！',
      '第 8 章 ADC0809 中断程序里必写 `SETB IT1`（把 EOC 上升沿经 74LS04 翻成的下降沿设为有效触发！）。',
    ],
    ideology: {
      code: 'S6.1 / SZ-GJ-05',
      dimension: '品格素养',
      theme: '航天品质 · 细节决定系统可靠性',
      caseTitle: '一个漏清的中断标志会导致系统陷入“无限重入死循环”',
      quote: '电平还是边沿、硬件清还是软件清，差一个比特就能让整套设备卡死在中断门里。',
      outcome: '强化核对硬件手册细节、杜绝想当然的严谨作风。',
    },
    platformLinks: [
      { label: '讲解笔记 · IT0 与清零', href: '/lesson-notes?unit=5#int-2', kind: 'notes' },
    ],
  },
  {
    id: '5.3',
    title: '中断允许 IE 与两级优先级 IP',
    tagline: '进门过两道安检（总闸 EA + 分闸）；高优先可打断低优先形成嵌套',
    stageId: 'S3',
    moduleId: 'M4',
    chapterLabel: '第 5 章 5.2 IE & IP 装值',
    track: 'shared',
    hours: '0.5h',
    labs: ['实验四'],
    examPriority: '核心必考',
    examScoreHint: '单选/判断/编程初始化必考 4–6 分',
    prereqs: ['5.1'],
    keyPoints: [
      'IE（A8H，可位寻址）：`EA` 总开关（最高位 D7）+ `ES`（串口）+ `ET1` + `EX1` + `ET0` + `EX0`；两者同时为 1 才放行！',
      'IP（B8H，可位寻址）：只有**高 / 低两级优先级**；同级按自然顺序（INT0 > T0 > INT1 > T1 > 串口）排队且不可互相打断；高优先级可打断正在执行的低优先级实现两级嵌套。',
    ],
    difficulties: [
      '写中断程序最常见的“低级翻车”：只开了 `SETB ET0` 却忘了开总闸 **`SETB EA`**，仿真半天死活不进中断！',
    ],
    examPoints: [
      '2024 模拟卷判断 4：中断优先级分两级，高可打断低（√）；几乎所有中断编程题均考 `SETB EA` + 分开关（或 `MOV IE, #82H`）。',
    ],
    ideology: {
      code: 'S5.1 / SZ-KX-08',
      dimension: '品格素养',
      theme: '大局意识 · 轻重缓急与分级响应',
      caseTitle: '航天测控系统的“安全故障最高优先级”设计原则',
      quote: '有总闸统筹、有分闸授权、有急重优先，才能在千头万绪的信号中稳如泰山。',
      outcome: '理解系统安全分级设计与有序协同的重要性。',
    },
    platformLinks: [
      { label: '讲解笔记 · IE/IP 装值', href: '/lesson-notes?unit=5#p14', kind: 'notes' },
    ],
  },
  {
    id: '5.4',
    title: '中断服务程序 ISR 与现场保护',
    tagline: '进门保护 PSW/ACC，干活要短平快，出门必须用 RETI 通知硬件',
    stageId: 'S3',
    moduleId: 'M4',
    chapterLabel: '第 5 章 5.3 中断编程规范',
    track: 'shared',
    hours: '1h',
    labs: ['实验四'],
    examPriority: '高频大题',
    examScoreHint: '编程大题结构规范核心 5–9 分',
    prereqs: ['4.3', '5.1', '5.2', '5.3'],
    keyPoints: [
      'ISR 标准四段式：① 保护现场（`PUSH PSW / PUSH ACC`）→ ② 核心短快处理（如重装初值、改标志位）→ ③ 逆序恢复现场（`POP ACC / POP PSW`）→ ④ **`RETI`** 返回。',
      '`RETI` vs `RET` 致命区别：`RET` 只弹断点 PC；`RETI` 既弹断点 PC，又**清除硬件内部“正在响应中断”状态触发器**！误写 `RET` 会让同级和低级中断永远瘫痪！',
    ],
    difficulties: [
      '学生总习惯顺手把中断末尾写成 `RET` → 强提示：【子程序出门说 `RET`，急诊室出门必须说 `RETI`（I = Interrupt）销号！】',
    ],
    examPoints: [
      '期末 15 分定时器中断大题与第 8 章 ADC0809 中断例题（例 8-2）均重点核查 `ORG 入口`、`PUSH/POP` 与末尾 `RETI`！',
    ],
    ideology: {
      code: 'S6.3 / SZ-GJ-05',
      dimension: '价值观念',
      theme: '航天品质 · 严慎细实与善始善终',
      caseTitle: '航天器中断处理的可靠性核查清单：漏一个 I 字母整机锁死',
      quote: 'RET 与 RETI 只差一个字母 I，却隔着“正常恢复”与“系统永久哑火”两重天。',
      outcome: '养成对照检查单复核关键语句的工程习惯。',
    },
    platformLinks: [
      { label: '讲解笔记 · 例5-3 骨架', href: '/lesson-notes?unit=5', kind: 'notes' },
      { label: '大题特训 · 中断', href: '/subjective?chapter=5', kind: 'subjective' },
    ],
  },

  // ======================== M5：定时/计数器 + 实验三/四 ========================
  {
    id: '6.1',
    title: 'TMOD 方式控制字与门控 GATE',
    tagline: '高 4 位管 T1、低 4 位管 T0，一字节同时定死“定时/计数”和工作方式',
    stageId: 'S3',
    moduleId: 'M5',
    chapterLabel: '第 5/6 章 定时/计数器',
    track: 'shared',
    hours: '1.5h',
    labs: ['实验三'],
    examPriority: '高频大题',
    examScoreHint: '单选 + 15分压轴大题第 (1) 小问（3 分必拿！）',
    prereqs: ['2.3'],
    keyPoints: [
      'TMOD（89H，**不可位寻址**）：高 4 位 T1 + 低 4 位 T0，每 4 位为 `GATE | C/T | M1 | M0`。',
      '`GATE=0` 仅由 `TRx=1` 启停（最常用）；`GATE=1` 需 `TRx=1` 且 `/INTx=1` 才计数（用于测脉宽！）。`C/T=0` 定时（数内部机器周期），`C/T=1` 计数（数引脚下降沿）。',
      '四大方式：`00` 方式 0（13 位）、`01` 方式 1（16 位最常用，最大 65.536ms@12MHz）、`10` 方式 2（8 位自动重装，**串口波特率专用！**）、`11` 方式 3（仅 T0 拆两个 8 位）。',
    ],
    difficulties: [
      '写 TMOD 时把 T0 和 T1 高低半字节搞反，或者试图写 `SETB TMOD.0`！→ 口诀：【左 T1 右 T0，89H 不位寻；T0 方式 1 写 `01H`，T1 方式 2 写 `20H`！】',
    ],
    examPoints: [
      '2024 模拟卷单选 11（T0 方式 2 为 8 位自动重装）+ 综合大题第 1 题 (1) 直接考写 TMOD（3 分）：`MOV TMOD, #01H`！',
    ],
    ideology: {
      code: 'S2.3 / SZ-KX-07',
      dimension: '价值观念',
      theme: '科学精神 · 寄存器位域的精密配置观',
      caseTitle: '8 个比特精准编排两套独立定时器：从 TMOD 看硬件抽象之美',
      quote: '读懂寄存器每一位背后的物理开关，你才能真正驾驭硬件而不是死背十六进制数。',
      outcome: '培养查阅数据手册、按位推导控制字的工程独立能力。',
    },
    platformLinks: [
      { label: '讲解笔记 · 定时器设计', href: '/lesson-notes?unit=5', kind: 'notes' },
      { label: '第 6 章测评', href: '/quiz?chapter=6', kind: 'quiz' },
    ],
  },
  {
    id: '6.2',
    title: '方式 1/2 计数初值与 ÷256 拆字节',
    tagline: '装进 TH/TL 的是“差多少溢出”的补数，除以 256 拆出高 8 / 低 8 位',
    stageId: 'S3',
    moduleId: 'M5',
    chapterLabel: '第 5/6 章 计数初值精算',
    track: 'shared',
    hours: '1.5h',
    labs: ['实验三'],
    examPriority: '高频大题',
    examScoreHint: '15分压轴大题第 (2) 小问（3 分）+ 串口波特率根基',
    prereqs: ['2.3', '6.1'],
    keyPoints: [
      '核心思路：加 1 计数器满到 65536（方式 1）或 256（方式 2）才溢出报 TFx=1，故初值 `X = 2^M - t / Tcy`。',
      '÷256 拆字节法则（256 = 2⁸）：`THx = ⌊X / 256⌋`（商），`TLx = X mod 256`（余数）；校验 `TH×256 + TL = X`。',
      '12MHz 必背三大黄金初值：`1ms (N=1000) → 64536 = FC18H`、`30ms (N=30000) → 35536 = 8AD0H`、`50ms (N=50000) → 15536 = 3CB0H`！',
    ],
    difficulties: [
      '学生总把计数值 N 直接当初值填进 TH/TL！→ 破冰类比：【水桶容量 65536 滴，想再滴 1000 滴就满溢报警，你得先往里倒进 `65536 − 1000 = 64536` 滴底水！】',
    ],
    examPoints: [
      '2024 模拟卷综合大题第 1 题 (2)：12MHz 下方式 1 定时 30ms → `X = 65536 - 30000 = 35536 = 8AD0H`（`TH0=8AH, TL0=D0H`，3 分必拿！）。',
    ],
    ideology: {
      code: 'S6.1 / SZ-YJ-10',
      dimension: '品格素养',
      theme: '严谨务实 · 算清每一微秒的工程数学',
      caseTitle: '反算复核习惯：算出 TH/TL 后用 TH×256+TL 反向校验绝不出错',
      quote: '会算不算稳，会反算复核才叫工程可靠——航天计算从不信任“大概差不多”。',
      outcome: '养成计算后双向复核的严谨科学习惯。',
    },
    platformLinks: [
      { label: '讲解笔记 · ÷256 拆字节', href: '/lesson-notes?unit=5#hex-split', kind: 'notes' },
    ],
  },
  {
    id: '6.3',
    title: '长定时嵌套循环压轴大题模板',
    tagline: '单次最长 65ms 不够用？硬件定小拍（30/50ms）+ 软件计大拍（100次）',
    stageId: 'S3',
    moduleId: 'M5',
    chapterLabel: '第 5/6 章 期末 15 分压轴题',
    track: 'shared',
    hours: '1h',
    labs: ['实验三', '实验四'],
    examPriority: '高频大题',
    examScoreHint: '期末 15 分综合编程压轴题（全卷分值最高单题之一！）',
    prereqs: ['5.4', '6.1', '6.2'],
    keyPoints: [
      '周期 vs 半周期黄金换算：输出周期 `6s` 的方波 = 每 **`3s` 翻转一次 `CPL P1.0`** = `30ms × 100 次`（`MOV R7, #100`）！',
      '15 分满分模板 5 步：① 写 TMOD（`#01H`）→ ② 装初值（`8AH/D0H`）+ 设软计数（`#100`）→ ③ 开中断启动（`SETB ET0 / SETB EA / SETB TR0`）→ ④ 主程序原地踏步 `SJMP $` → ⑤ `000BH` 中断里**立刻重装初值** → `DJNZ R7, EXIT` → 满 100 次 `CPL P1.0` + 重装 `R7=#100` → `RETI`！',
    ],
    difficulties: [
      '三大经典丢分坑：① 把周期 6s 直接当翻转间隔（错一倍！）；② 方式 1 中断里忘了重装 `TH0/TL0`；③ 满 100 次翻转后忘了重新给 `R7` 装回 `#100`！',
    ],
    examPoints: [
      '2024 秋模拟卷第五大题第 1 题（15 分原题）：12MHz、T0 方式 1 中断定时 30ms 循环 100 次使 P1.0 输出 6s 方波！完全背透此模板可稳拿 15 分！',
    ],
    ideology: {
      code: 'S2.3 / SZ-GJ-13',
      dimension: '价值观念',
      theme: '工匠精神 · 软硬协同突破物理极限',
      caseTitle: '16 位硬件仅能定 65ms，软硬接力精准控出小时级工业定时',
      quote: '硬件给精准的短刻度，软件给灵活的长计数——软硬协同，以小博大。',
      outcome: '掌握软硬件分工协同设计复杂时序系统的核心能力。',
    },
    platformLinks: [
      { label: '大题特训 · 定时器', href: '/subjective?chapter=5', kind: 'subjective' },
      { label: '仿真运行验证', href: '/simulation', kind: 'simulation' },
    ],
  },
  {
    id: 'L3-4',
    title: '实验三（定时器）& 实验四（中断系统）',
    tagline: '0872 定时 1s 移灯 + 双键启停；3084 定时计数送串口 + 按键中断控显示',
    stageId: 'S3',
    moduleId: 'M5',
    chapterLabel: '实验三 / 实验四（双轨分验收 · 4h）',
    track: 'shared',
    hours: '4h',
    labs: ['实验三', '实验四'],
    examPriority: '核心必考',
    examScoreHint: '0872 收官实验 + 3084 中段核心实训',
    prereqs: ['5.4', '6.3', 'L1-2'],
    keyPoints: [
      '0872 实验三：T0 方式 1 定时翻转 P1 / 计数送 P1 / GATE 测脉宽；实验四：**T0 定时 1s 移灯 + INT0 启动 + INT1 暂停**（完美融合第 2–6 章全部主干！）。',
      '3084 实验三：定时器翻转输出 / 外部计数经串口上报；实验四：外部中断按键控 LED 与数码管显示。',
    ],
    difficulties: [
      '实验四中主循环、定时中断与外中断共享运行标志位（如 `20H.0`）时，一定要记住用位标志解耦，别在中断里写长延时！',
    ],
    examPoints: [
      '0872《实验报告 1–4 版》已全面核准 `PUSH ACC/POP ACC` 与 `MOV A,#X` 规范，直接对应期末编程大题思路。',
    ],
    ideology: {
      code: 'S3.3 / SZ-YJ-03',
      dimension: '品格素养',
      theme: '学术诚信 · 实验数据如实记录与独立排障',
      caseTitle: '规范撰写实验报告、保存真实示波波形与独立排查硬件接线故障',
      quote: '每一组实测数据都经得起复现，是工科生不可逾越的学术底线。',
      outcome: '养成真实记录、规范制表、独立排障的实验素养。',
    },
    platformLinks: [
      { label: '实验仿真工作台', href: '/simulation', kind: 'simulation' },
    ],
  },

  // ======================== M6：串行通信技术 ========================
  {
    id: '7.1',
    title: '异步串行帧格式与 RS-232 / RS-485',
    tagline: '低位在前逐位排队发；RS-232 短距单端，RS-485 差分抗干扰跑千米',
    stageId: 'S4',
    moduleId: 'M6',
    chapterLabel: '第 6/7 章 串行通信基础',
    track: 'shared',
    hours: '1h',
    labs: [],
    examPriority: '核心必考',
    examScoreHint: '单选/判断/简答 4–6 分',
    prereqs: ['2.2'],
    keyPoints: [
      '10 位异步帧（方式 1）：1 起始位（0）+ 8 数据位（**低位 D0 在前、高位 D7 在后**）+ 1 停止位（1）；11 位帧（方式 2/3）多 1 个可编程第 9 位 TB8/RB8。',
      '工业物理层对比：TTL（0/5V 板内短距）→ RS-232（负逻辑 −3~−15V 为 1、+3~+15V 为 0，点对点 ≤15m）→ **RS-485（两线差分 A/B，强抗共模干扰，半双工多点组网可达 1200m，末端加 120Ω 终端电阻，MAX485 靠 DE/RE 切换收发！）**。',
    ],
    difficulties: [
      '画波形图老把二进制最高位画在最前面！→ 口诀：【串口发数像倒着念电话号——先发起始 0，再从最低位 D0 往 D7 发，最后停止 1 收尾！】',
    ],
    examPoints: [
      '2024 模拟卷单选 15 原题考 RS-485 特性（两线半双工、差分传输、需终端电阻、距离远超 100m！）。',
    ],
    ideology: {
      code: 'S1.2 / SZ-WH-02',
      dimension: '家国情怀',
      theme: '文化自信 · 从国际标准到中国通信领跑',
      caseTitle: '通信协议标准演进：从 RS-232/485 工业总线到中国 5G/星闪标准走向世界',
      quote: '通信靠协议才能听懂彼此，掌握国际标准话语权才能掌握产业主动权。',
      outcome: '增强对通信协议规范及中国通信标准突破的自豪感。',
    },
    platformLinks: [
      { label: '讲解笔记 · 串口一页通', href: '/lesson-notes?note=u6-cheatsheet', kind: 'notes' },
      { label: '串口专项测评', href: '/quiz?chapter=7', kind: 'quiz' },
    ],
  },
  {
    id: '7.2',
    title: 'SCON 控制字、PCON(87H) 与 4 种方式',
    tagline: '方式 1（50H）管双机异步，方式 2/3（D0H）管多机点名，SMOD 翻倍波特率',
    stageId: 'S4',
    moduleId: 'M6',
    chapterLabel: '第 6/7 章 串口控制寄存器',
    track: 'shared',
    hours: '1h',
    labs: [],
    examPriority: '核心必考',
    examScoreHint: '单选/填空/大题初始化 6 分',
    prereqs: ['2.1', '7.1'],
    keyPoints: [
      'SCON（98H，可位寻址）：`SM0 SM1 SM2 REN TB8 RB8 TI RI`。方式 0（00 同步移位扩 I/O）、方式 1（01 10位异步最常用，允许接收写 **`50H`**）、方式 2/3（10/11 11位，用于校验或多机通信）。',
      'PCON（**87H，不可位寻址！**）：最高位 `SMOD = 1` 使串口波特率翻倍，必须整字节操作 `MOV PCON, #80H` 或 `ORL PCON, #80H`。',
      '双缓冲 SBUF（99H）：物理上收发两个独立缓冲器共用 99H 地址——写 SBUF 自动启动发送，读 SBUF 取出收到的数据。',
    ],
    difficulties: [
      '常见两处失分：① 试图写 `SETB SMOD`（PCON 87H 不可位寻址！）；② 接收端忘了置 `REN = 1`（SCON 写成 `40H` 只能发不能收，`50H` 才能收发！）。',
    ],
    examPoints: [
      '高频必背：`MOV SCON, #50H`（方式 1 允许接收）、`TI/RI` 必须软件清 0、`SMOD` 所在寄存器地址 `87H`。',
    ],
    ideology: {
      code: 'S3.1 / SZ-YJ-13',
      dimension: '品格素养',
      theme: '严谨务实 · 收发隔离与全双工秩序',
      caseTitle: 'SBUF 同址双缓冲设计：收发分离互不踩踏的硬件优雅',
      quote: '写进是发、读出是收，同一个 99H 门牌背后是严丝合缝的读写隔离。',
      outcome: '深化对硬件接口抽象与读写时序严谨性的理解。',
    },
    platformLinks: [
      { label: '讲解笔记 · 第6章总览', href: '/lesson-notes?unit=6', kind: 'notes' },
    ],
  },
  {
    id: '7.3',
    title: '11.0592MHz 波特率精算（T1 方式 2）',
    tagline: '选 11.0592MHz 只为除得尽！背熟 9600→FDH、2400→F4H 秒算零误差',
    stageId: 'S4',
    moduleId: 'M6',
    chapterLabel: '第 6/7 章 波特率发生器',
    track: 'shared',
    hours: '1h',
    labs: [],
    examPriority: '高频大题',
    examScoreHint: '计算/编程大题核心 6–10 分',
    prereqs: ['2.3', '6.1', '7.2'],
    keyPoints: [
      '波特率发生器标配：用 **T1 工作在方式 2（8 位自动重装，`TMOD = 20H`）**，且**禁止 T1 中断（`CLR ET1`）**，仅用其溢出脉冲驱动串口！',
      '核心公式：Baud = (2^SMOD / 32) × [fosc / (12 × (256 − TH1))]。',
      '11.0592MHz（SMOD=0）黄金初值表：`9600bps → TH1=TL1=FDH (253)`、`4800bps → FAH (250)`、`2400bps → F4H (244)`；若 `SMOD=1` 则波特率翻倍！',
    ],
    difficulties: [
      '为什么晶振不是整整齐齐的 12MHz 而是奇奇怪怪的 `11.0592MHz`？→ 一算即懂：`11059200 ÷ 12 ÷ 32 ÷ 9600 = 3`（刚好整除，误差 **0.00%**；12MHz 会产生 8.5% 误差直接乱码！）。',
    ],
    examPoints: [
      '串口大题必考全套初始化 5 行：`MOV TMOD,#20H` → `MOV TH1,#0FDH` → `MOV TL1,#0FDH` → `SETB TR1` → `MOV SCON,#50H`！',
    ],
    ideology: {
      code: 'S6.1 / SZ-GJ-02',
      dimension: '价值观念',
      theme: '工匠精神 · 为 0% 误差量身定制的 11.0592MHz',
      caseTitle: '看似“不整齐”的 11.0592MHz 晶振，藏着通信工程对零误差的极致追求',
      quote: '真正的工程优雅不追求表面凑整，而追求与系统物理规律的严丝合缝。',
      outcome: '体会工程参数背后深思熟虑的数学与物理逻辑。',
    },
    platformLinks: [
      { label: '讲解笔记 · 串口小测', href: '/lesson-notes?note=u6-quiz', kind: 'notes' },
      { label: '串口大题特训', href: '/subjective?chapter=6', kind: 'subjective' },
    ],
  },
  {
    id: '7.4',
    title: '双机排错与多机 SM2×RB8 点名',
    tagline: '单机收发别忘清 TI/RI；多机靠 TB8=1 喊名字、SM2 屏蔽闲人',
    stageId: 'S4',
    moduleId: 'M6',
    chapterLabel: '第 6/7 章 双机与多机通信',
    track: 'shared',
    hours: '1h',
    labs: [],
    examPriority: '高频大题',
    examScoreHint: '改错/编程大题（如 QS76 排错、QS77 9600bps 中断回显）',
    prereqs: ['5.2', '7.2', '7.3'],
    keyPoints: [
      '双机查询标配：发送 `MOV SBUF, A / JNB TI, $ / CLR TI`；接收 `JNB RI, $ / CLR RI / MOV A, SBUF`（中断方式进 `0023H` 后先判 `RI` 还是 `TI`，务必软件清 0！）。',
      '多机通信（方式 2/3）三步点名：① 所有从机初态 `SM2=1`（只收 `RB8=1` 的地址帧，忽略数据帧）；② 主机置 `TB8=1` 发目标从机号；③ 仅对号从机清 `SM2=0` 接收随后 `TB8=0` 的数据帧，收完再恢复 `SM2=1`！',
    ],
    difficulties: [
      '多机通信最容易搞反 `SM2` 和 `TB8/RB8` 的逻辑 → 类比【班长点名：`TB8=1` 是拿喇叭喊学号，`SM2=1` 是同学们戴耳塞只听喊学号；被叫到的摘耳塞（`SM2=0`）听布置任务！】',
    ],
    examPoints: [
      '平台大题特训 QS76（双机接收 3 处排错：漏 `REN=1`、漏 `CLR RI`、误用 `RET`）与 QS77（9600bps 中断回显）核心高频考点！',
    ],
    ideology: {
      code: 'S5.3 / SZ-TD-02',
      dimension: '品格素养',
      theme: '团队协作 · 有序沟通与精准应答',
      caseTitle: '多机总线“一主多从”分时点名协议：无序抢话只会造成总线冲突',
      quote: '团队协作如同多机总线——先确认角色与对象，再精准传递信息，绝不盲目抢话。',
      outcome: '强化工程协同通信中的规则意识与排错能力。',
    },
    platformLinks: [
      { label: '大题特训 · QS76/QS77', href: '/subjective?chapter=6', kind: 'subjective' },
    ],
  },

  // ======================== M7：并行扩展与地址片选（0872 重点） ========================
  {
    id: '7.5',
    title: '三总线扩展与 74LS373 地址锁存',
    tagline: 'ALE 下降沿把 P0 低 8 位地址稳稳拍进 74LS373，腾出 P0 传数据',
    stageId: 'S4',
    moduleId: 'M7',
    chapterLabel: '0872 第 8 章 并行系统扩展',
    track: '0872',
    hours: '1.5h',
    labs: [],
    examPriority: '核心必考',
    examScoreHint: '0872 专属必考 6–10 分（也是第 8 章 ADC0809 图 8-17 的硬件基础！）',
    prereqs: ['2.1', '2.2'],
    keyPoints: [
      '外部三总线构成：地址总线 AB（16 位 = P2 出 A15~A8 + P0 经 **74LS373 锁存**出 A7~A0）、数据总线 DB（P0 直接双向传输 D7~D0）、控制总线 CB（`ALE` 锁地址、`/PSEN` 读外 ROM、`/RD` 读外 RAM、`/WR` 写外 RAM）。',
      '74LS373 作用：G 脚接 `ALE`，ALE 高时透明直通，ALE 下降沿死死锁住低 8 位地址，保证接下来半周期 P0 改传数据时地址纹丝不动！',
    ],
    difficulties: [
      '为什么 P2 不需要接 74LS373，唯独 P0 要接？→ 因为 P2 只发高 8 位地址不传数据，而 P0 身兼低 8 位地址与 8 位数据两职，必须“先拍照锁住地址、再腾手搬数据”！',
    ],
    examPoints: [
      '读图必考：认出 `74LS373`（锁地址）、区分 `/PSEN`（读 ROM）与 `/RD`（读 RAM/外设如 ADC0809）。',
    ],
    ideology: {
      code: 'S5.1 / SZ-KX-03',
      dimension: '价值观念',
      theme: '系统思维 · 分时复用的时序接力',
      caseTitle: '三总线分时复用架构：以极简引脚支撑 64KB 存储与海量外设扩展',
      quote: '分时复用靠的是严苛的时序接力——早一拍乱地址，晚一拍丢数据。',
      outcome: '建立总线级硬件系统观与严格时序观念。',
    },
    platformLinks: [
      { label: '讲解笔记 · 总线结构', href: '/lesson-notes?note=u2-bus', kind: 'notes' },
    ],
  },
  {
    id: '7.6',
    title: '线选法 vs 译码片选法（74LS138）',
    tagline: '译码器“1 变 8”保证同一时刻只有 1 脚为低电平 0，彻底消灭地址重叠',
    stageId: 'S4',
    moduleId: 'M7',
    chapterLabel: '0872 第 8 章 片选译码',
    track: '0872',
    hours: '1h',
    labs: [],
    examPriority: '高频大题',
    examScoreHint: '0872 地址扩展 + 第 8 章 64 路扩展共用核心芯片！',
    prereqs: ['7.5'],
    keyPoints: [
      '线选法：直接用一根高位地址线（如 P2.7=0 选通）接芯片 `/CS`，电路极简但存在大量地址重叠（如 7FF8H、3FF8H 都能选中），仅适合外设很少时（如单颗 DAC0832/ADC0809）。',
      '译码片选法：**74LS138（3-8 译码器）**输入 3 位高位地址 `C B A`，在使能端（G1=1, /G2A=0, /G2B=0）有效时，8 个输出脚 `/Y0~/Y7` **永远有且仅有 1 个为低电平 0**，正好一对一驱动各芯片低有效 `/CS` 或 `INH`！',
    ],
    difficulties: [
      '总忘掉 74LS138 的输出是**低电平有效**（`/Y0~/Y7`），以为选中的那一路输出 1！→ 牢记：【芯片片选 `/CS`、禁止端 `INH`、译码器 `/Y` 全是低电平 0 有效，天生绝配！】',
    ],
    examPoints: [
      '完美打通两大章节：在并行扩展里用 74LS138 选 RAM/ROM 芯片，在模拟量通道里用 74LS138 选 8 片 CD4051 构成 64 路多路开关！',
    ],
    ideology: {
      code: 'S4.3 / SZ-CX-08',
      dimension: '价值观念',
      theme: '辩证工程思维 · 线选极简 vs 译码严谨',
      caseTitle: '外设少用线选省成本，系统大用译码防冲突——因地制宜的硬件架构权衡',
      quote: '没有多余的器件，也没有侥幸的重叠——每一根片选线都守护着总线的唯一性。',
      outcome: '掌握面向规模与可靠性的电路选型权衡能力。',
    },
    platformLinks: [
      { label: '模拟量扩展交互台', href: '/lesson-notes?unit=8', kind: 'notes' },
    ],
  },
  {
    id: '7.7',
    title: '存储器地址空间计算实战',
    tagline: '由容量定片内低位地址线，由片选定高位固定值，一秒写出起止十六进制',
    stageId: 'S4',
    moduleId: 'M7',
    chapterLabel: '0872 第 8 章 地址范围计算',
    track: '0872',
    hours: '1.5h',
    labs: [],
    examPriority: '高频大题',
    examScoreHint: '0872 作业 7 & 期末计算必考 8–10 分',
    prereqs: ['7.5', '7.6'],
    keyPoints: [
      '容量 → 低位地址线速查表：`2KB (6116) → 11根 A10~A0`、`8KB (6264) → 13根 A12~A0`、`32KB (62256) → 15根 A14~A0`。',
      '四步通解法：① 写 16 位格子 `A15..A0` → ② 按片选条件填死高位（如 74LS138 选 `/Y1` 则 `A15A14A13 = 001`）→ ③ 低位全填 `0` 得首地址、全填 `1` 得末地址 → ④ 每 4 位转十六进制（如 `2000H~3FFFH`）！',
    ],
    difficulties: [
      '碰到未参与译码的“无关位（×）”不知道填什么：通常工程习惯填 1（或按题意写明不唯一范围，如 ADC0809 的 `7FF8H~7FFFH` 就是把无关位全填 1！）。',
    ],
    examPoints: [
      '直接迁移到第 8 章口地址推导：DAC0832 双缓冲 `0DFFFH / 0BFFFH / 7FFFH`、ADC0809 `7FF8H~7FFFH` 用的就是完全相同的 16 位格子法！',
    ],
    ideology: {
      code: 'S6.3 / SZ-YJ-11',
      dimension: '品格素养',
      theme: '严谨务实 · 全空间可追溯的地址映射',
      caseTitle: '16 位地址总线 65536 个门牌号的严密规划：零冲突、可追溯',
      quote: '画出 16 位格子表，每一个字节的地址都清清楚楚、绝不含糊。',
      outcome: '培养结构化制表推导与零模糊的工程计算素养。',
    },
    platformLinks: [
      { label: '第 8 章测评', href: '/quiz?chapter=8', kind: 'quiz' },
    ],
  },

  // ======================== M8：外接模拟通道（多路开关与 AD/DA） ========================
  {
    id: '8.1',
    title: '多路开关与 64 路扩展（CD4051 + 74LS138 + MT8816）',
    tagline: 'CD4051 双向 8 选 1（INH=0 通）；64 路三线法；MT8816 多分多 CS 不关断',
    stageId: 'S5',
    moduleId: 'M8',
    chapterLabel: '第 8 章 8.1 多路开关（0872/3084 共攻）',
    track: 'shared',
    hours: '1.5h',
    labs: [],
    examPriority: '高频大题',
    examScoreHint: '期末 10 分作图压轴大题（64 路补线 + IN27 分析！）',
    prereqs: ['7.6'],
    keyPoints: [
      'CD4051 核心特性：单端 8 通道**双向**模拟开关（正用 8→1 多选一 MUX，反用 1→8 一分多 DEMUX）；只切路不做 AD/DA；**`INH=0` 导通、`INH=1` 全断高阻**；3 根选择线 `C/B/A`。',
      '期末 10 分作图「64 路三线法」：① **高 3 位** `A5A4A3` 进 `74LS138` → `/Y0~/Y7` 一对一接 8 片 `INH`（选楼栋）；② **低 3 位** `A2A1A0` 并联接全部 8 片 `C/B/A`（选宿舍）；③ 全部 8 片脚 3 公共端 **`OUT/IN` 并联汇总**！',
      '“多分多”交叉点矩阵 MT8816（8×16）：可同时导通多条独立路径；**`CS=0` 仅锁定禁止改写，绝不断开已闭合开关**（全断必须靠 `RESET=1`），且严禁同一 Y 列短接两个电压源！',
    ],
    difficulties: [
      '阅卷三大高频扣分点：① 忘了把 8 片 `OUT/IN` 并联汇总；② 高低位接反；③ 误以为 `INH=1` 导通！',
      '通道号二进制拆解秒算：`IN27 → 27 = 3×8 + 3 = 011_011B → 3# 片 (/Y3=0→INH3=0) 片内 CH3`！',
    ],
    examPoints: [
      '2024 模拟卷第六大题（10 分作图原题）：用 CD4051 + 译码器补全 64 路模拟多路开关电路！',
      '高频概念题：多选一 vs 一分多、为什么 8 个温度传感器只用 1 片 ADC（模拟量变化慢、分时复用省成本）。',
    ],
    ideology: {
      code: 'S4.3 / SZ-CX-08',
      dimension: '价值观念',
      theme: '辩证工程思维 · 分时复用的经济与系统智慧',
      caseTitle: '工业车间 64 路温度监测：用几毛钱的 CD4051 轮流复用一套昂贵 A/D',
      quote: '好工程不是堆最贵的零件，而是在满足实时性的前提下，用最巧的分时复用架构实现最优性价比。',
      outcome: '树立面向成本、引脚与可靠性的工程架构优化观。',
    },
    platformLinks: [
      { label: '3D 交互演示台', href: '/lesson-notes?note=u8-3d-workbench', kind: 'simulation' },
      { label: '上节随堂测 10 题 (A1)', href: '/lesson-notes?note=u8-quiz-part1', kind: 'quiz' },
      { label: '2 道压轴大题资料包', href: '/lesson-notes?note=u8-exam-pack', kind: 'subjective' },
    ],
  },
  {
    id: '8.2',
    title: '采样-保持器 LF198（拍照定格）',
    tagline: '在 A/D 转换 100μs 内断开开关 S 靠电容 CH 冻住电压，防高位低位拍糊',
    stageId: 'S5',
    moduleId: 'M8',
    chapterLabel: '第 8 章 8.1 采样-保持器',
    track: 'shared',
    hours: '0.5h',
    labs: [],
    examPriority: '常考客观',
    examScoreHint: '单选/简答 2–4 分',
    prereqs: ['8.1'],
    keyPoints: [
      '工作原理：采样期逻辑开关 S 闭合，`VOUT` 紧跟 `Vin` 给保持电容 `CH` 充电；进入 A/D 转换期开关 S 断开，由高输入阻抗缓冲器 + 低漏电电容 `CH` 冻住瞬时电压。',
      'LF198 三大优势：采集速度快、输入阻抗极高、保持期电压下降率极低。',
    ],
    difficulties: [
      '为什么转换只花 100 微秒还要定格？→ 破冰类比：【拿天平称一块正在晃动的豆腐，如果中途豆腐还在变重变轻，前 4 步放的大砝码和后 4 步放的小砝码根本不是同一时刻的重量，必然称歪！】',
    ],
    examPoints: [
      '选择/简答必考：“A/D 转换器前加采样-保持器（S/H）的作用是什么？”→ 转换期间保持模拟输入电压恒定，消除动态变化引起的量化失真。',
    ],
    ideology: {
      code: 'S6.1 / SZ-YJ-01',
      dimension: '品格素养',
      theme: '严谨务实 · 数据采集“先定格再测量”的科学方法',
      caseTitle: '航天遥测高速采样：瞬态物理量的精准捕获决定全链路数据可信度',
      quote: '测不准的起点永远算不出准确的终点——采样先定格，数据才真实。',
      outcome: '强化源头数据准确性意识与误差控制思维。',
    },
    platformLinks: [
      { label: '讲解笔记 · 模拟量通道', href: '/lesson-notes?unit=8', kind: 'notes' },
    ],
  },
  {
    id: '8.3',
    title: 'D/A 转换 DAC0832（单/双极性与双缓冲）',
    tagline: '裸片出电流、运放变电压；单极性带负号、满码少1LSB；双缓冲双道船闸',
    stageId: 'S5',
    moduleId: 'M8',
    chapterLabel: '第 8 章 8.2 模拟量输出通道',
    track: 'shared',
    hours: '1h',
    labs: [],
    examPriority: '高频大题',
    examScoreHint: '单选/计算/程序改写 8–12 分（高频必考！）',
    prereqs: ['3.2', '7.7'],
    keyPoints: [
      'R-2R 电阻网络 + 8 个二选一电子开关输出电流 `IOUT1`（`IOUT1 + IOUT2 = 常数`），外接一级反相运放转单极性电压：`VOUT1 = −(VREF / 256) × D`（满码 `FFH = 255` 永远少 1 LSB！）。',
      '双极性（加二级求和运放，与教材统一以 256 为底两步算）：先算 `VOUT1 = −(VREF / 256) × D`，再算 `VOUT2 = −(2·VOUT1 + VREF)`；三锚点速记：`00H → −VREF`、`80H → 0V`、`FFH → +VREF × 254/256`（差 1 LSB）。',
      '三种方式：直通（无锁存，禁直挂总线）、单缓冲（单路，写一次即变）、**双缓冲（多路同步如 X-Y 绘图仪：“双道船闸”先写 `0DFFFH`、再写 `0BFFFH`，最后写 `7FFFH + MOVX @DPTR,A` 同步开二号闸！）**。',
      '例 8-1 波形发生：三角波 = `UP (INC R7)` + `DOWN (DEC R7)`；**一键删去 `DOWN` 段直接回 `WL` 即变锯齿波！**',
    ],
    difficulties: [
      '看不懂运放电路与正负号：记住【DAC 裸片是基础款出电流，一级运放把电流变电压并翻负号；想单级出正压只需 `VREF` 接负压“负负得正”！】',
      '原版课件双缓冲程序漏了最后一句 `MOVX @DPTR, A`，不发 `/WR` 脉冲二号闸根本不会开！',
    ],
    examPoints: [
      '2024 模拟卷单选 14 原题：`VREF=+5V`，输入 `01000000B`（64，权重 1/4）→ **`-1.25V`**！',
      '高频简答/改写题：单缓冲 vs 双缓冲适用场合；如何最少改动把例 8-1 三角波改成锯齿波！',
    ],
    ideology: {
      code: 'S2.3 / SZ-KX-10',
      dimension: '价值观念',
      theme: '工匠精神 · 同步控制与多轴精密制造',
      caseTitle: '数控机床 X-Y 联动加工：单缓冲走出台阶毛刺，双缓冲同步走直斜线',
      quote: '多轴同步差之一微秒就是加工台阶——双道船闸的同步思想，正是高端精密制造的缩影。',
      outcome: '将数字寄存器同步机制与机械精密加工品质深度贯通。',
    },
    platformLinks: [
      { label: '5段程序单步演示台', href: '/lesson-notes?note=da-ad-programs-stepper', kind: 'simulation' },
      { label: '3D 交互演示台', href: '/lesson-notes?note=u8-3d-workbench', kind: 'simulation' },
      { label: '下节随堂测 10 题 (A2)', href: '/lesson-notes?note=u8-quiz-part2', kind: 'quiz' },
      { label: '大题特训 · 第8章', href: '/subjective?chapter=8', kind: 'subjective' },
    ],
  },
  {
    id: '8.4',
    title: 'A/D 转换 ADC0809（8 步天平与图 8-17 接口）',
    tagline: '四脚顺口溜 + 5.12V 口算 20mV/字 + 7FF8H~7FFFH + 必加 74LS04 反相器',
    stageId: 'S5',
    moduleId: 'M8',
    chapterLabel: '第 8 章 8.3 模拟量输入通道',
    track: 'shared',
    hours: '1h',
    labs: [],
    examPriority: '高频大题',
    examScoreHint: '单选/计算/接口与汇编大题 10–14 分',
    prereqs: ['5.2', '7.5', '7.7', '8.2'],
    keyPoints: [
      '逐次逼近（SAR）原理：像天平从最重砝码（D7=128）逐次试放到 D0=1，8 步定格；片内无时钟需外接（典型 640kHz，转换约 100μs）；数字电压表高抗干扰则用**双积分型**。',
      '四大控制脚与两条 `MOVX` 分工：**`MOVX @DPTR, A`（写 `/WR=0`）→ 或非门触发 `ALE` 锁通道 + `START` 启转换** → 转换中 `EOC=0`、结束变 `EOC=1` → **`MOVX A, @DPTR`（读 `/RD=0`）→ 或非门开 `OE=1` 读 8 位码**！',
      '量化口算与口地址：`1 LSB = VREF / 256`，**`VREF = 5.12V → 20mV/字`**（如 `3.00V ÷ 0.02V = 150 = 96H`）；图 8-17 口地址 **`7FF8H ~ 7FFFH`**（P2.7=0 选通，A2A1A0 选 IN0~IN7）。',
      '头号防坑：**`EOC` 接 80C51 的 `/INT0` 或 `P3.3(/INT1)` 必须加 `74LS04` 反相器**！因为转换刚开始 `EOC` 就跌为 `0`，不反相会立刻误触发中断读出垃圾数 `00H`！',
    ],
    difficulties: [
      '学生最怕图 8-17 的两级或非门和两条 `MOVX`：记住【写外设只为借 `/WR` 脉冲击发启动（A 里装啥无所谓）；读外设才真把数字码拿进 A！】',
    ],
    examPoints: [
      '2024 模拟卷单选 13（ADC0809 模数转换作用）+ 精选期末大题二（2）（6 分）：`5.12V` 下 `3.00V → 150 (96H)` + 为什么 `EOC` 接 `/INT0` 必须加 `74LS04`！',
    ],
    ideology: {
      code: 'S6.3 / SZ-YJ-01',
      dimension: '品格素养',
      theme: '航天品质 · 接口极性严谨核查与零误触发',
      caseTitle: '一颗 74LS04 反相器化解“刚启动就误触发中断”的灾难性逻辑极性失配',
      quote: '高有效对接低有效，漏画一颗反相器就是全盘误触发——接口级设计容不得半点想当然。',
      outcome: '深化数字逻辑电平匹配意识与全链路时序排查能力。',
    },
    platformLinks: [
      { label: '5段程序单步演示台', href: '/lesson-notes?note=da-ad-programs-stepper', kind: 'simulation' },
      { label: '下节随堂测 10 题 (A2)', href: '/lesson-notes?note=u8-quiz-part2', kind: 'quiz' },
      { label: '2 道压轴大题资料包', href: '/lesson-notes?note=u8-exam-pack', kind: 'notes' },
      { label: '大题特训 · 第8章', href: '/subjective?chapter=8', kind: 'subjective' },
    ],
  },

  // ======================== M9：人机交互、电机控制与系统闭环 ========================
  {
    id: '9.1',
    title: 'LED 数码管静态/动态扫描与消影',
    tagline: '分清共阴/共阳段码；动态扫描靠视觉暂留省引脚，切换前必先消影',
    stageId: 'S5',
    moduleId: 'M9',
    chapterLabel: '第 9 章 9.1 显示接口 + 实验五',
    track: 'shared',
    hours: '2h',
    labs: ['实验五', '实验七'],
    examPriority: '核心必考',
    examScoreHint: '单选/判断/查表显示 4–8 分',
    prereqs: ['2.2', '4.2'],
    keyPoints: [
      '共阳极数码管（阳极公共接 VCC）：**阴极给低电平 0 点亮**；共阴极（阴极接地）：阳极给高电平 1 点亮。',
      '静态显示（每片独占 8 根段码线，亮度高、占 I/O 多）vs **动态扫描**（所有位并联同一套段码线，靠位选端轮流点亮，每位留 1~2ms，利用人眼视觉暂留看似同时亮！）。',
      '防“鬼影/重影”铁律：切换下一位前，必须先关位选（或送消影码 `FFH/00H`），再换新段码，再开新位选！',
    ],
    difficulties: [
      '实验五中数码管出现“串影/鬼影”：因为换段码的一瞬间上一位位选还没来得及关！记住四步曲：【关旧位选 → 送新段码 → 开新位选 → 延时 1~2ms】。',
    ],
    examPoints: [
      '2024 模拟卷单选 12（共阳极数码管阴极低电平点亮）+ 判断 2；实验五（LED 数码管）与实验七（电子时钟）必考技能！',
    ],
    ideology: {
      code: 'S1.3 / SZ-CX-12',
      dimension: '价值观念',
      theme: '创新意识 · 借力人类视觉特性实现极简硬件设计',
      caseTitle: '动态扫描利用人眼视觉暂留，用 1 组段码口点亮 8 位数码管',
      quote: '懂技术更要懂人——巧妙利用视觉暂留省下数十根引脚，这就是以人为本的工程巧思。',
      outcome: '培养兼顾硬件效率与人机交互体验的设计素养。',
    },
    platformLinks: [
      { label: '人机接口大题特训', href: '/subjective?chapter=9', kind: 'subjective' },
      { label: '仿真实验台', href: '/simulation', kind: 'simulation' },
    ],
  },
  {
    id: '9.2',
    title: '按键消抖、蜂鸣器三极管与 LCD1602',
    tagline: '按键防抖延时 10~20ms；三极管放大电流推蜂鸣器；LCD1602 认准 RS/RW/E',
    stageId: 'S5',
    moduleId: 'M9',
    chapterLabel: '第 9 章 9.2–9.4 键盘/蜂鸣器/LCD + 实验六',
    track: '3084',
    hours: '4h',
    labs: ['实验六', '实验七'],
    examPriority: '核心必考',
    examScoreHint: '单选/判断/实验六必做（0872 仅考键盘与 LED）',
    prereqs: ['2.2', '4.2', '9.1'],
    keyPoints: [
      '机械按键抖动（5~20ms）：软件检测到低电平 → 延时 10~20ms → 再次复核确认为低电平才执行，并等待松手防连发！4×4 矩阵键盘用**行扫描法或行列反转法**（8 根线管 16 键）。',
      '蜂鸣器驱动：**80C51 I/O 口拉电流弱，必须加三极管（PNP 8550 低通 / NPN 8050 高通）做电流放大电子开关**；有源蜂鸣器通电就响，无源蜂鸣器需单片机送方波频率才能发声。',
      'LCD1602 三根控制脚：`RS`（0 写指令 / 1 写数据）、`RW`（0 写 / 1 读）、`E`（使能高脉冲）；常用指令 `01H` 清屏、`38H` 8位双行、`0CH` 开显示关光标、`80H/C0H` 定 1/2 行起始地址。',
    ],
    difficulties: [
      '为什么蜂鸣器不能直接焊在 P1.5 引脚上？→ 类比【单片机引脚是“指挥官的小手指”，只能轻拨三极管这个“大水闸手柄”，由 VCC 主电源出大力气驱动蜂鸣器！】',
    ],
    examPoints: [
      '2024 模拟卷判断 13（常见人机交互方式）；3084 实验六（蜂鸣器）与人机接口专项测核心内容。',
    ],
    ideology: {
      code: 'S3.4 / SZ-SH-06',
      dimension: '品格素养',
      theme: '社会责任 · 工业声光报警与可靠人机交互',
      caseTitle: '按键消抖与声光报警：杜绝一次误触引发的生产线误动作',
      quote: '10 毫秒的软件消抖看似微小，守住的却是工人手指按下的每一次精准指令。',
      outcome: '树立工业人机界面防误操作与公共安全责任意识。',
    },
    platformLinks: [
      { label: '大题特训 · 第9章', href: '/subjective?chapter=9', kind: 'subjective' },
    ],
  },
  {
    id: '10.1',
    title: '直流电机 PWM 调速与四相步进电机',
    tagline: 'PWM 调占空比精准节能调速；ULN2003A 反相驱四相八拍步进控制码必考！',
    stageId: 'S5',
    moduleId: 'M9',
    chapterLabel: '第 10 章 电机控制 + 实验八（3084 专属核心）',
    track: '3084',
    hours: '6h',
    labs: ['实验八'],
    examPriority: '高频大题',
    examScoreHint: '3084 期末简答 10 分 + 综合大题 15 分（共 25 分大户！）',
    prereqs: ['3.4', '6.1', '9.2'],
    keyPoints: [
      '直流电机 vs 步进电机：直流电机靠 **PWM 占空比**（高电平时间 / 周期）改变平均电压调速，适合连续调速、效率高；步进电机将电脉冲直接变成精确角位移，无累积误差，适合**开环精确定位**！',
      '步进电机驱动：**ULN2003A 是 7 路达林顿反相驱动器**（单片机输出 **1** → ULN2003A 输出低电平 **0** 拉通对应相绕组通电！）。',
      '四相八拍控制码（A-AB-B-BC-C-CD-D-DA，P1.3..P1.0 = D C B A）：依次为 `01H, 03H, 02H, 06H, 04H, 0CH, 08H, 09H`（或按题目所给拍序逐拍写 1 导通！）；改变通电顺序反转，改变脉冲频率调速！',
    ],
    difficulties: [
      '最易错点：把 ULN2003A 的反相逻辑搞反！→ 记住 **“公共端接 VCC + ULN2003A 反相驱动”** = 单片机对应引脚写 **`1`** 该相就通电吸合，写 **`0`** 就断电！（一定要先核清题干给出的通电顺序，如模拟卷给的是 `A-B-AB-C-BC-D-CD-A` 需严格按题表填！）',
    ],
    examPoints: [
      '2024 模拟卷判断 14 + 简答 1 & 2（10 分：步进 vs 直流区别、PWM 原理与应用）+ 综合大题第 2 题（15 分原题：ULN2003A 驱动四相步进电机填控制码表！）—— **3084 必背 25 分！**',
    ],
    ideology: {
      code: 'S1.2 / SZ-CY-04 / SZ-SH-02',
      dimension: '家国情怀',
      theme: '产业报国 + 绿色节能 · 中国智造与新能源汽车/工业机器人',
      caseTitle: 'PWM 变频节能技术 + 国产 IGBT/SiC 功率器件与工业机器人精密驱动',
      quote: '从 5 线步进电机到工业机器人关节、新能源汽车电驱，背后跃动的都是精准的脉冲与电力电子之魂。',
      outcome: '激发机械电子学子服务制造强国与绿色双碳战略的责任感。',
    },
    platformLinks: [
      { label: '电机控制仿真与大题', href: '/subjective?chapter=10', kind: 'subjective' },
    ],
  },
  {
    id: '10.2',
    title: '微控制器应用系统开发闭环与抗干扰',
    tagline: '从需求到软硬件联调，把 AGND/DGND 单点接地、光电隔离与看门狗装进骨子里',
    stageId: 'S5',
    moduleId: 'M9',
    chapterLabel: '第 10/11 章 系统开发 + 全课收官',
    track: 'shared',
    hours: '2h',
    labs: ['实验七', '实验八'],
    examPriority: '常考客观',
    examScoreHint: '系统设计思路 / 综合大题与课程设计收口',
    prereqs: ['6.3', '7.4', '8.4', '9.2', '10.1'],
    keyPoints: [
      '完整工业测控闭环全景：**现场传感器 → CD4051 多路切换 → LF198 定格 → ADC0809 量化 → 80C51（中断+定时+算法决策+串口上报+人机显示）→ DAC0832 / PWM → 加热阀/电机执行器**！',
      '工业现场四大可靠性设计：模拟地 `AGND` 与数字地 `DGND` 分开走线并单点汇接、强弱电光电隔离（光耦）、硬件/软件抗干扰（去耦电容、数字滤波）、看门狗定时器（WDT）防程序跑飞自复位！',
    ],
    difficulties: [
      '学完十章知识点容易零散成“孤岛” → 用这张贯穿式导图把全学期串回“传感器进 → 80C51 算 → 执行器出”这一条闭环，所有章节瞬间各归其位！',
    ],
    examPoints: [
      '贯穿全卷综合设计思维 + 0872/3084 考前总复习与课程设计/毕业设计直接底座。',
    ],
    ideology: {
      code: 'S6.4 / SZ-CY-01 / SZ-CY-11',
      dimension: '家国情怀',
      theme: '航天品质文化 · 系统工程与零缺陷责任担当',
      caseTitle: '桂林航天工业学院“航天品质”育人实践：系统联调与全生命周期可靠性',
      quote: '一颗芯片的使命不是孤立运行，而是在复杂电磁环境里十年如一日稳定守护真实装备。',
      outcome: '完成从“会背单点知识”到“具备系统工程观与航天品质担当”的育人闭环。',
    },
    platformLinks: [
      { label: '总览工作台', href: '/hyper', kind: 'graph' },
      { label: 'AI 助教答疑', href: '/ai-assistant', kind: 'notes' },
    ],
  },
];

// ---------------------------------------------------------------------------
// 6 条跨章贯通主线（把“散的章节”焊成“连贯的工程脉络”）
// ---------------------------------------------------------------------------
export const CROSS_CHAPTER_CHAINS: readonly CrossChapterChain[] = [
  {
    id: 'chain-bus',
    title: '总线与片选贯通链',
    summary: 'P0/ALE 分时复用 → 74LS373 锁存 → 74LS138 译码 → 64 路 CD4051 扩展 & ADC0809 7FF8H 口地址',
    color: '#0284c7',
    nodeIds: ['2.2', '7.5', '7.6', '7.7', '8.1', '8.4'],
  },
  {
    id: 'chain-timer-isr',
    title: '汇编 → 中断 → 15分定时大题链',
    summary: 'RAM/SP → #号寻址 → PUSH ACC 保护 → 中断入口/RETI → TMOD & ÷256 → 6s 方波压轴题',
    color: '#d97706',
    nodeIds: ['2.1', '2.3', '3.1', '3.2', '4.3', '5.1', '5.4', '6.1', '6.2', '6.3'],
  },
  {
    id: 'chain-analog',
    title: '工业模拟量全闭环链（第 8 章核心）',
    summary: 'CD4051 多路切换 → LF198 拍照定格 → ADC0809 天平量化 → 80C51 决策 → DAC0832 双道船闸输出',
    color: '#dc2626',
    nodeIds: ['8.1', '8.2', '8.4', '8.3', '10.2'],
  },
  {
    id: 'chain-uart',
    title: '串行通信与波特率链',
    summary: '时钟机器周期 → T1 方式 2 自动重装 → SCON/PCON(87H) → 11.0592MHz FDH → 双机/多机点名',
    color: '#7c3aed',
    nodeIds: ['2.3', '6.1', '7.1', '7.2', '7.3', '7.4'],
  },
  {
    id: 'chain-hmi-motor',
    title: '人机交互与机电驱动链',
    summary: 'I/O 准双向口 → 查表 DB/MOVC → 数码管动态消影 → 按键/蜂鸣器 → PWM 与四相八拍步进电机',
    color: '#059669',
    nodeIds: ['2.2', '3.4', '4.2', '9.1', '9.2', '10.1', '10.2'],
  },
  {
    id: 'chain-ideology',
    title: '桂航“航天品质”三维思政主线',
    summary: '国产自主(1.1) → 一个#号工匠(3.1) → 溢出警钟(3.3) → 实测求真(L1-2) → 11.0592MHz极致(7.3) → 反相器严谨(8.4) → 智造报国(10.1/10.2)',
    color: '#e11d48',
    nodeIds: ['1.1', '3.1', '3.3', 'L1-2', '5.4', '7.3', '8.3', '8.4', '10.1', '10.2'],
  },
];

// ---------------------------------------------------------------------------
// 派生统计与查询辅助函数
// ---------------------------------------------------------------------------
export const CORE_MINDMAP_NODE_BY_ID: ReadonlyMap<string, CoreMindmapNode> = new Map(
  CORE_MINDMAP_NODES.map((n) => [n.id, n]),
);

export function filterNodesByTrack(track: 'all' | '0872' | '3084'): readonly CoreMindmapNode[] {
  if (track === 'all') return CORE_MINDMAP_NODES;
  return CORE_MINDMAP_NODES.filter((n) => n.track === 'shared' || n.track === track);
}

export function getDownstreamNodeIds(nodeId: string): string[] {
  return CORE_MINDMAP_NODES.filter((n) => n.prereqs.includes(nodeId)).map((n) => n.id);
}

export const coreMindmapStats = {
  stageCount: CORE_MINDMAP_STAGES.length,
  moduleCount: CORE_MINDMAP_MODULES.length,
  nodeCount: CORE_MINDMAP_NODES.length,
  highExamCount: CORE_MINDMAP_NODES.filter((n) => n.examPriority === '高频大题').length,
  ideologyCount: CORE_MINDMAP_NODES.length,
  chainCount: CROSS_CHAPTER_CHAINS.length,
  track0872Count: filterNodesByTrack('0872').length,
  track3084Count: filterNodesByTrack('3084').length,
};
