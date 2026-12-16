/**
 * 期末直通 · 综合应用 30 分特训与作图 10 分特训的纯函数库。
 *
 * 全部数值均为教学示例（刻意避开真题原题数字），可在 /final-prep 页面交互计算。
 * 不含任何 docs/考试锚点 题库内容。
 */

// ────────────────────────────────────────────────────────────
// C1 定时器方波发生器 planSquareWave
// ────────────────────────────────────────────────────────────

export type SquareWaveTimer = 'T0' | 'T1';
export type SquareWaveMode = 1 | 2;
export type SquareWaveFosc = 12 | 6 | 11.0592;

export type SquareWaveInput = {
  timer: SquareWaveTimer;
  mode: SquareWaveMode;
  foscMHz: SquareWaveFosc;
  /** 方波周期，毫秒 */
  periodMs: number;
};

export type SquareWavePlan = {
  ok: true;
  timer: SquareWaveTimer;
  mode: SquareWaveMode;
  foscMHz: SquareWaveFosc;
  periodMs: number;
  /** 机器周期，微秒 */
  tcyUs: number;
  /** 半周期，微秒 */
  halfUs: number;
  /** 基准定时，微秒（方式1=最大可用间隔；方式2=计数×Tcy） */
  baseUs: number;
  /** 基准定时，毫秒（展示用） */
  baseMs: number;
  /** 方式1：单次定时所需机器周期数；方式2：8 位计数初值 c */
  counts: number;
  /** 装入 TH/TL 的初值（方式1=65536-counts；方式2=256-c） */
  reload: number;
  th: string;
  tl: string;
  /** 半周期内需要的中断次数 N（1~255） */
  interruptCount: number;
  tmod: string;
  vector: string;
  et: 'ET0' | 'ET1';
  tr: 'TR0' | 'TR1';
  steps: string[];
  program: string;
};

export type SquareWaveError = { ok: false; error: string };
export type SquareWaveResult = SquareWavePlan | SquareWaveError;

const MODE1_BASE_MS = [50, 100, 25, 20, 10, 5, 4, 2, 1] as const;
const MODE2_COUNTS = [200, 250, 100, 125, 50, 40, 25, 20, 10] as const;

const TIMER_TMOD: Record<SquareWaveTimer, Record<SquareWaveMode, string>> = {
  T0: { 1: '01H', 2: '02H' },
  T1: { 1: '10H', 2: '20H' },
};

const TIMER_VECTOR: Record<SquareWaveTimer, string> = { T0: '000BH', T1: '001BH' };
const TIMER_ET: Record<SquareWaveTimer, 'ET0' | 'ET1'> = { T0: 'ET0', T1: 'ET1' };
const TIMER_TR: Record<SquareWaveTimer, 'TR0' | 'TR1'> = { T0: 'TR0', T1: 'TR1' };

function isInt(value: number): boolean {
  return Number.isFinite(value) && Math.abs(value - Math.round(value)) < 1e-6;
}

/** 展示用纯十六进制：'3C'、'B0'、'FD'（不补前导 0） */
function formatPlainHex(value: number, digits = 2): string {
  return Math.max(0, Math.min(0xffff, Math.round(value)))
    .toString(16)
    .toUpperCase()
    .padStart(digits, '0');
}

/** 汇编立即数：A~F 开头补前导 0，如 0B0、0FD；3C、9E 不变 */
function formatAsmHex(value: number, digits = 2): string {
  const hex = formatPlainHex(value, digits);
  return /^[A-F]/.test(hex) ? `0${hex}` : hex;
}

function asmByteHex(value: number): string {
  return `${formatAsmHex(value, 2)}H`;
}

function formatCountHex(value: number): string {
  return `#${asmByteHex(value)}`;
}

/** 展示用字节十六进制：'FDH'、'7BH'（无前导 0） */
function formatByteHex(value: number): string {
  return `${formatPlainHex(value, 2)}H`;
}

function buildSquareWaveProgram(
  plan: Omit<SquareWavePlan, 'steps' | 'program'>,
  reloadValue: number,
): string {
  const t = plan.timer;
  const digit = t === 'T0' ? '0' : '1';
  // 方式1：TH=高字节、TL=低字节；方式2：TH=TL=同一字节初值
  const thByte = plan.mode === 1 ? reloadValue >> 8 : reloadValue;
  const tlByte = plan.mode === 1 ? reloadValue & 0xff : reloadValue;
  const thAsm = asmByteHex(thByte);
  const tlAsm = asmByteHex(tlByte);
  const n = formatCountHex(plan.interruptCount);
  const lines: string[] = [
    '        ORG   0000H',
    '        LJMP  MAIN',
    `        ORG   ${TIMER_VECTOR[t]}`,
    `        LJMP  ${t}_ISR`,
    '        ORG   0030H',
    'MAIN:   MOV   SP, #60H',
    `        MOV   TMOD, #${plan.tmod}`,
    `        MOV   TH${digit}, #${thAsm}`,
    `        MOV   TL${digit}, #${tlAsm}`,
    `        MOV   R7, ${n}      ; 半周期内中断次数 N=${plan.interruptCount}`,
    `        SETB  ${plan.et}`,
    '        SETB  EA',
    `        SETB  ${plan.tr}`,
    '        SJMP  $',
  ];
  if (plan.mode === 1) {
    lines.push(
      `${t}_ISR: MOV   TH${digit}, #${thAsm}      ; 方式1 必须软件重装初值`,
      `        MOV   TL${digit}, #${tlAsm}`,
    );
  } else {
    lines.push(`${t}_ISR:               ; 方式2 自动重装，无需重装初值`);
  }
  lines.push(
    '        DJNZ  R7, EXIT',
    `        MOV   R7, ${n}`,
    '        CPL   P1.0',
    'EXIT:   RETI',
  );
  return lines.join('\n');
}

/**
 * 方波发生：半周期 = N 次「基准定时」，中断服务程序里翻转 P1.0。
 * 方式1 在 [50,100,25,20,10,5,4,2,1] ms 基准间隔里取第一个可行解；
 * 方式2 在给定 8 位计数序列里取第一个可行解。都不可行返回错误说明。
 */
export function planSquareWave(input: SquareWaveInput): SquareWaveResult {
  const { timer, mode, foscMHz, periodMs } = input;
  if (!Number.isFinite(periodMs) || periodMs <= 0) {
    return { ok: false, error: '周期必须为正数（毫秒）' };
  }
  const tcyUs = 12 / foscMHz;
  const halfUs = (periodMs * 1000) / 2;
  const halfMs = periodMs / 2;
  const tmod = TIMER_TMOD[timer][mode];
  const vector = TIMER_VECTOR[timer];
  const et = TIMER_ET[timer];
  const tr = TIMER_TR[timer];

  if (mode === 1) {
    for (const baseMs of MODE1_BASE_MS) {
      const baseUs = baseMs * 1000;
      if (baseUs > 65536 * tcyUs + 1e-6) continue;
      const counts = (baseUs * foscMHz) / 12;
      if (!isInt(counts)) continue;
      const nFloat = halfUs / baseUs;
      if (!isInt(nFloat)) continue;
      const n = Math.round(nFloat);
      if (n < 1 || n > 255) continue;
      const countsInt = Math.round(counts);
      const reload = 65536 - countsInt;
      const th = formatPlainHex(reload >> 8);
      const tl = formatPlainHex(reload & 0xff);
      const base: Omit<SquareWavePlan, 'steps' | 'program'> = {
        ok: true, timer, mode, foscMHz, periodMs,
        tcyUs, halfUs, baseUs, baseMs,
        counts: countsInt, reload, th, tl,
        interruptCount: n, tmod, vector, et, tr,
      };
      const steps = [
        `机器周期 Tcy = 12 ÷ ${foscMHz}MHz ≈ ${tcyUs.toFixed(4)}μs`,
        `半周期 = ${periodMs}ms ÷ 2 = ${halfMs}ms`,
        `方式1 基准定时取 ${baseMs}ms：计数值 = ${baseUs}μs ÷ ${tcyUs.toFixed(4)}μs = ${countsInt}（≤65536）`,
        `初值 = 65536 − ${countsInt} = ${reload} = ${formatPlainHex(reload, 4)}H → TH${timer === 'T0' ? '0' : '1'}=${th}H，TL${timer === 'T0' ? '0' : '1'}=${tl}H`,
        `中断次数 N = ${halfMs}ms ÷ ${baseMs}ms = ${n}（1~255 之间）`,
        `TMOD=${tmod}，向量 ${vector}，${et}/${tr}，中断里翻转 P1.0 得 ${periodMs}ms 方波`,
      ];
      return { ...base, steps, program: buildSquareWaveProgram(base, reload) };
    }
    return {
      ok: false,
      error: '方式1 在给定基准间隔内拼不出该半周期（计数超 65536 或 N 超 255），请调整周期或改用方式2/双字节计数。',
    };
  }

  for (const c of MODE2_COUNTS) {
    const baseUs = (c * 12) / foscMHz;
    const nFloat = halfUs / baseUs;
    if (!isInt(nFloat)) continue;
    const n = Math.round(nFloat);
    if (n < 1 || n > 255) continue;
    const reload = 256 - c;
    const th = formatPlainHex(reload);
    const tl = th;
    const baseMs = baseUs / 1000;
    const base: Omit<SquareWavePlan, 'steps' | 'program'> = {
      ok: true, timer, mode, foscMHz, periodMs,
      tcyUs, halfUs, baseUs, baseMs,
      counts: c, reload, th, tl,
      interruptCount: n, tmod, vector, et, tr,
    };
    const steps = [
      `机器周期 Tcy = 12 ÷ ${foscMHz}MHz ≈ ${tcyUs.toFixed(4)}μs`,
      `半周期 = ${periodMs}ms ÷ 2 = ${halfMs}ms`,
      `方式2 取 8 位计数 c=${c}：单次定时 = ${c} × ${tcyUs.toFixed(4)}μs ≈ ${baseUs.toFixed(1)}μs（自动重装）`,
      `初值 TH=TL=${formatByteHex(reload)}（256 − ${c}），只需初始化一次`,
      `中断次数 N = ${halfMs}ms ÷ ${baseMs.toFixed(3)}ms = ${n}（1~255 之间）`,
      `TMOD=${tmod}，向量 ${vector}，${et}/${tr}，中断里翻转 P1.0 得 ${periodMs}ms 方波`,
    ];
    return { ...base, steps, program: buildSquareWaveProgram(base, reload) };
  }
  return {
    ok: false,
    error: '方式2 单次定时太短，N 超过 255，需双字节计数或改用方式1。',
  };
}

// ────────────────────────────────────────────────────────────
// C2 串口发送 planSerialBaud
// ────────────────────────────────────────────────────────────

export type SerialBaudInput = {
  foscMHz: SquareWaveFosc;
  /** SMOD：PCON 第 7 位，0 或 1 */
  smod: 0 | 1;
  baud: number;
  /** 收发模式：默认 send（查询 TI 发送），可选 receive（查询 RI 接收） */
  direction?: 'send' | 'receive';
};

export type SerialFrameTimePlan = {
  ok: true;
  baud: number;
  byteCount: number;
  bitsPerFrame: 10;
  totalBits: number;
  durationMs: number;
  limitMs: number;
  withinLimit: boolean;
  steps: string[];
};

export type SerialFrameTimeResult = SerialFrameTimePlan | { ok: false; error: string };

/**
 * 串口方式 1（8N1：1 起始位 + 8 数据位 + 1 停止位 = 10 位/帧）连续无帧间隙传输耗时计算。
 */
export function planSerialFrameTime(input: { baud: number; byteCount: number; limitMs: number }): SerialFrameTimeResult {
  const { baud, byteCount, limitMs } = input;
  if (!Number.isFinite(baud) || baud <= 0) return { ok: false, error: '波特率必须为正数' };
  if (!Number.isInteger(byteCount) || byteCount <= 0 || byteCount > 4096) {
    return { ok: false, error: '字节数须为 1~4096 的正整数' };
  }
  if (!Number.isFinite(limitMs) || limitMs <= 0) return { ok: false, error: '给定时限（ms）必须为正数' };
  const bitsPerFrame = 10 as const;
  const totalBits = bitsPerFrame * byteCount;
  const durationMs = (totalBits / baud) * 1000;
  const withinLimit = durationMs <= limitMs + 1e-9;
  const steps = [
    `方式 1（8N1）每字节帧长 = 1 位起始位 + 8 位数据位 + 1 位停止位 = 10 位`,
    `连续传输 ${byteCount} 字节总位数 = 10 × ${byteCount} = ${totalBits} bit`,
    `传输时间 t = ${totalBits} ÷ ${baud} s ≈ ${(totalBits / baud).toFixed(5)} s = ${durationMs.toFixed(2)} ms`,
    `判定：${durationMs.toFixed(2)} ms ${withinLimit ? '≤' : '>'} ${limitMs} ms → ${withinLimit ? '能在时限内传完' : '不能在时限内传完'}`,
  ];
  return { ok: true, baud, byteCount, bitsPerFrame, totalBits, durationMs, limitMs, withinLimit, steps };
}

export type PulseCounterInput = {
  counter: SquareWaveTimer;
  /** 每满多少个外部脉冲翻转一次输出引脚（方式 2：1~255） */
  batchCount: number;
  portPin?: string;
};

export type PulseCounterPlan = {
  ok: true;
  counter: SquareWaveTimer;
  pinInput: 'P3.4（T0）' | 'P3.5（T1）';
  batchCount: number;
  reload: number;
  thHex: string;
  tmod: string;
  vector: string;
  et: 'ET0' | 'ET1';
  tr: 'TR0' | 'TR1';
  portPin: string;
  afterFirstBatch: { pulses: number; tlHex: string; pinLevel: 1 };
  afterSecondBatch: { pulses: number; tlHex: string; pinLevel: 0 };
  steps: string[];
  program: string;
};

export type PulseCounterResult = PulseCounterPlan | { ok: false; error: string };

/**
 * 定时/计数器方式 2（8 位自动重装）外部脉冲计数（C/T=1）中断分频：
 * 启动前输出引脚置 0，每计满 batchCount 个有效负跳变溢出中断一次并翻转输出引脚。
 */
export function planPulseCounter(input: PulseCounterInput): PulseCounterResult {
  const { counter, batchCount, portPin = 'P1.1' } = input;
  if (!Number.isInteger(batchCount) || batchCount < 1 || batchCount > 255) {
    return { ok: false, error: '方式 2 为 8 位自动重装计数，单批脉冲数须在 1~255 之间' };
  }
  const reload = 256 - batchCount;
  const thHex = formatPlainHex(reload, 2);
  const thAsm = asmByteHex(reload);
  const digit = counter === 'T0' ? '0' : '1';
  const tmod = counter === 'T0' ? '06H' : '60H';
  const vector = TIMER_VECTOR[counter];
  const et = TIMER_ET[counter];
  const tr = TIMER_TR[counter];
  const pinInput = counter === 'T0' ? 'P3.4（T0）' : 'P3.5（T1）';
  const steps = [
    `控制位依据（${counter}）：仅软件启停 GATE=0；计外部引脚脉冲 C/T=1；方式 2（8 位自动重装）M1=1、M0=0（未用另一路全置 0）→ TMOD = ${tmod}`,
    `计数初值列式：X = 2^8 − ${batchCount} = 256 − ${batchCount} = ${reload} = ${thHex}H → TH${digit} = ${thHex}H，TL${digit} = ${thHex}H`,
    `中断向量入口：${counter} 溢出中断入口地址为 ${vector}，开中断 ${et}=1、EA=1，启动前 CLR ${portPin}`,
    `状态验算：方式 2 溢出时硬件自动将 TH${digit} 重装入 TL${digit}；故第 ${batchCount} 个脉冲中断结束后 TL${digit}=${thHex}H、${portPin}=1；第 ${batchCount * 2} 个脉冲中断结束后 TL${digit}=${thHex}H、${portPin}=0`,
  ];
  const program = [
    '        ORG   0000H',
    '        LJMP  MAIN',
    `        ORG   ${vector}`,
    `        LJMP  ${counter}_ISR`,
    '        ORG   0100H',
    `MAIN:   CLR   ${portPin}          ; 启动前输出初态置 0`,
    `        MOV   TMOD, #${tmod}      ; ${counter} 外部计数方式 2（自动重装）`,
    `        MOV   TH${digit}, #${thAsm}      ; 自动重装值 256-${batchCount}=${reload}`,
    `        MOV   TL${digit}, #${thAsm}      ; 首次计数初值`,
    `        SETB  ${et}`,
    '        SETB  EA',
    `        SETB  ${tr}          ; 启动 ${counter} 外部脉冲计数`,
    '        SJMP  $',
    `${counter}_ISR: CPL   ${portPin}          ; 每满 ${batchCount} 个脉冲自动重装并翻转一次`,
    '        RETI',
    '        END',
  ].join('\n');

  return {
    ok: true,
    counter,
    pinInput,
    batchCount,
    reload,
    thHex,
    tmod,
    vector,
    et,
    tr,
    portPin,
    afterFirstBatch: { pulses: batchCount, tlHex: thHex, pinLevel: 1 },
    afterSecondBatch: { pulses: batchCount * 2, tlHex: thHex, pinLevel: 0 },
    steps,
    program,
  };
}

export type SerialBaudPlan = {
  ok: true;
  foscMHz: number;
  smod: 0 | 1;
  baud: number;
  /** 256 − TH1 的计数值（四舍五入后） */
  reloadCounts: number;
  th1: string;
  /** 理论精确值 256 − fosc·2^SMOD/(384·baud) */
  exactTh1: number;
  actualBaud: number;
  errorPercent: number;
  steps: string[];
  program: string;
};

export type SerialBaudError = { ok: false; error: string };
export type SerialBaudResult = SerialBaudPlan | SerialBaudError;

export function planSerialBaud(input: SerialBaudInput): SerialBaudResult {
  const { foscMHz, smod, baud, direction = 'send' } = input;
  if (!Number.isFinite(baud) || baud <= 0) return { ok: false, error: '波特率必须为正数' };
  const smodFactor = 2 ** smod;
  // 计数值先取整再反推 TH1：与教材「先算 256−TH1 再定 TH1」的口径一致。
  const reloadCounts = Math.round((foscMHz * 1_000_000 * smodFactor) / (384 * baud));
  if (reloadCounts < 1 || reloadCounts > 255) {
    return { ok: false, error: `计数值 ${reloadCounts} 超出 1~255，换晶振或波特率后重算` };
  }
  const th1Value = 256 - reloadCounts;
  const th1 = formatByteHex(th1Value);
  const exactTh1 = 256 - (foscMHz * 1_000_000 * smodFactor) / (384 * baud);
  const actualBaud = (foscMHz * 1_000_000 * smodFactor) / (384 * reloadCounts);
  const errorPercent = ((actualBaud - baud) / baud) * 100;
  const th1Asm = asmByteHex(th1Value);
  const program = direction === 'receive'
    ? [
        '        MOV   SCON, #50H      ; 方式1（SM0SM1=01），REN=1 允许接收',
        smod === 1
          ? '        ORL   PCON, #80H      ; SMOD=1（波特率加倍）'
          : '        ANL   PCON, #7FH      ; SMOD=0（不加倍）',
        '        MOV   TMOD, #20H      ; T1 定时方式2（8位自动重装）',
        `        MOV   TH1, #${th1Asm}`,
        `        MOV   TL1, #${th1Asm}`,
        '        CLR   ET1             ; 波特率发生器禁止 T1 中断',
        '        SETB  TR1             ; 启动 T1',
        '        MOV   R0, #50H        ; 接收缓冲区首地址',
        '        MOV   R7, #08H        ; 连续接收字节数',
        'WAIT:   JNB   RI, WAIT        ; 查询等待一帧接收完成（RI=1）',
        '        MOV   A, SBUF         ; 读取接收缓冲器数据',
        '        CLR   RI              ; RI 必须软件清零',
        '        MOV   @R0, A          ; 存入片内 RAM 缓冲区',
        '        INC   R0',
        '        DJNZ  R7, WAIT',
        '        SJMP  $',
      ].join('\n')
    : [
        '        MOV   TMOD, #20H',
        `        MOV   TH1, #${th1Asm}`,
        `        MOV   TL1, #${th1Asm}`,
        smod === 1
          ? '        MOV   PCON, #80H      ; SMOD=1（波特率加倍）'
          : '        MOV   PCON, #00H      ; SMOD=0',
        '        SETB  TR1',
        '        MOV   SCON, #40H      ; 方式1，REN=0（若允许接收则写 #50H）',
        '        MOV   R0, #30H',
        '        MOV   R2, #08H',
        'LOOP:   MOV   A, @R0',
        '        MOV   SBUF, A',
        'WAIT:   JNB   TI, WAIT      ; TI 必须软件清零',
        '        CLR   TI',
        '        INC   R0',
        '        DJNZ  R2, LOOP',
        '        SJMP  $',
      ].join('\n');
  const steps = [
    `TH1 = 256 − fosc·2^SMOD/(384·baud) = 256 − ${foscMHz}MHz×${smodFactor}/(${384}×${baud})`,
    `计数值 = ${(foscMHz * 1_000_000 * smodFactor / (384 * baud)).toFixed(4)} → 取整 ${reloadCounts}，TH1 = ${th1Value} = ${th1}`,
    `实际波特率 ≈ ${actualBaud.toFixed(2)}bps，误差 ${errorPercent >= 0 ? '+' : ''}${errorPercent.toFixed(2)}%`,
    direction === 'receive'
      ? 'SCON=50H 为方式1且允许接收（SM0=0, SM1=1, REN=1）；查 RI=1 读 SBUF 后必须 CLR RI'
      : 'SCON=40H（只发）/ 50H（允许接收）均为方式1（SM0=0, SM1=1）；TI/RI 完成后必须软件清零',
    '方式 1 每帧 10 位（1 起始 + 8 数据 + 1 停止）；方式2/3 为 11 位帧由 TB8/RB8 处理第 9 位',
  ];
  return { ok: true, foscMHz, smod, baud, reloadCounts, th1, exactTh1, actualBaud, errorPercent, steps, program };
}

// ────────────────────────────────────────────────────────────
// C3 数码管段码 seg-key-count
// ────────────────────────────────────────────────────────────

export type SegmentPolarity = 'cathode' | 'anode';

/** 段码位序 D7..D0 = dp g f e d c b a */
export const SEGMENT_HEX: Record<SegmentPolarity, readonly string[]> = {
  cathode: ['3F', '06', '5B', '4F', '66', '6D', '7D', '07', '7F', '6F'],
  anode: ['C0', 'F9', 'A4', 'B0', '99', '92', '82', 'F8', '80', '90'],
};

export function segmentCode(digit: number, polarity: SegmentPolarity): { hex: string; binary: string } {
  if (!Number.isInteger(digit) || digit < 0 || digit > 9) throw new Error('数字必须是 0~9');
  const hex = SEGMENT_HEX[polarity][digit]!;
  const binary = hex
    .split('')
    .map((ch) => parseInt(ch, 16).toString(2).padStart(4, '0'))
    .join(' ');
  return { hex, binary };
}

export function segmentTable(polarity: SegmentPolarity): { digit: number; hex: string; binary: string }[] {
  return Array.from({ length: 10 }, (_, digit) => ({ digit, ...segmentCode(digit, polarity) }));
}

export type SegmentChallenge = { digit: number; polarity: SegmentPolarity; expectedHex: string };

export function segmentSelfTest(rand: () => number = Math.random): SegmentChallenge {
  const digit = Math.floor(rand() * 10);
  const polarity: SegmentPolarity = rand() < 0.5 ? 'cathode' : 'anode';
  return { digit, polarity, expectedHex: segmentCode(digit, polarity).hex };
}

export const SEG_KEY_COUNT_PROGRAM = `        ORG   0000H
        LJMP  MAIN
        ORG   0003H          ; INT0 中断入口（TCON 的 IT0=1 下降沿触发）
        LJMP  KEY_ISR
        ORG   0030H
MAIN:   MOV   SP, #60H
        MOV   R0, #00H       ; 计数值 0~9
        SETB  IT0            ; IT0=1 下降沿触发（位操作，不能 MOV）
        SETB  EX0
        SETB  EA
        SJMP  $
KEY_ISR:INC   R0            ; 计数 +1
        CJNE  R0, #0AH, SHOW ; 未到 10 继续
        MOV   R0, #00H       ; 到 10 清零回绕
SHOW:   MOV   A, R0
        MOV   DPTR, #TAB
        MOVC  A, @A+DPTR    ; 查共阴段码表
        MOV   P1, A
        RETI
TAB:    DB    3FH, 06H, 5BH, 4FH, 66H, 6DH, 7DH, 07H, 7FH, 6FH
; 注意：机械按键抖动 5~10ms，实际电路需延时消抖`;

// ────────────────────────────────────────────────────────────
// C4 DAC0832 dac-triangle
// ────────────────────────────────────────────────────────────

/** 单极性 Vout = −VREF·D/256；默认 VREF=−5V → Vout = 5·D/256 */
export function dacVoltage(d: number, vref = -5): number {
  return (-vref * d) / 256;
}

/** 满码 FFH 只能到 255/256·|VREF|，达不到 |VREF| */
export function dacFullScale(vref = -5): number {
  return (255 / 256) * Math.abs(vref);
}

/** 电压 → 数字量 D（0~255，四舍五入并限幅） */
export function dacCode(voltage: number, vref = -5): number {
  const d = Math.round((voltage * 256) / Math.abs(vref));
  return Math.max(0, Math.min(255, d));
}

export const DAC_TRIANGLE_PROGRAM = `        MOV   DPTR, #7FFFH   ; DAC0832 单缓冲：CS 接 P2.7，无关位取 1
        CLR   A
UP:     MOVX  @DPTR, A
        INC   A
        CJNE  A, #0FFH, UP
DOWN:   MOVX  @DPTR, A
        DEC   A
        JNZ   DOWN
        SJMP  UP`;

// ────────────────────────────────────────────────────────────
// C5 ADC0809 adc-scan
// ────────────────────────────────────────────────────────────

export const ADC_VREF = 5.12;
export const ADC_LSB_V = ADC_VREF / 256; // 0.02V = 20mV

/** 电压 → 8 位码：D = floor(Vin/0.02)，限幅 0~255 */
export function adcCode(voltage: number): { code: number; hex: string } {
  const raw = Math.floor(voltage / ADC_LSB_V + 1e-6);
  const code = Math.max(0, Math.min(255, raw));
  return { code, hex: formatByteHex(code) };
}

/** 8 位码 → 电压：V = D·0.02 */
export function adcVoltage(code: number): number {
  return code * ADC_LSB_V;
}

export const ADC_SCAN_PROGRAM = `        MOV   R1, #30H        ; 结果存 30H~37H
        MOV   DPTR, #7FF8H   ; P2.7=0 选通，A2A1A0 选通道
        MOV   R7, #08H
LOOP:   MOVX  @DPTR, A       ; 启动当前通道转换（先写通道号）
        ACALL DELAY          ; 等待转换结束（≥100μs）
        MOVX  A, @DPTR       ; 读结果
        MOV   @R1, A
        INC   DPTR
        INC   R1
        DJNZ  R7, LOOP
        SJMP  $
DELAY:  MOV   R6, #32H        ; 软件延时 ≥100μs（12MHz 下约 100μs）
D1:     DJNZ  R6, D1
        RET
; 等待转换结束三种方式：延时 / 查询 EOC（EOC=1 转换结束）/ 中断（EOC 经 74LS04 反相接 /INT1）`;

// ────────────────────────────────────────────────────────────
// D 作图10分特训 cd4051Locate
// ────────────────────────────────────────────────────────────

export type Cd4051Channels = 16 | 32 | 64;

export type Cd4051Location = {
  totalChannels: Cd4051Channels;
  k: number;
  chips: number;
  /** 片号（0 起），对应译码器 Yn → 第 n+1 片 INH */
  chipIndex: number;
  chipLabel: string;
  decoderOutput: string;
  innerChannel: number;
  innerLabel: string;
  /** 通道号二进制（补齐到总位数） */
  addressBinary: string;
  decoderBits: number;
  decoderChip: string;
  lowBits: string;
};

export function cd4051Locate(totalChannels: Cd4051Channels, k: number): Cd4051Location {
  if (!Number.isInteger(k) || k < 0 || k >= totalChannels) {
    throw new Error(`通道号必须是 0~${totalChannels - 1} 的整数`);
  }
  const chips = totalChannels / 8;
  const chipIndex = Math.floor(k / 8);
  const innerChannel = k % 8;
  const addressBits = Math.log2(totalChannels);
  const decoderBits = addressBits - 3;
  const addressBinary = k.toString(2).padStart(addressBits, '0');
  const decoderChip = totalChannels === 32
    ? '74LS139（2 位地址）'
    : totalChannels === 64
      ? '74LS138（3 位地址）'
      : '单地址位（非门或 74LS139 半片）';
  return {
    totalChannels,
    k,
    chips,
    chipIndex,
    chipLabel: `第${chipIndex + 1}片`,
    decoderOutput: `Y${chipIndex}`,
    innerChannel,
    innerLabel: `IN${innerChannel}`,
    addressBinary,
    decoderBits,
    decoderChip,
    lowBits: addressBinary.slice(-3),
  };
}

// ────────────────────────────────────────────────────────────
// D 作图检查清单（点击打勾自查 + 评分要点）
// ────────────────────────────────────────────────────────────

export type DrawingChecklistItem = { id: string; text: string };

export type DrawingChecklist = {
  id: 'clock-reset-minsys' | 'cd4051-139' | 'cd4051-138' | 'adc0809-int' | 'key-led';
  title: string;
  subtitle: string;
  items: readonly DrawingChecklistItem[];
  scoring: readonly string[];
};

export const DRAWING_CHECKLISTS: readonly DrawingChecklist[] = [
  {
    id: 'clock-reset-minsys',
    title: '80C51 最小系统：时钟电路 + 上电/按键复位电路',
    subtitle: '作图10分 · 最小系统硬件与复位机理',
    items: [
      { id: 'xtal', text: '片内振荡放大器输入端 XTAL1、输出端 XTAL2 之间跨接石英晶振' },
      { id: 'caps', text: 'XTAL1、XTAL2 分别经微调瓷片电容 C1、C2（约 20~30pF）可靠接地' },
      { id: 'rc-rst', text: '上电复位：电解电容正极接 +5V、负极接下拉电阻（如 10kΩ）到地，两者公共节点接 RST/RESET' },
      { id: 'key-r1', text: '手动按键复位：按键与小阻值限流电阻（如 100~200Ω）串联后，并联跨接在复位电解电容两端' },
      { id: 'rst-cond', text: '复位有效条件：振荡器起振稳定后，RST/RESET 引脚维持高电平至少 2 个机器周期（24 个时钟周期）' },
    ],
    scoring: [
      '上电机理：电源快速上升瞬间电容两端电压不能突变，RST 呈高电平复位；随电容经下拉电阻充电电流减小，RST 降回低电平进入正常工作',
      '按键与限流电阻作用：正常运行时按下按键使电容放电并将 +5V 分压拉高 RST 触发复位；串联小电阻用于限制电容瞬间放电冲击电流，保护按键触点并防电源毛刺',
      '漏画微调电容接地符号、电解电容极性画反、把高电平复位误写成低电平有效均会失分',
    ],
  },
  {
    id: 'cd4051-139',
    title: 'CD4051 × 4 扩展 32 路（74LS139 译码）',
    subtitle: '作图10分 · 多路开关扩展',
    items: [
      { id: 'cba', text: '各片 C/B/A 并联接地址总线低 3 位（A2A1A0）' },
      { id: 'high', text: '高位地址（A4A3）接 74LS139 译码器输入' },
      { id: 'inh', text: '译码输出 Y0…Y3 分别接各片 INH（低有效，INH=0 才导通）' },
      { id: 'com', text: '各片 COM/OUT 并联作为输出，送 ADC0809 模拟通道' },
      { id: 'en', text: '74LS139 使能端 /G 接地（低有效，每个半片各一个 /G）' },
    ],
    scoring: [
      '片号 = 通道号 ÷ 8（片号从 0，Yn → 第 n+1 片 INH）；片内 = 通道号 mod 8 → C/B/A',
      'INH 低有效：选中片 INH=0 导通，其余片 INH=1 全断高阻',
      '漏并联 COM、Y 输出接反、INH 接成高有效均扣分',
    ],
  },
  {
    id: 'cd4051-138',
    title: 'CD4051 × 8 扩展 64 路（74LS138 译码）',
    subtitle: '作图10分 · 多路开关扩展',
    items: [
      { id: 'cba', text: '各片 C/B/A 并联接地址总线低 3 位（A2A1A0）' },
      { id: 'high', text: '高 3 位地址（A5A4A3）接 74LS138 译码器输入' },
      { id: 'inh', text: '译码输出 /Y0…/Y7 分别接 8 片 INH（低有效）' },
      { id: 'com', text: '8 片 COM/OUT 并联作为输出送 ADC' },
      { id: 'en', text: '74LS138 使能端 G1=1、/G2A=0、/G2B=0 正确接法' },
    ],
    scoring: [
      'IN27 类题：27 = 011_011B → /Y3 片内 IN3；IN50 = 110_010B → /Y6 片内 IN2',
      '高位进译码器选片、低 3 位并联选片内通道，顺序不能反',
      '忘并联 COM 或把 INH 当高有效是高频扣分点',
    ],
  },
  {
    id: 'adc0809-int',
    title: 'ADC0809 中断接口',
    subtitle: '作图10分 · 模拟量输入',
    items: [
      { id: 'addr', text: 'P0 经 74LS373（G 接 ALE）锁存低 3 位 → ADDA/B/C 选通道' },
      { id: 'start', text: 'START 与 ALE(0809) = /WR 与 P2.7 经或非门' },
      { id: 'oe', text: 'OE = /RD 与 P2.7 经或非门' },
      { id: 'clk', text: 'CLK 由单片机 ALE 分频（约 500kHz）' },
      { id: 'eoc', text: 'EOC 经 74LS04 反相 → /INT1（P3.3）' },
      { id: 'vref', text: 'VREF(+)=5.12V，VREF(−)=GND；D0–D7 接 P0' },
    ],
    scoring: [
      'EOC 高有效接 /INT1 必须加 74LS04 反相，否则启动瞬间误触发中断',
      'START/ALE 与 OE 分别借 /WR、/RD 脉冲，经或非门与 P2.7 片选合成',
      'VREF=5.12V 时 1LSB=20mV；漏画 74LS373 或反相器不得分',
    ],
  },
  {
    id: 'key-led',
    title: '按键 + 数码管接口',
    subtitle: '作图10分 · 人机接口',
    items: [
      { id: 'key', text: '独立按键一端接地，另一端接 /INT0（P3.2）并上拉' },
      { id: 'int', text: 'IT0=1 下降沿触发，开 EX0 与 EA' },
      { id: 'led-anode', text: '共阳数码管：公共端接 VCC，段线经限流电阻/驱动接 P1' },
      { id: 'led-cathode', text: '共阴数码管：公共端接地，段线接 P1（高电平点亮，与共阳相反）' },
      { id: 'debounce', text: '软件延时 5~10ms 消抖' },
    ],
    scoring: [
      '按键必须上拉 + 下降沿触发，直接接高电平不触发中断',
      '共阳/共阴点亮电平相反，段码表必须对应（共阳=共阴取反）',
      '段线不串限流电阻、忘消抖均扣分',
    ],
  },
];

// ────────────────────────────────────────────────────────────
// 六题型攻略数据（B 节）
// ────────────────────────────────────────────────────────────

export type QuestionTypeStrategy = {
  id: string;
  title: string;
  score: string;
  what: string;
  how: string;
  links: { label: string; href: string }[];
};

export const QUESTION_TYPE_STRATEGIES_0872: readonly QuestionTypeStrategy[] = [
  {
    id: 'single-0872',
    title: '一、单项选择题（目标 1）',
    score: '15 题 × 2 分 = 30 分',
    what: '数制补码与压缩 BCD、复位初值（PC/SP/P0~P3）与哈佛结构、片内 RAM 四分区、晶振机器周期、P0 外接上拉、数码管极性/限流/口线数、矩阵键盘与消抖、Keil 生成 HEX、寻址方式与指令合法性、DB/DW 存储字节序、SP 压栈出栈、中断入口与 RETI、TMOD 控制字反推、串口方式 1 帧位数。',
    how: '遇到计算与字节序务必动笔验算：负数补码 = 256 − |x|；DW 定义 16 位字时“高字节存低地址、低字节存高地址”；@Ri 间接寻址只能用 R0/R1；PUSH 先 SP+1、POP 后 SP−1。',
    links: [
      { label: '期末客观模拟（26 题 · 无限换卷）', href: '/quiz?topic=final-objective' },
      { label: '按章专项刷题', href: '/quiz?chapter=3' },
      { label: '全真模拟整卷', href: '/full-mock' },
    ],
  },
  {
    id: 'asm-step-0872',
    title: '二、写出汇编指令并说明关键步骤（目标 2）',
    score: '4 题 × 5 分 = 20 分（指令 4 分 + 说明 1 分）',
    what: '寄存器/RAM 增减与 XCH 互换、SWAP 半字节交换、ANL/ORL 掩码位清零/置位、MOVC 查表第 k 项取数、ADD/SUBB 无进位加减、MOVX 片外 RAM 读/写搬移。',
    how: '拿满 5 分的关键是「写完指令必须补一句机理说明（1 分过程分）」：① XCH 必须借累加器 A 中转；② 表首为第 1 个时，第 k 项偏移量为 k−1；③ 80C51 无不带借位减指令，做无借位减法前必先写 CLR C 排除原 CY 影响；④ 片外 RAM 访存必须经 DPTR 与 A 用 MOVX。',
    links: [
      { label: '指令编写大题特训', href: '/subjective?chapter=3' },
      { label: '寻址与指令刷题', href: '/quiz?chapter=3' },
    ],
  },
  {
    id: 'trace-0872',
    title: '三、读程序，写出关键过程和终值（目标 2）',
    score: '3 题 × 5 分 = 15 分（关键过程 2 分 + 终值 3 分）',
    what: '三类经典汇编程序追踪：① 堆栈 SP 设置与多次 PUSH/POP 数据去向；② @R0/@R1 间址读写叠加算术与 RRC/RLC 带进位循环移位；③ DJNZ 循环移位（RL/RR）控制端口输出。',
    how: '严禁只填最后 5 个终值空（只填空最多 3 分）！必须在空白处写出中间过程拿稳 2 分：① 写明每次压栈写入的物理地址与数值、每次出栈送往的目标单元；② 把移位前的 A 写成 8 位二进制连同 CY 一起画箭头移位；③ 循环题按“第 1 轮、第 2 轮…”逐行记录端口值、A 值与计数器剩余值。',
    links: [
      { label: '下方读程过程分模板', href: '#drills' },
      { label: '读程大题精练', href: '/subjective?chapter=4' },
    ],
  },
  {
    id: 'coding-0872',
    title: '四、综合编程题（目标 2）',
    score: '2 题 = 25 分（定时/计数中断 15 分 + 串口通信 10 分）',
    what: '第 1 题：定时器方式 1 方波中断 或 外部脉冲计数方式 2 中断分频翻转（含 TMOD 各位依据、列式算初值、主程序+ISR、翻转时刻或中断后 TLx/引脚值）；第 2 题：串口方式 1 波特率与 SCON 计算、6 空查询发送(TI)/接收(RI)程序补全、8N1 多字节连续传输时间核算与时限判断。',
    how: '全部按小问拆给过程分！即使汇编个别指令记不准，只要把 (1) GATE/C/T/M1/M0 或 SCON 各位依据写清、(2) 65536−N 或 256−M 初值公式列对并拆出十六进制、(3) 按 10×字节数÷波特率 算出毫秒耗时并比大小，就能稳拿一半分以上！',
    links: [
      { label: '定时方波 / 外部计数计算器', href: '#drills' },
      { label: '串口收发 + 8N1 帧耗时计算器', href: '#drills' },
      { label: '综合编程题库', href: '/subjective?chapter=5' },
    ],
  },
  {
    id: 'drawing-0872',
    title: '五、作图题（目标 2）',
    score: '1 题 = 10 分（引脚定位 2 分 + 补全电路 4 分 + 工作机理 4 分）',
    what: '80C51 最小系统时钟电路（XTAL1/XTAL2 + 晶振 + 微调电容接地）与复位电路（上电 RC 复位 / 上电兼按键限流复位）补全作图及复位条件、充放电电平机理说明，兼顾基础外设接口连线。',
    how: '分三步作答：① 标清振荡器输入 XTAL1、输出 XTAL2 及复位公共节点/按键跨接元件；② 在答题卡底图上用直尺补齐晶振、接地电容、复位电容/电阻/按键连线；③ 写明“高电平有效、振荡稳定后至少维持 2 个机器周期”，并解释电容充电电压变化与串联限流电阻保护触点的作用。',
    links: [
      { label: '最小系统交互连线判分', href: '/wiring-exam' },
      { label: '下方时钟复位自查清单', href: '#drawings' },
    ],
  },
];

export const QUESTION_TYPE_STRATEGIES: readonly QuestionTypeStrategy[] = [
  {
    id: 'single',
    title: '单选题',
    score: '30 题 × 1 分 = 30 分',
    what: '覆盖第 1~9 章全部考点：数制编码、结构、指令合法性、中断向量、定时初值、串口波特率、CD4051/DAC0832/ADC0809、LED/按键。',
    how: '题量最大、考点密、陷阱多：「下列说法正确/错误的是」类题要逐字读选项；片选地址、波特率、初值计算要动手算一遍，不能凭印象。期末客观模拟支持无限换卷，一套练熟换一套，把 26 个考点座位逐个吃透。',
    links: [
      { label: '综合测评（抽样卷）', href: '/quiz' },
      { label: '期末客观模拟（26 题 · 可无限换卷）', href: '/quiz?topic=final-objective' },
      { label: '期末全真模拟（客观+主观整卷 · 可无限换卷）', href: '/full-mock' },
      { label: '按章刷题', href: '/quiz?chapter=8' },
    ],
  },
  {
    id: 'short',
    title: '简答题',
    score: '共 10 分',
    what: '概念阐述与原理说明：补码/BCD、哈佛结构、机器周期、中断响应过程、定时器初值公式、串口帧格式、ADC/DAC 原理、消抖原理。',
    how: '先写定义再写公式再写例子；涉及计算的题（初值、波特率、口地址）必须列公式代数值，写出单位。',
    links: [
      { label: '大题特训（简答题库）', href: '/subjective' },
      { label: '讲解笔记一页通', href: '/lesson-notes' },
    ],
  },
  {
    id: 'asm',
    title: '写汇编指令',
    score: '4 题 × 5 分 = 20 分',
    what: '单条/短序列指令编写：寻址方式、传送、算术逻辑、查表、延时、位操作。',
    how: '每题 5 分，常考：寄存器间接寻址、查表 MOVC、片外 RAM 传送必经 A、ANL/ORL 位操作。先写伪指令框架再填指令；注意 PUSH 用直接地址（PUSH ACC）、没有 DEC DPTR、XCH 必有 A。',
    links: [
      { label: '按章刷题（指令系统）', href: '/quiz?chapter=3' },
      { label: '大题特训 · 指令编写', href: '/subjective?chapter=3' },
      { label: '寻址方式专项测评', href: '/quiz?topic=addressing-modes' },
    ],
  },
  {
    id: 'comprehensive',
    title: '综合应用',
    score: '2 题 × 15 分 = 30 分',
    what: '定时器方波、中断计数、串口收发、数码管扫描、DAC/ADC 接口编程等完整小程序。',
    how: '15 分大题按「初始化 → 主循环 → 中断服务程序」三段式拿分；本页 C 节五个计算器把初始化参数（初值、波特率、段码、量化码）全部算好再套模板。',
    links: [
      { label: '下方综合应用30分特训', href: '#drills' },
      { label: '大题特训', href: '/subjective' },
      { label: '趣味闯关', href: '/games' },
    ],
  },
  {
    id: 'drawing',
    title: '作图题',
    score: '共 10 分',
    what: '电路原理图/接线图：CD4051 多路开关扩展、ADC0809 接口、按键与数码管。',
    how: '先在草稿纸上标引脚名再连线；本页 D 节有通道定位计算器与三张点击自查清单，对照评分要点逐项打勾。',
    links: [
      { label: '交互连线作图（净表判分）', href: '/wiring-exam' },
      { label: '下方作图10分特训', href: '#drawings' },
      { label: 'CD4051 连线闯关', href: '/resources/course/courseware/u8/u8-cd4051-wiring-game.html' },
      { label: 'ADC0809 连线闯关', href: '/resources/course/courseware/u8/u8-adc0809-wiring-game.html' },
    ],
  },
];
