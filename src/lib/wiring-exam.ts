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
  id: 'adc0809-int' | 'cd4051-139' | 'key-led';
  title: string;
  subtitle: string;
  prompt: string;
  chips: WiringChip[];
  terminals: WiringTerminal[];
  correctNets: WiringNet[];
  scoring: readonly string[];
  points: number;
};

export type WiringGrade = {
  /** 接通网数 / 总网数 */
  netsComplete: number;
  netsTotal: number;
  /** 未接通的网(缺线) */
  missingNets: string[];
  /** 被短接的错误网组合(网线名对) */
  shortedPairs: Array<[string, string]>;
  /** 得分(0~points,0.5 步进):接通比例 × 满分,每处短接扣 1 分,扣到 0 止 */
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
  let netsComplete = 0;
  for (const net of mergedNets) {
    const complete = net.terminals.every((t, i) => i === 0 || uf.connected(net.terminals[0]!, t));
    if (complete) netsComplete += 1;
    else missingNets.push(net.name);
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
  return { netsComplete, netsTotal: mergedNets.length, missingNets, shortedPairs, score };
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
];
