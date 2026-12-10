import { gradeWiring, WIRING_TASKS, type WiringTask } from '@/lib/wiring-exam';

function directWires(task: WiringTask): Array<[string, string]> {
  // 每网首端子向其余端子星型直连——基准正确接法
  const wires: Array<[string, string]> = [];
  for (const net of task.correctNets) {
    for (let i = 1; i < net.terminals.length; i++) {
      wires.push([net.terminals[0]!, net.terminals[i]!]);
    }
  }
  return wires;
}

function daisyWires(task: WiringTask): Array<[string, string]> {
  // 每网端子连成链——与星型电气等效,判分必须一致
  const wires: Array<[string, string]> = [];
  for (const net of task.correctNets) {
    for (let i = 0; i + 1 < net.terminals.length; i++) {
      wires.push([net.terminals[i]!, net.terminals[i + 1]!]);
    }
  }
  return wires;
}

describe('连线作图净表判分', () => {
  it('净表数据自洽：网内端子全部存在且 id 唯一', () => {
    for (const task of WIRING_TASKS) {
      const ids = new Set(task.terminals.map((t) => t.id));
      expect(ids.size).toBe(task.terminals.length);
      for (const net of task.correctNets) {
        expect(net.terminals.length).toBeGreaterThanOrEqual(2);
        for (const t of net.terminals) expect(ids.has(t)).toBe(true);
      }
    }
  });

  it('星型正确接法满分', () => {
    for (const task of WIRING_TASKS) {
      const grade = gradeWiring(task, directWires(task));
      expect(grade.missingNets).toEqual([]);
      expect(grade.shortedPairs).toEqual([]);
      expect(grade.score).toBe(task.points);
    }
  });

  it('菊链等效接法同样满分（电气判分的核心价值）', () => {
    for (const task of WIRING_TASKS) {
      const grade = gradeWiring(task, daisyWires(task));
      expect(grade.score).toBe(task.points);
    }
  });

  it('漏网扣分且点名缺哪张网', () => {
    const task = WIRING_TASKS.find((t) => t.id === 'adc0809-int')!;
    // 去掉反相器相关两张网
    const wires = directWires(task).filter(
      ([a, b]) => ![a, b].some((x) => x.startsWith('inv.')),
    );
    const grade = gradeWiring(task, wires);
    expect(grade.score).toBeLessThan(task.points);
    expect(grade.missingNets.join()).toContain('EOC 反相输入');
    expect(grade.missingNets.join()).toContain('反相器→/INT1');
  });

  it('短接不同网扣分：VREF+ 与 GND 接一起是硬伤', () => {
    const task = WIRING_TASKS.find((t) => t.id === 'adc0809-int')!;
    const wires = directWires(task);
    wires.push(['misc.vref', 'misc.gnd']);
    const grade = gradeWiring(task, wires);
    expect(grade.shortedPairs.length).toBeGreaterThan(0);
    expect(grade.score).toBeLessThan(task.points);
  });

  it('两张网多处短接只计一次（网对粒度去重）', () => {
    const task = WIRING_TASKS.find((t) => t.id === 'cd4051-139')!;
    const wires = daisyWires(task);
    // Y0/Y1 网之间人为连两条线
    wires.push(['ls139.y0', 'ls139.y1']);
    wires.push(['mux0.inh', 'mux1.inh']);
    const grade = gradeWiring(task, wires);
    const pairKeys = grade.shortedPairs.map((p) => p.join('|'));
    expect(new Set(pairKeys).size).toBe(pairKeys.length);
  });

  it('全空卷零分', () => {
    for (const task of WIRING_TASKS) {
      const grade = gradeWiring(task, []);
      expect(grade.score).toBe(0);
      expect(grade.netsComplete).toBe(0);
    }
  });
});
