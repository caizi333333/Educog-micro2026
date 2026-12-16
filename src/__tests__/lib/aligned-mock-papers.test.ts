import { Simulator } from '@/lib/simulator';
import { EXAM_SKELETON_BY_COURSE } from '@/lib/exam-scope';
import { planStepperCodes, planStepperTiming, planPwm } from '@/lib/final-prep-drills';
import {
  ALIGNED_FOCUS,
  ALIGNED_PAPERS,
  getAlignedPapersByCourse,
  type AlignedPaper,
  type AlignedSection,
} from '@/lib/aligned-mock-papers';

function runAsm(body: string, maxSteps = 2000): Simulator {
  const sim = new Simulator();
  sim.updateCode(`ORG 0000H\n${body}\nSJMP $\nEND`);
  sim.stepBatch(maxSteps);
  return sim;
}

function sectionSummary(paper: AlignedPaper): Array<{ section: AlignedSection; count: number; total: number }> {
  const order: AlignedSection[] = ['mcq', 'short', 'write', 'read', 'comprehensive', 'drawing'];
  return order
    .map((section) => {
      const subset = paper.items.filter((it) => it.section === section);
      return {
        section,
        count: subset.length,
        total: subset.reduce((s, it) => s + it.points, 0),
      };
    })
    .filter((entry) => entry.count > 0);
}

describe('对位模拟卷结构、合规性与数值/仿真回算（0872 & 3084）', () => {
  it('共 4 套固定模拟卷，两门课各有 2 套且重点清单覆盖 5 个大题区', () => {
    expect(Object.keys(ALIGNED_PAPERS)).toHaveLength(4);
    expect(getAlignedPapersByCourse('0872').map((p) => p.id)).toEqual(['c0872-s1', 'c0872-s2']);
    expect(getAlignedPapersByCourse('3084').map((p) => p.id)).toEqual(['c3084-s1', 'c3084-s2']);
    expect(ALIGNED_FOCUS['0872']).toHaveLength(5);
    expect(ALIGNED_FOCUS['3084']).toHaveLength(5);
  });

  it('每套卷的大题题数与分值分布严格对齐 EXAM_SKELETON_BY_COURSE 且总分为 100 分', () => {
    for (const paper of Object.values(ALIGNED_PAPERS)) {
      const total = paper.items.reduce((s, it) => s + it.points, 0);
      expect(total).toBe(100);

      const skeletonTotals = EXAM_SKELETON_BY_COURSE[paper.course].map((r) => r.total);
      const summary = sectionSummary(paper);
      expect(summary.map((s) => s.total)).toEqual(skeletonTotals);

      if (paper.course === '0872') {
        expect(summary).toEqual([
          { section: 'mcq', count: 15, total: 30 },
          { section: 'write', count: 4, total: 20 },
          { section: 'read', count: 3, total: 15 },
          { section: 'comprehensive', count: 2, total: 25 },
          { section: 'drawing', count: 1, total: 10 },
        ]);
      } else {
        expect(summary).toEqual([
          { section: 'mcq', count: 15, total: 30 },
          { section: 'short', count: 2, total: 10 },
          { section: 'write', count: 4, total: 20 },
          { section: 'comprehensive', count: 2, total: 30 },
          { section: 'drawing', count: 1, total: 10 },
        ]);
      }
    }
  });

  it('全库题目 ID 唯一；单选题四选一且正确项严格等于选项之一，每卷选项字母分布 ≥ 3 种', () => {
    const seen = new Set<string>();
    const letters = ['A', 'B', 'C', 'D'] as const;

    for (const paper of Object.values(ALIGNED_PAPERS)) {
      const usedLetters = new Set<string>();
      for (const item of paper.items) {
        expect(seen.has(item.id)).toBe(false);
        seen.add(item.id);
        expect(item.focus.trim().length).toBeGreaterThanOrEqual(4);
        expect(item.steps.length).toBeGreaterThanOrEqual(2);
        expect(item.explanation.trim().length).toBeGreaterThan(8);

        if (item.section === 'mcq') {
          expect(item.options).toHaveLength(4);
          const idx = item.options!.indexOf(item.answer);
          expect(idx).toBeGreaterThanOrEqual(0);
          usedLetters.add(letters[idx]!);
        }
      }
      expect(usedLetters.size).toBeGreaterThanOrEqual(3);
    }
  });

  it('数学公式与关键参数回算：补码、进制、BCD、机器周期、定时器、波特率、帧耗时、ADC 与步进/PWM', () => {
    // Two's complement: (-19) -> EDH, (-27) -> E5H, (-31) -> E1H
    expect((256 - 19).toString(16).toUpperCase() + ' H').toBe('ED H');
    expect((256 - 27).toString(16).toUpperCase() + 'H').toBe('E5H');
    expect((256 - 31).toString(16).toUpperCase() + 'H').toBe('E1H');

    // Hex <-> Dec: 6CH = 108, C5H = 197, 173 = ADH
    expect(parseInt('6C', 16)).toBe(108);
    expect(parseInt('C5', 16)).toBe(197);
    expect((173).toString(16).toUpperCase()).toBe('AD');

    // BCD: 79 -> 0111 1001, 83 -> 1000 0011, 46 -> 0100 0110, 92 -> 1001 0010
    expect((7 << 4 | 9).toString(2).padStart(8, '0')).toBe('01111001');
    expect((8 << 4 | 3).toString(2).padStart(8, '0')).toBe('10000011');
    expect((4 << 4 | 6).toString(2).padStart(8, '0')).toBe('01000110');
    expect((9 << 4 | 2).toString(2).padStart(8, '0')).toBe('10010010');

    // Machine cycles: 12 / 24MHz = 0.5 us, 12 / 4MHz = 3 us, 12 / 6MHz = 2 us (2 cycles = 4 us)
    expect(12 / 24).toBe(0.5);
    expect(12 / 4).toBe(3);
    expect(2 * (12 / 6)).toBe(4);

    // 0872-S1 Comp 1: 12MHz, T1 mode 1, 25ms * 20 -> 9E58H, 0.5s / 1.0s
    expect(65536 - 25000).toBe(0x9e58);
    expect(25 * 20).toBe(500);

    // 0872-S1 Comp 2: 2400 bps (X=F4H), 8 bytes * 10 / 2400 = 33.33ms
    expect(256 - 11059200 / (384 * 2400)).toBe(0xf4);
    expect((8 * 10 * 1000) / 2400).toBeCloseTo(33.333, 2);

    // 0872-S2 Comp 1: T0 mode 2 ext count 25 -> E7H
    expect(256 - 25).toBe(0xe7);

    // 0872-S2 Comp 2: 1200 bps (X=E8H), 12 bytes * 10 / 1200 = 100ms
    expect(256 - 11059200 / (384 * 1200)).toBe(0xe8);
    expect((12 * 10 * 1000) / 1200).toBe(100);

    // 3084-S1 Comp 1: 12MHz, 10ms -> D8F0H
    expect(65536 - 10000).toBe(0xd8f0);

    // 3084-S1 Comp 2: 8-beat P2.0..P2.3 active high (ULN2003)
    const s1Codes = planStepperCodes({ mode: 'eight', activeHigh: true, pins: { A: 0, B: 1, C: 2, D: 3 } });
    expect(s1Codes.map((r) => r.hex)).toEqual(['01H', '03H', '02H', '06H', '04H', '0CH', '08H', '09H']);
    expect(planStepperTiming({ beats: 160, msPerBeat: 5, beatsPerCycle: 8 })).toEqual({
      totalMs: 800,
      cycles: 20,
      wholeCycles: true,
    });

    // 3084-S2 MCQ11: 2400bps -> F4H; Comp 1: 40 -> D8H; Comp 2: double4 P1.4..P1.7 -> 30H,60H,C0H,90H
    expect(256 - 40).toBe(0xd8);
    const s2Codes = planStepperCodes({ mode: 'double4', activeHigh: true, pins: { A: 4, B: 5, C: 6, D: 7 } });
    expect(s2Codes.map((r) => r.hex)).toEqual(['30H', '60H', 'C0H', '90H']);
    expect(planStepperTiming({ beats: 300, msPerBeat: 5, beatsPerCycle: 4 })).toEqual({
      totalMs: 1500,
      cycles: 75,
      wholeCycles: true,
    });

    // Sanity check PWM calculation helper referenced by short/MCQ
    expect(planPwm({ vmax: 12, periodMs: 4, onMs: 2 }).duty).toBe(0.5);
  });

  it('8051 仿真内核逐题实跑：全部 6 道读程序题与全部确定性写指令题终值严格一致', () => {
    // 0872-S1 Read 1 (PUSH/POP + cross restore)
    const r1s1 = runAsm(
      `MOV A, #31H\nMOV 44H, #32H\nMOV 45H, #33H\n${ALIGNED_PAPERS['c0872-s1'].items.find((i) => i.id === 'c0872-s1-read-1')!.code}`,
    );
    expect(r1s1.state.registers.SP).toBe(0x62);
    expect(r1s1.state.registers.A).toBe(0x31);
    expect(r1s1.state.ram[0x44]).toBe(0x32);
    expect(r1s1.state.ram[0x63]).toBe(0x31);
    expect(r1s1.state.ram[0x64]).toBe(0x32);

    // 0872-S1 Read 2 (INC/DEC @R0 + RRC)
    const r2s1 = runAsm(ALIGNED_PAPERS['c0872-s1'].items.find((i) => i.id === 'c0872-s1-read-2')!.code!);
    expect(r2s1.state.registers.R0).toBe(0x41);
    expect(r2s1.state.ram[0x40]).toBe(0x26);
    expect(r2s1.state.ram[0x41]).toBe(0x95);
    expect(r2s1.state.registers.A).toBe(0x4a);
    expect(r2s1.state.psw.CY).toBe(true);

    // 0872-S1 Read 3 (DJNZ RL loop)
    const r3s1 = runAsm(ALIGNED_PAPERS['c0872-s1'].items.find((i) => i.id === 'c0872-s1-read-3')!.code!);
    expect(r3s1.state.registers.R5).toBe(0x00);
    expect(r3s1.state.portValues.P1).toBe(0x20);
    expect(r3s1.state.ram[0x58]).toBe(0x40);
    expect(r3s1.state.registers.A).toBe(0x60);
    expect(r3s1.state.psw.CY).toBe(false);

    // 0872-S2 Read 1 (PUSH/POP cross swap)
    const r1s2 = runAsm(
      `MOV A, #11H\nMOV 38H, #12H\nMOV 39H, #13H\n${ALIGNED_PAPERS['c0872-s2'].items.find((i) => i.id === 'c0872-s2-read-1')!.code}`,
    );
    expect(r1s2.state.registers.SP).toBe(0x4e);
    expect(r1s2.state.registers.A).toBe(0x12);
    expect(r1s2.state.ram[0x38]).toBe(0x11);
    expect(r1s2.state.ram[0x4f]).toBe(0x11);
    expect(r1s2.state.ram[0x50]).toBe(0x12);

    // 0872-S2 Read 2 (INC @R1 + ADD + RLC)
    const r2s2 = runAsm(ALIGNED_PAPERS['c0872-s2'].items.find((i) => i.id === 'c0872-s2-read-2')!.code!);
    expect(r2s2.state.registers.R1).toBe(0x53);
    expect(r2s2.state.ram[0x52]).toBe(0x47);
    expect(r2s2.state.ram[0x53]).toBe(0x2a);
    expect(r2s2.state.ram[0x54]).toBe(0x98);
    expect(r2s2.state.psw.CY).toBe(true);

    // 0872-S2 Read 3 (DJNZ RR + ADD loop)
    const r3s2 = runAsm(ALIGNED_PAPERS['c0872-s2'].items.find((i) => i.id === 'c0872-s2-read-3')!.code!);
    expect(r3s2.state.registers.R4).toBe(0x00);
    expect(r3s2.state.portValues.P2).toBe(0x0f);
    expect(r3s2.state.ram[0x48]).toBe(0x8b);
    expect(r3s2.state.registers.A).toBe(0x8b);
    expect(r3s2.state.psw.CY).toBe(false);

    // Deterministic write items in Simulator:
    // 0872-S1 Write 1: DEC R2 then XCH with 54H
    const w1s1 = runAsm(`MOV R2, #15H\nMOV 54H, #0AAH\n${ALIGNED_PAPERS['c0872-s1'].items.find((i) => i.id === 'c0872-s1-write-1')!.answer}`);
    expect(w1s1.state.registers.R2).toBe(0xaa);
    expect(w1s1.state.ram[0x54]).toBe(0x14);

    // 0872-S1 Write 2: MOVC 4th byte + ANL #0F0H
    const w2s1 = runAsm(`LJMP TEST_START\nTAB_B: DB 11H, 22H, 33H, 49H\nTEST_START:\n${ALIGNED_PAPERS['c0872-s1'].items.find((i) => i.id === 'c0872-s1-write-2')!.answer}`);
    expect(w2s1.state.registers.A).toBe(0x40);

    // 0872-S1 Write 3: SETB C ignored via CLR C + SUBB -> P2
    const w3s1 = runAsm(`SETB C\nMOV 62H, #50H\nMOV R5, #12H\n${ALIGNED_PAPERS['c0872-s1'].items.find((i) => i.id === 'c0872-s1-write-3')!.answer}`);
    expect(w3s1.state.portValues.P2).toBe(0x3e);

    // 0872-S1 Write 4: ext 1800H -> ext 2900H
    const w4s1 = runAsm(
      `MOV DPTR, #1800H\nMOV A, #7AH\nMOVX @DPTR, A\n${ALIGNED_PAPERS['c0872-s1'].items.find((i) => i.id === 'c0872-s1-write-4')!.answer}\nMOV A, #00H\nMOV DPTR, #2900H\nMOVX A, @DPTR`,
    );
    expect(w4s1.state.registers.A).toBe(0x7a);

    // 0872-S2 Write 1: SWAP 27H -> R6
    const w1s2 = runAsm(`MOV 27H, #3EH\n${ALIGNED_PAPERS['c0872-s2'].items.find((i) => i.id === 'c0872-s2-write-1')!.answer}`);
    expect(w1s2.state.registers.R6).toBe(0xe3);

    // 0872-S2 Write 2: read P2 latch, keep low 4 -> ext 3800H
    const w2s2 = runAsm(
      `MOV P2, #0A5H\n${ALIGNED_PAPERS['c0872-s2'].items.find((i) => i.id === 'c0872-s2-write-2')!.answer}\nMOV A, #0FFH\nMOV DPTR, #3800H\nMOVX A, @DPTR`,
    );
    expect(w2s2.state.registers.A).toBe(0x05);

    // 0872-S2 Write 3: MOVC TAB_D 6th byte (0C3H) + CPL A -> 3CH
    const w3s2 = runAsm(`LJMP TSTART\nTAB_D: DB 10H, 20H, 30H, 40H, 50H, 0C3H\nTSTART:\n${ALIGNED_PAPERS['c0872-s2'].items.find((i) => i.id === 'c0872-s2-write-3')!.answer}`);
    expect(w3s2.state.registers.A).toBe(0x3c);

    // 0872-S2 Write 4: SETB C ignored via ADD -> P3
    const w4s2 = runAsm(`SETB C\nMOV 55H, #14H\nMOV R4, #22H\n${ALIGNED_PAPERS['c0872-s2'].items.find((i) => i.id === 'c0872-s2-write-4')!.answer}`);
    expect(w4s2.state.portValues.P3).toBe(0x36);

    // 3084-S1 Write 1..4
    const u1w1 = runAsm(`MOV A, #19H\nMOV 35H, #6AH\n${ALIGNED_PAPERS['c3084-s1'].items.find((i) => i.id === 'c3084-s1-write-1')!.answer}`);
    expect(u1w1.state.registers.A).toBe(0x6a);
    expect(u1w1.state.ram[0x35]).toBe(0x19);
    expect(u1w1.state.ram[0x48]).toBe(0x6a);

    const u1w2 = runAsm(
      `MOV 38H, #00H\n${ALIGNED_PAPERS['c3084-s1'].items.find((i) => i.id === 'c3084-s1-write-2')!.answer}\nMOV A, #00H\nMOV DPTR, #6400H\nMOVX A, @DPTR`,
    );
    expect(u1w2.state.registers.A).toBe(0xff);

    const u1w3 = runAsm(`LJMP USTART\nLUT: DB 12H, 34H, 56H\nUSTART:\nMOV A, #02H\n${ALIGNED_PAPERS['c3084-s1'].items.find((i) => i.id === 'c3084-s1-write-3')!.answer}`);
    expect(u1w3.state.ram[0x5c]).toBe(0x56);

    const u1w4 = runAsm(ALIGNED_PAPERS['c3084-s1'].items.find((i) => i.id === 'c3084-s1-write-4')!.answer);
    expect(u1w4.state.registers.R4).toBe(0x83);

    // 3084-S2 Write 1..4
    const u2w1 = runAsm(`MOV R3, #5BH\n${ALIGNED_PAPERS['c3084-s2'].items.find((i) => i.id === 'c3084-s2-write-1')!.answer}`);
    expect(u2w1.state.registers.R3).toBe(0x5b);
    expect(u2w1.state.ram[0x4c]).toBe(0x04); // ~5BH = A4H -> low nibble 04H

    const u2w2 = runAsm(
      `MOV DPTR, #2400H\nMOV A, #4EH\nMOVX @DPTR, A\n${ALIGNED_PAPERS['c3084-s2'].items.find((i) => i.id === 'c3084-s2-write-2')!.answer}\nMOV A, #00H\nMOV DPTR, #5600H\nMOVX A, @DPTR`,
    );
    expect(u2w2.state.registers.A).toBe(0x4f);

    const u2w3 = runAsm(`LJMP CSTART\nCODE_TAB: DB 0AAH, 0BBH, 0CCH\nCSTART:\nMOV R4, #01H\n${ALIGNED_PAPERS['c3084-s2'].items.find((i) => i.id === 'c3084-s2-write-3')!.answer}`);
    expect(u2w3.state.ram[0x3e]).toBe(0xbb);

    const u2w4 = runAsm(ALIGNED_PAPERS['c3084-s2'].items.find((i) => i.id === 'c3084-s2-write-4')!.answer);
    expect(u2w4.state.registers.R5).toBe(0x83);
  });
});
