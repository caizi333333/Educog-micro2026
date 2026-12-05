import type { AssignmentItem } from '@/lib/assignment-items';

export type AssignmentPreset0872 = {
  key: '0872-hw1' | '0872-hw2' | '0872-hw3' | '0872-hw4';
  chapterRange: string;
  title: string;
  description: string;
  items: AssignmentItem[];
};

// 严格对齐 2026 级 0872《微控制器应用技术》教学大纲：
// - 全客观 + 参数化数值/十六进制/二进制填空（100% 系统自动判分，无需人工批阅）
// - 0 处出现 C51、I2C/SPI、PCB/Gerber、AD/DA、CD4051、电机/PWM、蜂鸣器/LCD 等超纲或 3084 内容
// - 每题核心参数由学生学号与作业 ID 确定性播种，数值因人而异，防止抄袭
export const ASSIGNMENT_PRESETS_0872: AssignmentPreset0872[] = [
  {
    key: '0872-hw1',
    chapterRange: '第1–2章',
    title: '0872 作业1：数制编码与 80C51 基本结构',
    description:
      '对齐 0872 大纲第 1–2 章（绪论与数制编码、80C51 基本结构、存储器分区、SFR 复位初值、I/O 口及机器周期）。全部系统自动批改，每人数值独立随机生成。',
    items: [
      {
        id: 'q1',
        type: 'mcq',
        question: '下列关于 80C51 存储器体系结构的说法，正确的是（ ）。',
        options: [
          '采用程序存储器与数据存储器分开独立编址的哈佛结构',
          '采用程序与数据共用同一线性地址空间的冯·诺依曼结构',
          '片内 RAM 全部 256B 均可用作直接寻址的通用数据区',
          '特殊功能寄存器（SFR）与位寻址区共享 20H~2FH 地址',
        ],
        answer: 0,
        score: 6,
        explanation: '经典 80C51 采用程序与数据空间独立编址的哈佛结构。',
      },
      {
        id: 'q2',
        type: 'mcq',
        question: '80C51 上电复位完成后，程序计数器 PC 与通用 I/O 口 P1 锁存器的初始内容分别是（ ）。',
        options: ['0000H、FFH', '0000H、00H', '0003H、FFH', '0007H、00H'],
        answer: 0,
        score: 6,
        explanation: '复位后 PC=0000H，P0~P3 端口锁存器均置为 FFH。',
      },
      {
        id: 'q3',
        type: 'mcq',
        question: '80C51 的 4 个 8 位并行 I/O 口中，作为通用输出口输出高电平时必须外接上拉电阻的是（ ）。',
        options: ['P0 口', 'P1 口', 'P2 口', 'P3 口'],
        answer: 0,
        score: 6,
        explanation: 'P0 口内部输出级为开漏结构（无内置上拉电阻），作通用输出时需外接上拉电阻。',
      },
      {
        id: 'q4',
        type: 'mcq',
        question: '80C51 片内低 128 字节 RAM 中，既支持字节寻址又支持按位寻址的位寻址区地址范围是（ ）。',
        options: ['20H ~ 2FH', '00H ~ 1FH', '30H ~ 7FH', '80H ~ FFH'],
        answer: 0,
        score: 6,
        explanation: '00H~1FH 为工作寄存器区，20H~2FH（共 16B，128 位）为位寻址区，30H~7FH 为通用 RAM。',
      },
      {
        id: 'q5',
        type: 'mcq',
        question: '无符号十进制数 {n} 的压缩 8421 BCD 码是（ ）。',
        options: ['{BCD(n)}B', '{BCD(n+1)}B', '{BCD(n+10)}B', '{BCD(n+14)}B'],
        answer: 0,
        score: 6,
        params: [{ name: 'n', min: 21, max: 82 }],
        explanation: '压缩 8421 BCD 码用高 4 位表示十位数字、低 4 位表示个位数字。',
      },
      {
        id: 'q6',
        type: 'mcq',
        question: '经典 80C51 单片机复位时，RST 引脚需保持的有效电平和最小持续时间是（ ）。',
        options: [
          '高电平，保持 2 个机器周期以上',
          '低电平，保持 2 个机器周期以上',
          '高电平，保持 2 个时钟周期即可',
          '下降沿脉冲，保持 1 个状态周期',
        ],
        answer: 0,
        score: 6,
        explanation: '80C51 复位为高电平有效，须持续至少 2 个机器周期（24 个振荡周期）。',
      },
      {
        id: 'q7',
        type: 'numeric',
        question: '将无符号十进制数 {n} 转换为十六进制数：{{a}}（填写十六进制，带 H 后缀，如 5AH）。',
        score: 16,
        params: [{ name: 'n', min: 66, max: 245 }],
        blanks: [{ key: 'a', answer: '{HEX(n)}' }],
        explanation: '除 16 取余倒序排列，或拆为 16×高位 + 低位。',
      },
      {
        id: 'q8',
        type: 'numeric',
        question: '写出有符号十进制负数 {x} 的 8 位二进制补码对应的十六进制表示：{{a}}（带 H 后缀）。',
        score: 16,
        params: [{ name: 'x', min: -95, max: -12 }],
        blanks: [{ key: 'a', answer: '{TC(x)}' }],
        explanation: '8 位负数补码 = 256 + x，再转化为两位十六进制数。',
      },
      {
        id: 'q9',
        type: 'numeric',
        question:
          '将压缩 8421 BCD 码 {BCD(d)}B（对应十进制两位数）转换为十六进制数：{{a}}（带 H 后缀，如 38H）。',
        score: 16,
        params: [{ name: 'd', min: 25, max: 94 }],
        blanks: [{ key: 'a', answer: '{HEX(d)}' }],
        explanation: '先按每 4 位二进制读出十进制数字 d，再把十进制数 d 转换为十六进制。',
      },
      {
        id: 'q10',
        type: 'numeric',
        question:
          '80C51 单片机外接 {f} MHz 晶振（经典 12T 结构）时，1 个机器周期的长度为 {{us}} μs（只填数字）。',
        score: 16,
        params: [{ name: 'f', min: 6, max: 24, step: 6 }],
        blanks: [{ key: 'us', answer: '{12 / f}', tolerance: 0.01 }],
        explanation: '1 个机器周期 = 12 个时钟周期 = 12 / f_osc（μs）。',
      },
    ],
  },
  {
    key: '0872-hw2',
    chapterRange: '第3–4章',
    title: '0872 作业2：指令系统与汇编程序设计',
    description:
      '对齐 0872 大纲第 3–4 章（7 种寻址方式、五类指令、汇编伪指令及顺序/分支/循环/查表/堆栈程序分析）。全部自动判分，每人程序初始值独立生成。',
    items: [
      {
        id: 'q1',
        type: 'mcq',
        question: 'MCS-51 查表指令「MOVC A, @A+DPTR」中，源操作数采用的寻址方式是（ ）。',
        options: [
          '基址寄存器加变址寄存器间接寻址',
          '寄存器间接寻址',
          '直接寻址',
          '相对寻址',
        ],
        answer: 0,
        score: 6,
        explanation: '@A+DPTR 以 DPTR 为基址、A 为变址，读取程序存储器内容。',
      },
      {
        id: 'q2',
        type: 'mcq',
        question: '下列 80C51 汇编指令中，语法完全合法的是（ ）。',
        options: ['MOV A, @R0', 'MOV R1, R2', 'MOV 40H, @R5', 'MOV R3, #1234H'],
        answer: 0,
        score: 6,
        explanation: '工作寄存器间不能直接 MOV；间接寻址仅支持 @R0/@R1；8 位寄存器不能装入 16 位立即数。',
      },
      {
        id: 'q3',
        type: 'mcq',
        question: '在 80C51 汇编语言中，用于把一个字节常数表（如数码管段码表）存放在程序存储器中的伪指令是（ ）。',
        options: ['DB', 'EQU', 'ORG', 'END'],
        answer: 0,
        score: 6,
        explanation: 'DB（Define Byte）用于在 ROM 中按字节依次定义数据表。',
      },
      {
        id: 'q4',
        type: 'mcq',
        question: '下列三类传送指令「MOV / MOVX / MOVC」按访问存储空间的划分，正确的是（ ）。',
        options: [
          'MOV 访问片内 RAM/SFR，MOVX 访问片外 RAM，MOVC 读取 ROM 程序存储器',
          'MOV 访问片外 RAM，MOVX 访问片内 RAM，MOVC 访问堆栈区',
          'MOVX 仅用于寄存器间传送，MOVC 用于位操作',
          '三者均可直接读写外部数据存储器 6264',
        ],
        answer: 0,
        score: 6,
        explanation: '80C51 严格区分片内数据区（MOV）、片外数据区（MOVX）与程序存储区（MOVC）。',
      },
      {
        id: 'q5',
        type: 'mcq',
        question: '执行汇编伪指令段「ORG 0300H / DB 1AH, 2BH / DW 4C5DH」后，程序存储器 0302H 单元存放的字节是（ ）。',
        options: ['4CH', '5DH', '2BH', '1AH'],
        answer: 0,
        score: 6,
        explanation: '0300H 存 1AH、0301H 存 2BH；DW 按大端序存放高字节在前，故 0302H=4CH、0303H=5DH。',
      },
      {
        id: 'q6',
        type: 'mcq',
        question: '设片内 RAM 单元 40H 的内容为 38H，欲将 40H 的高 4 位清零、低 4 位保留后存回 40H，应使用（ ）。',
        options: ['ANL 40H, #0FH', 'ORL 40H, #0FH', 'XRL 40H, #0FH', 'CPL 40H'],
        answer: 0,
        score: 6,
        explanation: '与 0FH 相与（ANL）可将高 4 位清零而保持低 4 位不变。',
      },
      {
        id: 'q7',
        type: 'numeric',
        question:
          '读程序写结果：执行下列指令后（用十六进制填，带 H 后缀）：\nMOV SP, #{HEX(sp0)}\nMOV A, #{HEX(a0)}\nMOV 30H, #{HEX(b0)}\nPUSH ACC\nPUSH 30H\nPOP ACC\n则执行完毕后，(SP) = {{sp}}，(A) = {{acc}}。',
        score: 16,
        params: [
          { name: 'sp0', min: 80, max: 96, step: 2 },
          { name: 'a0', min: 33, max: 63 },
          { name: 'b0', min: 65, max: 95 },
        ],
        blanks: [
          { key: 'sp', answer: '{HEX(sp0 + 1)}' },
          { key: 'acc', answer: '{HEX(b0)}' },
        ],
        explanation: '两次 PUSH 使 SP 加 2，随后一次 POP ACC 弹出栈顶值给 A 并使 SP 减 1，故最终 SP=sp0+1，A=原 30H 内容。',
      },
      {
        id: 'q8',
        type: 'numeric',
        question:
          '读程序写结果：R2 = {HEX(a)}，片内 RAM 40H = {HEX(b)}。\n执行指令「MOV A, R2 / ADD A, 40H / MOV 60H, A」后，片内 60H 单元内容为 {{val}}（填十六进制，带 H 后缀）。',
        score: 16,
        params: [
          { name: 'a', min: 20, max: 60 },
          { name: 'b', min: 20, max: 60 },
        ],
        blanks: [{ key: 'val', answer: '{HEX(a + b)}' }],
        explanation: 'ADD 将 R2 与 40H 直接相加（结果不超过 120 < 80H），无溢出和进位。',
      },
      {
        id: 'q9',
        type: 'numeric',
        question:
          '读程序写结果：执行「CLR C / MOV A, #{HEX(a)} / SUBB A, #{HEX(b)} / MOV 50H, A」后，50H 单元内容为 {{val}}（填十六进制，带 H 后缀）。',
        score: 16,
        params: [
          { name: 'a', min: 82, max: 120 },
          { name: 'b', min: 18, max: 58 },
        ],
        blanks: [{ key: 'val', answer: '{HEX(a - b)}' }],
        explanation: 'CLR C 清借位后执行 SUBB，结果为 a - b 的十六进制表示。',
      },
      {
        id: 'q10',
        type: 'numeric',
        question:
          '读程序写结果：程序存储器有数据表「TAB: DB {HEX(v0)}, {HEX(v1)}, {HEX(v2)}, {HEX(v3)}」。\n执行「MOV DPTR, #TAB / MOV A, #02H / MOVC A, @A+DPTR」后，累加器 A 中的内容是 {{val}}（带 H 后缀）。',
        score: 16,
        params: [
          { name: 'v0', min: 17, max: 30 },
          { name: 'v1', min: 33, max: 46 },
          { name: 'v2', min: 49, max: 62 },
          { name: 'v3', min: 65, max: 78 },
        ],
        blanks: [{ key: 'val', answer: '{HEX(v2)}' }],
        explanation: 'DPTR 指向表首（偏移 0 对应第 1 个字节），偏移量 A=02H 取出的是表中的第 3 个字节。',
      },
    ],
  },
  {
    key: '0872-hw3',
    chapterRange: '第5–7章',
    title: '0872 作业3：中断系统、定时器与串行通信',
    description:
      '对齐 0872 大纲第 5–7 章（5 个中断源与入口、T0/T1 方式控制与初值计算、串口方式 1 波特率设置与 SCON/PCON）。全部系统自动批改。',
    items: [
      {
        id: 'q1',
        type: 'mcq',
        question: '80C51 单片机的 5 个基本中断源中，定时器 T0 溢出中断与定时器 T1 溢出中断的服务程序入口地址分别是（ ）。',
        options: ['000BH、001BH', '0003H、0013H', '000BH、0023H', '0013H、0023H'],
        answer: 0,
        score: 6,
        explanation: '外部中断0=0003H，T0=000BH，外部中断1=0013H，T1=001BH，串口=0023H。',
      },
      {
        id: 'q2',
        type: 'mcq',
        question: '中断服务程序结尾必须使用 RETI 而非 RET，其核心原因是 RETI 还能（ ）。',
        options: [
          '清除内部对应的中断优先级状态触发器，使后续同级中断得以响应',
          '自动重装定时器初值 THx 与 TLx',
          '自动清零所有中断标志位 TF0/TF1',
          '自动开启全部 5 个中断允许位',
        ],
        answer: 0,
        score: 6,
        explanation: 'RETI 除弹出断点 PC 外，还负责复位中断系统内部优先级激活触发器。',
      },
      {
        id: 'q3',
        type: 'mcq',
        question: '串行口工作于方式 1（8 位异步通信、无奇偶校验位）时，每发送一帧完整数据共包含的位数是（ ）。',
        options: ['10 位（1 起始 + 8 数据 + 1 停止）', '8 位', '9 位', '11 位'],
        answer: 0,
        score: 6,
        explanation: '串口方式 1 固定为 10 位异步帧：1 位起始位 0 + 8 位数据（低位在前）+ 1 位停止位 1。',
      },
      {
        id: 'q4',
        type: 'mcq',
        question: '定时器 T1 工作在方式 2 用作串口波特率发生器时，通常应将中断允许寄存器 IE 中的 ET1 位设置为（ ）。',
        options: [
          '0（禁止 T1 中断，仅利用其溢出脉冲产生波特率）',
          '1（必须进入 T1 中断服务程序才能发送数据）',
          '与 ES 位必须保持同为 1',
          '随 RI 标志硬件自动翻转',
        ],
        answer: 0,
        score: 6,
        explanation: 'T1 作波特率发生器使用方式 2 自动重装，溢出率直接送入串口分频器，不需且应禁止触发 T1 中断。',
      },
      {
        id: 'q5',
        type: 'mcq',
        question: '在 80C51 串口方式 1 下常用 11.0592 MHz 晶振而非 12 MHz，其主要工程原因是（ ）。',
        options: [
          '可使 T1 方式 2 初值为精确整数，9600/4800 bps 等标准波特率零误差',
          '11.0592 MHz 功耗只有 12 MHz 的一半',
          '12 MHz 无法驱动定时器 T1 工作于方式 2',
          '仅 11.0592 MHz 支持 PCON 的 SMOD 倍频位',
        ],
        answer: 0,
        score: 6,
        explanation: '11.0592 MHz 可被 12、32、192 整除得到标准串口波特率，消除通信累积采样误差。',
      },
      {
        id: 'q6',
        type: 'numeric',
        question:
          '只开启全局中断允许（EA=1）和定时器 T0 中断允许（ET0=1），其余中断位全清 0，则中断允许寄存器 IE 应写入 {{ie}}（十六进制，带 H 后缀）。',
        score: 14,
        blanks: [{ key: 'ie', answer: '82H' }],
        explanation: 'IE 位定义：EA(D7)=1, ET2=0, ES=0, ET1=0, EX1=0, ET0(D1)=1, EX0=0 → 1000 0010B = 82H。',
      },
      {
        id: 'q7',
        type: 'numeric',
        question:
          '设系统晶振为 12 MHz（机器周期 1 μs），采用定时器 T0 工作方式 1 定时 {ms} ms，则初值高字节 TH0 = {{th}}，低字节 TL0 = {{tl}}（均填十六进制，带 H 后缀）。',
        score: 14,
        params: [{ name: 'ms', min: 10, max: 50, step: 5 }],
        blanks: [
          { key: 'th', answer: '{HEX(INT((65536 - ms * 1000) / 256))}' },
          { key: 'tl', answer: '{HEX(MOD(65536 - ms * 1000, 256))}' },
        ],
        explanation: '初值 N = 65536 - ms × 1000；TH0 = N / 256 取整，TL0 = N % 256。',
      },
      {
        id: 'q8',
        type: 'numeric',
        question:
          '利用 T1 工作在方式 2（8 位自动重装计数模式）对 P3.5 外部脉冲计数，每计满 {cnt} 个工件触发一次中断，则重装初值 TH1 = {{init}}（十六进制，带 H 后缀）。',
        score: 14,
        params: [{ name: 'cnt', min: 20, max: 90, step: 5 }],
        blanks: [{ key: 'init', answer: '{HEX(256 - cnt)}' }],
        explanation: '8 位方式 2 计满溢出值为 256（2^8），故计数初值 = 256 - cnt。',
      },
      {
        id: 'q9',
        type: 'numeric',
        question:
          '配置 T1 工作在定时模式（C/T=0）、方式 2（M1M0=10）、GATE=0，同时保持 T0 四位全 0，则方式寄存器 TMOD 应设为 {{tmod}}（十六进制，带 H 后缀）。',
        score: 14,
        blanks: [{ key: 'tmod', answer: '20H' }],
        explanation: 'TMOD 高 4 位控制 T1：GATE=0, C/T=0, M1=1, M0=0 → 0010 0000B = 20H。',
      },
      {
        id: 'q10',
        type: 'numeric',
        question:
          '晶振 11.0592 MHz，串口方式 1（允许接收、SM2=0）且 SMOD=0，利用 T1 方式 2 产生 4800 bps 波特率，则 SCON = {{scon}}，TH1 = {{th1}}（均为十六进制，带 H 后缀）。',
        score: 14,
        blanks: [
          { key: 'scon', answer: '50H' },
          { key: 'th1', answer: 'FAH' },
        ],
        explanation: '方式 1 且 REN=1 得 SCON=50H；N=256 - 11059200/(384×4800)=250=FAH。',
      },
    ],
  },
  {
    key: '0872-hw4',
    chapterRange: '第8–10章',
    title: '0872 作业4：并行扩展、人机接口与系统开发',
    description:
      '对齐 0872 大纲第 8–10 章（三总线与并行存储器扩展 6264/2764 地址计算、独立/矩阵键盘与 LED 数码管接口、Keil μVision 5 开发全流程）。全部系统自动批改。',
    items: [
      {
        id: 'q1',
        type: 'mcq',
        question: '80C51 并行扩展片外存储器时，P0 口分时复用输出低 8 位地址和数据，用于把低 8 位地址锁存下来的控制信号与典型芯片是（ ）。',
        options: [
          'ALE 信号 + 74LS373 地址锁存器',
          '/PSEN 信号 + 74LS04 反相器',
          '/RD 信号 + 74LS138 译码器',
          '/WR 信号 + MAX232 电平芯片',
        ],
        answer: 0,
        score: 6,
        explanation: 'ALE 下降沿将 P0 口输出的 A0~A7 锁存进 74LS373，随后 P0 释放为数据总线 D0~D7。',
      },
      {
        id: 'q2',
        type: 'mcq',
        question: '在 80C51 并行扩展系统中，读取片外程序存储器（如 2764）和读写片外数据 RAM（如 6264）分别使用的选通信号是（ ）。',
        options: [
          '程序存储器用 /PSEN；片外 RAM 读用 /RD、写用 /WR',
          '程序存储器用 /RD；片外 RAM 读写均用 /PSEN',
          '两者共用 /WR 读选通与 ALE 写选通',
          '程序存储器由 P3.2 控制，片外 RAM 由 /EA 控制',
        ],
        answer: 0,
        score: 6,
        explanation: '/PSEN 为片外 ROM 读选通（接 /OE）；/RD、/WR 为片外 RAM 读写控制信号。',
      },
      {
        id: 'q3',
        type: 'mcq',
        question: '对于共阳极 7 段 LED 数码管，要使某一段笔划点亮，其公共阳极与该段阴极应加的电平分别是（ ）。',
        options: ['高电平、低电平', '低电平、高电平', '高电平、高电平', '低电平、低电平'],
        answer: 0,
        score: 6,
        explanation: '共阳极数码管公共端接正电源，段引脚给低电平（0）时对应 LED 正向导通点亮。',
      },
      {
        id: 'q4',
        type: 'mcq',
        question: '多位 LED 数码管采用动态扫描显示方案，相比每位独立锁存的静态显示，其最突出的工程优势是（ ）。',
        options: [
          '大幅节省单片机 I/O 口线与外围锁存器件硬件成本',
          '完全不需要软件刷新和限流电阻',
          '单管导通瞬间峰值电流可无限增大',
          '只能用于 2 位以内数字显示',
        ],
        answer: 0,
        score: 6,
        explanation: '动态扫描使所有位共用 1 组 8 位段选线，仅增加位选控制，极大节省 I/O 资源。',
      },
      {
        id: 'q5',
        type: 'mcq',
        question: '独立式按键或矩阵键盘通过机械触点闭合检测输入信号，程序中加入 10ms~20ms 延时的主要目的是（ ）。',
        options: [
          '消除机械按键闭合与断开瞬间的抖动干扰，防止误判多次按键',
          '提高单片机晶振主频',
          '为数码管段码查表腾出总线时间',
          '降低 I/O 口上拉电阻阻值',
        ],
        answer: 0,
        score: 6,
        explanation: '机械开关触点弹性抖动通常持续 5~15ms，软件延时消抖可保证一次按压只识别一次。',
      },
      {
        id: 'q6',
        type: 'mcq',
        question: '在 Keil μVision 5 中完成汇编程序编译、仿真调试后，用于烧录进实际单片机运行的文件扩展名是（ ）。',
        options: ['.hex', '.asm', '.lst', '.uvproj'],
        answer: 0,
        score: 6,
        explanation: 'Intel HEX（.hex）是包含目标机器码与地址信息的标准烧录文件格式。',
      },
      {
        id: 'q7',
        type: 'numeric',
        question:
          '地址范围计算：用 74LS138 对 80C51 高位地址 A15、A14、A13 进行全译码（C=A15, B=A14, A=A13），其输出端 Y{k} 接一片 8KB 静态 RAM（6264，使用 A12~A0）的片选端 /CS1。\n该芯片占用的地址范围为 {{start}} ~ {{end}}（均填 4 位十六进制，带 H 后缀，如 2000H）。',
        score: 16,
        params: [{ name: 'k', min: 1, max: 6 }],
        blanks: [
          { key: 'start', answer: '{HEX(k * 8192)}' },
          { key: 'end', answer: '{HEX(k * 8192 + 8191)}' },
        ],
        explanation: 'Y{k} 有效时 A15~A13 固定为 k（二进制 3 位），低 13 位 A12~A0 从全 0（0000H）变化到全 1（1FFFH）。',
      },
      {
        id: 'q8',
        type: 'numeric',
        question:
          '一片 8KB 芯片需要占用内部地址线 A0 ~ A{{topbit}}（填写最高地址位编号数字，如 10）；若将其换成 4KB 芯片，则需要地址线 A0 ~ A{{smallbit}}。',
        score: 16,
        blanks: [
          { key: 'topbit', answer: '12' },
          { key: 'smallbit', answer: '11' },
        ],
        explanation: '8KB = 2^13 字节，地址线为 A0~A12；4KB = 2^12 字节，地址线为 A0~A11。',
      },
      {
        id: 'q9',
        type: 'numeric',
        question:
          '用 80C51 并行 I/O 口直接驱动一个 {rows}×{cols} 矩阵键盘（{rows} 行接低位、{cols} 列接高位），采用行列扫描法识别按键共需占用 I/O 口线 {{pins}} 根；若改用独立式按键实现同样数量按键，共需 I/O 口线 {{ind}} 根。',
        score: 16,
        params: [
          { name: 'rows', min: 3, max: 5 },
          { name: 'cols', min: 3, max: 4 },
        ],
        blanks: [
          { key: 'pins', answer: '{rows + cols}' },
          { key: 'ind', answer: '{rows * cols}' },
        ],
        explanation: '矩阵键盘需占用 行数+列数 根口线；独立键盘每个按键需独占 1 根口线。',
      },
      {
        id: 'q10',
        type: 'numeric',
        question:
          '某共阴极 7 段 LED 数码管的段选接法为：P0.0~P0.6 分别对应 a~g 段，P0.7 对应小数点 dp（高电平点亮）。\n则显示数字「8」（a~g 全亮、dp 灭）的段码为 {{seg8}}，显示「1」（仅 b、c 段亮）的段码为 {{seg1}}（十六进制，带 H 后缀，注意补齐两位如 06H）。',
        score: 16,
        blanks: [
          { key: 'seg8', answer: '7FH' },
          { key: 'seg1', answer: '06H' },
        ],
        explanation: '共阴极段码 dp g f e d c b a：显示 8 为 0111 1111B = 7FH；显示 1（b=P0.1, c=P0.2）为 0000 0110B = 06H。',
      },
    ],
  },
];
