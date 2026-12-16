'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronRight,
  CircuitBoard,
  Cpu,
  Flag,
  GraduationCap,
  Keyboard,
  Lightbulb,
  ListChecks,
  PenLine,
  RefreshCw,
  Sparkles,
  Star,
  Target,
  Timer,
  XCircle,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import type { CourseCode } from '@/lib/course-scope';
import {
  CLASS_EMPHASIS,
  EXAM_PRIORITY_ORDER,
  EXAM_SKELETON_BY_COURSE,
  EXAM_WEIGHTS,
  SHOW_CLASS_EMPHASIS,
} from '@/lib/exam-scope';
import {
  ADC_LSB_V,
  ADC_SCAN_PROGRAM,
  ADC_VREF,
  DAC_TRIANGLE_PROGRAM,
  DRAWING_CHECKLISTS,
  QUESTION_TYPE_STRATEGIES,
  QUESTION_TYPE_STRATEGIES_0872,
  SEGMENT_HEX,
  SEG_KEY_COUNT_PROGRAM,
  adcCode,
  adcVoltage,
  cd4051Locate,
  dacCode,
  dacFullScale,
  dacVoltage,
  planPulseCounter,
  planPwm,
  planSerialBaud,
  planSerialFrameTime,
  planSquareWave,
  planStepperCodes,
  planStepperTiming,
  segmentCode,
  segmentSelfTest,
  segmentTable,
  stepAngle,
  type Cd4051Channels,
  type SegmentChallenge,
  type SegmentPolarity,
  type SerialBaudInput,
  type SquareWaveInput,
  type StepperDriveMode,
} from '@/lib/final-prep-drills';

// ────────────────────────────────────────────────────────────
// 期末串讲内容（E 节）：考纲事实 + 口诀，顺序 1~2 → 3 → 4 → 5-6 → 7 → 8 → 9
// ────────────────────────────────────────────────────────────

type RecapLink = { label: string; href: string };
type ChapterRecap = {
  id: string;
  chapterLabel: string;
  /** EXAM_WEIGHTS 行的 key，用于按当前班级合计分值区间 */
  weightKeys: readonly string[];
  stars: 1 | 2 | 3;
  objective: string;
  examTypes: string;
  /** 仅特定课程班展示（如第10章电机控制仅 3084 班展示） */
  onlyCourse?: CourseCode;
  points: readonly string[];
  links: readonly RecapLink[];
};

/** 按当前班级把若干权重行合计成「约 X~Y 分」标签。 */
function recapExamLabel(stars: number): string {
  return '★'.repeat(stars);
}

const CHAPTER_RECAPS: readonly ChapterRecap[] = [
  {
    id: 'recap-1-2',
    chapterLabel: '第1~2章 · 数制与结构',
    weightKeys: ['ch1', 'ch2'],
    stars: 1,
    objective: 'CO1',
    examTypes: '单选为主，穿插在综合题里',
    points: [
      '第1章：单片机 = CPU+存储器+I/O 集成在一片的定义（区别于 MPU）；二进制↔十进制↔十六进制互转；8 位负数补码 = 256−|x|；两位十进制压缩 8421 BCD 码（十位在高 4 位、个位在低 4 位）；ASCII \'0\'=30H、\'A\'=41H、\'a\'=61H；Keil 编译成功后生成烧录用 .hex 须在输出选项勾选「生成 HEX 文件（Create HEX File）」。',
      '第2章：哈佛结构（程序存储器与数据存储器分开独立编址）；复位后 PC=0000H、SP=07H、P0~P3=FFH、PSW 等多为 00H；时钟电路中 XTAL1 为片内振荡放大器输入、XTAL2 为输出，外接晶振并各经 20~30pF 微调电容接地；RST/RESET 高电平有效（振荡稳定后维持 ≥2 个机器周期可靠复位），上电瞬间电容电压不突变使 RST 先高后低，按键复位串联小阻值电阻用于限制电容瞬间放电电流、保护按键触点。',
      '存储器组织必背：片内 RAM 中 00H–1FH 为工作寄存器区（4 组由 RS1RS0 选组）、20H–2FH 为位寻址区（128 位）、30H–7FH 为用户数据缓冲区（仅字节寻址）、80H–FFH 为 SFR（地址能被 8 整除才可位寻址）；P0 口漏极开路，作通用 I/O 输出高电平时必须外接上拉电阻；P3 第二功能（P3.0 RXD、P3.1 TXD、P3.2 /INT0、P3.3 /INT1、P3.4 T0、P3.5 T1、P3.6 /WR、P3.7 /RD）；机器周期 = 12 个振荡周期（12MHz→1μs，6MHz→2μs）。',
    ],
    links: [
      { label: '第1章刷题', href: '/quiz?chapter=1' },
      { label: '第2章刷题', href: '/quiz?chapter=2' },
      { label: '讲解笔记', href: '/lesson-notes' },
    ],
  },
  {
    id: 'recap-3',
    chapterLabel: '第3章 · 指令系统',
    weightKeys: ['ch3'],
    stars: 3,
    objective: 'CO2',
    examTypes: '单选 / 写指令 / 读程分析',
    points: [
      '七种寻址方式逐个会辨认：立即（#data）、直接（30H）、寄存器（Rn）、寄存器间接（@R0/@R1）、变址（@A+DPTR 查表）、相对（SJMP 偏移）、位寻址（SETB P1.0）。',
      '五类指令的功能与标志影响：传送类（MOV/MOVX/MOVC/PUSH/POP/XCH/SWAP）、算术类（ADD/ADDC/SUBB 带不带进位要分清、INC/DEC、MUL AB 积在 B·A、DIV AB 商 A 余 B、DA A 十进制调整）、逻辑类（ANL 清零、ORL 置 1、XRL 取反、RL/RLC/RR/RRC 循环方向与是否过 CY）、转移类（AJMP 2K/LJMP 64K/SJMP −128~+127、JZ/JNZ、CJNE 比较不等跳转且影响 CY、DJNZ 减 1 非零跳、ACALL/LCALL/RET/RETI）、位操作类（SETB/CLR/CPL/JB/JNB/JBC）。',
      '合法性口诀——寄存器之间不能直传（MOV R1,R2 非法）；间址只用 @R0/@R1；片外数据只能 MOVX 经 A（@DPTR/@Ri）；查表只用 MOVC A,@A+DPTR / @A+PC；立即数不能做目的；XCH 必有 A；PUSH/POP 用直接地址（PUSH ACC，不写 PUSH A）；没有 DEC DPTR；PUSH 先 SP+1 再存、POP 先取再 SP−1。',
      '读程分析是 20 分大题的基本功：逐条跟踪 A、Rn、内存单元和 CY 的变化，循环次数用 DJNZ 初值直接读。',
    ],
    links: [
      { label: '第3章刷题', href: '/quiz?chapter=3' },
      { label: '指令编写大题', href: '/subjective?chapter=3' },
      { label: '寻址方式专项', href: '/quiz?topic=addressing-modes' },
    ],
  },
  {
    id: 'recap-4',
    chapterLabel: '第4章 · 汇编程序',
    weightKeys: ['ch4'],
    stars: 1,
    objective: 'CO2',
    examTypes: '读程 / 简答偶考',
    points: [
      '伪指令 ORG/END/DB/DW/EQU 各自作用：DB 定义字节，DW 定义 16 位双字节字（务必牢记大端字节序：高 8 位存低地址、低 8 位存高地址！例如 ORG 0200H / DB 56H / DW 789AH，则 0200H=56H、0201H=78H、0202H=9AH）；查表题注意“表首为第 1 个”时，第 k 个字节偏移量 = k−1。',
      '延时与读程过程分：DJNZ 一条 2 个机器周期；读程序大题务必在空白处写出关键中间步骤（压栈/出栈物理地址与去向、间址修改与 RRC/RLC 9 位移位前后 CY/A 值、DJNZ 每轮端口输出值与计数器剩余值），只填终值空会丢过程分。',
    ],
    links: [
      { label: '第3章读程题', href: '/quiz?chapter=3' },
      { label: '大题特训', href: '/subjective' },
    ],
  },
  {
    id: 'recap-5-6',
    chapterLabel: '第5~6章 · 中断与定时',
    weightKeys: ['ch5', 'ch56', 'ch6'],
    stars: 2,
    objective: 'CO3',
    examTypes: '单选 / 综合应用大题',
    points: [
      '第5章：5 个中断源与入口 0003H(INT0)/000BH(T0)/0013H(INT1)/001BH(T1)/0023H(串口) 按序记；IE 中 EA 总开关 + EX0/ET0/EX1/ET1/ES 五个分控；IP 设高/低两级，同级按自然顺序排队不嵌套，高优先级可打断低优先级；IT0/IT1=1 边沿触发、=0 电平触发；RETI 才能正确返回并恢复中断逻辑；服务程序注意保护/恢复现场（PUSH/POP 与堆栈方向）。',
      '第6章：TMOD 高 4 位管 T1、低 4 位管 T0（GATE C/T M1 M0）；方式0=13 位、方式1=16 位、方式2=8 位自动重装、方式3 仅 T0 拆两个 8 位；C/T=0 计机器周期（定时）、=1 计外部脉冲（计数）；初值 = 2^n − 定时时间/机器周期，正反两个方向都要会算；方式1 需在中断里重装、方式2 自动重装；12MHz 方式1 最长 65.536ms；GATE=1 时 INTx 参与门控；长时间定时用中断累计（如 50ms×20=1s）。方波、计数类综合题全在这两章。',
    ],
    links: [
      { label: '中断刷题', href: '/quiz?chapter=5' },
      { label: '定时器刷题', href: '/quiz?chapter=6' },
      { label: '方波计算器', href: '#drills' },
    ],
  },
  {
    id: 'recap-7',
    chapterLabel: '第7章 · 串行通信',
    weightKeys: ['ch7'],
    stars: 2,
    objective: 'CO4',
    examTypes: '单选 / 综合应用',
    points: [
      '通信概念与帧长：异步方式 1（8N1）每帧固定 10 位（1 位起始低电平 + 8 位数据 + 1 位停止高电平）；连续无间隙传输 N 字节总位数 = 10×N，传输耗时 t = (10×N) / 波特率（秒），乘 1000 即毫秒。',
      '四种方式与 SCON：方式 1 波特率可变由 T1 方式 2 产生；SCON（SM0 SM1 SM2 REN TB8 RB8 TI RI）中方式 1 对应 SM0=0、SM1=1，若允许接收（REN=1）且其余位为 0 则 SCON=50H（仅发送 REN=0 为 40H）；TI/RI 置 1 后必须软件 CLR 清零；SBUF 收发物理分立、共用地址 99H。',
      '波特率计算必考：TH1 = 256 − fosc·2^SMOD/(384·波特率)，SMOD（PCON.7）=1 波特率加倍；11.0592MHz 在 SMOD=0 下 9600→FDH、4800→FAH、2400→F4H 均为零误差。',
    ],
    links: [
      { label: '串口刷题', href: '/quiz?chapter=7' },
      { label: '串口发送计算器', href: '#drills' },
    ],
  },
  {
    id: 'recap-8',
    chapterLabel: '第8章 · 模拟通道',
    weightKeys: ['ch8'],
    stars: 3,
    objective: 'CO4',
    examTypes: '单选 / 作图 / 综合应用',
    points: [
      'CD4051 8选1：C B A 三根地址线选通道、INH=0 才导通（INH=1 全断高阻）；多片扩展通法永远是“低 3 位并联、高位互斥控 /INH、所有片 X 端并联”；2 片可用反相器、3~4 片用 74LS139、8 片用 74LS138，片号 = 通道号÷8，片内 = 通道号 mod 8；理解多路开关（多选一采样）与反多路开关（一分多分配）的双向可逆性。',
      'DAC0832：8 位、双缓冲（输入寄存器+DAC 寄存器两级）结构、直通/单缓冲/双缓冲三种接法；Vout = −VREF·D/256、满码只到 255/256 达不到满幅；填表题会给电压反求数字量 D；三角波/锯齿波靠循环增减数字量输出。',
      'ADC0809：8 路 8 位逐次逼近、转换时间约 100μs；ADDA/ADDB/ADDC 选通道、ALE 锁存、START 正脉冲启动、EOC=1 表示转换结束、OE=1 才能读数；必记量化步长 1LSB = 满量程 FSR / 2^n（位数增加 2 位则 1LSB 变为 1/4，量程减半则 1LSB 减半，VREF=5.12V 时 1LSB=20mV）；量化误差 ±1/2LSB 的概念；查询与中断两种读数方式。',
    ],
    links: [
      { label: '模拟通道刷题', href: '/quiz?chapter=8' },
      { label: 'CD4051 定位计算', href: '#drawings' },
      { label: 'DAC/ADC 计算器', href: '#drills' },
    ],
  },
  {
    id: 'recap-9',
    chapterLabel: '第9章 · 人机接口',
    weightKeys: ['ch9'],
    stars: 2,
    objective: 'CO4',
    examTypes: '单选 / 作图 / 综合应用',
    points: [
      '共阴段码 0~9 = 3FH 06H 5BH 4FH 66H 6DH 7DH 07H 7FH 6FH 要默写，共阳为其按位取反；位选决定“哪一位亮”，段码决定“亮成什么字形”；P0 口作段选输出时因内部开漏必须外接上拉排阻；静态显示每位数独立驱动（费口线、最亮省 CPU），动态扫描分时复用段线（8+n 根口线、刷新率 ＞ 50Hz 才不闪）。',
      '按键抖动一般 5~10ms，延时消抖常取 10~20ms；独立按键一键一线；矩阵键盘 4×4 只占 8 根线，扫描原理 = 行线逐行输出低电平、读列线判断，键值 = 行号×4+列号；/INT0 中断方式接按键常用于计数类综合题。',
    ],
    links: [
      { label: '人机接口刷题', href: '/quiz?chapter=8' },
      { label: '段码自测', href: '#drills' },
      { label: '按键+数码管清单', href: '#drawings' },
    ],
  },
  {
    id: 'recap-10',
    chapterLabel: '第10章 · 常用外部电路控制程序的设计（3084 专属 · 6学时）',
    weightKeys: ['ch10'],
    stars: 3,
    objective: '目标3 / 目标4',
    examTypes: '单选 / 简答 / 综合应用 / 实验八',
    onlyCourse: '3084',
    points: [
      '10.1 开关量隔离与保护：光耦（4N25/TIL113）两端必须独立供电、不可共地；感性负载（继电器/电机线圈）断电产生高压反电动势，必须反并续流二极管（阴极接 VCC、阳极接集电极）泄流；电磁继电器/SSR 自带隔离，MOSFET（IRF640）与可控硅无隔离须前置光耦；严格区分「过零导通」（MOC3041 只能数周波开关，不可移相）与「过零同步移相」（随机相位型切半周连续调功）。',
      '10.2 直流电机 PWM 与 H 桥：占空比 D = ton / T，电枢平均电压 Vavg = Vmax·D。注意对比两种变化方向：T 固定增大导通时间 ton 时，占空比增大、平均电压升高；若 ton 固定而周期 T 增大，则占空比减小、平均电压降低！牢记 H 桥四态控制字——02H 正转（SW1+SW4）、01H 反转（SW2+SW3）、03H 刹车能耗制动、00H 自由滑行；同侧上下管严禁直通烧管。',
      '10.3 步进电机拍序极性、步距角与控速编程：必背步距角公式 θb = 360°/(Z·N)，N 为工作拍数而非相数（例：Z=50 四相八拍 → 0.9°）；写控制码前务必先看驱动极性（有 ULN2003/光耦反相输入 1 通电；无反相且公共端接 VCC 时端口低电平 0 直接灌电流通电，两者编码按位取反）并核对 A~D 在高 4 位还是低 4 位；总时间 = 拍数×每拍延时，循环数 = 总拍数÷每轮拍数，结束后端口置断电值再停机。',
    ],
    links: [
      { label: '第10章交互演示台', href: '/resources/course/courseware/u10/u10-motor-control.html' },
      { label: '步进与 PWM 特训计算器', href: '#drills' },
      { label: '实验八 · 直流 PWM 仿真', href: '/workshop?exp=35_lab8_pwm_dc_asm' },
      { label: '实验八 · 步进电机仿真', href: '/workshop?exp=36_lab8_stepper_bipolar_asm' },
      { label: '第10章大题精练', href: '/subjective?chapter=10' },
    ],
  },
  {
    id: 'recap-11',
    chapterLabel: '第11章 · 应用系统设计与可靠性（3084 专属 · 2学时）',
    weightKeys: ['ch11'],
    stars: 1,
    objective: '目标4',
    examTypes: '单选 / 简答',
    onlyCourse: '3084',
    points: [
      '故障按发生时期分类（浴盆曲线三阶段）：① 早期故障（元器件/焊接潜伏缺陷，开机老炼阶段失效率快速下降）；② 偶发故障（正常运行期因突发过载/随机外部应力引起的低失效率阶段）；③ 耗损故障（使用后期元器件老化、磨损导致失效率急剧上升）。注意区分“人为故障/硬件故障”属于按成因分类，不属于发生时期分类！',
      '干扰三要素（干扰源 + 耦合通道 + 敏感电路）与抗干扰分工：① 电源侵入干扰抑制手段＝加装电源滤波器 + 采用交流稳压净化电源 + 电源变压器加金属屏蔽层；② 空间/信号防干扰＝光电隔离（独立供电）、双绞屏蔽与单点接地；③ CPU 运行监控／看门狗电路属于系统死机“跑飞”后的容错自动复位恢复措施，并非抑制电源侵入干扰的方法！',
      '软件抗干扰常见措施：开关量数字滤波（多次采样取一致/中值）、输入口指令冗余（重要分支前插两字节 NOP）、软件陷阱（未使用 ROM 区放 LJMP 引导复原）及定时喂狗策略。',
    ],
    links: [
      { label: '第 11 章可靠性与抗干扰刷题', href: '/quiz?chapter=9' },
      { label: '综合测评（含系统可靠性）', href: '/quiz' },
    ],
  },
];

const DRILL_ORDER = ['square-wave', 'pulse-counter', 'serial-send', 'stepper-pwm', 'trace-rubric', 'seg-key-count', 'dac-triangle', 'adc-scan'] as const;
type DrillId = (typeof DRILL_ORDER)[number];

const DRILL_TITLES: Record<DrillId, { title: string; subtitle: string; icon: typeof Timer }> = {
  'square-wave': { title: '定时器方波发生器', subtitle: '综合编程 · 方式1/方式2 TMOD依据、初值与翻转时刻', icon: Timer },
  'pulse-counter': { title: '外部脉冲计数中断分频器', subtitle: '综合编程 · T0/T1 方式2（C/T=1）计满 M 件翻转与 TLx 验算', icon: RefreshCw },
  'serial-send': { title: '串口方式1收发与8N1帧传输耗时', subtitle: '综合编程 · SCON/TH1 计算、查询发送/接收双模板与毫秒时限判定', icon: Zap },
  'stepper-pwm': { title: '步进电机拍序控制码 + 步距角 & PWM 占空比', subtitle: '3084 第10章 · ULN2003 高有效 / 直接驱动低有效双极性编码、拍数循环与直流均压', icon: Cpu },
  'trace-rubric': { title: '写指令机理句 + 读程序过程分三模板', subtitle: '主观抢分 · 1分关键说明与2分中间追踪表标准写法', icon: PenLine },
  'seg-key-count': { title: '数码管段码 + 按键计数', subtitle: '人机接口 · 共阴/共阳段码、口线核算与 /INT0 消抖计数', icon: Keyboard },
  'dac-triangle': { title: 'DAC0832 三角波', subtitle: '模拟输出 · 电压↔数字量换算', icon: Cpu },
  'adc-scan': { title: 'ADC0809 八通道扫描', subtitle: '模拟输入 · 电压↔8位码换算', icon: CircuitBoard },
};

// ────────────────────────────────────────────────────────────
// 小组件
// ────────────────────────────────────────────────────────────

const inputCls =
  'h-10 w-full rounded-lg border border-white/[0.12] bg-black/30 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-300/50 focus:outline-none focus:ring-1 focus:ring-cyan-300/30';
const selectCls =
  'h-10 rounded-lg border border-white/[0.12] bg-black/30 px-2 text-sm text-slate-100 focus:border-cyan-300/50 focus:outline-none';
const chipCls =
  'inline-flex min-h-8 items-center gap-1 rounded-full border border-white/[0.12] bg-white/[0.04] px-3 text-xs text-slate-300 hover:border-cyan-300/40 hover:text-cyan-100';

function Stars({ count }: { count: number }) {
  if (count <= 0) return <span className="text-xs text-slate-500">不考</span>;
  return (
    <span className="inline-flex items-center gap-0.5 text-amber-300" aria-label={`${count}星`}>
      {Array.from({ length: count }, (_, i) => (
        <Star key={i} className="h-3 w-3 fill-amber-300" />
      ))}
    </span>
  );
}

function EmphasisBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-300/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
      <Flag className="h-3 w-3" />本班高频
    </span>
  );
}

function SectionShell({
  id,
  icon: Icon,
  title,
  subtitle,
  children,
}: {
  id: string;
  icon: typeof Timer;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-20">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-300/25 bg-cyan-300/10 text-cyan-200">
          <Icon className="h-4 w-4" />
        </span>
        <div>
          <h2 className="text-base font-semibold text-slate-100">{title}</h2>
          {subtitle ? <p className="text-xs text-slate-400">{subtitle}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}

function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-xl border border-white/[0.1] bg-white/[0.03] p-4', className)}>
      {children}
    </div>
  );
}

function CodeBlock({ code, title }: { code: string; title?: string }) {
  return (
    <div className="overflow-hidden rounded-lg border border-white/[0.1] bg-black/40">
      {title ? (
        <div className="border-b border-white/[0.08] px-3 py-1.5 text-[11px] text-slate-400">{title}</div>
      ) : null}
      <pre className="overflow-x-auto p-3 font-mono text-[11px] leading-relaxed text-cyan-100/90">{code}</pre>
    </div>
  );
}

function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1 block text-xs text-slate-400">{label}</span>
      {children}
    </label>
  );
}

function ResultLine({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1 text-sm">
      <span className="shrink-0 text-slate-400">{label}</span>
      <span className={cn('text-right font-mono', accent ? 'text-cyan-200' : 'text-slate-100')}>{value}</span>
    </div>
  );
}

// ────────────────────────────────────────────────────────────
// C1 定时器方波
// ────────────────────────────────────────────────────────────

const SQUARE_PRESETS: readonly (SquareWaveInput & { label: string })[] = [
  { label: 'T0·方式1·12MHz·200ms', timer: 'T0', mode: 1, foscMHz: 12, periodMs: 200 },
  { label: 'T1·方式1·6MHz·1000ms', timer: 'T1', mode: 1, foscMHz: 6, periodMs: 1000 },
  { label: 'T0·方式2·12MHz·10ms', timer: 'T0', mode: 2, foscMHz: 12, periodMs: 10 },
  { label: 'T1·方式2·6MHz·40ms', timer: 'T1', mode: 2, foscMHz: 6, periodMs: 40 },
];

function SquareWaveDrill() {
  const [input, setInput] = useState<SquareWaveInput>({ timer: 'T0', mode: 1, foscMHz: 12, periodMs: 200 });
  const [periodText, setPeriodText] = useState('200');
  const result = useMemo(() => planSquareWave(input), [input]);

  const applyPreset = (p: (typeof SQUARE_PRESETS)[number]) => {
    setInput({ timer: p.timer, mode: p.mode, foscMHz: p.foscMHz, periodMs: p.periodMs });
    setPeriodText(String(p.periodMs));
  };

  return (
    <Card>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="定时器">
          <select className={selectCls} value={input.timer} onChange={(e) => setInput({ ...input, timer: e.target.value as SquareWaveInput['timer'] })}>
            <option value="T0">T0</option>
            <option value="T1">T1</option>
          </select>
        </Field>
        <Field label="工作方式">
          <select className={selectCls} value={input.mode} onChange={(e) => setInput({ ...input, mode: Number(e.target.value) as SquareWaveInput['mode'] })}>
            <option value={1}>方式1（16 位）</option>
            <option value={2}>方式2（8 位自动重装）</option>
          </select>
        </Field>
        <Field label="晶振 fosc">
          <select className={selectCls} value={input.foscMHz} onChange={(e) => setInput({ ...input, foscMHz: Number(e.target.value) as SquareWaveInput['foscMHz'] })}>
            <option value={12}>12 MHz</option>
            <option value={6}>6 MHz</option>
            <option value={11.0592}>11.0592 MHz</option>
          </select>
        </Field>
        <Field label="方波周期（ms）">
          <input
            className={inputCls}
            inputMode="decimal"
            value={periodText}
            onChange={(e) => {
              setPeriodText(e.target.value);
              const v = Number(e.target.value);
              if (Number.isFinite(v) && v > 0) setInput({ ...input, periodMs: v });
            }}
          />
        </Field>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {SQUARE_PRESETS.map((p) => (
          <button key={p.label} type="button" className={chipCls} onClick={() => applyPreset(p)}>
            {p.label}
          </button>
        ))}
      </div>
      <div className="mt-4">
        {result.ok ? (
          <>
            <div className="rounded-lg border border-white/[0.08] bg-black/20 px-3 py-1">
              {result.steps.map((s) => (
                <p key={s} className="py-0.5 font-mono text-[12px] text-slate-300">{s}</p>
              ))}
            </div>
            <div className="mt-3">
              <CodeBlock code={result.program} title={`生成程序 · TMOD=${result.tmod} · 向量 ${result.vector}`} />
            </div>
          </>
        ) : (
          <div className="flex items-start gap-2 rounded-lg border border-rose-300/25 bg-rose-300/10 px-3 py-2.5 text-sm text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{result.error}</span>
          </div>
        )}
      </div>
    </Card>
  );
}

// ────────────────────────────────────────────────────────────
// C1b 外部脉冲计数中断分频器 + 读程过程分三模板
// ────────────────────────────────────────────────────────────

function PulseCounterDrill() {
  const [counter, setCounter] = useState<'T0' | 'T1'>('T0');
  const [batchText, setBatchText] = useState('25');
  const [portPin, setPortPin] = useState('P1.1');
  const batchCount = Number(batchText);
  const result = useMemo(
    () => planPulseCounter({ counter, batchCount: Number.isFinite(batchCount) ? batchCount : 0, portPin }),
    [counter, batchCount, portPin],
  );

  return (
    <Card>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="外部脉冲输入引脚">
          <select className={selectCls} value={counter} onChange={(e) => setCounter(e.target.value as 'T0' | 'T1')}>
            <option value="T0">T0 · P3.4 引脚负跳变</option>
            <option value="T1">T1 · P3.5 引脚负跳变</option>
          </select>
        </Field>
        <Field label="每满 M 件脉冲翻转一次（1~255）">
          <input className={inputCls} inputMode="numeric" value={batchText} onChange={(e) => setBatchText(e.target.value)} />
        </Field>
        <Field label="受控输出引脚">
          <select className={selectCls} value={portPin} onChange={(e) => setPortPin(e.target.value)}>
            <option value="P1.1">P1.1</option>
            <option value="P1.0">P1.0</option>
            <option value="P1.7">P1.7</option>
          </select>
        </Field>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {[20, 25, 40, 50].map((m) => (
          <button key={m} type="button" className={chipCls} onClick={() => setBatchText(String(m))}>
            每满 {m} 个脉冲翻转
          </button>
        ))}
      </div>
      <div className="mt-4">
        {result.ok ? (
          <>
            <div className="rounded-lg border border-white/[0.08] bg-black/20 px-3 py-1.5">
              {result.steps.map((s) => (
                <p key={s} className="py-0.5 font-mono text-[12px] text-slate-300">{s}</p>
              ))}
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <ResultLine label="TMOD 控制字" value={result.tmod} accent />
              <ResultLine label={`第 ${result.afterFirstBatch.pulses} 脉冲后`} value={`TL=${result.afterFirstBatch.tlHex}H · ${result.portPin}=${result.afterFirstBatch.pinLevel}`} accent />
              <ResultLine label={`第 ${result.afterSecondBatch.pulses} 脉冲后`} value={`TL=${result.afterSecondBatch.tlHex}H · ${result.portPin}=${result.afterSecondBatch.pinLevel}`} />
            </div>
            <div className="mt-3">
              <CodeBlock code={result.program} title={`${result.pinInput} · 方式2自动重装 · 向量 ${result.vector}`} />
            </div>
          </>
        ) : (
          <div className="flex items-start gap-2 rounded-lg border border-rose-300/25 bg-rose-300/10 px-3 py-2.5 text-sm text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{result.error}</span>
          </div>
        )}
      </div>
    </Card>
  );
}

function TraceRubricDrill() {
  return (
    <Card className="space-y-3">
      <p className="text-xs leading-relaxed text-slate-300">
        写汇编指令与读程序题均设有<strong>步骤/过程采分点</strong>。光写最后结果会白丢过程分，推荐在答题卡按以下标准格式书写：
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        <CodeBlock
          title="写指令题「指令 4 分 + 关键说明 1 分」示范"
          code={`【例】取 CODE_TAB 表第 6 个字节（表首为第 1 个）高 4 位清零后送片外 5000H：
        MOV   DPTR, #CODE_TAB
        MOV   A, #05H          ; 第 6 个字节偏移量为 6-1=5
        MOVC  A, @A+DPTR
        ANL   A, #0FH          ; 掩码 0FH 清零高 4 位、保留低 4 位
        MOV   DPTR, #5000H
        MOVX  @DPTR, A
说明：表首对应偏移量 0，故第 6 个字节偏移量为 5；ANL #0FH 起掩码清零高 4 位作用；片外 RAM 写入须经 DPTR 与累加器 A 用 MOVX。（无借位减法同理需先写 CLR C 再 SUBB）`}
        />
        <CodeBlock
          title="读程序题「关键过程 2 分 + 终值 3 分」三类记录法"
          code={`① 堆栈 PUSH/POP 类：
   初值 SP=48H → 第1次 PUSH ACC: SP=49H,(49H)=31H；第2次 PUSH 30H: SP=4AH,(4AH)=32H；
   第1次 POP ACC: (4AH)=32H→A, SP=49H；第2次 POP 30H: (49H)=31H→30H, SP=48H。
② 间址 @Ri + 带进位移位 RRC/RLC 类：
   写明 R0=40H 时 @R0 修改的是 40H 单元；移位前 A=8BH(1000 1011B), CY=0 → RRC A 后 CY=1, A=0100 0101B=45H。
③ DJNZ 循环移位端口输出类（逐轮列表）：
   第1轮：端口写 08H，RR A 后 A=04H，DJNZ 后 R3=2；
   第2轮：端口写 04H，RR A 后 A=02H，DJNZ 后 R3=1；
   第3轮：端口写 02H，RR A 后 A=01H，DJNZ 后 R3=0 结束循环。`}
        />
      </div>
    </Card>
  );
}

// ────────────────────────────────────────────────────────────
// C2 串口发送/接收 + 8N1 连续传输帧耗时
// ────────────────────────────────────────────────────────────

function SerialDrill() {
  const [foscMHz, setFoscMHz] = useState<SerialBaudInput['foscMHz']>(11.0592);
  const [smod, setSmod] = useState<0 | 1>(0);
  const [baudText, setBaudText] = useState('9600');
  const [direction, setDirection] = useState<'send' | 'receive'>('send');
  const [byteCountText, setByteCountText] = useState('20');
  const [limitMsText, setLimitMsText] = useState('25');
  const baud = Number(baudText);
  const safeBaud = Number.isFinite(baud) && baud > 0 ? baud : 1;
  const result = useMemo(
    () => planSerialBaud({ foscMHz, smod, baud: safeBaud, direction }),
    [foscMHz, smod, safeBaud, direction],
  );
  const frameResult = useMemo(
    () => planSerialFrameTime({ baud: safeBaud, byteCount: Number(byteCountText), limitMs: Number(limitMsText) }),
    [safeBaud, byteCountText, limitMsText],
  );

  return (
    <Card>
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="晶振 fosc">
          <select className={selectCls} value={foscMHz} onChange={(e) => setFoscMHz(Number(e.target.value) as SerialBaudInput['foscMHz'])}>
            <option value={11.0592}>11.0592 MHz</option>
            <option value={12}>12 MHz</option>
            <option value={6}>6 MHz</option>
          </select>
        </Field>
        <Field label="SMOD（PCON.7）">
          <select className={selectCls} value={smod} onChange={(e) => setSmod(Number(e.target.value) as 0 | 1)}>
            <option value={0}>SMOD=0</option>
            <option value={1}>SMOD=1（波特率加倍）</option>
          </select>
        </Field>
        <Field label="目标波特率（bps）">
          <input className={inputCls} inputMode="numeric" value={baudText} onChange={(e) => setBaudText(e.target.value)} />
        </Field>
        <Field label="查询程序方向">
          <select className={selectCls} value={direction} onChange={(e) => setDirection(e.target.value as 'send' | 'receive')}>
            <option value="send">查询发送（查 TI · SCON=40H/50H）</option>
            <option value="receive">查询接收（查 RI · SCON=50H）</option>
          </select>
        </Field>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {[9600, 4800, 2400].map((b) => (
          <button key={b} type="button" className={chipCls} onClick={() => setBaudText(String(b))}>
            {b} bps
          </button>
        ))}
      </div>
      <div className="mt-4">
        {result.ok ? (
          <>
            <div className="rounded-lg border border-white/[0.08] bg-black/20 px-3 py-1">
              {result.steps.map((s) => (
                <p key={s} className="py-0.5 font-mono text-[12px] text-slate-300">{s}</p>
              ))}
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <ResultLine label="TH1=TL1" value={result.th1} accent />
              <ResultLine label="实际波特率" value={`${result.actualBaud.toFixed(1)} bps`} />
              <ResultLine
                label="误差"
                value={`${result.errorPercent >= 0 ? '+' : ''}${result.errorPercent.toFixed(2)}%`}
                accent={Math.abs(result.errorPercent) < 2}
              />
            </div>
            <div className="mt-3">
              <CodeBlock
                code={result.program}
                title={direction === 'receive' ? '方式1 · 允许接收 SCON=50H · 查询 RI 连续收数' : '方式1 · 查询 TI 连续发数（若允许接收则 SCON 写 #50H）'}
              />
            </div>
          </>
        ) : (
          <div className="flex items-start gap-2 rounded-lg border border-rose-300/25 bg-rose-300/10 px-3 py-2.5 text-sm text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{result.error}</span>
          </div>
        )}
      </div>

      {/* 8N1 连续传输耗时与时限判断 */}
      <div className="mt-4 rounded-lg border border-cyan-300/20 bg-cyan-300/[0.04] p-3">
        <p className="mb-2 text-xs font-semibold text-cyan-100">8N1（1 起始 + 8 数据 + 1 停止 = 10 位/帧）连续无间隙传输耗时核算</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="连续传输字节数 N">
            <input className={inputCls} inputMode="numeric" value={byteCountText} onChange={(e) => setByteCountText(e.target.value)} />
          </Field>
          <Field label="题目要求时限（ms）">
            <input className={inputCls} inputMode="decimal" value={limitMsText} onChange={(e) => setLimitMsText(e.target.value)} />
          </Field>
        </div>
        {frameResult.ok ? (
          <div className="mt-2.5 space-y-1 font-mono text-[12px] text-slate-200">
            {frameResult.steps.map((s) => (
              <p key={s}>{s}</p>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-xs text-rose-300">{frameResult.error}</p>
        )}
      </div>
    </Card>
  );
}

// ────────────────────────────────────────────────────────────
// C3 数码管段码 + 按键计数
// ────────────────────────────────────────────────────────────

function SegKeyDrill() {
  const [polarity, setPolarity] = useState<SegmentPolarity>('cathode');
  const [challenge, setChallenge] = useState<SegmentChallenge | null>(null);
  const [answer, setAnswer] = useState('');
  const [verdict, setVerdict] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const table = useMemo(() => segmentTable(polarity), [polarity]);

  const newChallenge = () => {
    setChallenge(segmentSelfTest());
    setAnswer('');
    setVerdict('idle');
  };

  const check = () => {
    if (!challenge) return;
    const norm = answer.trim().toUpperCase().replace(/^0X/, '');
    setVerdict(norm === challenge.expectedHex ? 'correct' : 'wrong');
  };

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center rounded-full border border-white/[0.1] bg-white/[0.03] p-0.5 text-xs">
          {(['cathode', 'anode'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => { setPolarity(p); setChallenge(null); setVerdict('idle'); }}
              className={cn(
                'min-h-8 rounded-full px-3 font-medium',
                polarity === p ? 'bg-cyan-300/20 text-cyan-100' : 'text-slate-400 hover:text-slate-200',
              )}
            >
              {p === 'cathode' ? '共阴' : '共阳'}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500">段码位序 D7..D0 = dp g f e d c b a</span>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[420px] text-left text-xs">
          <thead>
            <tr className="text-slate-500">
              <th className="py-1 pr-3 font-medium">数字</th>
              {Array.from({ length: 10 }, (_, d) => (
                <th key={d} className="px-1 py-1 text-center font-mono font-medium">{d}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-white/[0.08]">
              <td className="py-1.5 pr-3 text-slate-400">HEX</td>
              {table.map((row) => (
                <td key={row.digit} className="px-1 py-1.5 text-center font-mono text-cyan-200">{row.hex}</td>
              ))}
            </tr>
            <tr className="border-t border-white/[0.08]">
              <td className="py-1.5 pr-3 text-slate-400">BIN</td>
              {table.map((row) => (
                <td key={row.digit} className="px-1 py-1.5 text-center font-mono text-[10px] text-slate-400">{row.binary}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <div className="mt-4 rounded-lg border border-white/[0.1] bg-black/20 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={chipCls} onClick={newChallenge}>
            <RefreshCw className="h-3.5 w-3.5" />出一题自测
          </button>
          {challenge ? (
            <span className="text-sm text-slate-200">
              {polarity === 'cathode' ? '共阴' : '共阳'}数码管显示数字
              <span className="mx-1 font-mono text-lg font-semibold text-cyan-200">{challenge.digit}</span>
              的段码是？（HEX）
            </span>
          ) : (
            <span className="text-xs text-slate-500">随机抽一个数字+极性，默写段码</span>
          )}
        </div>
        {challenge ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              className={cn(inputCls, 'h-9 w-28 font-mono uppercase')}
              placeholder="如 3FH"
              value={answer}
              onChange={(e) => { setAnswer(e.target.value); setVerdict('idle'); }}
              onKeyDown={(e) => { if (e.key === 'Enter') check(); }}
            />
            <button type="button" className={chipCls} onClick={check}>判分</button>
            {verdict === 'correct' ? (
              <span className="inline-flex items-center gap-1 text-sm text-emerald-300"><CheckCircle2 className="h-4 w-4" />正确：{challenge.expectedHex}</span>
            ) : null}
            {verdict === 'wrong' ? (
              <span className="inline-flex items-center gap-1 text-sm text-rose-300"><XCircle className="h-4 w-4" />再想想，正确答案 {challenge.expectedHex}</span>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="mt-3">
        <CodeBlock code={SEG_KEY_COUNT_PROGRAM} title="/INT0 按键计数 0~9（共阴，P1 显示）" />
      </div>
      <p className="mt-2 text-xs text-slate-500">机械按键抖动 5~10ms，实际电路需延时消抖；IT0=1 下降沿触发。</p>
    </Card>
  );
}

// ────────────────────────────────────────────────────────────
// C4 DAC0832
// ────────────────────────────────────────────────────────────

function DacDrill() {
  const [dText, setDText] = useState('80');
  const [vText, setVText] = useState('2.5');
  const d = parseInt(dText, 16);
  const v = Number(vText);
  const dValid = Number.isInteger(d) && d >= 0 && d <= 255;
  const vValid = Number.isFinite(v);

  return (
    <Card>
      <p className="mb-3 text-xs text-slate-400">
        单极性 Vout = −VREF·D/256，VREF=−5V → Vout = 5·D/256；满码 FFH 只到 255/256·|VREF| ≈ {dacFullScale().toFixed(2)}V。
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-white/[0.1] bg-black/20 p-3">
          <p className="mb-2 text-xs font-medium text-slate-300">数字量 → 电压</p>
          <div className="flex items-center gap-2">
            <input className={cn(inputCls, 'h-9 w-24 font-mono uppercase')} value={dText} onChange={(e) => setDText(e.target.value)} placeholder="80" />
            <span className="text-xs text-slate-500">H →</span>
            <span className="font-mono text-sm text-cyan-200">
              {dValid ? `${dacVoltage(d).toFixed(2)} V` : '—'}
            </span>
          </div>
        </div>
        <div className="rounded-lg border border-white/[0.1] bg-black/20 p-3">
          <p className="mb-2 text-xs font-medium text-slate-300">电压 → 数字量</p>
          <div className="flex items-center gap-2">
            <input className={cn(inputCls, 'h-9 w-24')} inputMode="decimal" value={vText} onChange={(e) => setVText(e.target.value)} placeholder="2.5" />
            <span className="text-xs text-slate-500">V →</span>
            <span className="font-mono text-sm text-cyan-200">
              {vValid ? `${dacCode(v).toString(16).toUpperCase().padStart(2, '0')}H（D=${dacCode(v)}）` : '—'}
            </span>
          </div>
        </div>
      </div>
      <div className="mt-3">
        <CodeBlock code={DAC_TRIANGLE_PROGRAM} title="三角波（单缓冲，地址 7FFFH）" />
      </div>
    </Card>
  );
}

// ────────────────────────────────────────────────────────────
// C5 ADC0809
// ────────────────────────────────────────────────────────────

function AdcDrill() {
  const [vText, setVText] = useState('2.46');
  const [dText, setDText] = useState('7B');
  const v = Number(vText);
  const d = parseInt(dText, 16);
  const vValid = Number.isFinite(v);
  const dValid = Number.isInteger(d) && d >= 0 && d <= 255;

  return (
    <Card>
      <p className="mb-3 text-xs text-slate-400">
        VREF=5.12V → 1LSB = {ADC_VREF}/256 = {ADC_LSB_V.toFixed(3)}V（20mV）；D = floor(Vin/0.02) 限幅 0~255。
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-white/[0.1] bg-black/20 p-3">
          <p className="mb-2 text-xs font-medium text-slate-300">电压 → 8 位码</p>
          <div className="flex items-center gap-2">
            <input className={cn(inputCls, 'h-9 w-24')} inputMode="decimal" value={vText} onChange={(e) => setVText(e.target.value)} placeholder="2.46" />
            <span className="text-xs text-slate-500">V →</span>
            <span className="font-mono text-sm text-cyan-200">
              {vValid ? `${adcCode(v).hex}H（D=${adcCode(v).code}）` : '—'}
            </span>
          </div>
        </div>
        <div className="rounded-lg border border-white/[0.1] bg-black/20 p-3">
          <p className="mb-2 text-xs font-medium text-slate-300">8 位码 → 电压</p>
          <div className="flex items-center gap-2">
            <input className={cn(inputCls, 'h-9 w-24 font-mono uppercase')} value={dText} onChange={(e) => setDText(e.target.value)} placeholder="7B" />
            <span className="text-xs text-slate-500">H →</span>
            <span className="font-mono text-sm text-cyan-200">
              {dValid ? `${adcVoltage(d).toFixed(2)} V` : '—'}
            </span>
          </div>
        </div>
      </div>
      <div className="mt-3">
        <CodeBlock code={ADC_SCAN_PROGRAM} title="IN0~IN7 → 30H~37H，地址 7FF8H" />
      </div>
      <p className="mt-2 text-xs text-slate-500">等待转换结束三种方式：延时 / 查询 EOC（EOC=1 转换结束）/ 中断（EOC 经 74LS04 反相接 /INT1）。</p>
    </Card>
  );
}

// ────────────────────────────────────────────────────────────
// C6 步进电机拍序 / 步距角 / PWM 平均电压计算器（3084 专属）
// ────────────────────────────────────────────────────────────

function StepperPwmDrill() {
  const [mode, setMode] = useState<StepperDriveMode>('double4');
  const [portGroup, setPortGroup] = useState<'low' | 'high'>('high');
  const [activeHigh, setActiveHigh] = useState(true);
  const [teethText, setTeethText] = useState('50');
  const [beatsText, setBeatsText] = useState('160');
  const [msText, setMsText] = useState('5');
  const [vmaxText, setVmaxText] = useState('12');
  const [periodText, setPeriodText] = useState('4');
  const [onText, setOnText] = useState('1');

  const pins = useMemo(
    () => (portGroup === 'low' ? { A: 0, B: 1, C: 2, D: 3 } : { A: 4, B: 5, C: 6, D: 7 }),
    [portGroup],
  );
  const rows = useMemo(() => planStepperCodes({ mode, pins, activeHigh }), [mode, pins, activeHigh]);
  const beatsPerCycle = mode === 'eight' ? 8 : 4;
  const teeth = Number(teethText);
  const beats = Number(beatsText);
  const msPerBeat = Number(msText);
  const timing = useMemo(() => {
    try {
      return planStepperTiming({ beats, msPerBeat, beatsPerCycle });
    } catch {
      return null;
    }
  }, [beats, msPerBeat, beatsPerCycle]);
  const angle = useMemo(() => {
    try {
      return stepAngle(teeth, beatsPerCycle);
    } catch {
      return null;
    }
  }, [teeth, beatsPerCycle]);
  const pwm = useMemo(() => {
    try {
      return planPwm({ vmax: Number(vmaxText), periodMs: Number(periodText), onMs: Number(onText) });
    } catch {
      return null;
    }
  }, [vmaxText, periodText, onText]);

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center rounded-full border border-white/[0.1] bg-white/[0.03] p-0.5 text-xs">
          {([['single4', '单四拍'], ['double4', '双四拍'], ['eight', '四相八拍']] as const).map(([m, lbl]) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={cn('min-h-8 rounded-full px-3 font-medium', mode === m ? 'bg-cyan-300/20 text-cyan-100' : 'text-slate-400 hover:text-slate-200')}
            >
              {lbl}
            </button>
          ))}
        </div>
        <div className="inline-flex items-center rounded-full border border-white/[0.1] bg-white/[0.03] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setPortGroup('high')}
            className={cn('min-h-8 rounded-full px-3 font-medium', portGroup === 'high' ? 'bg-cyan-300/20 text-cyan-100' : 'text-slate-400 hover:text-slate-200')}
          >
            A~D 接 Px.4~Px.7（低4位=静态）
          </button>
          <button
            type="button"
            onClick={() => setPortGroup('low')}
            className={cn('min-h-8 rounded-full px-3 font-medium', portGroup === 'low' ? 'bg-cyan-300/20 text-cyan-100' : 'text-slate-400 hover:text-slate-200')}
          >
            A~D 接 Px.0~Px.3（高4位=静态）
          </button>
        </div>
        <div className="inline-flex items-center rounded-full border border-white/[0.1] bg-white/[0.03] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setActiveHigh(true)}
            className={cn('min-h-8 rounded-full px-3 font-medium', activeHigh ? 'bg-emerald-300/20 text-emerald-100' : 'text-slate-400 hover:text-slate-200')}
          >
            经 ULN2003 反相（高电平 1 通电）
          </button>
          <button
            type="button"
            onClick={() => setActiveHigh(false)}
            className={cn('min-h-8 rounded-full px-3 font-medium', !activeHigh ? 'bg-amber-300/20 text-amber-100' : 'text-slate-400 hover:text-slate-200')}
          >
            直接灌电流（低电平 0 通电）
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-white/[0.08] bg-black/20 p-2">
        <table className="w-full min-w-[460px] text-center font-mono text-xs">
          <thead>
            <tr className="text-slate-400">
              <th className="py-1">通电拍序</th>
              {[7, 6, 5, 4, 3, 2, 1, 0].map((b) => (
                <th key={b} className="px-1 py-1">bit{b}</th>
              ))}
              <th className="py-1 text-cyan-200">控制码</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-t border-white/[0.06]">
                <td className="py-1.5 font-semibold text-slate-200">{row.label}</td>
                {[7, 6, 5, 4, 3, 2, 1, 0].map((b) => (
                  <td key={b} className={cn('px-1 py-1.5', row.bits[b] === (activeHigh ? 1 : 0) ? 'font-bold text-cyan-300' : 'text-slate-500')}>
                    {row.bits[b]}
                  </td>
                ))}
                <td className="py-1.5 font-semibold text-cyan-200">{row.hex}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-2 rounded-lg border border-white/[0.1] bg-black/20 p-3">
          <p className="text-xs font-medium text-slate-300">步进电机总时间、循环数与步距角 θb = 360°/(Z·N)</p>
          <div className="grid grid-cols-3 gap-2">
            <Field label="转子齿数 Z"><input className={inputCls} inputMode="numeric" value={teethText} onChange={(e) => setTeethText(e.target.value)} /></Field>
            <Field label="总输出拍数"><input className={inputCls} inputMode="numeric" value={beatsText} onChange={(e) => setBeatsText(e.target.value)} /></Field>
            <Field label="单拍延时(ms)"><input className={inputCls} inputMode="decimal" value={msText} onChange={(e) => setMsText(e.target.value)} /></Field>
          </div>
          {timing && angle !== null ? (
            <div className="grid grid-cols-3 gap-2 pt-1">
              <ResultLine label="步距角 θb" value={`${angle}°`} accent />
              <ResultLine label="总保持时间" value={`${timing.totalMs} ms`} accent />
              <ResultLine label="完整循环数" value={`${timing.cycles} 轮`} accent />
            </div>
          ) : (
            <p className="text-xs text-rose-300">请输入正数参数。</p>
          )}
        </div>

        <div className="space-y-2 rounded-lg border border-white/[0.1] bg-black/20 p-3">
          <p className="text-xs font-medium text-slate-300">直流 PWM 占空比 D = ton/T 与平均电压 Vavg = Vmax·D</p>
          <div className="grid grid-cols-3 gap-2">
            <Field label="电源 Vmax(V)"><input className={inputCls} inputMode="decimal" value={vmaxText} onChange={(e) => setVmaxText(e.target.value)} /></Field>
            <Field label="周期 T(ms)"><input className={inputCls} inputMode="decimal" value={periodText} onChange={(e) => setPeriodText(e.target.value)} /></Field>
            <Field label="导通 ton(ms)"><input className={inputCls} inputMode="decimal" value={onText} onChange={(e) => setOnText(e.target.value)} /></Field>
          </div>
          {pwm ? (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <ResultLine label="占空比 D" value={`${(pwm.duty * 100).toFixed(1)}%`} accent />
              <ResultLine label="平均电压 Vavg" value={`${pwm.vavg} V`} accent />
            </div>
          ) : (
            <p className="text-xs text-rose-300">要求 ton ≤ T 且各项合法。</p>
          )}
        </div>
      </div>
    </Card>
  );
}

// ────────────────────────────────────────────────────────────
// 综合应用30分特训容器
// ────────────────────────────────────────────────────────────

function ComprehensiveDrills({ activeCourse }: { activeCourse: CourseCode }) {
  const emphasis = SHOW_CLASS_EMPHASIS ? CLASS_EMPHASIS[activeCourse] : null;
  const drillBody: Record<DrillId, ReactNode> = {
    'square-wave': <SquareWaveDrill />,
    'pulse-counter': <PulseCounterDrill />,
    'serial-send': <SerialDrill />,
    'stepper-pwm': <StepperPwmDrill />,
    'trace-rubric': <TraceRubricDrill />,
    'seg-key-count': <SegKeyDrill />,
    'dac-triangle': <DacDrill />,
    'adc-scan': <AdcDrill />,
  };
  const visibleOrder = DRILL_ORDER.filter((id) => id !== 'stepper-pwm' || activeCourse === '3084');
  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-400">
        {activeCourse === '3084'
          ? '3084 综合与实操全覆盖：定时/计数（控制字+初值+程序）、步进电机与 PWM、串口收发、数码管扫描、DAC/ADC 接口编程。'
          : '六种综合题型都要练：方波/计数、串口收发、数码管扫描、DAC/ADC 接口编程。下方计算器覆盖其中高频参数，做题前先把初值、波特率、段码、量化码算出来再套模板。'}
      </p>
      {visibleOrder.map((id) => {
        const meta = DRILL_TITLES[id];
        const Icon = meta.icon;
        return (
          <div key={id} id={`drill-${id}`} className="scroll-mt-24">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Icon className="h-4 w-4 text-cyan-300" />
              <h3 className="text-sm font-semibold text-slate-100">{meta.title}</h3>
              <span className="text-xs text-slate-500">{meta.subtitle}</span>
              <EmphasisBadge show={Boolean(emphasis?.drills.includes(id))} />
            </div>
            {drillBody[id]}
          </div>
        );
      })}
    </div>
  );
}

// ────────────────────────────────────────────────────────────
// D 作图10分特训
// ────────────────────────────────────────────────────────────

function Cd4051Drill({ activeCourse }: { activeCourse: CourseCode }) {
  const [total, setTotal] = useState<Cd4051Channels>(32);
  const [kText, setKText] = useState('27');
  const k = Number(kText);
  const loc = useMemo(() => {
    if (!Number.isInteger(k) || k < 0 || k >= total) return null;
    try {
      return cd4051Locate(total, k);
    } catch {
      return null;
    }
  }, [total, k]);
  const emphasis = SHOW_CLASS_EMPHASIS ? CLASS_EMPHASIS[activeCourse] : null;

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-end gap-3">
          <Field label="扩展总路数" className="w-36">
            <select className={selectCls} value={total} onChange={(e) => { setTotal(Number(e.target.value) as Cd4051Channels); setKText('0'); }}>
              <option value={16}>16 路（2 片）</option>
              <option value={32}>32 路（4 片 + 139）</option>
              <option value={64}>64 路（8 片 + 138）</option>
            </select>
          </Field>
          <Field label={`通道号 IN0~IN${total - 1}`} className="w-36">
            <input className={inputCls} inputMode="numeric" value={kText} onChange={(e) => setKText(e.target.value)} />
          </Field>
        </div>
        {loc ? (
          <div className="mt-4 grid gap-2 rounded-lg border border-white/[0.08] bg-black/20 p-3 sm:grid-cols-2 lg:grid-cols-4">
            <ResultLine label="CD4051 片数" value={`${loc.chips} 片`} accent />
            <ResultLine label="片号（0 起）" value={`${loc.chipLabel} · ${loc.decoderOutput} → INH`} accent />
            <ResultLine label="片内通道" value={loc.innerLabel} accent />
            <ResultLine label="地址总线" value={`${loc.addressBinary}B`} accent />
            <ResultLine label="高位→译码器" value={loc.decoderChip} />
            <ResultLine label="低 3 位→C B A" value={loc.lowBits} />
          </div>
        ) : (
          <p className="mt-3 text-xs text-rose-300">通道号需为 0~{total - 1} 的整数。</p>
        )}
        <p className="mt-2 text-xs text-slate-500">
          片号 = 通道号 ÷ 8（片号从 0，对应译码器 Yn → 第 n+1 片 INH）；片内 = 通道号 mod 8 → C/B/A。
        </p>
      </Card>

      <div className="grid gap-3 lg:grid-cols-2">
        {DRAWING_CHECKLISTS.map((checklist) => {
          const Icon = checklist.id === 'key-led' ? Keyboard : checklist.id === 'adc0809-int' ? CircuitBoard : CircuitBoard;
          return (
            <ChecklistCard
              key={checklist.id}
              checklist={checklist}
              emphasis={Boolean(emphasis?.drawings.includes(checklist.id))}
              icon={Icon}
            />
          );
        })}
      </div>

      <Card>
        <p className="mb-2 text-xs font-medium text-slate-300">连线闯关入口（先在交互画布里连通电气净表，再动手画纸面原理图）</p>
        <div className="flex flex-wrap gap-2">
          <Link href="/wiring-exam" className={chipCls}>
            80C51 最小系统时钟与复位连线判分 <ChevronRight className="h-3.5 w-3.5" />
          </Link>
          <Link href="/resources/course/courseware/u8/u8-cd4051-wiring-game.html" className={chipCls}>
            CD4051 模拟通道闯关 <ChevronRight className="h-3.5 w-3.5" />
          </Link>
          <Link href="/resources/course/courseware/u8/u8-adc0809-wiring-game.html" className={chipCls}>
            ADC0809 接口闯关 <ChevronRight className="h-3.5 w-3.5" />
          </Link>
          <Link href="/lesson-notes?unit=2" className={chipCls}>第 2 章时钟与复位笔记</Link>
        </div>
      </Card>
    </div>
  );
}

function ChecklistCard({
  checklist,
  emphasis,
  icon: Icon,
}: {
  checklist: (typeof DRAWING_CHECKLISTS)[number];
  emphasis: boolean;
  icon: typeof Timer;
}) {
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const done = checklist.items.filter((i) => ticks[i.id]).length;
  return (
    <div className="rounded-xl border border-white/[0.1] bg-white/[0.03] p-4">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <Icon className="h-4 w-4 text-cyan-300" />
        <h3 className="text-sm font-semibold text-slate-100">{checklist.title}</h3>
        <EmphasisBadge show={emphasis} />
      </div>
      <p className="mb-3 text-[11px] text-slate-500">{checklist.subtitle} · 已自查 {done}/{checklist.items.length}</p>
      <ul className="space-y-1.5">
        {checklist.items.map((item) => {
          const checked = Boolean(ticks[item.id]);
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setTicks((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
                className={cn(
                  'flex w-full items-start gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors',
                  checked
                    ? 'border-emerald-300/30 bg-emerald-300/[0.07] text-emerald-100'
                    : 'border-white/[0.08] bg-white/[0.02] text-slate-300 hover:bg-white/[0.05]',
                )}
              >
                <span className={cn(
                  'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border',
                  checked ? 'border-emerald-300/60 bg-emerald-300/20 text-emerald-200' : 'border-white/[0.2] text-transparent',
                )}>
                  <CheckCircle2 className="h-3 w-3" />
                </span>
                <span className={cn(checked && 'line-through opacity-70')}>{item.text}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 rounded-lg border border-amber-300/20 bg-amber-300/[0.06] p-2.5">
        <p className="mb-1 flex items-center gap-1 text-[11px] font-medium text-amber-200"><Star className="h-3 w-3" />评分要点</p>
        <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-slate-300">
          {checklist.scoring.map((s) => <li key={s}>{s}</li>)}
        </ul>
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────
// 主组件
// ────────────────────────────────────────────────────────────

export function FinalPrepClient() {
  const { user, loading: authLoading } = useAuth();
  const [enrolledCourse, setEnrolledCourse] = useState<CourseCode | null>(null);
  const [className, setClassName] = useState<string | null>(null);
  const [previewCourse, setPreviewCourse] = useState<CourseCode>('0872');
  const [scopeLoaded, setScopeLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/course-scope', { cache: 'no-store' });
        if (res.ok) {
          const payload = (await res.json()) as {
            data?: { courseCode?: string | null; className?: string | null };
          };
          const code = payload.data?.courseCode;
          if (active && (code === '0872' || code === '3084')) {
            setEnrolledCourse(code);
            setPreviewCourse(code);
            setClassName(payload.data?.className ?? null);
          }
        }
      } catch { /* 未登录或接口异常时回退班级切换 */ }
      if (active) setScopeLoaded(true);
    })();
    return (): void => { active = false; };
  }, []);

  const isTeacher = user?.role === 'TEACHER' || user?.role === 'ADMIN';
  const activeCourse: CourseCode = isTeacher ? previewCourse : (enrolledCourse ?? previewCourse);
  const weightRows = EXAM_WEIGHTS[activeCourse];
  const skeletonRows = EXAM_SKELETON_BY_COURSE[activeCourse];
  const skeletonTotal = skeletonRows.reduce((sum, row) => sum + row.total, 0);
  const activeStrategies = activeCourse === '0872' ? QUESTION_TYPE_STRATEGIES_0872 : QUESTION_TYPE_STRATEGIES;

  if (authLoading || !scopeLoaded) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-5xl items-center justify-center px-4">
        <p className="text-sm text-slate-400">正在载入期末直通…</p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
      {/* 头部 */}
      <header className="mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-300/25 bg-cyan-300/10 text-cyan-200">
            <GraduationCap className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-slate-50">期末直通</h1>
            <p className="text-xs text-slate-400">
              2026 秋微控制器期末 · 考试结构 / 六题型攻略 / 综合应用30分特训 / 作图10分特训 / 各章考核点串讲
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {enrolledCourse && !isTeacher ? (
              <span className="rounded-full border border-emerald-300/30 bg-emerald-300/10 px-3 py-1 text-xs text-emerald-200">
                {className ?? ''} · {enrolledCourse} 班
              </span>
            ) : (
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-400">{isTeacher ? '教师视角：' : '预览班级：'}</span>
                <div className="inline-flex items-center rounded-full border border-cyan-300/30 bg-white/[0.04] p-0.5 text-xs">
                  {(['0872', '3084'] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setPreviewCourse(c)}
                      className={cn(
                        'min-h-7 rounded-full px-3 font-semibold transition',
                        activeCourse === c ? 'bg-cyan-300 text-[#001014]' : 'text-slate-300 hover:text-white',
                      )}
                    >
                      {c === '0872' ? '0872 智工' : '3084 机电'}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        {!user ? (
          <p className="mt-2 text-xs text-slate-500">
            内容按 2026 秋期末考查范围组织，登录后按所在班级显示复习重点层级。
          </p>
        ) : null}
        {/* 快速导航 */}
        <nav className="mt-4 flex flex-wrap gap-2" aria-label="期末直通目录">
          {[
            ['#review-plan', '自测闭环与易错点'],
            ['#structure', '考试结构'],
            ['#types', '五大题型与过程分'],
            ['#drills', '综合与读程特训'],
            ['#drawings', '作图10分特训'],
            ['#recap', '考核点串讲'],
          ].map(([href, label]) => (
            <a key={href} href={href} className={chipCls}>{label}</a>
          ))}
        </nav>
      </header>

      <div className="space-y-10">
        {/* 考前聚焦：对位模拟卷×2 + 重点清单 */}
        <section
          aria-label="考前聚焦对位模拟"
          className="rounded-2xl border border-cyan-300/35 bg-gradient-to-r from-cyan-950/60 via-slate-900/80 to-emerald-950/50 p-5 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/30 bg-cyan-300/15 px-2.5 py-0.5 text-xs font-semibold text-cyan-200">
                <Target className="h-3.5 w-3.5" />
                <span>考前聚焦 · 必刷两套（{activeCourse} 班）</span>
              </div>
              <h2 className="mt-2 flex items-center gap-2 text-lg font-bold text-slate-50">
                <Sparkles className="h-5 w-5 text-cyan-300" />
                <span>考前聚焦：对位模拟卷×2 + 重点清单</span>
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                把 700 多道变式题收敛成按期末题型与考点分布编排的两套 100 分模拟卷（非原题）与五区重点清单，附分步采分点与空白卷打印。
              </p>
            </div>
            <Link
              href="/aligned-mock"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-cyan-300 px-4 py-2.5 text-sm font-bold text-[#001014] transition hover:bg-cyan-200"
            >
              <span>立即进入对位模拟</span>
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        {/* 一键组卷与考前冲刺实战入口 */}
        <section
          aria-label="一键组卷与考前冲刺实战入口"
          className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50 via-white to-sky-50/70 p-5 shadow-sm sm:p-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900">
                <Zap className="h-5 w-5 text-amber-600" />
                <span>一键组卷与考前冲刺实战入口</span>
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                已融合 3084 往年作业测试与 2024/2025 经典真题变式，支持随机抽题组卷、自动判分与作图特训
              </p>
            </div>
            <span className="rounded-full border border-amber-200 bg-amber-100/80 px-3 py-1 text-xs font-semibold text-amber-900">
              考前自测直通车
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              href="/full-mock"
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-amber-400 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                    <GraduationCap className="h-3.5 w-3.5" />
                    全真模拟
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-amber-600" />
                </div>
                <h3 className="mt-2.5 text-sm font-bold text-slate-900">一键整卷全真模拟（100 分）</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  按教学大纲五大题型随机组卷，覆盖 120 分钟计时自测与分步评分细则核对
                </p>
              </div>
              <span className="mt-3 text-xs font-semibold text-amber-700">立即组卷 →</span>
            </Link>

            <Link
              href="/quiz?topic=final-objective"
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-sky-400 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-800">
                    <Calculator className="h-3.5 w-3.5" />
                    客观快刷
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-sky-600" />
                </div>
                <h3 className="mt-2.5 text-sm font-bold text-slate-900">一键客观组卷（26 题单选）</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  全四选一单选无判断，覆盖数制、复位、指令、DB/DW、中断定时与串口核心考点
                </p>
              </div>
              <span className="mt-3 text-xs font-semibold text-sky-700">开始刷题 →</span>
            </Link>

            <Link
              href="/wiring-exam"
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                    <CircuitBoard className="h-3.5 w-3.5" />
                    硬件作图
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-emerald-600" />
                </div>
                <h3 className="mt-2.5 text-sm font-bold text-slate-900">交互连线作图（10 分）</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  80C51 最小系统时钟与复位、CD4051、DAC0832、ADC0809、按键数码管净表判分
                </p>
              </div>
              <span className="mt-3 text-xs font-semibold text-emerald-700">进入作图 →</span>
            </Link>

            <Link
              href="/subjective"
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-violet-400 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-800">
                    <PenLine className="h-3.5 w-3.5" />
                    大题精练
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-violet-600" />
                </div>
                <h3 className="mt-2.5 text-sm font-bold text-slate-900">主观大题题库（110 题）</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  覆盖指令+机理说明、读程+过程追踪、定时/计数中断与串口帧耗时综合题
                </p>
              </div>
              <span className="mt-3 text-xs font-semibold text-violet-700">专练大题 →</span>
            </Link>
          </div>
        </section>

        {/* 面向学生复习状态的自测闭环与近期实测高频易错点 */}
        <SectionShell
          id="review-plan"
          icon={GraduationCap}
          title="考前自测冲刺闭环与近期实测高频易错点"
          subtitle="不要只看网页不交卷——先花 15 分钟交一套客观卷摸出盲区，再针对全班高频丢分原理逐项清零"
        >
          <div className="grid gap-3 md:grid-cols-3">
            <Card className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="rounded-full border border-cyan-300/30 bg-cyan-300/10 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-200">第 1 步 · 先测摸底</span>
                <span className="font-mono text-[11px] text-slate-400">约 15 分钟</span>
              </div>
              <h3 className="text-sm font-semibold text-slate-100">闭卷交完第 1 套客观自测，暴露真实盲区</h3>
              <p className="text-xs leading-relaxed text-slate-400">
                光看串讲容易误以为“都懂了”。先直接完成一套 26 题客观组卷并提交，让系统自动记录你的薄弱章节（实测显示完整重刷 2 遍以上的同学正确率可从 50% 左右提升至 90%+）。
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <Link href="/quiz?topic=final-objective" className={chipCls}>立即测一套客观卷</Link>
                <Link href="/tasks" className={chipCls}>查看我的学习任务</Link>
              </div>
            </Card>

            <Card className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="rounded-full border border-amber-300/30 bg-amber-300/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">第 2 步 · 专攻易错区</span>
                <span className="font-mono text-[11px] text-slate-400">近期实测高错 TOP 6</span>
              </div>
              <h3 className="text-sm font-semibold text-slate-100">重点清零平台近期自测错误率最高的 6 类原理</h3>
              <p className="text-xs leading-relaxed text-slate-400">
                ① 复位引脚 RST 高电平有效及复位初值（SP=07H、P0~P3=FFH、Bank 0）；② MOV / MOVX / MOVC 三空间区别与 SUBB 带借位减法（先 CLR C）；③ TMOD 控制字拼写与方式 2 硬件自动重装（THx→TLx）；④ 串口 TI/RI 必须软件清零与波特率/帧时计算；⑤ 外中断 ITx=1 下降沿与 RETI 复位优先级触发器；⑥ 数码管共阴/共阳段码与引脚开销。
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <a href="#drills" className={chipCls}>去交互特训算一遍</a>
                <a href="#drawings" className={chipCls}>核对最小系统作图</a>
              </div>
            </Card>

            <Card className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="rounded-full border border-emerald-300/30 bg-emerald-300/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">第 3 步 · 整卷练过程分</span>
                <span className="font-mono text-[11px] text-slate-400">按步拿分</span>
              </div>
              <h3 className="text-sm font-semibold text-slate-100">主观大题分步书写 + 100 分全真限时自评</h3>
              <p className="text-xs leading-relaxed text-slate-400">
                大题按步骤给分：写指令题附上寻址/标志位说明句，读程序题先列关键寄存器或内存初值追踪，综合题先把 TMOD/SCON 控制字和初值算式写清，确保每一步过程分稳拿到手。
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <Link href="/subjective" className={chipCls}>大题分步自评</Link>
                <Link href="/full-mock" className={chipCls}>100分整卷模拟</Link>
              </div>
            </Card>
          </div>
        </SectionShell>

        {/* A. 考试结构 */}
        <SectionShell id="structure" icon={ListChecks} title="A · 考试结构（100 分）" subtitle="题型骨架 + 各章复习重点层级，星级越高越优先">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <p className="mb-3 text-xs font-medium text-slate-300">题型骨架（合计 {skeletonTotal} 分）</p>
              <div className="space-y-2">
                {skeletonRows.map((row) => (
                  <div key={row.label}>
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="text-slate-300">{row.label}<span className="ml-2 text-slate-500">{row.detail}</span></span>
                      <span className="font-mono text-slate-200">{row.total} 分</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                      <div className="h-full rounded-full bg-gradient-to-r from-cyan-400/70 to-cyan-300/40" style={{ width: `${(row.total / skeletonTotal) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
            <Card>
              <p className="mb-3 text-xs font-medium text-slate-300">
                各章复习重点层级
              </p>
              <div className="space-y-1.5">
                {weightRows.map((row) => (
                  <div key={row.key} className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-1.5">
                    <span className="text-xs text-slate-300">{row.label}</span>
                    <span className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400">{row.stars === 3 ? '核心重点' : row.stars === 2 ? '重点' : '掌握'}</span>
                      <Stars count={row.stars} />
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="text-[11px] text-slate-500">复习优先级：</span>
                {(activeCourse === '3084' ? [...EXAM_PRIORITY_ORDER, '第10章', '第11章'] : EXAM_PRIORITY_ORDER).map((p, i) => (
                  <span key={p} className="rounded-full border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[11px] text-slate-300">
                    {i + 1}. {p}
                  </span>
                ))}
              </div>
            </Card>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            {activeCourse === '3084'
              ? '本学期（3084 机电）考核范围：第1~6章核心 + 串口通信 + CD4051/DAC0832/ADC0809 + LED/按键 + 第10章电机控制与常用外部电路（开关量隔离续流 / 直流PWM与H桥 / 步进电机）+ 第11章系统可靠性（故障时期分类、电源抗干扰与监控看门狗区分）；并行存储器扩展与 LCD1602 本期不作考核要求。'
              : '本学期（0872）考核范围：第1~6章核心 + 串口通信 + CD4051/DAC0832/ADC0809 + LED/按键；并行存储器扩展、步进/直流电机本期不作考核要求（平台内标注为「拓展」，学有余力可自学）。'}
          </p>
        </SectionShell>

        {/* B. 题型与过程分攻略 */}
        <SectionShell id="types" icon={PenLine} title="B · 五大题型与过程分攻略" subtitle="每种题型考什么、步骤过程分怎么拿满、去哪练">
          <div className="grid gap-3 md:grid-cols-2">
            {activeStrategies.map((s) => (
              <Card key={s.id}>
                <div className="mb-1 flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-100">{s.title}</h3>
                  <span className="font-mono text-[11px] text-cyan-200">{s.score}</span>
                </div>
                <p className="mb-1.5 text-xs text-slate-400"><span className="text-slate-500">考什么：</span>{s.what}</p>
                <p className="mb-3 text-xs text-slate-400"><span className="text-slate-500">怎么拿分：</span>{s.how}</p>
                <div className="flex flex-wrap gap-1.5">
                  {s.links.map((l) => (
                    <Link key={l.href + l.label} href={l.href} className={chipCls}>
                      {l.label}<ChevronRight className="h-3 w-3" />
                    </Link>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </SectionShell>

        {/* C. 综合应用30分特训 */}
        <SectionShell id="drills" icon={Calculator} title="C · 综合应用 30 分特训" subtitle="交互计算器：先算参数，再套模板写程序">
          <ComprehensiveDrills activeCourse={activeCourse} />
        </SectionShell>

        {/* D. 作图10分特训 */}
        <SectionShell id="drawings" icon={CircuitBoard} title="D · 作图 10 分特训" subtitle="CD4051 通道定位 + 三张点击自查清单">
          <Cd4051Drill activeCourse={activeCourse} />
        </SectionShell>

        {/* E. 期末串讲 */}
        <SectionShell id="recap" icon={BookOpen} title="E · 各章考核点串讲" subtitle="按课程目标（CO1~CO4）与教学大纲整理：每章考核什么 / 什么题型 / 去哪练">
          <div className="space-y-3">
            {CHAPTER_RECAPS.filter((recap) => !recap.onlyCourse || recap.onlyCourse === activeCourse).map((recap, idx) => (
              <Card key={recap.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border border-cyan-300/30 bg-cyan-300/10 text-[11px] font-semibold text-cyan-200">
                    {idx + 1}
                  </span>
                  <h3 className="text-sm font-semibold text-slate-100">{recap.chapterLabel}</h3>
                  <span className="rounded-full border border-emerald-300/25 bg-emerald-300/[0.08] px-2 py-0.5 text-[11px] text-emerald-200">课程目标 {recap.objective}</span>
                  <span className="rounded-full border border-white/[0.12] bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-cyan-200">{recapExamLabel(recap.stars)}</span>
                  <span className="text-[11px] text-slate-500">{recap.examTypes}</span>
                </div>
                <ul className="mt-2.5 space-y-1.5">
                  {recap.points.map((p) => (
                    <li key={p.slice(0, 24)} className="flex items-start gap-2 text-xs leading-relaxed text-slate-300">
                      <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300/80" />
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {recap.links.map((l) => (
                    <Link key={l.href + l.label} href={l.href} className={chipCls}>
                      {l.label}<ChevronRight className="h-3 w-3" />
                    </Link>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </SectionShell>

        <footer className="pb-4 text-center text-[11px] text-slate-600">
          期末直通 · 芯智育才 · 例题数值均为教学示例
        </footer>
      </div>
    </div>
  );
}
