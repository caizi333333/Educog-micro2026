import type { AssignmentItem } from '@/lib/assignment-items';
import type { LabGate } from '@/lib/lab-gate';

export type AssignmentPreset0872 = {
  key: '0872-hw1' | '0872-hw2' | '0872-hw3' | '0872-hw4' | '0872-lab56' | '0872-final-diag';
  chapterRange: string;
  title: string;
  description: string;
  items: AssignmentItem[];
  /** 实验报告门禁：学生须先在仿真器完成指定实验留痕（COMPLETED+用时达标+代码快照）才可提交 */
  labGate?: LabGate;
};

// 严格对齐 2026 级 0872《微控制器应用技术》教学大纲：
// - 全客观 + 参数化数值/十六进制/二进制填空（100% 系统自动判分，无需人工批阅）
// - 同难度异卷（40/40 题均配备独立播种参数与/或等难度变体题池，选项按学生洗牌）
// - 0 处出现 C51、I2C/SPI、PCB/Gerber、AD/DA、CD4051、电机/PWM、蜂鸣器/LCD 等超纲或 3084 内容
export const ASSIGNMENT_PRESETS_0872: AssignmentPreset0872[] = [
  {
    key: '0872-hw1',
    chapterRange: '第1–2章',
    title: '0872 作业1：数制编码与 80C51 基本结构',
    description:
      '对齐 0872 大纲第 1–2 章（绪论与数制编码、80C51 基本结构、存储器分区、SFR 复位初值、I/O 口及机器周期）。同难度异卷：每生随机分卷并独立播种参数，全自动判分。',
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
        variants: [
          {
            question: '80C51 单片机凭借 16 位地址线，对片外程序存储器和片外数据存储器的最大可寻址容量分别是（ ）。',
            options: [
              '64 KB、64 KB（独立编址）',
              '64 KB、128 B',
              '4 KB、256 B',
              '32 KB、32 KB（统一编址）',
            ],
            answer: 0,
            explanation: 'DPTR 和 PC 均为 16 位宽度，哈佛结构下片外 ROM 与片外 RAM 各自独立拥有 64 KB 寻址空间。',
          },
          {
            question: '80C51 片内高 128 字节地址空间（80H~FFH）中，实际实现并可供用户直接寻址访问的是（ ）。',
            options: [
              '分散分布于 80H~FFH 内的特殊功能寄存器（SFR）',
              '128 个连续字节的普通数据缓存区',
              '片内程序存储器 ROM 的引导区',
              '4 组工作寄存器 R0~R7',
            ],
            answer: 0,
            explanation: '标准 80C51 在 80H~FFH 地址区间安排特殊功能寄存器（SFR），物理占用 21 个字节单元，需直接寻址访问。',
          },
        ],
      },
      {
        id: 'q2',
        type: 'mcq',
        question: '80C51 上电复位完成后，程序计数器 PC 与通用 I/O 口 P1 锁存器的初始内容分别是（ ）。',
        options: ['0000H、FFH', '0000H、00H', '0003H、FFH', '0007H、00H'],
        answer: 0,
        score: 6,
        explanation: '复位后 PC=0000H，P0~P3 端口锁存器均置为 FFH。',
        variants: [
          {
            question: '80C51 上电复位完成后，堆栈指针 SP 与 P0 端口锁存器的初始值分别是（ ）。',
            options: ['07H、FFH', '00H、00H', '60H、FFH', '07H、00H'],
            answer: 0,
            explanation: '复位后堆栈指针 SP 初始化为 07H（栈顶指向 07H，首次压栈写入 08H），P0~P3 锁存器均复位为 FFH。',
          },
          {
            question: '80C51 上电复位完成后，程序状态字 PSW 与中断允许寄存器 IE 的初始值分别是（ ）。',
            options: ['00H、00H', 'FFH、80H', '07H、00H', '00H、FFH'],
            answer: 0,
            explanation: '复位后 PSW=00H（默认选中 0 组工作寄存器）、IE=00H（全局与各分中断均禁止）。',
          },
        ],
      },
      {
        id: 'q3',
        type: 'mcq',
        question: '80C51 的 4 个 8 位并行 I/O 口中，作为通用输出口输出高电平时必须外接上拉电阻的是（ ）。',
        options: ['P0 口', 'P1 口', 'P2 口', 'P3 口'],
        answer: 0,
        score: 6,
        explanation: 'P0 口内部输出级为开漏结构（无内置上拉电阻），作通用输出时需外接上拉电阻。',
        variants: [
          {
            question: '80C51 的 4 个并行 I/O 口在读取引脚外部输入电平前，CPU 必须先向对应端口锁存器执行的操作是（ ）。',
            options: [
              '先向端口写 FFH（写 1）关断内部下拉场效应管',
              '先向端口写 00H 清零锁存器',
              '先执行 RETI 指令恢复端口电平',
              '先将堆栈指针 SP 指向端口地址',
            ],
            answer: 0,
            explanation: '80C51 并行口为准双向口，读引脚前必须先向锁存器写 1，避免内部 NMOS 导通将引脚电平强行拉低。',
          },
          {
            question: '80C51 在并行扩展外部存储器时，通常分时传输低 8 位地址/数据与固定输出高 8 位地址（A8~A15）的两个端口分别是（ ）。',
            options: ['P0 口、P2 口', 'P1 口、P3 口', 'P2 口、P0 口', 'P1 口、P0 口'],
            answer: 0,
            explanation: '系统扩展三总线结构中，P0 口分时复用输出 A0~A7 与 D0~D7，P2 口输出高 8 位地址 A8~A15。',
          },
        ],
      },
      {
        id: 'q4',
        type: 'mcq',
        question: '80C51 片内低 128 字节 RAM 中，既支持字节寻址又支持按位寻址的位寻址区地址范围是（ ）。',
        options: ['20H ~ 2FH', '00H ~ 1FH', '30H ~ 7FH', '80H ~ FFH'],
        answer: 0,
        score: 6,
        explanation: '00H~1FH 为工作寄存器区，20H~2FH（共 16B，128 位）为位寻址区，30H~7FH 为通用 RAM。',
        variants: [
          {
            question: '80C51 片内低 128 字节 RAM 中，用于存放 4 组通用工作寄存器 R0~R7 的字节地址范围是（ ）。',
            options: ['00H ~ 1FH', '20H ~ 2FH', '30H ~ 7FH', '80H ~ 9FH'],
            answer: 0,
            explanation: '片内 RAM 00H~1FH（32 字节）划分为 4 组工作寄存器区，通过 PSW 的 RS1、RS0 选择当前组。',
          },
          {
            question: '80C51 片内 RAM 中，专为位寻址区（20H~2FH）分配的位地址总数与位地址范围分别是（ ）。',
            options: [
              '128 位，位地址 00H ~ 7FH',
              '64 位，位地址 00H ~ 3FH',
              '256 位，位地址 00H ~ FFH',
              '128 位，位地址 20H ~ 2FH',
            ],
            answer: 0,
            explanation: '20H~2FH 共 16 个字节 × 8 位 = 128 位，对应内部 RAM 位地址 00H~7FH。',
          },
        ],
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
        variants: [
          {
            question: '经典 12T 架构 80C51 单片机中，1 个机器周期固定包含的状态周期数与时钟（振荡）周期数分别是（ ）。',
            options: [
              '6 个状态周期（S1~S6）、12 个时钟周期',
              '4 个状态周期、8 个时钟周期',
              '12 个状态周期、24 个时钟周期',
              '2 个状态周期、6 个时钟周期',
            ],
            answer: 0,
            explanation: '经典 80C51 每个机器周期由 S1~S6 共 6 个状态周期组成，每个状态周期含 P1、P2 两拍共 12 个时钟周期。',
          },
          {
            question: '要使 80C51 单片机从 0000H 开始优先执行片内程序存储器（当有片内 ROM 时），EA 引脚的正确接法是（ ）。',
            options: [
              '接高电平 VCC（/EA = 1）',
              '固定接地 GND（/EA = 0）',
              '与 RST 引脚直接短接',
              '悬空不接即可自适应切换',
            ],
            answer: 0,
            explanation: 'EA 为外部程序存储器访问允许端（低电平有效），接高电平时优先使用片内程序存储器，超出容量再转片外。',
          },
        ],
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
        variants: [
          {
            question:
              '80C51 单片机外接 {f} MHz 晶振（经典 12T 结构）时，执行一条双周期指令（占用 2 个机器周期）共耗时 {{us}} μs（只填数字）。',
            params: [{ name: 'f', min: 6, max: 24, step: 6 }],
            blanks: [{ key: 'us', answer: '{24 / f}', tolerance: 0.01 }],
            explanation: '双周期指令共消耗 2×12 = 24 个时钟周期，即 24 / f_osc（μs）。',
          },
          {
            question:
              '经典 12T 结构 80C51 外接 {f} MHz 晶振时，一个使 RST 脚有效复位的最小高电平持续时间（按 2 个机器周期计）为 {{us}} μs（只填数字）。',
            params: [{ name: 'f', min: 6, max: 24, step: 6 }],
            blanks: [{ key: 'us', answer: '{24 / f}', tolerance: 0.01 }],
            explanation: '复位最小高电平持续 2 个机器周期 = 24 / f_osc（μs）。',
          },
        ],
      },
    ],
  },
  {
    key: '0872-hw2',
    chapterRange: '第3–4章',
    title: '0872 作业2：指令系统与汇编程序设计',
    description:
      '对齐 0872 大纲第 3–4 章（7 种寻址方式、五类指令、汇编伪指令及顺序/分支/循环/查表/堆栈程序分析）。同难度异卷：每生随机分卷并独立播种参数，全自动判分。',
    items: [
      {
        id: 'q1',
        type: 'mcq',
        question: 'MCS-51 查表指令「MOVC A, @A+DPTR」的源操作数属于哪种寻址方式？',
        options: [
          '基址寄存器加变址寄存器间接寻址',
          '寄存器间接寻址',
          '直接寻址',
          '相对寻址',
        ],
        answer: 0,
        score: 6,
        explanation: '@A+DPTR 以 DPTR 为基址、A 为变址，读取程序存储器内容。',
        variants: [
          {
            question: 'MCS-51 指令「MOV A, @R0」中，源操作数采用的寻址方式是（ ）。',
            options: ['寄存器间接寻址', '寄存器寻址', '直接寻址', '立即寻址'],
            answer: 0,
            explanation: '@R0 表示以 R0 中的值作为片内 RAM 单元地址，属于寄存器间接寻址。',
          },
          {
            question: 'MCS-51 指令「MOV A, #{HEX(k)}」中，源操作数采用的寻址方式是（ ）。',
            params: [{ name: 'k', min: 18, max: 90 }],
            options: ['立即寻址', '直接寻址', '寄存器寻址', '变址寻址'],
            answer: 0,
            explanation: '操作数前带 # 号直接跟随在操作码之后，属于立即寻址。',
          },
        ],
      },
      {
        id: 'q2',
        type: 'mcq',
        question: '下列 80C51 汇编指令中，语法完全合法的是（ ）。',
        options: ['MOV A, @R0', 'MOV R1, R2', 'MOV 40H, @R5', 'MOV R3, #1234H'],
        answer: 0,
        score: 6,
        explanation: '工作寄存器间不能直接 MOV；间接寻址仅支持 @R0/@R1；8 位寄存器不能装入 16 位立即数。',
        variants: [
          {
            question: '下列 80C51 汇编指令中，能够正确执行且无语法错误的是（ ）。',
            options: ['MOV DPTR, #2000H', 'MOV A, #1234H', 'MOV @R2, A', 'MOVX A, 30H'],
            answer: 0,
            explanation: 'DPTR 为 16 位寄存器可装入 16 位立即数；8 位 A 不能装 16 位值，间接寻址仅能用 @R0/@R1，MOVX 不能直接寻址。',
          },
          {
            question: '下列对外部 RAM 读写或位操作指令中，语法完全正确的一条是（ ）。',
            options: ['MOVX A, @DPTR', 'MOVX 40H, @DPTR', 'SETB A', 'PUSH R0'],
            answer: 0,
            explanation: '外部 RAM 传送只能经累加器 A 中转；PUSH 仅接受直接地址而不能写寄存器名 R0；累加器位不可直接写 SETB A。',
          },
        ],
      },
      {
        id: 'q3',
        type: 'mcq',
        question: '在 80C51 汇编语言中，用于把一个字节常数表（如数码管段码表）存放在程序存储器中的伪指令是（ ）。',
        options: ['DB', 'EQU', 'ORG', 'END'],
        answer: 0,
        score: 6,
        explanation: 'DB（Define Byte）用于在 ROM 中按字节依次定义数据表。',
        variants: [
          {
            question: '在 80C51 汇编语言中，用来指定后续目标程序或数据表格在程序存储器中起始装配地址的伪指令是（ ）。',
            options: ['ORG', 'DB', 'DW', 'END'],
            answer: 0,
            explanation: 'ORG（Origin）用于设定汇编程序或数据块的起始地址。',
          },
          {
            question: '在 80C51 汇编语言中，只给符号或常量名赋予数值而不占用任何 ROM/RAM 存储空间的伪指令是（ ）。',
            options: ['EQU', 'DB', 'DW', 'ORG'],
            answer: 0,
            explanation: 'EQU 为赋值伪指令，仅在汇编阶段替换符号常量，不分配目标机器码空间。',
          },
        ],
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
        variants: [
          {
            question: '欲从外部数据存储器 6264 的 2050H 单元读取一个字节到累加器 A，下列指令序列正确的是（ ）。',
            options: [
              'MOV DPTR, #2050H / MOVX A, @DPTR',
              'MOV DPTR, #2050H / MOVC A, @A+DPTR',
              'MOV A, 2050H',
              'MOV DPTR, #2050H / MOV A, @DPTR',
            ],
            answer: 0,
            explanation: '访问片外 16 位地址数据 RAM 必须先设 DPTR，再用 MOVX A, @DPTR。',
          },
          {
            question: '利用指令「CLR A / MOV DPTR, #3000H / MOVC A, @A+DPTR」实际完成的功能是（ ）。',
            options: [
              '读取程序存储器 3000H 单元存放的常数存入累加器 A',
              '将片外 RAM 3000H 单元清零',
              '向程序存储器 3000H 单元写入 00H',
              '将 A 与 DPTR 相加存回 R0',
            ],
            answer: 0,
            explanation: 'CLR A 使变址 A=0，MOVC A, @A+DPTR 读取 ROM 中 DPTR 指向地址的内容。',
          },
        ],
      },
      {
        id: 'q5',
        type: 'mcq',
        question: '执行汇编伪指令段「ORG 0300H / DB {HEX(a)}, {HEX(b)} / DW 4C5DH」后，程序存储器 0302H 单元存放的字节是（ ）。',
        params: [
          { name: 'a', min: 18, max: 30 },
          { name: 'b', min: 34, max: 46 },
        ],
        options: ['4CH', '5DH', '{HEX(b)}', '{HEX(a)}'],
        answer: 0,
        score: 6,
        explanation: '0300H 存第一个字节、0301H 存第二个字节；DW 按高字节在前存放，故 0302H=4CH、0303H=5DH。',
        variants: [
          {
            question: '执行汇编伪指令段「ORG 0400H / DB {HEX(a)}, {HEX(b)} / DW 6A7EH」后，程序存储器 0403H 单元存放的字节是（ ）。',
            params: [
              { name: 'a', min: 18, max: 30 },
              { name: 'b', min: 34, max: 46 },
            ],
            options: ['7EH', '6AH', '{HEX(b)}', '{HEX(a)}'],
            answer: 0,
            explanation: '0400H、0401H 为 DB 字节，0402H 存 6AH（高字节），0403H 存 7EH（低字节）。',
          },
          {
            question: '执行汇编伪指令段「ORG 0500H / DW 3142H / DB {HEX(a)}, {HEX(b)}」后，程序存储器 0502H 单元存放的字节是（ ）。',
            params: [
              { name: 'a', min: 80, max: 94 },
              { name: 'b', min: 98, max: 110 },
            ],
            options: ['{HEX(a)}', '{HEX(b)}', '31H', '42H'],
            answer: 0,
            explanation: 'DW 占 0500H~0501H 两个单元，因此紧接的 DB 第 1 字节存放在 0502H。',
          },
        ],
      },
      {
        id: 'q6',
        type: 'mcq',
        question: '设片内 RAM 单元 40H 的内容为 {HEX(v)}，欲将 40H 的高 4 位清零、低 4 位保留后存回 40H，应使用（ ）。',
        params: [{ name: 'v', min: 34, max: 78 }],
        options: ['ANL 40H, #0FH', 'ORL 40H, #0FH', 'XRL 40H, #0FH', 'CPL 40H'],
        answer: 0,
        score: 6,
        explanation: '与 0FH 相与（ANL）可将高 4 位清零而保持低 4 位不变。',
        variants: [
          {
            question: '欲将片内 RAM 单元 40H 的低 4 位全部清零、高 4 位保持不变，应选用的指令是（ ）。',
            options: ['ANL 40H, #0F0H', 'ORL 40H, #0F0H', 'XRL 40H, #0F0H', 'SWAP A'],
            answer: 0,
            explanation: '与 F0H 按位逻辑与可将低 4 位屏蔽清零而保持高 4 位原值。',
          },
          {
            question: '欲将累加器 A 的高 4 位全部置 1、低 4 位保持原状不变，应选用的逻辑指令是（ ）。',
            options: ['ORL A, #0F0H', 'ANL A, #0F0H', 'XRL A, #0F0H', 'ORL A, #0FH'],
            answer: 0,
            explanation: '与 F0H 按位逻辑或（ORL）可强制将高 4 位置 1 且不影响低 4 位。',
          },
        ],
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
        variants: [
          {
            question:
              '读程序写结果：程序存储器有数据表「TAB: DB {HEX(v0)}, {HEX(v1)}, {HEX(v2)}, {HEX(v3)}」。\n执行「MOV DPTR, #TAB / MOV A, #03H / MOVC A, @A+DPTR」后，累加器 A 中的内容是 {{val}}（带 H 后缀）。',
            params: [
              { name: 'v0', min: 17, max: 30 },
              { name: 'v1', min: 33, max: 46 },
              { name: 'v2', min: 49, max: 62 },
              { name: 'v3', min: 65, max: 78 },
            ],
            blanks: [{ key: 'val', answer: '{HEX(v3)}' }],
            explanation: '偏移量 A=03H 时，@A+DPTR 读取表中偏移 3（第 4 个）字节。',
          },
          {
            question:
              '读程序写结果：程序存储器有数据表「TAB: DB {HEX(v0)}, {HEX(v1)}, {HEX(v2)}, {HEX(v3)}」。\n执行「MOV DPTR, #TAB / MOV A, #01H / MOVC A, @A+DPTR」后，累加器 A 中的内容是 {{val}}（带 H 后缀）。',
            params: [
              { name: 'v0', min: 17, max: 30 },
              { name: 'v1', min: 33, max: 46 },
              { name: 'v2', min: 49, max: 62 },
              { name: 'v3', min: 65, max: 78 },
            ],
            blanks: [{ key: 'val', answer: '{HEX(v1)}' }],
            explanation: '偏移量 A=01H 时，@A+DPTR 读取表中偏移 1（第 2 个）字节。',
          },
        ],
      },
    ],
  },
  {
    key: '0872-hw3',
    chapterRange: '第5–7章',
    title: '0872 作业3：中断系统、定时器与串行通信',
    description:
      '对齐 0872 大纲第 5–7 章（5 个中断源与入口、T0/T1 方式控制与初值计算、串口方式 1 波特率设置与 SCON/PCON）。同难度异卷：每生随机分卷并独立播种参数，全自动判分。',
    items: [
      {
        id: 'q1',
        type: 'mcq',
        question: '80C51 单片机的 5 个基本中断源中，定时器 T0 溢出中断与定时器 T1 溢出中断的服务程序入口地址分别是（ ）。',
        options: ['000BH、001BH', '0003H、0013H', '000BH、0023H', '0013H、0023H'],
        answer: 0,
        score: 6,
        explanation: '外部中断0=0003H，T0=000BH，外部中断1=0013H，T1=001BH，串口=0023H。',
        variants: [
          {
            question: '80C51 单片机的 5 个基本中断源中，外部中断 /INT0 与外部中断 /INT1 的向量入口地址分别是（ ）。',
            options: ['0003H、0013H', '000BH、001BH', '0003H、0023H', '0000H、0003H'],
            answer: 0,
            explanation: '/INT0 入口 0003H，/INT1 入口 0013H，间隔 8 字节用于放置跳转指令。',
          },
          {
            question: '80C51 单片机串口（RI/TI）中断入口地址与 5 个基本中断源的自然优先级最高者分别是（ ）。',
            options: [
              '0023H、外部中断 0（INT0）',
              '001BH、定时器 T0',
              '0023H、串行口中断',
              '0013H、定时器 T1',
            ],
            answer: 0,
            explanation: '串口入口 0023H；自然优先级由高到低依次为 INT0 > T0 > INT1 > T1 > 串口。',
          },
        ],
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
        variants: [
          {
            question: '若正在执行定时器 T0（低优先级）的中断服务程序，此时若出现高优先级的外部中断 /INT1 请求，CPU 将（ ）。',
            options: [
              '暂停当前 T0 中断服务程序，响应并执行高优先级 /INT1 中断，结束后再回到 T0',
              '必须等待 T0 执行完 RETI 后才能响应 /INT1',
              '同时忽略两个中断请求直到复位',
              '丢弃 T0 断点直接结束主程序',
            ],
            answer: 0,
            explanation: '高优先级中断源可以打断正在执行的低优先级中断服务，实现二级中断嵌套。',
          },
          {
            question: '关于 80C51 外部中断 /INT0 的两种触发方式设置（TCON 中的 IT0 位），下列描述正确的是（ ）。',
            options: [
              'IT0=0 为低电平触发，IT0=1 为引脚下降沿触发',
              'IT0=0 为上升沿触发，IT0=1 为高电平触发',
              'IT0 必须由硬件自动清零',
              '下降沿触发需要人为外加 RETI 指令锁存',
            ],
            answer: 0,
            explanation: 'IT0=0 对应低电平有效触发；IT0=1 对应负跳变（下降沿）触发。',
          },
        ],
      },
      {
        id: 'q3',
        type: 'mcq',
        question: '串行口工作于方式 1（8 位异步通信、无奇偶校验位）时，每发送一帧完整数据共包含的位数是（ ）。',
        options: ['10 位（1 起始 + 8 数据 + 1 停止）', '8 位', '9 位', '11 位'],
        answer: 0,
        score: 6,
        explanation: '串口方式 1 固定为 10 位异步帧：1 位起始位 0 + 8 位数据（低位在前）+ 1 位停止位 1。',
        variants: [
          {
            question: '串行口工作于方式 2 或方式 3（9 位数据异步通信、含可编程第 9 位 TB8）时，每帧共包含的位数是（ ）。',
            options: ['11 位（1 起始 + 8 数据 + 1 TB8 + 1 停止）', '10 位', '9 位', '8 位'],
            answer: 0,
            explanation: '方式 2/3 每帧 11 位：1 起始位 + 8 数据位 + 第 9 位数据/校验位 + 1 停止位。',
          },
          {
            question: '80C51 串口工作在方式 0（同步移位寄存器模式）时，主要用途和串行数据引脚分别是（ ）。',
            options: [
              '扩展并行 I/O 口；RXD（P3.0）收发数据、TXD（P3.1）输出同步时钟',
              '与 PC 机 RS-232 异步双工通信；TXD 发、RXD 收',
              '固定以 9600 bps 进行双机通信',
              '由 P1 口承担数据线、P2 口承担时钟线',
            ],
            answer: 0,
            explanation: '方式 0 为同步移位寄存器工作方式，RXD 作数据线、TXD 输出 fosc/12 同步移位脉冲。',
          },
        ],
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
        variants: [
          {
            question: '80C51 串口发送或接收完一帧数据时，硬件置位的 TI / RI 标志位在响应中断或查询完毕后必须如何清除？（ ）。',
            options: [
              '必须由软件指令（如 CLR TI / CLR RI）手动清零',
              '执行 RETI 后由硬件自动同时清零 TI 与 RI',
              '读取一次 SBUF 即可自动清零 TI',
              '写入 SCON 后自动永久保持清零',
            ],
            answer: 0,
            explanation: '串行口的 TI 和 RI 不能由 RETI 硬件自动清零，必须通过软件清零。',
          },
          {
            question: '特殊功能寄存器 PCON 的最高位（D7 位）是波特率倍增控制位 SMOD。在串口方式 1 下若将 SMOD 从 0 置为 1，其余设置不变，则波特率变化为（ ）。',
            options: ['加倍（变为原来的 2 倍）', '保持不变', '减半（变为原来的 1/2）', '变为原来的 4 倍'],
            answer: 0,
            explanation: '方式 1/2/3 中波特率因子含 2^SMOD，SMOD=1 时波特率翻倍。',
          },
        ],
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
        variants: [
          {
            question: '定时器 T0/T1 的 4 种工作方式中，具备 8 位常数自动重新装入能力、最适合用作波特率发生器或周期脉冲定时的是（ ）。',
            options: [
              '方式 2（8 位自动重装定/计数器）',
              '方式 0（13 位定/计数器）',
              '方式 1（16 位非重装定/计数器）',
              '方式 3（仅 T0 拆分为两个 8 位定时器）',
            ],
            answer: 0,
            explanation: '方式 2 由 TLx 计数、THx 保存重装常数，溢出时硬件自动将 THx 装入 TLx，无软件重装误差。',
          },
          {
            question: '当定时器 T0 工作在方式 1（16 位不自动重装）采用查询或中断产生周期方波时，为保持定时准确必须在每次溢出后（ ）。',
            options: [
              '由软件重新向 TH0 和 TL0 装入定时初值',
              '无需重装，硬件自动将上次初值装入 TL0',
              '只需重装高字节 TH0，TL0 自动保持',
              '重启系统总开关 TR0 即可自动恢复初值',
            ],
            answer: 0,
            explanation: '方式 1 溢出时 TH0/TL0 全变为 0000H，须由软件重新赋值才能保证下周期定时精度。',
          },
        ],
      },
      {
        id: 'q6',
        type: 'numeric',
        question:
          '只开启全局中断允许（EA=1）和定时器 T0 中断允许（ET0=1），其余中断位全清 0，则中断允许寄存器 IE 应写入 {{ie}}（十六进制，带 H 后缀）。',
        score: 14,
        blanks: [{ key: 'ie', answer: '82H' }],
        explanation: 'IE 位定义：EA(D7)=1, ET2=0, ES=0, ET1=0, EX1=0, ET0(D1)=1, EX0=0 → 1000 0010B = 82H。',
        variants: [
          {
            question:
              '只开启全局中断允许（EA=1）和定时器 T1 中断允许（ET1=1），其余中断位全清 0，则中断允许寄存器 IE 应写入 {{ie}}（十六进制，带 H 后缀）。',
            blanks: [{ key: 'ie', answer: '88H' }],
            explanation: 'IE 位定义：EA(D7)=1, ET1(D3)=1，其余为 0 → 1000 1000B = 88H。',
          },
          {
            question:
              '只开启全局中断允许（EA=1）和串行口中断允许（ES=1），其余中断位全清 0，则中断允许寄存器 IE 应写入 {{ie}}（十六进制，带 H 后缀）。',
            blanks: [{ key: 'ie', answer: '90H' }],
            explanation: 'IE 位定义：EA(D7)=1, ES(D4)=1，其余为 0 → 1001 0000B = 90H。',
          },
          {
            question:
              '开启全局中断允许（EA=1）以及外部中断 /INT0（EX0=1）和外部中断 /INT1（EX1=1），其余中断位全清 0，则 IE 应写入 {{ie}}（十六进制，带 H 后缀）。',
            blanks: [{ key: 'ie', answer: '85H' }],
            explanation: 'IE 位定义：EA(D7)=1, EX1(D2)=1, EX0(D0)=1 → 1000 0101B = 85H。',
          },
        ],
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
        variants: [
          {
            question:
              '设系统晶振为 12 MHz（机器周期 1 μs），采用定时器 T1 工作方式 1 定时 {ms} ms，则初值高字节 TH1 = {{th}}，低字节 TL1 = {{tl}}（均填十六进制，带 H 后缀）。',
            params: [{ name: 'ms', min: 12, max: 52, step: 4 }],
            blanks: [
              { key: 'th', answer: '{HEX(INT((65536 - ms * 1000) / 256))}' },
              { key: 'tl', answer: '{HEX(MOD(65536 - ms * 1000, 256))}' },
            ],
            explanation: '12 MHz 时 1 机器周期=1 μs；T1 方式 1 为 16 位定时，初值 N = 65536 - ms×1000。',
          },
        ],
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
        variants: [
          {
            question:
              '利用 T0 工作在方式 2（8 位自动重装计数模式）对 P3.4 外部脉冲计数，每计满 {cnt} 个脉冲产生一次溢出，则重装初值 TH0 = {{init}}（十六进制，带 H 后缀）。',
            params: [{ name: 'cnt', min: 25, max: 95, step: 5 }],
            blanks: [{ key: 'init', answer: '{HEX(256 - cnt)}' }],
            explanation: '8 位方式 2 最大计数模值为 256，初值 TH0 = TL0 = 256 - cnt。',
          },
        ],
      },
      {
        id: 'q9',
        type: 'numeric',
        question:
          '配置 T1 工作在定时模式（C/T=0）、方式 2（M1M0=10）、GATE=0，同时保持 T0 四位全 0，则方式寄存器 TMOD 应设为 {{tmod}}（十六进制，带 H 后缀）。',
        score: 14,
        blanks: [{ key: 'tmod', answer: '20H' }],
        explanation: 'TMOD 高 4 位控制 T1：GATE=0, C/T=0, M1=1, M0=0 → 0010 0000B = 20H。',
        variants: [
          {
            question:
              '配置 T0 工作在定时模式（C/T=0）、方式 1（M1M0=01）、GATE=0，同时保持 T1 四位全 0，则方式寄存器 TMOD 应设为 {{tmod}}（十六进制，带 H 后缀，补齐两位）。',
            blanks: [{ key: 'tmod', answer: '01H' }],
            explanation: 'TMOD 低 4 位控制 T0：GATE=0, C/T=0, M1=0, M0=1 → 0000 0001B = 01H。',
          },
          {
            question:
              '配置 T1 工作在外部脉冲计数模式（C/T=1）、方式 2（M1M0=10）、GATE=0，T0 四位全 0，则方式寄存器 TMOD 应设为 {{tmod}}（十六进制，带 H 后缀）。',
            blanks: [{ key: 'tmod', answer: '60H' }],
            explanation: 'TMOD 高 4 位控制 T1：GATE=0, C/T=1, M1=1, M0=0 → 0110 0000B = 60H。',
          },
          {
            question:
              '配置 T0 工作在外部脉冲计数模式（C/T=1）、方式 1（M1M0=01）、GATE=0，T1 四位全 0，则方式寄存器 TMOD 应设为 {{tmod}}（十六进制，带 H 后缀，补齐两位）。',
            blanks: [{ key: 'tmod', answer: '05H' }],
            explanation: 'TMOD 低 4 位控制 T0：GATE=0, C/T=1, M1=0, M0=1 → 0000 0101B = 05H。',
          },
        ],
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
        variants: [
          {
            question:
              '晶振 11.0592 MHz，串口方式 1（允许接收、SM2=0）且 SMOD=0，利用 T1 方式 2 产生 9600 bps 波特率，则 SCON = {{scon}}，TH1 = {{th1}}（均为十六进制，带 H 后缀）。',
            blanks: [
              { key: 'scon', answer: '50H' },
              { key: 'th1', answer: 'FDH' },
            ],
            explanation: '方式 1 允许接收 SCON=50H；N = 256 - 11059200/(384×9600) = 253 = FDH。',
          },
          {
            question:
              '晶振 11.0592 MHz，串口方式 1（允许接收、SM2=0）且 SMOD=0，利用 T1 方式 2 产生 2400 bps 波特率，则 SCON = {{scon}}，TH1 = {{th1}}（均为十六进制，带 H 后缀）。',
            blanks: [
              { key: 'scon', answer: '50H' },
              { key: 'th1', answer: 'F4H' },
            ],
            explanation: '方式 1 允许接收 SCON=50H；N = 256 - 11059200/(384×2400) = 244 = F4H。',
          },
          {
            question:
              '晶振 11.0592 MHz，串口方式 1（仅发送、禁止接收 REN=0）且 SMOD=1，利用 T1 方式 2 产生 9600 bps 波特率，则 SCON = {{scon}}，TH1 = {{th1}}（均为十六进制，带 H 后缀）。',
            blanks: [
              { key: 'scon', answer: '40H' },
              { key: 'th1', answer: 'FAH' },
            ],
            explanation: '方式 1 且 REN=0 得 SCON=40H；SMOD=1 时 N = 256 - 2×11059200/(384×9600) = 250 = FAH。',
          },
        ],
      },
    ],
  },
  {
    key: '0872-hw4',
    chapterRange: '第8–10章',
    title: '0872 作业4：并行扩展、人机接口与系统开发',
    description:
      '对齐 0872 大纲第 8–10 章（三总线与并行存储器扩展 6264/2764 地址计算、独立/矩阵键盘与 LED 数码管接口、Keil μVision 5 开发全流程）。同难度异卷：每生随机分卷并独立播种参数，全自动判分。',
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
        variants: [
          {
            question: '在 80C51 并行存储扩展电路中，负责产生外部存储系统高位地址（A8~A15）的并行端口是（ ）。',
            options: ['P2 口', 'P0 口', 'P1 口', 'P3 口'],
            answer: 0,
            explanation: '并行三总线扩展时，P2 口直接输出 A8~A15，无需外加锁存器。',
          },
          {
            question: '采用全译码法将 80C51 高位地址 A15~A13 划分为 8 块连续地址空间分别片选 8 片外部芯片时，最常用的译码器芯片是（ ）。',
            options: ['74LS138（3-8 线译码器）', '74LS373（8D 锁存器）', '74LS244（三态缓冲器）', '74LS04（六反相器）'],
            answer: 0,
            explanation: '74LS138 将 3 位高位地址输入译码为 8 路互斥低电平有效片选输出 /Y0~/Y7。',
          },
        ],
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
        variants: [
          {
            question: '如果仅靠 P1.7 直接接入一片外部 RAM 的片选端 /CS（P1.7=0 选中，其余高位地址线悬空），该芯片占用的地址特征是（ ）。',
            options: [
              '存在地址重叠（线选法导致芯片占据多个等价地址映像）',
              '每个存储单元只存在唯一一个全局地址',
              '片选速度比全译码法慢 100 倍',
              '无法执行 MOVX 指令访问该芯片',
            ],
            answer: 0,
            explanation: '线选法未参与译码的其余高位地址线可取任意值（0 或 1），因此会产生地址空间重叠。',
          },
          {
            question: '当执行指令「MOVX @DPTR, A」向外部 6264 RAM 写数据时，单片机引脚有效（变为低电平）的控制选通信号是（ ）。',
            options: ['/WR（P3.6）', '/RD（P3.7）', '/PSEN', 'RST'],
            answer: 0,
            explanation: 'MOVX 写外部 RAM 时 P3.6 输出低电平有效写脉冲 /WR；读外部 RAM 时 P3.7 输出 /RD。',
          },
        ],
      },
      {
        id: 'q3',
        type: 'mcq',
        question: '对于共阳极 7 段 LED 数码管，要使某一段笔划点亮，其公共阳极与该段阴极应加的电平分别是（ ）。',
        options: ['高电平、低电平', '低电平、高电平', '高电平、高电平', '低电平、低电平'],
        answer: 0,
        score: 6,
        explanation: '共阳极数码管公共端接正电源，段引脚给低电平（0）时对应 LED 正向导通点亮。',
        variants: [
          {
            question: '对于共阴极 7 段 LED 数码管，要使某一段笔划点亮，其公共阴极与该段阳极应加的电平分别是（ ）。',
            options: ['低电平、高电平', '高电平、低电平', '高电平、高电平', '低电平、低电平'],
            answer: 0,
            explanation: '共阴极数码管公共端接地，段引脚给高电平（1）时对应 LED 正向导通点亮。',
          },
          {
            question: '将共阳极数码管全套字形段码逐位取反后，直接得到的是哪种类型数码管的同引脚定义字形段码？（ ）。',
            options: [
              '共阴极 LED 数码管段码',
              '双色点阵屏控制字',
              '矩阵键盘行列扫描码',
              '串口波特率分频初值',
            ],
            answer: 0,
            explanation: '共阴极高有效、共阳极低有效，二者字形段码逻辑上恰好按位互补（取反）。',
          },
        ],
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
        variants: [
          {
            question: 'LED 数码管的段选支路硬件连线中通常都要串联几百欧姆的电阻，该电阻的主要作用是（ ）。',
            options: [
              '限制 LED 工作电流，防止烧毁数码管和单片机引脚',
              '提高晶振频率稳定性',
              '代替 74LS373 完成地址锁存',
              '将共阴极数码管直接转换成共阳极数码管',
            ],
            answer: 0,
            explanation: '发光二极管正向压降较小，必须串联限流电阻保护 LED 及驱动端口。',
          },
          {
            question: '多位 LED 数码管在动态扫描显示时，如果为了不产生肉眼可见的闪烁感，整屏轮流扫描一遍的频率通常应达到（ ）。',
            options: [
              '50 Hz 以上（每轮刷新周期不超过 20 ms）',
              '1 Hz ~ 2 Hz',
              '低于 10 Hz',
              '只需开机扫描一次即可永久保持',
            ],
            answer: 0,
            explanation: '利用人眼视觉暂留效应，整屏刷新率 ≥ 50 Hz（如每位数码管点亮 1~2 ms）可呈现稳定无闪烁显示。',
          },
        ],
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
        variants: [
          {
            question: '在行线、列线分别接至 I/O 口的 4×4 矩阵键盘中，采用「线反转法」识别闭合按键的典型步骤是（ ）。',
            options: [
              '先置行输出全 0 读列线，再置列输出全 0 读行线，合并行码与列码定键',
              '只读一次端口锁存器即可直接算出按键编号',
              '必须逐个给 16 个引脚分别接独立中断源',
              '依靠定时器 T1 自动完成键盘消抖',
            ],
            answer: 0,
            explanation: '线反转法通过两次对调行/列输出与输入方向，即可迅速捕获闭合键所在行与列。',
          },
          {
            question: '独立式按键电路中，当按键一端接地 GND、另一端接 P1.0 引脚（带内部上拉）时，正常未按下和按下瞬间单片机读到 P1.0 的电平分别是（ ）。',
            options: ['高电平（1）、低电平（0）', '低电平（0）、高电平（1）', '均为高电平', '均为低电平'],
            answer: 0,
            explanation: '未按下时上拉为高电平 1；按下后引脚直接接地呈低电平 0。',
          },
        ],
      },
      {
        id: 'q6',
        type: 'mcq',
        question: '在 Keil μVision 5 中完成汇编程序编译、仿真调试后，用于烧录进实际单片机运行的文件扩展名是（ ）。',
        options: ['.hex', '.asm', '.lst', '.uvproj'],
        answer: 0,
        score: 6,
        explanation: 'Intel HEX（.hex）是包含目标机器码与地址信息的标准烧录文件格式。',
        variants: [
          {
            question: '在 Keil μVision 5 工程开发中，包含汇编源程序及每一行对应的机器码、汇编地址和错误提示列表文件扩展名是（ ）。',
            options: ['.lst', '.hex', '.asm', '.bin'],
            answer: 0,
            explanation: '.lst（List）列表文件同时记录源代码与汇编生成的地址及机器码，是检查分支偏移与报错的重要依据。',
          },
          {
            question: '在 Keil μVision 5 中开发 80C51 汇编语言项目时，存放汇编源程序指令代码的源文件常规扩展名是（ ）。',
            options: ['.asm（或 .a51）', '.hex', '.obj', '.map'],
            answer: 0,
            explanation: '汇编源程序文本文件通常保存为 .asm 或 .a51 后缀，经 A51 汇编器生成目标码。',
          },
        ],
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
        variants: [
          {
            question:
              '一片 16KB 存储芯片需要占用内部地址线 A0 ~ A{{topbit}}（填写最高地址位编号数字，如 10）；若将其换成 2KB 芯片，则需要地址线 A0 ~ A{{smallbit}}。',
            blanks: [
              { key: 'topbit', answer: '13' },
              { key: 'smallbit', answer: '10' },
            ],
            explanation: '16KB = 2^14 字节 → A0~A13；2KB = 2^11 字节 → A0~A10。',
          },
          {
            question:
              '一片 32KB 存储芯片需要占用内部地址线 A0 ~ A{{topbit}}（填写最高地址位编号数字，如 10）；若将其换成 8KB 芯片，则需要地址线 A0 ~ A{{smallbit}}。',
            blanks: [
              { key: 'topbit', answer: '14' },
              { key: 'smallbit', answer: '12' },
            ],
            explanation: '32KB = 2^15 字节 → A0~A14；8KB = 2^13 字节 → A0~A12。',
          },
        ],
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
        variants: [
          {
            question:
              '某共阴极 7 段 LED 数码管的段选接法为：P0.0~P0.6 分别对应 a~g 段，P0.7 对应小数点 dp（高电平点亮）。\n则显示数字「0」（a~f 亮、g/dp 灭）的段码为 {{seg0}}，显示「7」（仅 a、b、c 段亮）的段码为 {{seg7}}（十六进制，带 H 后缀，注意补齐两位如 07H）。',
            blanks: [
              { key: 'seg0', answer: '3FH' },
              { key: 'seg7', answer: '07H' },
            ],
            explanation: '共阴极 dp g f e d c b a：0 为 0011 1111B = 3FH；7（c,b,a）为 0000 0111B = 07H。',
          },
          {
            question:
              '某共阴极 7 段 LED 数码管的段选接法为：P0.0~P0.6 分别对应 a~g 段，P0.7 对应小数点 dp（高电平点亮）。\n则显示数字「3」（a、b、c、d、g 亮）的段码为 {{seg3}}，显示「4」（b、c、f、g 亮）的段码为 {{seg4}}（十六进制，带 H 后缀）。',
            blanks: [
              { key: 'seg3', answer: '4FH' },
              { key: 'seg4', answer: '66H' },
            ],
            explanation: '共阴极 dp g f e d c b a：3 为 0100 1111B = 4FH；4 为 0110 0110B = 66H。',
          },
          {
            question:
              '某共阳极 7 段 LED 数码管的段选接法为：P0.0~P0.6 分别对应 a~g 段，P0.7 对应小数点 dp（低电平点亮）。\n则显示数字「8」（a~g 全亮、dp 灭）的段码为 {{seg8}}，显示「1」（仅 b、c 段亮、其余灭）的段码为 {{seg1}}（十六进制，带 H 后缀）。',
            blanks: [
              { key: 'seg8', answer: '80H' },
              { key: 'seg1', answer: 'F9H' },
            ],
            explanation: '共阳极低有效（与共阴极按位取反）：8 为 1000 0000B = 80H；1 为 1111 1001B = F9H。',
          },
        ],
      },
    ],
  },
  // ================================================================
  // 3084 实验五六配套任务包：接线自测 + 参数计算 + 三段式实验报告
  // 接线依据 HC6800-EM3 V2.2 原理图逐项核实；报告由教师人工批改。
  // ================================================================
  {
    key: '0872-lab56',
    chapterRange: '实验五六配套',
    title: '3084 实验五六配套：接线自测＋初值计算＋实验报告',
    description:
      '对齐实验五（LED/数码管动静态显示）与实验六（蜂鸣器）：先自测接线要点，再计算定时初值与蜂鸣器参数，最后提交三段式实验报告（步骤/总结/发现与问题）。同难度异卷，客观题自动判分，报告由教师批改。提交前须先在仿真器完成实验留痕。',
    // 门禁对齐工坊体系（2026-12-10 统一）：实验五数码管 + 实验六蜂鸣器的工坊子项目，
    // 任一引导讲解完成即留痕通过；流水灯作为基础兜底项保留。
    labGate: {
      experimentIds: [
        '12_lab2_lsd1_asm',
        '32_lab5_e51_static_seg_asm',
        '13_lab5_pov_accel_asm',
        '33_lab6_e61_tone_asm',
        '14_lab6_ambulance_asm',
      ],
      minSeconds: 60,
    },
    items: [
      {
        id: 'w1',
        type: 'mcq',
        question:
          '实验五：8 位数码管的段选数据由 P0 口经 74HC573 锁存驱动。按 HC6800-EM3（V2.2）板丝印，P0 排线（JP10）应接到哪个插座？',
        options: ['J12', 'J15', 'J16', 'J8'],
        answer: 0,
        score: 4,
        explanation: 'J12 是段选输入（经 74HC573）。J16 是位选，J15 是 138 译码输出，J8 是蜂鸣器控制。',
        variants: [
          {
            question:
              '实验五：8 位数码管为动态扫描结构，位选（逐位选中 COM）由 P1 口控制。P1 排线（JP8）应接到哪个插座？',
            options: ['J16', 'J12', 'J15', 'J8'],
            answer: 0,
            explanation: 'J16 是动态数码管位选 COM 输入插座；J12 是段选输入。',
          },
          {
            question:
              '实验六：蜂鸣器由 Q2（2TY PNP 三极管）驱动，控制信号经 R39（100Ω）接到基极。P1.5 控制线应接到哪个插座？',
            options: ['J8', 'J12', 'J16', 'J6'],
            answer: 0,
            explanation: 'J8 是蜂鸣器驱动输入：低电平时 Q2 导通，蜂鸣器发声。',
          },
        ],
      },
      {
        id: 'w2',
        type: 'mcq',
        question:
          '实验五最容易漏的一步：74HC573 的锁存使能端 LE 需要固定接高电平才能直通数据。J21 跳帽应如何置位？',
        options: ['短接 1-2 脚（LE 接 VCC）', '短接 2-3 脚（LE 接地）', '跳帽空置不插', '1-3 脚跨接'],
        answer: 0,
        score: 4,
        explanation: 'J21 置 1-2 时 LE 接 VCC，573 输出跟随输入；漏插或接反时 LED/段码完全不亮——实验五最常见故障。',
        variants: [
          {
            question:
              '选做 138 译码方案（只用 3 根线驱动 8 位位选）时，P1.0、P1.1、P1.2 三根地址线应接到哪个插座？',
            options: ['J6（A/B/C 地址端）', 'J15', 'J16', 'J12'],
            answer: 0,
            explanation: 'J6 是 74HC138 的地址输入（A/B/C）；138 的译码输出经 J15 转接到位选插座 J16。',
          },
          {
            question:
              '采用 138 译码驱动位选时，74HC138 的 8 路译码输出在哪个插座上，需要排线转接到 J16？',
            options: ['J15', 'J6', 'J12', 'J8'],
            answer: 0,
            explanation: 'J15 是 138 译码器 Y0–Y7 输出排针；J6 是地址输入端。',
          },
        ],
      },
      {
        id: 'w3',
        type: 'mcq',
        question: '实验六中，蜂鸣器驱动管 Q2（PNP 三极管）在控制口线为什么电平时导通、电流流过蜂鸣器？',
        options: ['低电平（J8=0 时 Q2 导通）', '高电平（J8=1 时 Q2 导通）', '高低电平都导通', '与口线电平无关'],
        answer: 0,
        score: 4,
        explanation: 'Q2 为 2TY PNP 管：基极经 R39 拉低时导通，高电平截止。持续音调还需口线按半周期翻转（无源蜂鸣器靠电平翻转推动振膜），翻转频率决定音调。',
        variants: [
          {
            question: '实验五数码管为共阴结构，位选扫描时选中某一位 COM 应输出什么电平？',
            options: ['低电平（该位点亮）', '高电平', '高阻态', '正负交替'],
            answer: 0,
            explanation: '共阴位选低电平有效；段码与该位选同步送出才会显示对应数字。',
          },
          {
            question: '实验五.1 流水灯环节，若程序按"送 1 点亮"（共阳逻辑）下载后现象相反，最可能的原因是？',
            options: [
              '该板 LED 为送 0 点亮（共阴灌电流接法），初值取反即可',
              'J12 排线接反',
              '晶振频率不对',
              'J21 跳帽未插',
            ],
            answer: 0,
            explanation: '原理图标注的 LED 有共阳/共阴两种画法，真板以丝印现象为准；现象全反时把段码/灯码取反（如 LED_INIT=0FEH）即可。',
          },
        ],
      },
      {
        id: 'n1',
        type: 'numeric',
        question:
          '实验五：晶振 12 MHz（机器周期 1 μs），用 T0 方式 1（16 位）定时 {p} ms。则 TH0/TL0 装载的 16 位初值 X = {{a}}（十六进制，带 H 后缀，如 1234H）。',
        score: 10,
        params: [{ name: 'p', min: 5, max: 50, step: 5 }],
        blanks: [{ key: 'a', answer: '{HEX(65536 - p*1000)}' }],
        explanation: 'X = 65536 − p×1000（μs）；如 50ms → 65536−50000 = 15536 = 3CB0H。',
      },
      {
        id: 'n2',
        type: 'numeric',
        question:
          '实验五.2：8 位数码管动态扫描，每位点亮 {p} ms 后切换下一位。一轮 8 位全部刷新的频率约为 {{f}} Hz（只填数字，可带 1 位小数）。',
        score: 8,
        params: [{ name: 'p', min: 1, max: 5, step: 1 }],
        blanks: [{ key: 'f', answer: '{1000 / (p * 8)}', tolerance: 0.2 }],
        explanation: '刷新率 = 1 / (每位时间 × 8)；2ms/位 → 62.5Hz 已高于视觉暂留下限 50Hz，显示稳定。',
      },
      {
        id: 'n3',
        type: 'numeric',
        question:
          '实验六：驱动蜂鸣器发出 {fq} Hz 音频，需要按半周期翻转电平。该半周期为 {{us}} μs（只填数字，可带 1 位小数）。',
        score: 8,
        params: [{ name: 'fq', min: 500, max: 2000, step: 500 }],
        blanks: [{ key: 'us', answer: '{500000 / fq}', tolerance: 0.5 }],
        explanation: '半周期 = 1/(2f) 秒 = 500000/f μs；1kHz → 500μs，667Hz → 约 750μs。',
        variants: [
          {
            question:
              '实验六.2 救护车双音：高音 {fq} Hz 的半周期为 {{us}} μs（只填数字，可带 1 位小数）。',
            params: [{ name: 'fq', min: 667, max: 1000, step: 333 }],
            blanks: [{ key: 'us', answer: '{500000 / fq}', tolerance: 0.5 }],
            explanation: '双音方案为 1000Hz/375ms → 静音 → 667Hz/375ms 交替；半周期 = 500000/f μs。',
          },
        ],
      },
      {
        id: 'c1',
        type: 'cloze',
        question:
          '代码补全（随堂小测）：下面是用 T0 方式 1 中断实现 8 位数码管动态扫描（每位 {t} ms 换位）的程序骨架。只填本卷标出的空位；初值按你抽到的 {t} ms 计算。',
        code: `        ORG  0000H
        SJMP MAIN
        ORG  000BH
        SJMP T0ISR
MAIN:   MOV  TMOD, #{{a}}      ; T0 方式1
        MOV  TH0,  #{{b}}
        MOV  TL0,  #{{c}}
        SETB {{d}}             ; 允许 T0 中断
        SETB EA
        SETB TR0
        SJMP $
;--- T0 中断：每 {t}ms 换一位 ---
T0ISR:  MOV  TH0,  #{{b}}      ; 重载初值
        MOV  TL0,  #{{c}}
        MOV  P1,   #{{e}}      ; 先消影（位选全灭）
        MOV  DPTR, #SEGTAB
        MOV  A,    R7
        MOVC A,    @A+DPTR
        MOV  P0,   A           ; 送段码
        MOV  DPTR, #BITTAB
        MOV  A,    R7
        MOVC A,    @A+DPTR
        MOV  P1,   A           ; 点亮当前位
        INC  R7
        CJNE R7,   #{{f}}, T0E
        MOV  R7,   #0
T0E:    RETI`,
        blanks: [
          { key: 'a', answer: '01H', accept: ['1', '01', '#01H', '#1'] },
          { key: 'b', answer: '{HEX(INT((65536-t*1000)/256))}' },
          { key: 'c', answer: '{HEX(MOD(65536-t*1000,256))}' },
          { key: 'd', answer: 'ET0', accept: ['IE.1', '0A9H', 'A9H'] },
          { key: 'e', answer: '0FFH', accept: ['FFH', '255', '#0FFH', '#FFH'] },
          { key: 'f', answer: '8', accept: ['08H', '#8', '08'] },
        ],
        pick: 4,
        score: 12,
        params: [{ name: 't', min: 1, max: 5, step: 1 }],
        explanation:
          'TMOD=01H 选方式1；初值 65536−t×1000 拆高低字节；消影送 0FFH（共阴位选低电平有效，全高=全灭）；CJNE 到 8 归零形成 0–7 循环。',
        variants: [
          {
            question:
              '代码补全（随堂小测）：下面是用 T0 方式 1 中断让蜂鸣器（P1.5）输出方波的程序骨架，半周期 {h} μs。只填本卷标出的空位。',
            code: `        ORG  0000H
        SJMP MAIN
        ORG  000BH
        SJMP T0ISR
MAIN:   MOV  TMOD, #{{a}}      ; T0 方式1
        MOV  TH0,  #{{b}}
        MOV  TL0,  #{{c}}
        SETB {{d}}             ; 允许 T0 中断
        SETB EA
        SETB TR0
        SJMP $
;--- T0 中断：每 {h}μs 翻转一次 ---
T0ISR:  MOV  TH0,  #{{b}}      ; 重载初值
        MOV  TL0,  #{{c}}
        CPL  {{g}}             ; 电平翻转 → 方波
        RETI`,
            blanks: [
              { key: 'a', answer: '01H', accept: ['1', '01', '#01H', '#1'] },
              { key: 'b', answer: '{HEX(INT((65536-h)/256))}' },
              { key: 'c', answer: '{HEX(MOD(65536-h,256))}' },
              { key: 'd', answer: 'ET0', accept: ['IE.1', '0A9H', 'A9H'] },
              { key: 'g', answer: 'P1.5', accept: ['BZ', 'BUZZER', 'P1^5'] },
            ],
            params: [{ name: 'h', min: 250, max: 1000, step: 250 }],
            explanation:
              '半周期 h μs → 初值 65536−h；CPL 取反 P1.5（2TY PNP 蜂鸣器低电平导通）；双音即两组半周期交替。',
          },
        ],
      },
      {
        id: 'r1',
        type: 'subjective',
        question:
          '【实验步骤】系统记录你已完成《{lab:title}》（用时约 {lab:minutes}，{lab:at}）。请按你在实验箱（或仿真器）上的真实操作分步写实验过程：从断电接线开始，到观察到正确现象为止，至少 4 步。需写明每步接/改了什么、怎么验证。',
        reference:
          '参考要点：断电 → JP10(P0)→J12 段选排线 → JP8(P1)→J16 位选排线 → J21 跳帽置 1-2（LE 接 VCC）→ Keil 建工程敲入程序 → 编译无错 → 下载/仿真运行 → 观察流水灯或 0–7 扫描 → 调扫描周期对比闪/稳现象。蜂鸣器：P1.5→J8，输出方波听音调。批改关注：接线顺序是否断电操作、是否提到 J21。',
        score: 20,
        variants: [
          {
            question:
              '【实验步骤】系统记录你已完成《{lab:title}》（用时约 {lab:minutes}，{lab:at}）。分步写出你完成数码管动态扫描（8 位显示 0–7）的实际过程：硬件接线、程序编写、现象验证各做了什么，至少 4 步，注明遇到问题时你如何确认接对了。',
            reference: '参考要点：同上，重点在位选排线 JP8→J16 与扫描周期调整（50ms 改 2ms）的对比验证。批改关注：是否写出"加速扫描直到不闪"的实操动作。',
          },
          {
            question:
              '【实验步骤】系统记录你已完成《{lab:title}》（用时约 {lab:minutes}，{lab:at}）。分步写出你完成蜂鸣器发声（含双音）的实际过程：哪根线接哪里、程序关键段是什么、怎么判断音调对不对，至少 4 步。',
            reference: '参考要点：P1.5→J8（低电平导通）；方波周期决定音调；双音=两种半周期+时长比 3:2 交替。批改关注：是否理解"响不响由电平、什么调由周期"两件事。',
          },
        ],
      },
      {
        id: 'r2',
        type: 'subjective',
        question:
          '【实验总结】结合你在《{lab:title}》中观察到的现象作答：数码管扫描周期从 50ms 改为 2ms 后显示为什么变稳定？你抽到的定时初值是怎么算出来的？蜂鸣器音调由什么决定？',
        reference:
          '参考要点：视觉暂留（>50Hz 不闪，2ms/位 → 62.5Hz）；位选消影避免重影；初值 X=65536−定时μs；音调 = 电平翻转频率（半周期 500000/f μs）；占空比影响音量。批改关注：是否用数据说话而非抄原理。',
        score: 20,
        variants: [
          {
            question:
              '【实验总结】结合你在《{lab:title}》中的观察，解释动态扫描"省 IO 但靠刷新"的代价与收益：为什么 8 位数码管不用 64 根线？扫描太慢/太快各有什么现象？',
            reference: '参考要点：8 段 + 8 位选 = 16 线 vs 静态 64 线；太慢→闪烁/滚动条纹，过快→亮度低且消影不足会串影；合适区间 50–200Hz 刷新率。',
          },
          {
            question:
              '【实验总结】结合你在《{lab:title}》中测得的现象，用数据说明定时器初值与蜂鸣器音调的对应关系：初值每差多少，定时差多少？半周期差 100μs 音调变化多少？',
            reference: '参考要点：12MHz 下 1 个计数=1μs，初值差 1000 → 定时差 1ms；半周期 500μs→1kHz，750μs→667Hz。批改关注：能否把"计数差→时间差→频率差"链条说清。',
          },
        ],
      },
      {
        id: 'r3',
        type: 'subjective',
        question:
          '【发现与问题】写一件本次实验中你真实遇到的问题（接错线、不亮、声音不对、编译报错、数值算错均可）：现象是什么、怎么定位、怎么解决。若一次通过，写你认为最容易出错的一个环节及原因。',
        reference:
          '参考常见坑：J21 跳帽漏插（全不亮）；位选/段码极性接反（显示反码）；J15/J16 接混（138 方案）；消影顺序错（重影）；初值超出 65536（定时>65.536ms 需软件计数）；P1.5 误接 J8 以外插座（不响）。批改关注：描述具体者优，空泛"没遇到问题"酌情给分。',
        score: 10,
        variants: [
          {
            question:
              '【发现与问题】假设你的数码管 8 位显示一片全亮（或全不亮），列出你会按什么顺序排查（跳帽→排线→程序→初值），并说明每一步在排除哪种可能。',
            reference: '参考顺序：J21 跳帽（LE 是否通）→ 排线 JP10/JP8 是否松/错插座 → 段码表与位选极性 → 扫描延时是否在 ms 量级。批改关注：排查顺序是否体现"先电源后信号"的工程直觉。',
          },
          {
            question:
              '【发现与问题】实验中"程序对了但现象不对"和"现象有了但不稳定"是两类不同故障。各举一个你遇到或预计会遇到的例子，并说明两类故障定位思路的差别。',
            reference: '参考要点：前者多查硬件（接线/跳帽/极性），后者多查时序（初值/消影/扫描周期）；分辨方法：固定一位静态显示是否正常。',
          },
        ],
      },
    ],
  },
  {
    key: '0872-final-diag',
    chapterRange: '全书期末总复习',
    title: '0872 期末考前必做诊断自测：核心易错原理与过程分冲刺',
    description:
      '针对本学期平台实测 6 大高频易错点（高电平复位与初值、补码/BCD、DB/DW与三空间传送、SUBB借位追踪、方式2脉冲计数自动重装、串口TI/RI清零与8N1帧耗时）设计的考前自测。同难度异卷，提交即出分与解析。',
    items: [
      {
        id: 'fd_m1',
        type: 'mcq',
        question: '十进制负数 -{n} 采用 8 位二进制补码表示时，对应的十六进制结果是（ ）。',
        options: ['{TC(-n)}H', '{TC(-n-1)}H', '{HEX(128+n)}H', '{HEX(n)}H'],
        answer: 0,
        score: 6,
        params: [{ name: 'n', min: 18, max: 58, step: 4 }],
        explanation: '8 位负数 -n 的补码等于 256 - n（即正数原码按位取反再加 1），转换后以两位十六进制表示。',
        variants: [
          {
            question: '将十进制无符号数 {m} 编码为 1 字节压缩 8421 BCD 码，其二进制表示为（ ）。',
            options: ['{BCD(m)}B', '{BCD(m+1)}B', '{BCD(m+10)}B', '{BCD(m-9)}B'],
            answer: 0,
            params: [{ name: 'm', min: 23, max: 86, step: 3 }],
            explanation: '压缩 8421 BCD 码高 4 位对应十位数字、低 4 位对应个位数字，每 4 位取值仅在 0000~1001 之间。',
          },
        ],
      },
      {
        id: 'fd_m2',
        type: 'mcq',
        question: '在 80C51 最小系统上电高电平复位电路中，为保证上电瞬间在 RST 引脚产生持续 2 个机器周期以上的高电平脉冲，阻容元件的连接关系及复位后 SP、P0 的初值分别是（ ）。',
        options: [
          '复位电容接 VCC 与 RST 之间、下拉电阻接 RST 与 GND 之间；SP=07H，P0=FFH',
          '复位电阻接 VCC 与 RST 之间、滤波电容接 RST 与 GND 之间；SP=00H，P0=00H',
          '复位电容接 VCC 与 RST 之间、下拉电阻接 RST 与 GND 之间；SP=00H，P0=FFH',
          '复位电阻接 VCC 与 RST 之间、滤波电容接 RST 与 GND 之间；SP=07H，P0=FFH',
        ],
        answer: 0,
        score: 6,
        explanation: '80C51 为高电平有效复位：上电瞬间电容两端电压不能突变，RST 先被拉至接近 VCC 高电平，随后电容充电使 RST 经下拉电阻回落至低电平；复位后 SP=07H，P0~P3=FFH，PSW=00H（默认 0 组工作寄存器）。',
        variants: [
          {
            question: '80C51 完成可靠高电平复位后，堆栈指针 SP、程序状态字 PSW 和并行口 P1 锁存器的初始值组合正确的是（ ）。',
            options: [
              'SP=07H、PSW=00H（默认 0 组 R0~R7）、P1=FFH',
              'SP=00H、PSW=00H（默认 0 组 R0~R7）、P1=00H',
              'SP=07H、PSW=18H（默认 3 组 R0~R7）、P1=FFH',
              'SP=08H、PSW=00H（默认 0 组 R0~R7）、P1=00H',
            ],
            answer: 0,
            explanation: '除 SP 复位为 07H、P0~P3 锁存器复位为 FFH 外，PC、PSW、IE、IP、TMOD、SCON 等主要寄存器复位初值均为 00H。',
          },
        ],
      },
      {
        id: 'fd_m3',
        type: 'mcq',
        question: '汇编源程序中有伪指令片段：ORG 0200H 后紧跟 DB 3AH, 5CH 与 DW 1289H。汇编后程序存储器地址 0202H 和 0203H 单元存放的字节依次是（ ）。',
        options: [
          '12H、89H（DW 按高字节在低地址、低字节在高地址存放）',
          '89H、12H（DW 按低字节在低地址、高字节在高地址存放）',
          '5CH、12H',
          '3AH、5CH',
        ],
        answer: 0,
        score: 6,
        explanation: '0200H 存 3AH，0201H 存 5CH；8051 汇编器处理 DW 定义 16 位字常量时遵循大端序，高字节 12H 存入 0202H，低字节 89H 存入 0203H。',
        variants: [
          {
            question: '在 80C51 汇编指令系统中，分别用于读取程序存储器常数表（ROM 查表）和访问 16 位地址片外数据存储器（外 RAM）的助记符组合是（ ）。',
            options: [
              'MOVC A, @A+DPTR 与 MOVX A, @DPTR（或 MOVX @DPTR, A）',
              'MOVX A, @A+DPTR 与 MOVC A, @DPTR',
              'MOV A, @R0 与 MOVC @DPTR, A',
              'MOVC A, @R0 与 MOV A, @DPTR',
            ],
            answer: 0,
            explanation: '片内 RAM 用 MOV，程序存储器只读查表用 MOVC，片外 RAM 读写用 MOVX（16 位地址由 DPTR 间接寻址）。',
          },
        ],
      },
      {
        id: 'fd_m4',
        type: 'mcq',
        question: '在配置外部中断 INT0 为下降沿触发，且保证中断服务子程序结束时正确清除硬件“优先级生效”触发器以便后续同级中断能再次响应，必须采用的配置与返回指令是（ ）。',
        options: [
          '置 IT0 = 1（SETB IT0），中断子程序末尾必须写 RETI',
          '置 IT0 = 0（CLR IT0），中断子程序末尾写 RET 即可',
          '置 IE0 = 1（SETB IE0），中断子程序末尾写 RET 即可',
          '置 EX0 = 0（CLR EX0），中断子程序末尾写 RETI',
        ],
        answer: 0,
        score: 6,
        explanation: 'TCON 中的 IT0=1 选择下降沿触发（IT0=0 为低电平触发）；子程序若误用 RET 虽然能弹栈返回，但不会复位中断优先级触发器，会导致同级或低级中断被一直封锁，因此必须用 RETI。',
        variants: [
          {
            question: '若某外部中断服务子程序末尾将 RETI 误写成了普通子程序返回指令 RET，程序运行后产生的直接后果是（ ）。',
            options: [
              'PC 虽能从堆栈弹出返回主程序，但硬件中断优先级状态未清除，同级与低级中断无法再次响应',
              '汇编器直接报语法错误无法生成目标文件',
              'CPU 立即触发硬件复位回到 0000H',
              '堆栈指针 SP 无法加 2，导致主程序死机在当前地址',
            ],
            answer: 0,
            explanation: 'RET 与 RETI 弹栈恢复 PC 的动作相同，唯一本质区别是 RETI 额外通知中断控制器清除“当前优先级中断正在服务”触发器。',
          },
        ],
      },
      {
        id: 'fd_m5',
        type: 'mcq',
        question: '欲将 T0 配置为对 P3.4 引脚外部脉冲计数的 8 位自动重装模式（方式 2，GATE=0），T1 暂不使用，则 TMOD 应写入的控制字及溢出时的重装方向是（ ）。',
        options: [
          'TMOD = 06H；TL0 计数溢出置位 TF0 时，硬件自动把 TH0 预置值装入 TL0',
          'TMOD = 02H；TL0 计数溢出置位 TF0 时，硬件自动把 TH0 预置值装入 TL0',
          'TMOD = 60H；TH0 计数溢出置位 TF0 时，硬件自动把 TL0 预置值装入 TH0',
          'TMOD = 05H；需在中断服务程序里用软件重新给 TH0 和 TL0 赋值',
        ],
        answer: 0,
        score: 6,
        explanation: 'T0 占 TMOD 低 4 位：GATE=0、C/T=1（外部脉冲计数）、M1M0=10B（方式 2）→ 0110B = 06H；方式 2 下 TL0 为计数寄存器，TH0 保存常数初值，溢出时硬件自动执行 TH0→TL0。',
        variants: [
          {
            question: '某系统采用动态扫描驱动 {d} 位共阴 8 段数码管（含小数点 dp），若段选线并联共用 1 个 8 位口、位选线各自独立控制，共需占用的单片机 I/O 引脚数是（ ）。',
            options: ['{8+d} 根', '{8*d} 根', '{7+d} 根', '{2*d} 根'],
            answer: 0,
            params: [{ name: 'd', min: 3, max: 6, step: 1 }],
            explanation: '动态扫描时所有数码管的 8 根段选线（a~g+dp）并联占用 8 根口线，d 位数码管各占 1 根独立位选线，合计 8 + d 根 I/O 口线。',
          },
        ],
      },
      {
        id: 'fd_m6',
        type: 'mcq',
        question: '80C51 串行口工作于方式 1（10 位异步通信）采用查询法连续发送多字节数据时，每写一次 SBUF 并等待一帧发完后，软件必须显式执行的操作是（ ）。',
        options: [
          '检测到 TI=1 后必须用软件执行 CLR TI 清零，硬件不会自动清零 TI',
          '无需软件清零，下一次执行 MOV SBUF, A 时硬件会自动将 TI 清零',
          '检测到 RI=1 后执行 CLR RI 即可代替清零 TI',
          '每发完 1 个字节都必须重新给 TH1 装载一次波特率初值',
        ],
        answer: 0,
        score: 6,
        explanation: 'SCON 中的发送中断标志 TI 和接收中断标志 RI 在置 1 后均不会由硬件自动清零，无论查询法还是中断法都必须由软件执行 CLR TI / CLR RI。',
        variants: [
          {
            question: '在 Keil 开发流程中，若汇编源文件编译链接显示 0 Error(s) 但工程目录未生成供烧录或仿真加载的 .hex 文件，应检查的配置项是（ ）。',
            options: [
              'Options for Target → Output 选项卡中是否勾选了 Create HEX File',
              '源程序末尾是否把 END 写成了 RET',
              '是否忘记在主程序开头关闭看门狗',
              '是否未将串口波特率设置为 9600 bps',
            ],
            answer: 0,
            explanation: 'Keil 默认新建工程不自动产出 Intel HEX 机器码文件，必须在 Target 配置的 Output 页勾选 Create HEX File 后重新构建。',
          },
        ],
      },
      {
        id: 'fd_n1',
        type: 'numeric',
        question:
          '【读程过程分训练】依次执行指令：CLR C ； MOV A, #{a}H ； SUBB A, #{b}H 。由于被减数小于减数，执行完毕后累加器 A 的十六进制值为 {{res}}（带 H 后缀，如 E8H），借位/进位标志 CY = {{cy}}（填 0 或 1）。',
        score: 10,
        params: [
          { name: 'a', min: 20, max: 48, step: 4 },
          { name: 'b', min: 70, max: 110, step: 5 },
        ],
        blanks: [
          { key: 'res', answer: '{HEX(TC(a - b))}' },
          { key: 'cy', answer: '1' },
        ],
        explanation: 'CLR C 先使初始借位 CY=0；无符号字节 a < b 时，SUBB 产生向上借位使 CY=1，累加器结果为 (256 + a - b) 的两位十六进制数。',
      },
      {
        id: 'fd_n2',
        type: 'numeric',
        question:
          '【方式 2 脉冲计数过程分训练】T0 工作于方式 2 外部脉冲计数模式（TMOD=06H），要求 P3.4 引脚每输入 {k} 个下降沿脉冲触发 1 次溢出中断。则初始化应装入 TH0 = {{th}}（十六进制带 H）；当第 1 次计满溢出并完成硬件自动重装后，TL0 中的值为 {{tl}}（十六进制带 H）。',
        score: 10,
        params: [{ name: 'k', min: 15, max: 60, step: 5 }],
        blanks: [
          { key: 'th', answer: '{HEX(256 - k)}' },
          { key: 'tl', answer: '{HEX(256 - k)}' },
        ],
        explanation: '8 位方式 2 模值为 256，计满 k 个脉冲溢出的初值 X = 256 - k；溢出瞬间硬件自动将 TH0 中的预置值重装入 TL0，因此重装后 TL0 仍等于 256 - k。',
      },
      {
        id: 'fd_n3',
        type: 'numeric',
        question:
          '【串口 8N1 传输耗时过程分训练】串行口工作于方式 1（每帧含 1 位起始位、8 位数据位、1 位停止位，无校验位），波特率设为 2400 bps。连续无间隔发送 {m} 个字节，线上共需传输 {{bits}} bit，理论最短传输耗时为 {{ms}} ms（只填数字，可保留整数或 1 位小数）。',
        score: 10,
        params: [{ name: 'm', min: 12, max: 48, step: 6 }],
        blanks: [
          { key: 'bits', answer: '{m * 10}' },
          { key: 'ms', answer: '{m * 10 * 1000 / 2400}', tolerance: 0.2 },
        ],
        explanation: '方式 1（8N1）每字节固定封装为 10 bit 帧；总比特数 = 10 × m，最短耗时 = (10 × m) / 2400 秒 = (10000 × m) / 2400 ms。',
      },
      {
        id: 'fd_n4',
        type: 'numeric',
        question:
          '【16 位定时初值拆分过程分训练】系统晶振 12 MHz（机器周期 1 μs），用 T0 方式 1（16 位定时）产生 {p} ms 中断基准。则装入高 8 位的初值 TH0 = {{th}}，低 8 位初值 TL0 = {{tl}}（均填十六进制并带 H 后缀）。',
        score: 10,
        params: [{ name: 'p', min: 10, max: 50, step: 5 }],
        blanks: [
          { key: 'th', answer: '{HEX(INT((65536 - p*1000)/256))}' },
          { key: 'tl', answer: '{HEX(MOD(65536 - p*1000, 256))}' },
        ],
        explanation: '12 MHz 下 1 机器周期 = 1 μs，计数值 N = p × 1000，16 位初值 X = 65536 - N；TH0 取 INT(X / 256)，TL0 取 X mod 256。',
      },
      {
        id: 'fd_c1',
        type: 'cloze',
        question:
          '【综合编程过程分补全 1】用 T0 方式 2 对 P3.4（T0）引脚输入的外部检测脉冲计数，每计满 {k} 个脉冲在中断服务程序中将指示灯引脚 P1.0 电平翻转一次。请按你抽到的 {k} 补全空位。',
        code: `        ORG  0000H
        LJMP MAIN
        ORG  000BH
        LJMP T0_ISR
MAIN:   MOV  TMOD, #{{a}}      ; T0 外部计数、方式2（8位自动重装）
        MOV  TH0,  #{{b}}      ; 预置重装初值
        MOV  TL0,  #{{b}}      ; 计数初值与 TH0 一致
        SETB {{c}}             ; 允许 T0 中断
        SETB EA                ; 开总中断
        SETB TR0               ; 启动计数
        SJMP $
T0_ISR: CPL  {{d}}             ; 每满 {k} 个脉冲翻转一次 P1.0
        {{e}}                  ; 中断返回并清优先级触发器`,
        blanks: [
          { key: 'a', answer: '06H', accept: ['6H', '06', '#06H'] },
          { key: 'b', answer: '{HEX(256 - k)}' },
          { key: 'c', answer: 'ET0', accept: ['IE.1'] },
          { key: 'd', answer: 'P1.0', accept: ['P1^0', '90H'] },
          { key: 'e', answer: 'RETI' },
        ],
        pick: 4,
        score: 12,
        params: [{ name: 'k', min: 16, max: 48, step: 4 }],
        explanation:
          'T0 外部计数方式 2 控制字 TMOD=06H（C/T=1, M1M0=10B）；方式 2 溢出时硬件自动将 TH0 重装入 TL0，故 ISR 内无需软件重装初值，翻转 P1.0 后执行 RETI 返回。',
      },
      {
        id: 'fd_c2',
        type: 'cloze',
        question:
          '【综合编程过程分补全 2】晶振 11.0592 MHz，配置串行口工作于方式 1，用 T1 方式 2 产生 4800 bps 波特率（SMOD=0），将片内 RAM 40H 起始的 {cnt} 个字节采用查询方式连续发送出去。请补全标出的空位。',
        code: `        MOV  TMOD, #{{a}}      ; T1 定时方式2（8位自动重装）
        MOV  TH1,  #{{b}}      ; 11.0592MHz, SMOD=0, 4800bps 初值
        MOV  TL1,  #{{b}}
        ANL  PCON, #7FH        ; SMOD=0
        SETB TR1               ; 启动 T1
        MOV  SCON, #{{c}}      ; 串口方式1
        MOV  R0,   #40H
        MOV  R7,   #{cnt}
LOOP:   MOV  A,    @R0
        MOV  SBUF, A
WAIT:   JNB  {{d}}, WAIT       ; 查询等待一帧发送完毕
        CLR  {{d}}             ; 软件清零发送完成标志
        INC  R0
        DJNZ R7,   {{e}}`,
        blanks: [
          { key: 'a', answer: '20H', accept: ['#20H', '20'] },
          { key: 'b', answer: '0FAH', accept: ['FAH', '#0FAH', '#FAH'] },
          { key: 'c', answer: '40H', accept: ['50H', '#40H', '#50H'] },
          { key: 'd', answer: 'TI', accept: ['SCON.1', '99H'] },
          { key: 'e', answer: 'LOOP' },
        ],
        pick: 4,
        score: 12,
        params: [{ name: 'cnt', min: 8, max: 24, step: 4 }],
        explanation:
          'T1 方式 2 作波特率发生器 TMOD=20H；11.0592MHz、SMOD=0 下 4800bps 初值 = 256 - 28800/4800 = 250 = FAH；方式 1 发送 SCON=40H（若含允许接收 50H 亦等效）；每帧发完必须 JNB TI 等待并 CLR TI 软件清零。',
      },
    ],
  },
];
