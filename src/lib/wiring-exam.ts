/**
 * 交互连线作图题（三期）：净表连通性判分。
 *
 * 设计口径（2026-12-12 教师拍板）：界面朴素考试化,不做游戏炫酷;
 * 判分必须是电气语义而不是字面线对——菊链/母线汇接等正确接法都要算对。
 *
 * 模型：
 *  - 端子(terminal)是最小连接单位,可以是总线束(如 P0.0~7 一束,教材 slash 画法);
 *  - 正确净表 correctNets 给出每张大网有哪些端子必须同网;
 *  - 学生连线经 union-find 合并后:同一正确网内端子两两连通即该网接通;
 *    不同正确网(含电源/地)被学生短接即一处错误。
 */

export type WiringTerminal = {
  id: string;
  /** 端子所在器件外的展示名,如 'P0.0~7' */
  label: string;
  /** 所属器件 id */
  chip: string;
  /** 端子在器件框上的方位与序位(布局用) */
  side: 'left' | 'right' | 'top' | 'bottom';
  order: number;
};

export type WiringChip = {
  id: string;
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

export type WiringNet = {
  /** 网名,如 '数据总线' 'START/ALE 启动' */
  name: string;
  terminals: string[];
};

export type WiringTask = {
  id: 'adc0809-int' | 'cd4051-139' | 'key-led' | 'dac0832-single' | 'cd4051-138' | 'matrix-4x4' | 'clock-reset-minsys' | 'motor-opt-flyback';
  title: string;
  subtitle: string;
  prompt: string;
  chips: WiringChip[];
  terminals: WiringTerminal[];
  correctNets: WiringNet[];
  scoring: readonly string[];
  points: number;
};

export type WiringNetScoreItem = {
  /** 合并后的独立电气网采分点名称 */
  name: string;
  /** 是否接通 */
  ok: boolean;
  /** 本网实得分值 */
  earned: number;
  /** 本网满分分值 */
  maxPoints: number;
};

export type WiringGrade = {
  /** 接通网数 / 总网数 */
  netsComplete: number;
  netsTotal: number;
  /** 逐条电气网采分点明细（总正分精确对齐 task.points） */
  netBreakdown: WiringNetScoreItem[];
  /** 未接通的网(缺线) */
  missingNets: string[];
  /** 被短接的错误网组合(网线名对) */
  shortedPairs: Array<[string, string]>;
  /** 10 分制得分(0.5 步进) */
  score: number;
};

class UnionFind {
  private parent = new Map<string, string>();
  find(x: string): string {
    if (!this.parent.has(x)) this.parent.set(x, x);
    if (this.parent.get(x) !== x) this.parent.set(x, this.find(this.parent.get(x)!));
    return this.parent.get(x)!;
  }
  union(a: string, b: string): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
  connected(a: string, b: string): boolean {
    return this.find(a) === this.find(b);
  }
}

/**
 * 净表判分:wires 为无序端子对。
 *  - 学生未连的端子自然形成孤点,不影响其他网的判定;
 *  - 短接检测按网对粒度去重,同一对网多处短接只计一次。
 */
/**
 * 正确网前置合并:共享端子的若干张「命名网」在电气上本就是一张网
 * (如 P2.7 既要进 NOR1 又要进 NOR2)。不合并会让正确接法本身被误判为短接。
 * 合并后网间严格不交,短接检测才有意义。
 */
function mergeCorrectNets(nets: readonly WiringNet[]): WiringNet[] {
  const uf = new UnionFind();
  nets.forEach((_, idx) => uf.find(String(idx)));
  const owner = new Map<string, number>();
  nets.forEach((net, idx) => {
    for (const t of net.terminals) {
      const prev = owner.get(t);
      if (prev !== undefined) uf.union(String(prev), String(idx));
      else owner.set(t, idx);
    }
  });
  const groups = new Map<string, { indices: number[]; terminals: Set<string> }>();
  nets.forEach((net, idx) => {
    const root = uf.find(String(idx));
    if (!groups.has(root)) groups.set(root, { indices: [], terminals: new Set() });
    const g = groups.get(root)!;
    g.indices.push(idx);
    for (const t of net.terminals) g.terminals.add(t);
  });
  return [...groups.values()].map((g) => ({
    name: g.indices.map((i) => nets[i]!.name).join('＋'),
    terminals: [...g.terminals],
  }));
}

/** 导出合并共享端子后的独立电气网，供画布提示与判分同源使用（消除网数不一致）。 */
export function getMergedNets(task: WiringTask): WiringNet[] {
  return mergeCorrectNets(task.correctNets);
}

export function gradeWiring(task: WiringTask, wires: Array<[string, string]>): WiringGrade {
  const uf = new UnionFind();
  const validIds = new Set(task.terminals.map((t) => t.id));
  for (const [a, b] of wires) {
    if (!validIds.has(a) || !validIds.has(b) || a === b) continue;
    uf.union(a, b);
  }

  const mergedNets = mergeCorrectNets(task.correctNets);
  const netOf = new Map<string, number>();
  mergedNets.forEach((net, idx) => {
    for (const t of net.terminals) netOf.set(t, idx);
  });

  const missingNets: string[] = [];
  const netBreakdown: WiringNetScoreItem[] = [];
  let netsComplete = 0;
  const perNetBase = mergedNets.length > 0 ? Math.floor((task.points / mergedNets.length) * 10) / 10 : 0;
  let accMax = 0;
  for (let i = 0; i < mergedNets.length; i++) {
    const net = mergedNets[i]!;
    const maxPoints = i === mergedNets.length - 1
      ? Math.round((task.points - accMax) * 10) / 10
      : perNetBase;
    accMax = Math.round((accMax + maxPoints) * 10) / 10;
    const complete = net.terminals.every((t, idx) => idx === 0 || uf.connected(net.terminals[0]!, t));
    if (complete) netsComplete += 1;
    else missingNets.push(net.name);
    netBreakdown.push({
      name: net.name,
      ok: complete,
      earned: complete ? maxPoints : 0,
      maxPoints,
    });
  }

  // 短接检测:任一端子对分属不同正确网却连通 → 一处错误(网对去重)
  const shortedPairs: Array<[string, string]> = [];
  const seenPairs = new Set<string>();
  const terminalList = task.terminals.filter((t) => netOf.has(t.id));
  for (let i = 0; i < terminalList.length; i++) {
    for (let j = i + 1; j < terminalList.length; j++) {
      const a = terminalList[i]!;
      const b = terminalList[j]!;
      const na = netOf.get(a.id)!;
      const nb = netOf.get(b.id)!;
      if (na !== nb && uf.connected(a.id, b.id)) {
        const key = na < nb ? `${na}|${nb}` : `${nb}|${na}`;
        if (!seenPairs.has(key)) {
          seenPairs.add(key);
          shortedPairs.push([mergedNets[Math.min(na, nb)]!.name, mergedNets[Math.max(na, nb)]!.name]);
        }
      }
    }
  }

  const ratio = mergedNets.length === 0 ? 0 : netsComplete / mergedNets.length;
  const raw = ratio * task.points - shortedPairs.length * 1;
  const score = Math.max(0, Math.round(raw * 2) / 2);
  return { netsComplete, netsTotal: mergedNets.length, netBreakdown, missingNets, shortedPairs, score };
}

// ────────────────────────────────────────────────────────────
// 三道作图题的器件与净表。端子按教材 slash 总线束建模,
// 数据与 DRAWING_CHECKLISTS 的评分要点一致(测试对账)。
// ────────────────────────────────────────────────────────────

const T = (id: string, label: string, chip: string, side: WiringTerminal['side'], order: number): WiringTerminal =>
  ({ id, label, chip, side, order });

export const WIRING_TASKS: readonly WiringTask[] = [
  {
    id: 'adc0809-int',
    title: 'ADC0809 中断接口',
    subtitle: '作图10分 · 模拟量输入',
    prompt: '用 80C51 与 ADC0809 组成中断方式单通道采集系统。画出并连线：P0 总线、74LS373 地址锁存、或非门合成 START/ALE 与 OE、EOC 反相中断、时钟与基准。漏画 74LS373 或反相器不得分。',
    chips: [
      { id: 'mcu', label: '80C51', x: 40, y: 60, w: 150, h: 300 },
      { id: 'ls373', label: '74LS373', sublabel: '地址锁存', x: 280, y: 60, w: 130, h: 120 },
      { id: 'nor', label: '或非门×2', sublabel: '74LS02', x: 280, y: 220, w: 130, h: 140 },
      { id: 'inv', label: '74LS04', sublabel: '反相器', x: 60, y: 400, w: 130, h: 80 },
      { id: 'adc', label: 'ADC0809', x: 520, y: 60, w: 150, h: 380 },
      { id: 'misc', label: '电源/时钟', x: 520, y: 470, w: 150, h: 90 },
    ],
    terminals: [
      T('mcu.p0', 'P0.0~7', 'mcu', 'right', 0),
      T('mcu.ale', 'ALE', 'mcu', 'right', 1),
      T('mcu.wr', '/WR', 'mcu', 'right', 2),
      T('mcu.rd', '/RD', 'mcu', 'right', 3),
      T('mcu.p27', 'P2.7', 'mcu', 'right', 4),
      T('mcu.int1', '/INT1', 'mcu', 'bottom', 0),
      T('ls373.d', 'D0~2', 'ls373', 'left', 0),
      T('ls373.g', 'G', 'ls373', 'left', 1),
      T('ls373.q', 'Q0~2', 'ls373', 'right', 0),
      T('nor.a1', 'NOR1 入1', 'nor', 'left', 0),
      T('nor.a2', 'NOR1 入2', 'nor', 'left', 1),
      T('nor.y1', 'NOR1 出', 'nor', 'right', 0),
      T('nor.b1', 'NOR2 入1', 'nor', 'left', 2),
      T('nor.b2', 'NOR2 入2', 'nor', 'left', 3),
      T('nor.y2', 'NOR2 出', 'nor', 'right', 1),
      T('inv.in', '输入', 'inv', 'left', 0),
      T('inv.out', '输出', 'inv', 'right', 0),
      T('adc.addabc', 'ADDA~C', 'adc', 'left', 0),
      T('adc.ale', 'ALE', 'adc', 'left', 1),
      T('adc.start', 'START', 'adc', 'left', 2),
      T('adc.oe', 'OE', 'adc', 'left', 3),
      T('adc.clk', 'CLK', 'adc', 'left', 4),
      T('adc.eoc', 'EOC', 'adc', 'left', 5),
      T('adc.d', 'D0~7', 'adc', 'left', 6),
      T('misc.vref', 'VREF+ 5.12V', 'misc', 'right', 0),
      T('misc.gnd', 'GND', 'misc', 'right', 1),
      T('misc.clksrc', '分频时钟源(ALE)', 'misc', 'right', 2),
      T('adc.vrefp', 'VREF(+)', 'adc', 'bottom', 0),
      T('adc.vrefn', 'VREF(−)', 'adc', 'bottom', 1),
    ],
    correctNets: [
      { name: 'P0 数据总线', terminals: ['mcu.p0', 'adc.d', 'ls373.d'] },
      { name: '地址锁存使能', terminals: ['mcu.ale', 'ls373.g'] },
      { name: '通道地址 ADDA~C', terminals: ['ls373.q', 'adc.addabc'] },
      { name: 'START/ALE 启动(WR 与 P2.7 或非)', terminals: ['mcu.wr', 'nor.a1'] },
      { name: '片选 P2.7(启动)', terminals: ['mcu.p27', 'nor.a2'] },
      { name: 'NOR1→START', terminals: ['nor.y1', 'adc.start'] },
      { name: 'NOR1→ALE(0809)', terminals: ['nor.y1', 'adc.ale'] },
      { name: 'OE 合成(RD)', terminals: ['mcu.rd', 'nor.b1'] },
      { name: '片选 P2.7(读出)', terminals: ['mcu.p27', 'nor.b2'] },
      { name: 'NOR2→OE', terminals: ['nor.y2', 'adc.oe'] },
      { name: 'EOC 反相输入', terminals: ['adc.eoc', 'inv.in'] },
      { name: '反相器→/INT1', terminals: ['inv.out', 'mcu.int1'] },
      { name: 'CLK 时钟', terminals: ['misc.clksrc', 'adc.clk'] },
      { name: 'VREF(+)=5.12V', terminals: ['misc.vref', 'adc.vrefp'] },
      { name: 'VREF(−)=GND', terminals: ['misc.gnd', 'adc.vrefn'] },
    ],
    scoring: [
      'EOC 高有效接 /INT1 必须加 74LS04 反相，否则启动瞬间误触发中断',
      'START/ALE 与 OE 分别借 /WR、/RD 脉冲，经或非门与 P2.7 片选合成',
      'VREF=5.12V 时 1LSB=20mV；漏画 74LS373 或反相器不得分',
    ],
    points: 10,
  },
  {
    id: 'cd4051-139',
    title: 'CD4051 × 4 扩展 32 路（74LS139 译码）',
    subtitle: '作图10分 · 多路开关扩展',
    prompt: '用 4 片 CD4051 与 74LS139 组成 32 路模拟量输入扩展。低 3 位地址并联选片内通道，高 2 位经 74LS139 译码选片，各片输出并联接 ADC。INH 接反、漏并联 COM 均扣分。',
    chips: [
      { id: 'bus', label: '地址总线', x: 40, y: 60, w: 140, h: 180 },
      { id: 'ls139', label: '74LS139', sublabel: '译码器', x: 270, y: 60, w: 140, h: 150 },
      { id: 'mux0', label: 'CD4051 #0', x: 500, y: 40, w: 150, h: 110 },
      { id: 'mux1', label: 'CD4051 #1', x: 500, y: 170, w: 150, h: 110 },
      { id: 'mux2', label: 'CD4051 #2', x: 500, y: 300, w: 150, h: 110 },
      { id: 'mux3', label: 'CD4051 #3', x: 500, y: 430, w: 150, h: 110 },
      { id: 'misc', label: 'ADC/地', x: 270, y: 300, w: 140, h: 90 },
    ],
    terminals: [
      T('bus.a012', 'A2A1A0', 'bus', 'right', 0),
      T('bus.a34', 'A4A3', 'bus', 'right', 1),
      T('ls139.ab', 'B/A 输入', 'ls139', 'left', 0),
      T('ls139.g', '/G 使能', 'ls139', 'left', 1),
      T('ls139.y0', 'Y0', 'ls139', 'right', 0),
      T('ls139.y1', 'Y1', 'ls139', 'right', 1),
      T('ls139.y2', 'Y2', 'ls139', 'right', 2),
      T('ls139.y3', 'Y3', 'ls139', 'right', 3),
      T('mux0.cba', 'C/B/A', 'mux0', 'left', 0),
      T('mux0.inh', 'INH', 'mux0', 'left', 1),
      T('mux0.com', 'COM/OUT', 'mux0', 'bottom', 0),
      T('mux1.cba', 'C/B/A', 'mux1', 'left', 0),
      T('mux1.inh', 'INH', 'mux1', 'left', 1),
      T('mux1.com', 'COM/OUT', 'mux1', 'bottom', 0),
      T('mux2.cba', 'C/B/A', 'mux2', 'left', 0),
      T('mux2.inh', 'INH', 'mux2', 'left', 1),
      T('mux2.com', 'COM/OUT', 'mux2', 'bottom', 0),
      T('mux3.cba', 'C/B/A', 'mux3', 'left', 0),
      T('mux3.inh', 'INH', 'mux3', 'left', 1),
      T('mux3.com', 'COM/OUT', 'mux3', 'bottom', 0),
      T('misc.adc', '送 ADC', 'misc', 'right', 0),
      T('misc.gnd', 'GND', 'misc', 'right', 1),
    ],
    correctNets: [
      { name: '低3位并联 #0', terminals: ['bus.a012', 'mux0.cba'] },
      { name: '低3位并联 #1', terminals: ['bus.a012', 'mux1.cba'] },
      { name: '低3位并联 #2', terminals: ['bus.a012', 'mux2.cba'] },
      { name: '低3位并联 #3', terminals: ['bus.a012', 'mux3.cba'] },
      { name: '高位进译码', terminals: ['bus.a34', 'ls139.ab'] },
      { name: '/G 接地', terminals: ['ls139.g', 'misc.gnd'] },
      { name: 'Y0→INH#0', terminals: ['ls139.y0', 'mux0.inh'] },
      { name: 'Y1→INH#1', terminals: ['ls139.y1', 'mux1.inh'] },
      { name: 'Y2→INH#2', terminals: ['ls139.y2', 'mux2.inh'] },
      { name: 'Y3→INH#3', terminals: ['ls139.y3', 'mux3.inh'] },
      { name: 'COM并联输出', terminals: ['mux0.com', 'mux1.com', 'mux2.com', 'mux3.com', 'misc.adc'] },
    ],
    scoring: [
      '片号 = 通道号 ÷ 8（片号从 0，Yn → 第 n+1 片 INH）；片内 = 通道号 mod 8 → C/B/A',
      'INH 低有效：选中片 INH=0 导通，其余片 INH=1 全断高阻',
      '漏并联 COM、Y 输出接反、INH 接成高有效均扣分',
    ],
    points: 10,
  },
  {
    id: 'key-led',
    title: '按键 + 数码管接口',
    subtitle: '作图10分 · 人机接口',
    prompt: '设计一个按键中断计数显示系统：独立按键接 /INT0 下降沿触发中断，共阴数码管接 P1 显示计数。画出按键、上拉、限流与正确电平路径。',
    chips: [
      { id: 'mcu', label: '80C51', x: 260, y: 80, w: 150, h: 240 },
      { id: 'key', label: '按键 K1', x: 40, y: 80, w: 120, h: 90 },
      { id: 'pull', label: '上拉电阻', x: 40, y: 220, w: 120, h: 80 },
      { id: 'seg', label: '共阴数码管', x: 520, y: 80, w: 150, h: 130 },
      { id: 'res', label: '限流电阻×8', x: 520, y: 250, w: 150, h: 90 },
      { id: 'misc', label: '电源/地', x: 260, y: 380, w: 150, h: 80 },
    ],
    terminals: [
      T('mcu.int0', '/INT0(P3.2)', 'mcu', 'left', 0),
      T('mcu.p1', 'P1.0~7', 'mcu', 'right', 0),
      T('key.a', '按键端1', 'key', 'right', 0),
      T('key.b', '按键端2', 'key', 'bottom', 0),
      T('pull.top', '上拉上端', 'pull', 'top', 0),
      T('pull.bot', '上拉下端', 'pull', 'right', 0),
      T('seg.seg', '段线 a~dp', 'seg', 'left', 0),
      T('seg.com', '公共端(共阴)', 'seg', 'bottom', 0),
      T('res.in', '电阻输入', 'res', 'left', 0),
      T('res.out', '电阻输出', 'res', 'top', 0),
      T('misc.vcc', 'VCC', 'misc', 'top', 0),
      T('misc.gnd', 'GND', 'misc', 'top', 1),
    ],
    correctNets: [
      { name: '按键→/INT0', terminals: ['key.a', 'mcu.int0'] },
      { name: '按键另一端接地', terminals: ['key.b', 'misc.gnd'] },
      { name: '上拉电阻接 VCC', terminals: ['pull.top', 'misc.vcc'] },
      { name: '上拉下端汇入/INT0', terminals: ['pull.bot', 'mcu.int0'] },
      { name: 'P1→限流电阻', terminals: ['mcu.p1', 'res.in'] },
      { name: '电阻→段线', terminals: ['res.out', 'seg.seg'] },
      { name: '共阴公共端接地', terminals: ['seg.com', 'misc.gnd'] },
    ],
    scoring: [
      '按键必须上拉 + 下降沿触发，直接接高电平不触发中断',
      '共阳/共阴点亮电平相反，段码表必须对应（共阳=共阴取反）',
      '段线不串限流电阻、忘消抖均扣分',
    ],
    points: 10,
  },
  {
    id: 'dac0832-single',
    title: 'DAC0832 单缓冲方式 D/A 输出接口',
    subtitle: '作图10分 · 模拟量输出（QS79）',
    prompt: '用 80C51 与 DAC0832 组成单缓冲方式单极性模拟量输出接口：P0 送 8 位数字量，P2.7 选片 /CS，/WR 接 /WR1，/ILE 接 VCC；/WR2 与 /XFER 接地使第二级寄存器直通，IOUT1/IOUT2/Rfb 接运放构成单极性输出。',
    chips: [
      { id: 'mcu', label: '80C51', x: 30, y: 60, w: 130, h: 240 },
      { id: 'dac', label: 'DAC0832', sublabel: '单缓冲 D/A', x: 255, y: 50, w: 155, h: 280 },
      { id: 'op', label: '运放 (I→V)', sublabel: '反相输出', x: 565, y: 90, w: 145, h: 150 },
      { id: 'misc', label: '电源 / 基准', x: 255, y: 385, w: 185, h: 85 },
    ],
    terminals: [
      T('mcu.p0', 'P0.0~7', 'mcu', 'right', 0),
      T('mcu.p27', 'P2.7', 'mcu', 'right', 1),
      T('mcu.wr', '/WR', 'mcu', 'right', 2),
      T('dac.d', 'DI0~7', 'dac', 'left', 0),
      T('dac.cs', '/CS', 'dac', 'left', 1),
      T('dac.wr1', '/WR1', 'dac', 'left', 2),
      T('dac.ile', 'ILE', 'dac', 'left', 3),
      T('dac.wr2', '/WR2', 'dac', 'bottom', 0),
      T('dac.xfer', '/XFER', 'dac', 'bottom', 1),
      T('dac.vref', 'VREF', 'dac', 'bottom', 2),
      T('dac.iout1', 'IOUT1', 'dac', 'right', 0),
      T('dac.iout2', 'IOUT2', 'dac', 'right', 1),
      T('dac.rfb', 'Rfb', 'dac', 'right', 2),
      T('op.inm', 'IN(−)', 'op', 'left', 0),
      T('op.inp', 'IN(+)', 'op', 'left', 1),
      T('op.out', 'Vout', 'op', 'left', 2),
      T('misc.vcc', '+5V', 'misc', 'top', 0),
      T('misc.gnd', 'GND', 'misc', 'top', 1),
      T('misc.vref', 'VREF(−5V)', 'misc', 'top', 2),
    ],
    correctNets: [
      { name: '数据总线 P0→DI0~7', terminals: ['mcu.p0', 'dac.d'] },
      { name: '片选 P2.7→/CS', terminals: ['mcu.p27', 'dac.cs'] },
      { name: '写脉冲 /WR→/WR1', terminals: ['mcu.wr', 'dac.wr1'] },
      { name: '允许锁存 ILE→+5V', terminals: ['dac.ile', 'misc.vcc'] },
      { name: '单缓冲直通 /WR2+/XFER→GND', terminals: ['dac.wr2', 'dac.xfer', 'misc.gnd'] },
      { name: '基准电压 VREF', terminals: ['dac.vref', 'misc.vref'] },
      { name: '电流输出 IOUT1→运放(−)', terminals: ['dac.iout1', 'op.inm'] },
      { name: 'IOUT2 与运放(+)接地', terminals: ['dac.iout2', 'op.inp', 'misc.gnd'] },
      { name: '反馈电阻 Rfb→Vout', terminals: ['dac.rfb', 'op.out'] },
    ],
    scoring: [
      '单缓冲核心：/WR2 与 /XFER 接地使 DAC 寄存器直通，ILE 接 +5V，/CS 与 /WR1 控输入寄存器',
      'IOUT1 接运放反相端、IOUT2 与同相端接地、内部反馈电阻 Rfb 接 Vout 构成 I→V 转换',
      'VREF=−5V 时 Vout = (D/256)×5V，最大 255/256×5V（达不到 +5.00V）',
    ],
    points: 10,
  },
  {
    id: 'cd4051-138',
    title: '74LS138 + 8×CD4051 扩展 64 路模拟量输入',
    subtitle: '作图10分 · 多路开关扩展（QS80）',
    prompt: '用 1 片 74LS138 与 8 片 CD4051（示意画成两组 #0~#3 与 #4~#7）扩展 64 路模拟量输入：低 3 位 A2A1A0 并联接所有片 C/B/A，高 3 位 A5A4A3 进 74LS138 的 C/B/A，Y0~Y7 直连各片 /INH（不加反相器），各片 COM 并联送 ADC。',
    chips: [
      { id: 'bus', label: '6位地址线', sublabel: 'A5~A0', x: 40, y: 60, w: 135, h: 170 },
      { id: 'ls138', label: '74LS138', sublabel: '3-8 译码器', x: 250, y: 50, w: 155, h: 210 },
      { id: 'muxL', label: 'CD4051 #0~#3', sublabel: '低4片 (0~31路)', x: 495, y: 50, w: 165, h: 140 },
      { id: 'muxH', label: 'CD4051 #4~#7', sublabel: '高4片 (32~63路)', x: 495, y: 230, w: 165, h: 140 },
      { id: 'misc', label: 'ADC / 电源地', x: 250, y: 310, w: 155, h: 130 },
    ],
    terminals: [
      T('bus.low', 'A2A1A0', 'bus', 'right', 0),
      T('bus.high', 'A5A4A3', 'bus', 'right', 1),
      T('ls138.cba', 'C/B/A 输入', 'ls138', 'left', 0),
      T('ls138.g1', 'G1 (高有效)', 'ls138', 'left', 1),
      T('ls138.g2', '/G2A+/G2B', 'ls138', 'left', 2),
      T('ls138.y03', 'Y0~Y3', 'ls138', 'right', 0),
      T('ls138.y47', 'Y4~Y7', 'ls138', 'right', 1),
      T('muxL.cba', 'C/B/A 并联', 'muxL', 'left', 0),
      T('muxL.inh', '/INH (#0~#3)', 'muxL', 'left', 1),
      T('muxL.com', 'COM (#0~#3)', 'muxL', 'bottom', 0),
      T('muxH.cba', 'C/B/A 并联', 'muxH', 'left', 0),
      T('muxH.inh', '/INH (#4~#7)', 'muxH', 'left', 1),
      T('muxH.com', 'COM (#4~#7)', 'muxH', 'bottom', 0),
      T('misc.vcc', '+5V (VCC)', 'misc', 'left', 0),
      T('misc.gnd', 'GND', 'misc', 'left', 1),
      T('misc.adc', '送 ADC 输入', 'misc', 'right', 0),
    ],
    correctNets: [
      { name: '低3位并联→低4片', terminals: ['bus.low', 'muxL.cba'] },
      { name: '低3位并联→高4片', terminals: ['bus.low', 'muxH.cba'] },
      { name: '高3位→74LS138', terminals: ['bus.high', 'ls138.cba'] },
      { name: '74LS138 G1接+5V', terminals: ['ls138.g1', 'misc.vcc'] },
      { name: '74LS138 /G2A+/G2B接地', terminals: ['ls138.g2', 'misc.gnd'] },
      { name: 'Y0~Y3直连/INH#0~3', terminals: ['ls138.y03', 'muxL.inh'] },
      { name: 'Y4~Y7直连/INH#4~7', terminals: ['ls138.y47', 'muxH.inh'] },
      { name: '8片COM并联送ADC', terminals: ['muxL.com', 'muxH.com', 'misc.adc'] },
    ],
    scoring: [
      '74LS138 输出 Y0~Y7 与 CD4051 的 /INH 均为低电平有效，必须直连、不可加反相器',
      '使能条件不可漏画：G1 接 +5V，/G2A 与 /G2B 接 GND',
      '64 路寻址：片号 = 通道号 ÷ 8（高3位），片内 = 通道号 mod 8（低3位）；8 片 COM 必须并联送 ADC',
    ],
    points: 10,
  },
  {
    id: 'matrix-4x4',
    title: '4×4 矩阵键盘与 80C51 P1 口接口电路',
    subtitle: '作图10分 · 键盘扫描接口（QS82）',
    prompt: '用 80C51 的 P1 口设计 4×4 矩阵键盘接口：P1.0~P1.3 作行输出线（接行线 R0~R3），P1.4~P1.7 作列输入线（接列线 C0~C3），列线经上拉电阻接 +5V 以保证无键按下时读入全 1。',
    chips: [
      { id: 'mcu', label: '80C51', sublabel: 'P1 并行口', x: 50, y: 90, w: 150, h: 220 },
      { id: 'mat', label: '4×4 矩阵键盘', sublabel: '16 个交叉按键', x: 300, y: 70, w: 190, h: 240 },
      { id: 'pull', label: '列线上拉排阻', sublabel: '10kΩ × 4', x: 540, y: 90, w: 130, h: 120 },
      { id: 'misc', label: '电源', x: 540, y: 260, w: 130, h: 70 },
    ],
    terminals: [
      T('mcu.row', 'P1.0~P1.3 (行)', 'mcu', 'right', 0),
      T('mcu.col', 'P1.4~P1.7 (列)', 'mcu', 'right', 1),
      T('mat.row', '行线 R0~R3', 'mat', 'left', 0),
      T('mat.col', '列线 C0~C3', 'mat', 'left', 1),
      T('mat.colr', '列线上拉端', 'mat', 'right', 0),
      T('pull.in', '排阻公共端', 'pull', 'bottom', 0),
      T('pull.out', '排阻4路端', 'pull', 'left', 0),
      T('misc.vcc', '+5V (VCC)', 'misc', 'top', 0),
    ],
    correctNets: [
      { name: '行线 P1.0~3 → R0~R3', terminals: ['mcu.row', 'mat.row'] },
      { name: '列线 P1.4~7 → C0~C3', terminals: ['mcu.col', 'mat.col'] },
      { name: '列线汇入上拉排阻', terminals: ['mat.colr', 'pull.out'] },
      { name: '排阻公共端接 +5V', terminals: ['pull.in', 'misc.vcc'] },
    ],
    scoring: [
      'P1 口低 4 位与高 4 位分别对应 4 行与 4 列，仅用 8 根 I/O 即可识别 16 键',
      '列线必须上拉至 +5V，确保无键按下时列输入稳定为高电平 1',
      '扫描法需逐行送 0、读列值、延时 10~20ms 消抖并等释放，键值 = 行号×4 + 列号',
    ],
    points: 10,
  },
  {
    id: 'clock-reset-minsys',
    title: '80C51 最小系统：内部时钟与上电/按键复位电路',
    subtitle: '作图10分 · 硬件最小系统（QS91 · 两班通考）',
    prompt: '搭建 80C51 最小工作系统：XTAL1/XTAL2 接石英晶振并分别经微调电容 C1/C2 接地；RST 引脚经电解电容接 +5V、经下拉电阻接地，并接手动复位按键；/EA 引脚接 +5V 以优先访问片内程序存储器。',
    chips: [
      { id: 'xtal', label: '石英晶振', sublabel: '12 MHz', x: 40, y: 55, w: 130, h: 105 },
      { id: 'caps', label: '微调电容组', sublabel: 'C1/C2 (30pF)', x: 40, y: 205, w: 130, h: 100 },
      { id: 'mcu', label: '80C51', sublabel: '最小系统核心', x: 285, y: 60, w: 165, h: 255 },
      { id: 'rst', label: 'RC + 按键复位', sublabel: '10μF / 10kΩ', x: 575, y: 60, w: 150, h: 175 },
      { id: 'pwr', label: '电源与地', x: 285, y: 365, w: 165, h: 80 },
    ],
    terminals: [
      T('xtal.a', '晶振1', 'xtal', 'right', 0),
      T('xtal.b', '晶振2', 'xtal', 'right', 1),
      T('caps.c1', 'C1上端', 'caps', 'top', 0),
      T('caps.c2', 'C2上端', 'caps', 'right', 0),
      T('caps.gnd', 'C1/C2地', 'caps', 'bottom', 0),
      T('mcu.x1', 'XTAL1', 'mcu', 'left', 0),
      T('mcu.x2', 'XTAL2', 'mcu', 'left', 1),
      T('mcu.rst', 'RST', 'mcu', 'right', 0),
      T('mcu.ea', '/EA', 'mcu', 'right', 1),
      T('rst.vcc', '电容/键上端', 'rst', 'top', 0),
      T('rst.node', 'RC节点', 'rst', 'left', 0),
      T('rst.gnd', '下拉下端', 'rst', 'bottom', 0),
      T('pwr.vcc', '+5V', 'pwr', 'top', 0),
      T('pwr.gnd', 'GND', 'pwr', 'top', 1),
    ],
    correctNets: [
      { name: 'XTAL1 接晶振1与C1', terminals: ['mcu.x1', 'xtal.a', 'caps.c1'] },
      { name: 'XTAL2 接晶振2与C2', terminals: ['mcu.x2', 'xtal.b', 'caps.c2'] },
      { name: '微调电容接地', terminals: ['caps.gnd', 'pwr.gnd'] },
      { name: 'RST 接 RC 复位节点', terminals: ['mcu.rst', 'rst.node'] },
      { name: '复位电容/按键接 +5V', terminals: ['rst.vcc', 'pwr.vcc'] },
      { name: '复位下拉电阻接地', terminals: ['rst.gnd', 'pwr.gnd'] },
      { name: '/EA 接 +5V 访片内ROM', terminals: ['mcu.ea', 'pwr.vcc'] },
    ],
    scoring: [
      '内部时钟：XTAL1/XTAL2 跨接晶振，两微调电容（20~30pF）另一端接地',
      '高电平复位：RST 持续 ≥2 个机器周期高电平复位（+5V 经电容接 RST，电阻下拉至 GND）',
      '/EA 必须接 +5V 才能从片内 ROM（0000H）取指执行，悬空或误接地将无法跑片内程序',
    ],
    points: 10,
  },
  {
    id: 'motor-opt-flyback',
    title: '开关量光耦隔离 + 继电器反并续流保护接口',
    subtitle: '作图10分 · 第10章开关量保护（QS92 · 3084 专属）',
    prompt: '设计 80C51 驱动直流感性继电器的安全接口：P1.0 经限流电阻接光耦输入端（弱电侧），光耦输出侧由独立 +12V 供电驱动三极管，继电器线圈两端必须【反并】续流二极管（阴极接 +12V、阳极接三极管集电极）以防断电反压击穿。',
    chips: [
      { id: 'mcu', label: '80C51', sublabel: '弱电 +5V 侧', x: 30, y: 80, w: 125, h: 180 },
      { id: 'opto', label: '光耦 4N25', sublabel: '电-光-电隔离', x: 225, y: 75, w: 145, h: 190 },
      { id: 'drv', label: '功率管 + 线圈', sublabel: '独立 +12V 强电侧', x: 455, y: 55, w: 165, h: 205 },
      { id: 'diode', label: '续流二极管 D', sublabel: '反并护管', x: 455, y: 310, w: 165, h: 90 },
      { id: 'pwr', label: '独立强电电源', sublabel: '+12V / GND2', x: 225, y: 310, w: 145, h: 90 },
    ],
    terminals: [
      T('mcu.p10', 'P1.0 (经限流)', 'mcu', 'right', 0),
      T('mcu.gnd1', 'GND1 (弱电地)', 'mcu', 'right', 1),
      T('opto.in', 'LED 阳极', 'opto', 'left', 0),
      T('opto.gnd1', 'LED 阴极', 'opto', 'left', 1),
      T('opto.c', '光敏管 C', 'opto', 'right', 0),
      T('opto.e', '光敏管 E', 'opto', 'right', 1),
      T('drv.v12', '线圈上端', 'drv', 'top', 0),
      T('drv.b', '三极管基极 B', 'drv', 'left', 0),
      T('drv.c', '线圈下端/集电极 C', 'drv', 'bottom', 0),
      T('drv.e', '三极管发射极 E', 'drv', 'left', 1),
      T('diode.k', '阴极 K (带白环)', 'diode', 'top', 0),
      T('diode.a', '阳极 A', 'diode', 'top', 1),
      T('pwr.v12', '+12V', 'pwr', 'top', 0),
      T('pwr.gnd2', 'GND2 (强电地)', 'pwr', 'right', 0),
    ],
    correctNets: [
      { name: '弱电驱动 P1.0→光耦LED', terminals: ['mcu.p10', 'opto.in'] },
      { name: '弱电回路 GND1 独立', terminals: ['mcu.gnd1', 'opto.gnd1'] },
      { name: '光耦输出侧接 +12V', terminals: ['opto.c', 'pwr.v12', 'drv.v12'] },
      { name: '光耦 E → 驱动管基极 B', terminals: ['opto.e', 'drv.b'] },
      { name: '强电地 GND2 独立回路', terminals: ['drv.e', 'pwr.gnd2'] },
      { name: '续流管阴极 K → +12V', terminals: ['diode.k', 'pwr.v12'] },
      { name: '续流管阳极 A → 集电极 C', terminals: ['diode.a', 'drv.c'] },
    ],
    scoring: [
      '光耦两端必须独立供电、GND1 与 GND2 严禁共地，否则强电干扰直窜 80C51',
      '感性线圈断电产生高压反电动势，续流二极管必须反并（阴极 K 接 +12V、阳极 A 接集电极 C）',
      '若续流二极管正接会把线圈直接短路导致无法吸合；漏接续流管则断电瞬间击穿三极管',
    ],
    points: 10,
  },
];

/** 主观题库 origId 到交互连线题 ID 的唯一映射（8/8 全覆盖）。 */
export const SUBJECTIVE_WIRING_MAP: Record<string, string> = {
  QS10: 'cd4051-139',
  QS78: 'adc0809-int',
  QS79: 'dac0832-single',
  QS80: 'cd4051-138',
  QS81: 'key-led',
  QS82: 'matrix-4x4',
  QS90: 'cd4051-139',
  QS91: 'clock-reset-minsys',
  QS92: 'motor-opt-flyback',
};

export function wiringTaskForSubjectiveOrigId(origId?: string | null): WiringTask | undefined {
  if (!origId) return undefined;
  const taskId = SUBJECTIVE_WIRING_MAP[origId];
  if (!taskId) return undefined;
  return WIRING_TASKS.find((t) => t.id === taskId);
}
