import {
  planSquareWave,
  planPulseCounter,
  planSerialBaud,
  planSerialFrameTime,
  segmentCode,
  segmentSelfTest,
  SEGMENT_HEX,
  dacVoltage,
  dacCode,
  dacFullScale,
  adcCode,
  adcVoltage,
  ADC_LSB_V,
  cd4051Locate,
  planStepperCodes,
  planStepperTiming,
  stepAngle,
  planPwm,
  DRAWING_CHECKLISTS,
  QUESTION_TYPE_STRATEGIES,
  QUESTION_TYPE_STRATEGIES_0872,
} from '@/lib/final-prep-drills';

describe('planSquareWave', () => {
  it('(a) T0 方式1 12MHz 200ms → 基准50ms、counts 50000、TH0=3CH TL0=B0H、N=2、TMOD=01H', () => {
    const r = planSquareWave({ timer: 'T0', mode: 1, foscMHz: 12, periodMs: 200 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.baseMs).toBe(50);
    expect(r.counts).toBe(50000);
    expect(r.th).toBe('3C');
    expect(r.tl).toBe('B0');
    expect(r.interruptCount).toBe(2);
    expect(r.tmod).toBe('01H');
    expect(r.program).toContain('MOV   TH0, #3CH');
    expect(r.program).toContain('MOV   TL0, #0B0H');
    expect(r.program).toContain('MOV   R7, #02H');
    expect(r.program).toContain('ORG   000BH');
    expect(r.program).toContain('SETB  ET0');
    expect(r.program).toContain('SETB  TR0');
    expect(r.program).toContain('CPL   P1.0');
    expect(r.program).toContain('RETI');
    expect(r.steps.length).toBeGreaterThanOrEqual(5);
  });

  it('(b) T1 方式1 6MHz 1000ms → 基准50ms、counts 25000、初值9E58H、N=10、TMOD=10H', () => {
    const r = planSquareWave({ timer: 'T1', mode: 1, foscMHz: 6, periodMs: 1000 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.baseMs).toBe(50);
    expect(r.counts).toBe(25000);
    expect(r.reload).toBe(0x9e58);
    expect(r.th).toBe('9E');
    expect(r.tl).toBe('58');
    expect(r.interruptCount).toBe(10);
    expect(r.tmod).toBe('10H');
    expect(r.vector).toBe('001BH');
    expect(r.program).toContain('ORG   001BH');
    expect(r.program).toContain('MOV   TH1, #9EH');
    expect(r.program).toContain('MOV   TL1, #58H');
    expect(r.program).toContain('MOV   R7, #0AH');
    expect(r.program).toContain('SETB  ET1');
    expect(r.program).toContain('SETB  TR1');
  });

  it('(c) T0 方式2 12MHz 10ms → c=200、TH0=TL0=38H、N=25、TMOD=02H', () => {
    const r = planSquareWave({ timer: 'T0', mode: 2, foscMHz: 12, periodMs: 10 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.counts).toBe(200);
    expect(r.th).toBe('38');
    expect(r.tl).toBe('38');
    expect(r.interruptCount).toBe(25);
    expect(r.tmod).toBe('02H');
    expect(r.program).toContain('方式2 自动重装，无需重装初值');
    expect(r.program).toContain('MOV   R7, #19H');
    // 方式2 只在 MAIN 初始化一次 TH/TL，ISR 内不再重装
    const isrBody = r.program.slice(r.program.indexOf('T0_ISR:'));
    expect(isrBody).not.toContain('MOV   TH0');
    expect(isrBody).not.toContain('MOV   TL0');
  });

  it('(d) T1 方式2 6MHz 40ms → c=200（400μs）、38H、N=50、TMOD=20H', () => {
    const r = planSquareWave({ timer: 'T1', mode: 2, foscMHz: 6, periodMs: 40 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.counts).toBe(200);
    expect(r.baseUs).toBeCloseTo(400, 6);
    expect(r.th).toBe('38');
    expect(r.tl).toBe('38');
    expect(r.interruptCount).toBe(50);
    expect(r.tmod).toBe('20H');
    expect(r.program).toContain('MOV   TH1, #38H');
    expect(r.program).toContain('MOV   TL1, #38H');
  });

  it('(e) T0 方式2 12MHz 2000ms → 报错（N 超 255）', () => {
    const r = planSquareWave({ timer: 'T0', mode: 2, foscMHz: 12, periodMs: 2000 });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toContain('方式2 单次定时太短');
    expect(r.error).toContain('N 超过 255');
  });

  it('非法周期返回错误', () => {
    expect(planSquareWave({ timer: 'T0', mode: 1, foscMHz: 12, periodMs: 0 }).ok).toBe(false);
    expect(planSquareWave({ timer: 'T0', mode: 1, foscMHz: 12, periodMs: -5 }).ok).toBe(false);
  });

  it('11.0592MHz 方式1 50ms → 基准25ms、counts 23040、N=1', () => {
    const r = planSquareWave({ timer: 'T0', mode: 1, foscMHz: 11.0592, periodMs: 50 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // 25ms = 25000μs ≤ 65536×1.085μs；counts = 25000×11.0592/12 = 23040
    expect(r.baseMs).toBe(25);
    expect(r.counts).toBe(23040);
    expect(r.interruptCount).toBe(1);
  });
});

describe('planSerialBaud', () => {
  it('11.0592MHz SMOD0 9600 → TH1=FDH，误差0%', () => {
    const r = planSerialBaud({ foscMHz: 11.0592, smod: 0, baud: 9600 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.th1).toBe('FDH');
    expect(r.reloadCounts).toBe(3);
    expect(r.errorPercent).toBeCloseTo(0, 6);
    expect(r.program).toContain('MOV   TH1, #0FDH');
    expect(r.program).toContain('MOV   SCON, #40H');
    expect(r.program).toContain('JNB   TI, WAIT');
    expect(r.program).toContain('CLR   TI');
  });

  it('11.0592MHz SMOD0 4800 → FAH', () => {
    const r = planSerialBaud({ foscMHz: 11.0592, smod: 0, baud: 4800 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.th1).toBe('FAH');
  });

  it('11.0592MHz SMOD0 2400 → F4H', () => {
    const r = planSerialBaud({ foscMHz: 11.0592, smod: 0, baud: 2400 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.th1).toBe('F4H');
  });

  it('12MHz SMOD0 2400 → F3H，误差≈0.16%', () => {
    const r = planSerialBaud({ foscMHz: 12, smod: 0, baud: 2400 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.th1).toBe('F3H');
    expect(r.reloadCounts).toBe(13);
    expect(r.errorPercent).toBeCloseTo(0.16, 1);
    expect(Math.abs(r.errorPercent)).toBeLessThan(0.2);
  });

  it('SMOD=1 波特率加倍：11.0592MHz SMOD1 9600 → FAH（计数值翻倍为6）', () => {
    const r = planSerialBaud({ foscMHz: 11.0592, smod: 1, baud: 9600 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // 2^1×11.0592e6/(384×9600) = 6 → TH1 = 256−6 = FAH
    expect(r.th1).toBe('FAH');
    expect(r.reloadCounts).toBe(6);
    expect(r.program).toContain('MOV   TH1, #0FAH');
    expect(r.program).toContain('MOV   PCON, #80H');
  });

  it('direction=receive 生成 SCON=50H 与 JNB RI / CLR RI 接收骨架', () => {
    const r = planSerialBaud({ foscMHz: 11.0592, smod: 0, baud: 2400, direction: 'receive' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.th1).toBe('F4H');
    expect(r.program).toContain('MOV   SCON, #50H');
    expect(r.program).toContain('JNB   RI, WAIT');
    expect(r.program).toContain('MOV   A, SBUF');
    expect(r.program).toContain('CLR   RI');
  });
});

describe('planSerialFrameTime & planPulseCounter', () => {
  it('8N1 连续传输耗时：20 字节 @ 2400 bps = 200 bit → 83.33ms ≤ 90ms', () => {
    const r = planSerialFrameTime({ baud: 2400, byteCount: 20, limitMs: 90 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.totalBits).toBe(200);
    expect(r.durationMs).toBeCloseTo(83.3333, 3);
    expect(r.withinLimit).toBe(true);
  });

  it('外部脉冲计数方式2：T0 每满 25 个脉冲翻转 P1.1 → TMOD=06H, TH0=TL0=E7H', () => {
    const r = planPulseCounter({ counter: 'T0', batchCount: 25, portPin: 'P1.1' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tmod).toBe('06H');
    expect(r.reload).toBe(231);
    expect(r.thHex).toBe('E7');
    expect(r.afterFirstBatch).toEqual({ pulses: 25, tlHex: 'E7', pinLevel: 1 });
    expect(r.afterSecondBatch).toEqual({ pulses: 50, tlHex: 'E7', pinLevel: 0 });
    expect(r.program).toContain('ORG   000BH');
    expect(r.program).toContain('MOV   TH0, #0E7H');
    expect(r.program).toContain('CPL   P1.1');
  });
});

describe('segmentCode / segmentSelfTest', () => {
  it('共阴 0~9 段码正确', () => {
    const expected = ['3F', '06', '5B', '4F', '66', '6D', '7D', '07', '7F', '6F'];
    for (let d = 0; d < 10; d += 1) {
      expect(segmentCode(d, 'cathode').hex).toBe(expected[d]);
    }
  });

  it('共阳 = 共阴按位取反', () => {
    for (let d = 0; d < 10; d += 1) {
      const cathode = parseInt(SEGMENT_HEX.cathode[d]!, 16);
      const anode = parseInt(SEGMENT_HEX.anode[d]!, 16);
      expect(anode).toBe((~cathode) & 0xff);
    }
    expect(segmentCode(0, 'anode').hex).toBe('C0');
    expect(segmentCode(9, 'anode').hex).toBe('90');
  });

  it('binary 输出为 8 位分组', () => {
    expect(segmentCode(0, 'cathode').binary).toBe('0011 1111');
    expect(segmentCode(8, 'cathode').binary).toBe('0111 1111');
  });

  it('selfTest 生成的题与答案一致（固定随机源）', () => {
    const seq = [0.05, 0.9, 0.3, 0.8];
    let i = 0;
    const rand = () => seq[i++ % seq.length]!;
    const c = segmentSelfTest(rand);
    // digit = floor(0.05*10)=0, polarity: rand()=0.9 → anode
    expect(c.digit).toBe(0);
    expect(c.polarity).toBe('anode');
    expect(c.expectedHex).toBe('C0');
  });

  it('非法数字抛错', () => {
    expect(() => segmentCode(10, 'cathode')).toThrow();
  });
});

describe('DAC0832', () => {
  it('VREF=-5V 单极性：80H→2.5V、C0H→3.75V、FFH→4.98V', () => {
    expect(dacVoltage(0x80)).toBeCloseTo(2.5, 6);
    expect(dacVoltage(0xc0)).toBeCloseTo(3.75, 6);
    expect(dacVoltage(0xff)).toBeCloseTo(4.98, 2);
    expect(dacVoltage(0xff).toFixed(2)).toBe('4.98');
  });

  it('满码 = 255/256·|VREF|，达不到 5V', () => {
    expect(dacFullScale()).toBeCloseTo(4.98046875, 6);
    expect(dacFullScale()).toBeLessThan(5);
  });

  it('电压 → D 往返一致', () => {
    expect(dacCode(2.5)).toBe(0x80);
    expect(dacCode(3.75)).toBe(0xc0);
    expect(dacCode(0)).toBe(0);
    expect(dacCode(5)).toBe(255); // 限幅
    expect(dacCode(-1)).toBe(0);
  });
});

describe('ADC0809', () => {
  it('VREF=5.12V → 1LSB=20mV', () => {
    expect(ADC_LSB_V).toBeCloseTo(0.02, 6);
  });

  it('2.46V → 123 = 7BH；9AH → 3.08V', () => {
    const c = adcCode(2.46);
    expect(c.code).toBe(123);
    expect(c.hex).toBe('7BH');
    expect(adcVoltage(0x9a).toFixed(2)).toBe('3.08');
    expect(adcVoltage(0x9a)).toBeCloseTo(3.08, 6);
  });

  it('限幅与零点', () => {
    expect(adcCode(0).code).toBe(0);
    expect(adcCode(9.9).code).toBe(255);
    expect(adcCode(-1).code).toBe(0);
    expect(adcVoltage(0)).toBe(0);
    expect(adcVoltage(255).toFixed(2)).toBe('5.10');
  });
});

describe('cd4051Locate', () => {
  it('32路 IN27 → 第4片(Y3)、片内IN3、11011B', () => {
    const r = cd4051Locate(32, 27);
    expect(r.chips).toBe(4);
    expect(r.chipIndex).toBe(3);
    expect(r.chipLabel).toBe('第4片');
    expect(r.decoderOutput).toBe('Y3');
    expect(r.innerChannel).toBe(3);
    expect(r.innerLabel).toBe('IN3');
    expect(r.addressBinary).toBe('11011');
    expect(r.decoderBits).toBe(2);
    expect(r.decoderChip).toContain('74LS139');
    expect(r.lowBits).toBe('011');
  });

  it('64路 IN50 → 第7片(Y6)、片内IN2、110010B', () => {
    const r = cd4051Locate(64, 50);
    expect(r.chips).toBe(8);
    expect(r.chipIndex).toBe(6);
    expect(r.chipLabel).toBe('第7片');
    expect(r.decoderOutput).toBe('Y6');
    expect(r.innerChannel).toBe(2);
    expect(r.innerLabel).toBe('IN2');
    expect(r.addressBinary).toBe('110010');
    expect(r.decoderBits).toBe(3);
    expect(r.decoderChip).toContain('74LS138');
    expect(r.lowBits).toBe('010');
  });

  it('16路 IN9 → 第2片、片内IN1、1001B', () => {
    const r = cd4051Locate(16, 9);
    expect(r.chips).toBe(2);
    expect(r.chipIndex).toBe(1);
    expect(r.chipLabel).toBe('第2片');
    expect(r.innerChannel).toBe(1);
    expect(r.addressBinary).toBe('1001');
    expect(r.decoderBits).toBe(1);
  });

  it('边界：IN0 / 最后一通道 / 越界抛错', () => {
    expect(cd4051Locate(32, 0).chipLabel).toBe('第1片');
    expect(cd4051Locate(32, 31).innerLabel).toBe('IN7');
    expect(() => cd4051Locate(32, 32)).toThrow();
    expect(() => cd4051Locate(32, -1)).toThrow();
  });
});

describe('步进电机拍序 / 步距角 / PWM 平均电压计算（3084 第10章特训）', () => {
  it('double4 A..D=bit0..bit3 高有效 → 03H/06H/0CH/09H', () => {
    const rows = planStepperCodes({ mode: 'double4', pins: { A: 0, B: 1, C: 2, D: 3 }, activeHigh: true });
    expect(rows.map((r) => r.hex)).toEqual(['03H', '06H', '0CH', '09H']);
    expect(rows.map((r) => r.label)).toEqual(['AB', 'BC', 'CD', 'DA']);
  });

  it('eight A..D=bit4..bit7 高有效 → 10H/30H/20H/60H/40H/C0H/80H/90H', () => {
    const rows = planStepperCodes({ mode: 'eight', pins: { A: 4, B: 5, C: 6, D: 7 }, activeHigh: true });
    expect(rows.map((r) => r.hex)).toEqual(['10H', '30H', '20H', '60H', '40H', 'C0H', '80H', '90H']);
  });

  it('single4 A..D=bit0..bit3 直接低有效（其余未用高位保持1） → FEH/FDH/FBH/F7H', () => {
    const rows = planStepperCodes({ mode: 'single4', pins: { A: 0, B: 1, C: 2, D: 3 }, activeHigh: false });
    expect(rows.map((r) => r.hex)).toEqual(['FEH', 'FDH', 'FBH', 'F7H']);
  });

  it('PWM 12V / 4ms / 1ms → 占空比 0.25、平均电压 3V；ton>T 报错', () => {
    const r = planPwm({ vmax: 12, periodMs: 4, onMs: 1 });
    expect(r.duty).toBeCloseTo(0.25, 6);
    expect(r.vavg).toBeCloseTo(3, 6);
    expect(() => planPwm({ vmax: 12, periodMs: 4, onMs: 5 })).toThrow();
  });

  it('stepAngle(50, 8)=0.9 与 160拍×5ms → 800ms、20循环', () => {
    expect(stepAngle(50, 8)).toBeCloseTo(0.9, 6);
    const t = planStepperTiming({ beats: 160, msPerBeat: 5, beatsPerCycle: 8 });
    expect(t.totalMs).toBe(800);
    expect(t.cycles).toBe(20);
    expect(t.wholeCycles).toBe(true);
  });
});

describe('作图检查清单与题型攻略数据', () => {
  it('六张检查清单齐全（含最小系统时钟复位与数码管动态显示）且每项有评分要点', () => {
    expect(DRAWING_CHECKLISTS.map((c) => c.id)).toEqual([
      'clock-reset-minsys', 'cd4051-139', 'cd4051-138', 'adc0809-int', 'key-led', 'dyn-seg-minsys',
    ]);
    for (const c of DRAWING_CHECKLISTS) {
      expect(c.items.length).toBeGreaterThanOrEqual(4);
      expect(c.scoring.length).toBeGreaterThanOrEqual(2);
      const ids = c.items.map((i) => i.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('题型攻略覆盖骨架五类（含 0872 过程分与 3084 真卷 15×2 口径）', () => {
    expect(QUESTION_TYPE_STRATEGIES.map((s) => s.id)).toEqual([
      'single', 'short', 'asm', 'comprehensive', 'drawing',
    ]);
    expect(QUESTION_TYPE_STRATEGIES[0]?.score).toContain('15 题 × 2 分');
    expect(QUESTION_TYPE_STRATEGIES_0872).toHaveLength(5);
    for (const s of [...QUESTION_TYPE_STRATEGIES, ...QUESTION_TYPE_STRATEGIES_0872]) {
      expect(s.links.length).toBeGreaterThanOrEqual(2);
      for (const l of s.links) {
        expect(l.href.startsWith('/') || l.href.startsWith('#')).toBe(true);
      }
    }
  });
});
