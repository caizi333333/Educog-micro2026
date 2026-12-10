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
  Star,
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
  EXAM_SKELETON,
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
  SEGMENT_HEX,
  SEG_KEY_COUNT_PROGRAM,
  adcCode,
  adcVoltage,
  cd4051Locate,
  dacCode,
  dacFullScale,
  dacVoltage,
  planSerialBaud,
  planSquareWave,
  segmentCode,
  segmentSelfTest,
  segmentTable,
  type Cd4051Channels,
  type SegmentChallenge,
  type SegmentPolarity,
  type SerialBaudInput,
  type SquareWaveInput,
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
    examTypes: '单选 / 判断为主，穿插在综合题里',
    points: [
      '第1章：单片机 = CPU+存储器+I/O 集成在一片的定义（区别于 MPU）；二进制↔十进制↔十六进制互转；补码 = 256−|x|（负数）；压缩 BCD 每位十进制占 4 位；ASCII \'0\'=30H、\'A\'=41H、\'a\'=61H。',
      '第2章：内部五大部件（CPU/ROM/RAM/定时计数/中断串口）；40 引脚 VCC、20 引脚 GND；哈佛结构程序与数据空间分立；复位后 PC=0000H、SP=07H、P0~P3=FFH、其余 SFR 多为 00H。',
      '存储器组织必背：工作寄存器区 00H–1FH 分 4 组由 RS1RS0 选组（复位默认第 0 组）；位寻址区 20H–2FH 共 128 位；SFR 在 80H–FFH、地址能被 8 整除的才可位寻址；P0 作 I/O 需外接上拉、兼作低 8 位地址/数据复用；P2 输出高 8 位地址；P3 各引脚第二功能（P3.0 RXD、P3.1 TXD、P3.2 /INT0、P3.3 /INT1、P3.4 T0、P3.5 T1、P3.6 /WR、P3.7 /RD）；准双向口读引脚前先写 1；/EA=1 先用片内 ROM；机器周期 = 12 个振荡周期（12MHz→1μs）。',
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
    examTypes: '单选 / 判断 / 写指令 / 读程分析',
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
      '伪指令 ORG/END/DB/DW/EQU 各自作用（DB/DW 在程序存储器造表）；顺序、分支、循环、子程序四种基本结构的识读。',
      '延时计算：DJNZ 一条 2 个机器周期，单层循环 ≈ 2×初值 个机器周期，嵌套循环按内外层相乘再换算微秒（12MHz 时 1 机器周期 = 1μs）。',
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
    examTypes: '单选 / 判断 / 综合应用大题',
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
    examTypes: '单选 / 判断 / 综合应用',
    points: [
      '通信概念先分清：异步 vs 同步、单工/半双工/全双工、波特率 = 每秒位数（含起止位）、起始位低电平；方式0 同步移位可扩展并行 I/O。',
      '四种方式：方式1 = 10 位帧、波特率可变由 T1 方式2 产生；方式2/3 = 11 位帧带第 9 位（TB8 发、RB8 收，多机通信 SM2 配合）；SCON 各位 SM0 SM1 SM2 REN TB8 RB8 TI RI 的作用；REN=1 才允许接收；TI/RI 必须软件清零；SBUF 物理上是收发两个独立缓冲器共用一个地址。',
      '波特率计算必考：TH1 = 256 − fosc·2^SMOD/(384·波特率)，SMOD=1 波特率加倍；11.0592MHz 能整除标准波特率（9600→FDH、4800→FAH、2400→F4H），12MHz 有误差。',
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
    examTypes: '单选 / 判断 / 作图 / 综合应用',
    points: [
      'CD4051 8选1：C B A 三根地址线选通道、INH=0 才导通；多片扩展必算：片号 = 通道号÷8、片内通道 = 通道号 mod 8；32 路用 4 片 +74LS139（2-4 译码）、64 路用 8 片 +74LS138（3-8 译码）；作图题关键是译码器输出接各片 INH。',
      'DAC0832：8 位、双缓冲（输入寄存器+DAC 寄存器两级）结构、直通/单缓冲/双缓冲三种接法；Vout = −VREF·D/256、满码只到 255/256 达不到满幅；填表题会给电压反求数字量 D；三角波/锯齿波靠循环增减数字量输出。',
      'ADC0809：8 路 8 位逐次逼近、转换时间约 100μs；ADDA/ADDB/ADDC 选通道、ALE 锁存、START 正脉冲启动、EOC=1 表示转换结束、OE=1 才能读数；量化关系 1LSB = VREF/256，VREF=5.12V 时 1LSB=20mV；量化误差 ±1/2LSB 的概念；查询与中断两种读数方式。',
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
    examTypes: '单选 / 判断 / 作图 / 综合应用',
    points: [
      '共阴段码 0~9 = 3FH 06H 5BH 4FH 66H 6DH 7DH 07H 7FH 6FH 要默写，共阳为其按位取反；共阴高电平点亮、共阳低电平点亮；静态显示每位数独立驱动，动态扫描分时复用段线、刷新率 50Hz 以上才不闪，位选与段选要配合。',
      '按键抖动一般 5~10ms，延时消抖常取 10~20ms；独立按键一键一线；矩阵键盘 4×4 只占 8 根线，扫描原理 = 行线逐行输出低电平、读列线判断，键值 = 行号×4+列号；/INT0 中断方式接按键常用于计数类综合题。',
    ],
    links: [
      { label: '人机接口刷题', href: '/quiz?chapter=8' },
      { label: '段码自测', href: '#drills' },
      { label: '按键+数码管清单', href: '#drawings' },
    ],
  },
];

const DRILL_ORDER = ['square-wave', 'serial-send', 'seg-key-count', 'dac-triangle', 'adc-scan'] as const;
type DrillId = (typeof DRILL_ORDER)[number];

const DRILL_TITLES: Record<DrillId, { title: string; subtitle: string; icon: typeof Timer }> = {
  'square-wave': { title: '定时器方波发生器', subtitle: '综合应用 · 方式1/方式2 初值与中断次数', icon: Timer },
  'serial-send': { title: '串口发送波特率', subtitle: '综合应用 · TH1 计算与收发程序', icon: Zap },
  'seg-key-count': { title: '数码管段码 + 按键计数', subtitle: '综合应用 · 共阴/共阳段码与 /INT0 计数', icon: Keyboard },
  'dac-triangle': { title: 'DAC0832 三角波', subtitle: '综合应用 · 电压↔数字量换算', icon: Cpu },
  'adc-scan': { title: 'ADC0809 八通道扫描', subtitle: '综合应用 · 电压↔8位码换算', icon: CircuitBoard },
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
// C2 串口发送
// ────────────────────────────────────────────────────────────

function SerialDrill() {
  const [foscMHz, setFoscMHz] = useState<SerialBaudInput['foscMHz']>(11.0592);
  const [smod, setSmod] = useState<0 | 1>(0);
  const [baudText, setBaudText] = useState('9600');
  const baud = Number(baudText);
  const result = useMemo(
    () => planSerialBaud({ foscMHz, smod, baud: Number.isFinite(baud) && baud > 0 ? baud : 1 }),
    [foscMHz, smod, baud],
  );

  return (
    <Card>
      <div className="grid gap-3 sm:grid-cols-3">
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
              <CodeBlock code={result.program} title="方式1 · 发送 30H 起 8 字节 · 查询 TI" />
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
// 综合应用30分特训容器
// ────────────────────────────────────────────────────────────

function ComprehensiveDrills({ activeCourse }: { activeCourse: CourseCode }) {
  const emphasis = SHOW_CLASS_EMPHASIS ? CLASS_EMPHASIS[activeCourse] : null;
  const drillBody: Record<DrillId, ReactNode> = {
    'square-wave': <SquareWaveDrill />,
    'serial-send': <SerialDrill />,
    'seg-key-count': <SegKeyDrill />,
    'dac-triangle': <DacDrill />,
    'adc-scan': <AdcDrill />,
  };
  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-400">
        六种综合题型都要练：方波/计数、串口收发、数码管扫描、DAC/ADC 接口编程。下方五个计算器覆盖其中高频参数，做题前先把初值、波特率、段码、量化码算出来再套模板。
      </p>
      {DRILL_ORDER.map((id) => {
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
        <p className="mb-2 text-xs font-medium text-slate-300">连线闯关入口（先在仿真里拖一遍再画图）</p>
        <div className="flex flex-wrap gap-2">
          <Link href="/resources/course/courseware/u8/u8-cd4051-wiring-game.html" className={chipCls}>
            CD4051 模拟通道闯关 <ChevronRight className="h-3.5 w-3.5" />
          </Link>
          <Link href="/resources/course/courseware/u8/u8-adc0809-wiring-game.html" className={chipCls}>
            ADC0809 接口闯关 <ChevronRight className="h-3.5 w-3.5" />
          </Link>
          <Link href="/lesson-notes?note=u8-cd4051-wiring-game" className={chipCls}>CD4051 讲解笔记</Link>
          <Link href="/lesson-notes?note=u8-adc0809-wiring-game" className={chipCls}>ADC0809 讲解笔记</Link>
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
            setClassName(payload.data?.className ?? null);
          }
        }
      } catch { /* 未登录或接口异常时回退班级切换 */ }
      if (active) setScopeLoaded(true);
    })();
    return (): void => { active = false; };
  }, []);

  const activeCourse: CourseCode = enrolledCourse ?? previewCourse;
  const weightRows = EXAM_WEIGHTS[activeCourse];
  const skeletonTotal = EXAM_SKELETON.reduce((sum, row) => sum + row.total, 0);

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
            {enrolledCourse ? (
              <span className="rounded-full border border-emerald-300/30 bg-emerald-300/10 px-3 py-1 text-xs text-emerald-200">
                {className ?? ''} · {enrolledCourse} 班
              </span>
            ) : (
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-500">预览班级：</span>
                <div className="inline-flex items-center rounded-full border border-white/[0.1] bg-white/[0.03] p-0.5 text-xs">
                  {(['0872', '3084'] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setPreviewCourse(c)}
                      className={cn(
                        'min-h-7 rounded-full px-2.5 font-medium',
                        previewCourse === c ? 'bg-cyan-300/20 text-cyan-100' : 'text-slate-400 hover:text-slate-200',
                      )}
                    >
                      {c}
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
            ['#structure', '考试结构'],
            ['#types', '六题型攻略'],
            ['#drills', '综合30分特训'],
            ['#drawings', '作图10分特训'],
            ['#recap', '考核点串讲'],
          ].map(([href, label]) => (
            <a key={href} href={href} className={chipCls}>{label}</a>
          ))}
        </nav>
      </header>

      <div className="space-y-10">
        {/* A. 考试结构 */}
        <SectionShell id="structure" icon={ListChecks} title="A · 考试结构（100 分）" subtitle="题型骨架 + 各章复习重点层级，星级越高越优先">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <p className="mb-3 text-xs font-medium text-slate-300">题型骨架（合计 {skeletonTotal} 分）</p>
              <div className="space-y-2">
                {EXAM_SKELETON.map((row) => (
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
                {EXAM_PRIORITY_ORDER.map((p, i) => (
                  <span key={p} className="rounded-full border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[11px] text-slate-300">
                    {i + 1}. {p}
                  </span>
                ))}
              </div>
            </Card>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            本学期考核范围：第1~6章核心 + 串口通信 + CD4051/DAC0832/ADC0809 + LED/按键；并行存储器扩展、步进/直流电机本期不作考核要求（平台内标注为「拓展」，学有余力可自学）。
          </p>
        </SectionShell>

        {/* B. 六题型攻略 */}
        <SectionShell id="types" icon={PenLine} title="B · 六题型攻略" subtitle="每种题型考什么、怎么拿分、去哪练">
          <div className="grid gap-3 md:grid-cols-2">
            {QUESTION_TYPE_STRATEGIES.map((s) => (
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
            {CHAPTER_RECAPS.map((recap, idx) => (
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
