import { computeAbilityProfile, ABILITY_DIMENSIONS } from '@/lib/ability-profile';

const exp = (id: string, status = 'COMPLETED', score: number | null = null) => ({
  experimentId: id,
  status,
  score,
});

describe('computeAbilityProfile', () => {
  it('无记录时所有维度为 N/A，等级未评', () => {
    const p = computeAbilityProfile({ experiments: [], quizAverage: null });
    expect(p.level).toBe(0);
    expect(p.levelName).toBe('未评级');
    expect(p.dimensions.every((d) => d.score === null)).toBe(true);
    expect(p.nextLevel?.level).toBe(1);
  });

  it('完成工坊实验二子项目达到 L1', () => {
    const p = computeAbilityProfile({ experiments: [exp('12_lab2_lsd1_asm')], quizAverage: null });
    expect(p.level).toBe(1);
    expect(p.nextLevel?.level).toBe(2);
    const fund = p.dimensions.find((d) => d.id === 'fundamentals')!;
    expect(fund.completedCount).toBe(1);
    expect(fund.score).toBeGreaterThan(0);
  });

  it('旧 2D 归档实验不再作为能力证据', () => {
    const p = computeAbilityProfile({ experiments: [exp('exp01'), exp('proj04')], quizAverage: null });
    expect(p.level).toBe(0);
    expect(p.dimensions.every((d) => d.completedCount === 0)).toBe(true);
  });

  it('完成全部 18 项工坊课内实验达 L4；5 项达 L2', () => {
    const all18 = [
      '25_lab1_ex1_movc_asm', '26_lab1_ex2_stack_asm', '27_lab1_ex3_nibble_asm', '28_lab1_ex4_jnc_asm',
      '12_lab2_lsd1_asm', '29_lab2_lsd2_alt_asm',
      '03_timer_asm', '37_lab3_p2_seg_count_asm',
      '30_lab4_p1_int0_led_asm', '31_lab4_p2_int0_seg_asm',
      '32_lab5_e51_static_seg_asm', '13_lab5_pov_accel_asm',
      '33_lab6_e61_tone_asm', '14_lab6_ambulance_asm',
      '34_lab7_clock_basic_asm', '23_lab7_clock_3084_asm',
      '35_lab8_pwm_dc_asm', '36_lab8_stepper_bipolar_asm',
    ];
    const full = computeAbilityProfile({ experiments: all18.map((id) => exp(id)), quizAverage: 80 });
    expect(full.level).toBe(4);
    expect(full.nextLevel).toBeNull();
    const partial = computeAbilityProfile({ experiments: all18.slice(0, 5).map((id) => exp(id)), quizAverage: null });
    expect(partial.level).toBe(2);
  });

  it('进行中的实验按 40 分贡献但不计入完成数', () => {
    const p = computeAbilityProfile({ experiments: [exp('12_lab2_lsd1_asm', 'IN_PROGRESS')], quizAverage: null });
    expect(p.level).toBe(0);
    const fund = p.dimensions.find((d) => d.id === 'fundamentals')!;
    expect(fund.completedCount).toBe(0);
    expect(fund.score).not.toBeNull();
  });

  it('quiz 成绩按 20% 权重混入维度分', () => {
    // lab2 项目一完成(100)、其余 5 项未做(0) → 实验均分 100/6≈16.67；混入 quiz 90 → 16.67*0.8+90*0.2≈31
    const p = computeAbilityProfile({ experiments: [exp('12_lab2_lsd1_asm')], quizAverage: 90 });
    expect(p.dimensions.find((d) => d.id === 'fundamentals')!.score).toBe(31);
  });

  it('维度与实验的映射覆盖全部 5 维；lab7/lab8 跨维共享属有意设计', () => {
    expect(ABILITY_DIMENSIONS).toHaveLength(5);
    const all = ABILITY_DIMENSIONS.flatMap((d) => d.experiments);
    // 综合系统设计维度有意复用 lab7/lab8 作为最接近系统集成的证据
    // （工坊无综合项目），故允许跨维度共享；其余维度间不得重叠。
    expect(all.every((id) => id.includes('_asm'))).toBe(true);
    const controlComm = ABILITY_DIMENSIONS.find((d) => d.id === 'controlComm')!;
    const systemDesign = ABILITY_DIMENSIONS.find((d) => d.id === 'systemDesign')!;
    for (const id of controlComm.experiments) {
      expect(systemDesign.experiments).toContain(id); // lab8 同时支撑两维属显式设计
    }
    // 前三个维度（基础/定时/交互）之间不应有重叠
    const first3 = ABILITY_DIMENSIONS.filter((d) => ['fundamentals', 'timing', 'interaction'].includes(d.id));
    const first3Ids = first3.flatMap((d) => d.experiments);
    expect(new Set(first3Ids).size).toBe(first3Ids.length);
  });

  it('AI 求助行为计入过程指标：自主度=完成/(完成+求助)', () => {
    const p = computeAbilityProfile({
      experiments: [exp('12_lab2_lsd1_asm'), exp('25_lab1_ex1_movc_asm')],
      quizAverage: null,
      aiUsage: { diagnosisCount: 2, reviewCount: 1 },
    });
    expect(p.aiProcess.diagnosisCount).toBe(2);
    expect(p.aiProcess.reviewCount).toBe(1);
    expect(p.aiProcess.selfReliance).toBe(50);
  });

  it('无 aiUsage 输入时过程指标为 null，不影响维度评分', () => {
    const p = computeAbilityProfile({ experiments: [exp('12_lab2_lsd1_asm')], quizAverage: null });
    expect(p.aiProcess.diagnosisCount).toBeNull();
    expect(p.aiProcess.selfReliance).toBeNull();
    expect(p.dimensions.find((d) => d.id === 'fundamentals')!.score).not.toBeNull();
  });
});
