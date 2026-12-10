import { quizQuestions, getComprehensiveQuestions, getFinalObjectiveQuestions } from '@/lib/quiz-data';
import {
  classifyObjectiveSource,
  comprehensiveStemFamily,
  isFinalObjectiveVariantExplanation,
  isSlideTeachingSource,
} from '@/lib/comprehensive-sample';
import {
  FINAL_OBJECTIVE_BLUEPRINT,
  FINAL_OBJECTIVE_CHOICE_COUNT,
  FINAL_OBJECTIVE_PAPER_LENGTH,
  FINAL_OBJECTIVE_SAMPLE_SEED,
  FINAL_OBJECTIVE_VARIANT_MARK,
  isJudgmentOptionPair,
  readFinalObjectiveSeatTag,
  selectFinalObjectivePaper,
} from '@/lib/final-objective-sample';

/**
 * 发布种子 final-objective-v4 在当前题库上的卷面。
 * 改种子、蓝图或变体题时同步更新。顺序即蓝图顺序（全部为单项选择）。
 * v4(2026-12-11)：判断题停出，12 个判断座位撤下，卷长 38→26。
 */
const PUBLISHED_FINAL_OBJECTIVE_IDS = [
  514, 75, 638, 549, 524, 138, 540, 591, 454, 577, 584, 639, 466, 604, 500,
  606, 642, 643, 646, 614, 615, 617, 619, 622, 623, 647,
];

/** v4 撤下的全部判断座位。原判断变体已改写为四选一单选，回归普通题池。 */
const RETIRED_JUDGMENT_SEAT_IDS = [
  'judge-harvard',
  'judge-interrupt-entry',
  'judge-rst',
  'judge-stack-sp',
  'judge-bit-directive',
  'judge-timer-mode',
  'judge-dac-role',
  'judge-cd4051-inh',
  'judge-addressing',
  'judge-ret-reti',
  'judge-nesting',
  'judge-instruction-validity',
  'judge-reset-psw',
  'judge-ram-zones',
  'judge-led-polarity',
  'judge-opto',
] as const;

/** v3 按期末红线撤下的超纲座位（电机/并行扩展/光电隔离）。变体仍在库里，组卷不再抽。 */
const RETIRED_OUT_OF_SCOPE_SEAT_IDS = [
  'choice-memory-extend',
  'choice-address-range',
  'choice-sa2-dc',
  'choice-sa3-pwm',
  'choice-sa4-stepper',
  'choice-ca3-step',
] as const;

/** 仍带标签变体池的座位（全部为单选标签座位）。 */
const TAGGED_OBJECTIVE_SEAT_IDS = [
  'choice-sa1-display',
  'choice-sa2-serial',
  'choice-sa3-adc-ctrl',
  'choice-sa4-key',
  'choice-wi1-swap',
  'choice-wi2-movc',
  'choice-wi3-movx',
  'choice-wi4-arith',
  'choice-ca1-tmod',
  'choice-ca2-reload',
  'choice-ca3-segcode',
  'choice-cd4051-sel',
  'choice-adc0809-quant',
] as const;

/** v4 由判断题改写为四选一单选的 16 道题。 */
const CONVERTED_CHOICE_IDS = [
  589, 590, 591, 592, 593, 594, 595, 596, 597, 598, 599, 600, 601, 602, 603, 649,
] as const;

describe('期末客观模拟蓝图抽样', () => {
  it('座位配额合计 26，全部为单项选择，无判断座位', () => {
    expect(FINAL_OBJECTIVE_SAMPLE_SEED).toBe('final-objective-v4');
    expect(FINAL_OBJECTIVE_BLUEPRINT).toHaveLength(26);
    expect(new Set(FINAL_OBJECTIVE_BLUEPRINT.map((seat) => seat.id)).size).toBe(26);
    expect(FINAL_OBJECTIVE_BLUEPRINT.reduce((sum, seat) => sum + seat.quota, 0)).toBe(26);
    expect(FINAL_OBJECTIVE_PAPER_LENGTH).toBe(26);
    expect(FINAL_OBJECTIVE_CHOICE_COUNT).toBe(26);
    expect(FINAL_OBJECTIVE_BLUEPRINT.every((seat) => seat.section === 'single-choice')).toBe(true);
    expect(FINAL_OBJECTIVE_BLUEPRINT.some((seat) => seat.id.startsWith('judge-'))).toBe(false);
    expect(RETIRED_JUDGMENT_SEAT_IDS.every((seatId) => !FINAL_OBJECTIVE_BLUEPRINT.some((seat) => seat.id === seatId))).toBe(true);
    expect(RETIRED_OUT_OF_SCOPE_SEAT_IDS.every((seatId) => !FINAL_OBJECTIVE_BLUEPRINT.some((seat) => seat.id === seatId))).toBe(true);
    expect(TAGGED_OBJECTIVE_SEAT_IDS.every((seatId) => FINAL_OBJECTIVE_BLUEPRINT.some((seat) => seat.id === seatId && seat.tagOnly))).toBe(true);
    expect(isFinalObjectiveVariantExplanation(`${FINAL_OBJECTIVE_VARIANT_MARK} · 单选座位 choice-dac]`)).toBe(true);
  });

  it('题库中不存在「正确/错误」两选项的判断格式题目（2026-12-11 政策红线）', () => {
    const judgmentFormat = quizQuestions.filter(
      (question) => question.type === 'multiple-choice' && isJudgmentOptionPair(question.options),
    );
    expect(judgmentFormat).toHaveLength(0);
  });

  it('16 道改写题均为四选一单选，答案在选项内，解析不再带判断座位标签', () => {
    const byId = new Map(quizQuestions.map((question) => [question.id, question]));
    for (const id of CONVERTED_CHOICE_IDS) {
      const question = byId.get(id);
      expect(question).toBeDefined();
      if (question?.type !== 'multiple-choice') throw new Error(`${id} 应为单选`);
      expect(question.options).toHaveLength(4);
      expect(question.options).toContain(question.correctAnswer);
      expect(isJudgmentOptionPair(question.options)).toBe(false);
      expect(readFinalObjectiveSeatTag(question.explanation)).toBeNull();
      expect(question.explanation ?? '').not.toContain('判断座位');
    }
  });

  it('发布种子得到稳定的 26 题，座位齐全，且没有课件例题', () => {
    const paper = selectFinalObjectivePaper(quizQuestions);
    const again = selectFinalObjectivePaper(quizQuestions, { seed: FINAL_OBJECTIVE_SAMPLE_SEED });
    const ids = paper.map((pick) => pick.question.id);
    expect(ids).toEqual(PUBLISHED_FINAL_OBJECTIVE_IDS);
    expect(again.map((pick) => pick.question.id)).toEqual(ids);
    expect(getFinalObjectiveQuestions().map((question) => question.id)).toEqual(ids);
    expect(ids).toHaveLength(FINAL_OBJECTIVE_PAPER_LENGTH);
    expect(new Set(ids).size).toBe(26);
    expect(paper.map((pick) => pick.seat.id)).toEqual(FINAL_OBJECTIVE_BLUEPRINT.map((seat) => seat.id));
    expect(paper.every((pick) => !isSlideTeachingSource(pick.question.source))).toBe(true);
    expect(new Set(paper.map((pick) => comprehensiveStemFamily(pick.question))).size).toBe(26);
    expect(paper.every((pick) => pick.question.type === 'multiple-choice')).toBe(true);
    expect(paper.every((pick) => pick.question.type === 'multiple-choice' && !isJudgmentOptionPair(pick.question.options))).toBe(true);
    expect(paper.every((pick) => pick.seat.section === 'single-choice')).toBe(true);

    const homeworkOf = (seatId: string): string | undefined => {
      const pick = paper.find((item) => item.seat.id === seatId);
      const firstLine = pick?.question.explanation?.split('\n', 1)[0] ?? '';
      return firstLine.match(/作业\d+/)?.[0];
    };
    expect(classifyObjectiveSource(paper.find((pick) => pick.seat.id === 'choice-timer-reload')?.question.explanation)).toBe('numeric-slice');
    expect(classifyObjectiveSource(paper.find((pick) => pick.seat.id === 'choice-baud')?.question.explanation)).toBe('numeric-slice');
    expect(homeworkOf('choice-timer-reload')).toBe('作业5');
    expect(homeworkOf('choice-baud')).toBe('作业6');
    expect(paper.find((pick) => pick.seat.id === 'choice-dac')?.question.id).toBe(604);
    expect(paper.find((pick) => pick.seat.id === 'choice-dac')?.question.correctAnswer).toBe('2.5V');
    expect(5 * 0x80 / 256).toBe(2.5);
    expect(paper.find((pick) => pick.seat.id === 'choice-sa1-display')?.question.id).toBe(606);
    expect(paper.find((pick) => pick.seat.id === 'choice-ca1-tmod')?.question.id).toBe(622);
    expect(paper.find((pick) => pick.seat.id === 'choice-ca2-reload')?.question.id).toBe(623);
    expect(paper.find((pick) => pick.seat.id === 'choice-ca3-segcode')?.question.id).toBe(647);

    const comprehensiveIds = new Set(getComprehensiveQuestions().map((question) => question.id));
    expect(quizQuestions.filter((question) => question.id >= 605).every((question) => !comprehensiveIds.has(question.id))).toBe(true);
    expect(getComprehensiveQuestions()).toHaveLength(20);
  });

  it('另一种子换一批题，卷长与座位结构不变', () => {
    const alternate = selectFinalObjectivePaper(quizQuestions, { seed: 'final-objective-v4-alt' });
    expect(alternate).toHaveLength(26);
    expect(alternate.every((pick) => !isSlideTeachingSource(pick.question.source))).toBe(true);
    expect(new Set(alternate.map((pick) => comprehensiveStemFamily(pick.question))).size).toBe(26);
    expect(alternate.every((pick) => pick.question.type === 'multiple-choice' && !isJudgmentOptionPair(pick.question.options))).toBe(true);
    const originalOrder = quizQuestions.map((question) => question.id);
    selectFinalObjectivePaper(quizQuestions);
    expect(quizQuestions.map((question) => question.id)).toEqual(originalOrder);
  });

  it('引用的题库题号都存在，变体标签只指向蓝图座位', () => {
    const byId = new Map(quizQuestions.map((question) => [question.id, question]));
    for (const seat of FINAL_OBJECTIVE_BLUEPRINT) {
      for (const id of seat.bankIds ?? []) {
        const question = byId.get(id);
        expect(question?.type).toBe('multiple-choice');
        expect(question && isSlideTeachingSource(question.source)).toBe(false);
      }
    }
    const seatIds = new Set(FINAL_OBJECTIVE_BLUEPRINT.map((seat) => seat.id));
    const variants = quizQuestions.filter((question) => readFinalObjectiveSeatTag(question.explanation) !== null);
    expect(variants.length).toBeGreaterThanOrEqual(26);
    for (const question of variants) {
      const tag = readFinalObjectiveSeatTag(question.explanation);
      expect(tag).not.toBeNull();
      const retired = RETIRED_OUT_OF_SCOPE_SEAT_IDS.includes(tag!.seatId as typeof RETIRED_OUT_OF_SCOPE_SEAT_IDS[number]);
      expect(seatIds.has(tag!.seatId) || retired).toBe(true);
      expect(question.type).toBe('multiple-choice');
      if (question.type !== 'multiple-choice') continue;
      expect(question.options).toContain(question.correctAnswer);
      expect(question.source).toBeUndefined();
      expect(isJudgmentOptionPair(question.options)).toBe(false);
    }
    for (const seatId of TAGGED_OBJECTIVE_SEAT_IDS) {
      const pool = variants.filter((question) => readFinalObjectiveSeatTag(question.explanation)?.seatId === seatId);
      expect(pool.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('简答、写指令和综合切片变体的关键结果可以回算', () => {
    const answer = (id: number) => quizQuestions.find((question) => question.id === id)?.correctAnswer;
    const byte = (value: number) => `${value.toString(16).toUpperCase().padStart(2, '0')}H`;
    expect(answer(609)).toBe(`${(2 / 8) * 100}%`);
    expect(answer(614)).toBe('R1=C4H，36H=5AH');
    expect(answer(616)).toBe('4CH');
    expect(answer(618)).toBe('6EH');
    const wrappedDifference = (0x2e - 0x91 + 0x100) & 0xff;
    expect(wrappedDifference).toBe(0x9d);
    expect(answer(619)).toBe(`6DH=${byte(wrappedDifference)}，CY=1`);
    expect(answer(620)).toBe(byte(0x3d + 0x16));
    expect(answer(621)).toBe(byte((1 << 3) | 0b0001));
    expect(answer(622)).toBe(byte(0b0101 << 4));
    const reload = (milliseconds: number) => 65536 - milliseconds * 1000;
    expect(reload(8)).toBe(0xe0c0);
    expect(answer(623)).toBe(`TH1=${byte(reload(8) >> 8)}，TL1=${byte(reload(8) & 0xff)}`);
    expect(reload(15)).toBe(0xc568);
    expect(answer(624)).toBe(`TH0=${byte(reload(15) >> 8)}，TL0=${byte(reload(15) & 0xff)}`);
    expect(['TH0=B1H，TL0=E0H', 'TH0=D8H，TL0=F0H', 'TH0=FCH，TL0=66H']).not.toContain(answer(623));
    expect(['TH0=B1H，TL0=E0H', 'TH0=D8H，TL0=F0H', 'TH0=FCH，TL0=66H']).not.toContain(answer(624));
    expect(answer(625)).toBe(byte(0x01 | 0x02));
    expect(answer(626)).toBe(byte(0x08 | 0x10));
  });

  it('一键组卷种子横扫：50 组种子卷面全部合规，零低级错误', () => {
    // 学生看不到低级错误是底线：任意种子生成的卷子必须满员、题型合法、
    // 答案在选项内、解析齐全、题干族不重复、且在考纲内。
    const seeds = Array.from({ length: 50 }, (_, index) => `sweep-test-seed-${index + 1}`);
    const papers = seeds.map((seed) => selectFinalObjectivePaper(quizQuestions, { seed }));
    const compositions = new Set<string>();
    for (const paper of papers) {
      expect(paper).toHaveLength(FINAL_OBJECTIVE_PAPER_LENGTH);
      const ids = paper.map((pick) => pick.question.id);
      expect(new Set(ids).size).toBe(FINAL_OBJECTIVE_PAPER_LENGTH);
      expect(new Set(paper.map((pick) => comprehensiveStemFamily(pick.question))).size).toBe(FINAL_OBJECTIVE_PAPER_LENGTH);
      for (const pick of paper) {
        expect(pick.question.type).toBe('multiple-choice');
        if (pick.question.type !== 'multiple-choice') continue;
        expect(isJudgmentOptionPair(pick.question.options)).toBe(false);
        expect(pick.question.options?.length ?? 0).toBeGreaterThanOrEqual(3);
        expect(pick.question.options).toContain(pick.question.correctAnswer);
        expect(typeof pick.question.correctAnswer).toBe('string');
        expect((pick.question.correctAnswer ?? '').trim().length).toBeGreaterThan(0);
        expect((pick.question.explanation ?? '').trim().length).toBeGreaterThan(10);
      }
      compositions.add(ids.join(','));
    }
    // 50 组种子里至少出现 45 种不同卷面——组卷熵足够，学生不会总是撞见同一套。
    expect(compositions.size).toBeGreaterThanOrEqual(45);
  });

  it('同一种子卷面逐题一致（判分闭环的前提）', () => {
    for (const seed of ['sabc1234-x1y2z3', 's9z8y7x6-qwerty']) {
      const first = selectFinalObjectivePaper(quizQuestions, { seed }).map((pick) => pick.question.id);
      const second = selectFinalObjectivePaper(quizQuestions, { seed }).map((pick) => pick.question.id);
      expect(first).toEqual(second);
    }
    // 缺省种子即发布卷
    expect(selectFinalObjectivePaper(quizQuestions).map((pick) => pick.question.id)).toEqual(PUBLISHED_FINAL_OBJECTIVE_IDS);
  });

  it('组卷种子校验：合法放行、空值回落、非法抛错', async () => {
    const { normalizeFinalObjectiveSeed } = await import('@/lib/final-objective-sample');
    expect(normalizeFinalObjectiveSeed(null)).toBeNull();
    expect(normalizeFinalObjectiveSeed('')).toBeNull();
    expect(normalizeFinalObjectiveSeed('sabc-def123')).toBe('sabc-def123');
    expect(() => normalizeFinalObjectiveSeed('bad seed!')).toThrow();
    expect(() => normalizeFinalObjectiveSeed('-leading-hyphen')).toThrow();
    expect(() => normalizeFinalObjectiveSeed('x'.repeat(65))).toThrow();
  });

  it('题库抽空或新座位没有变体时明确报出缺题座位，而不是交一张短卷', () => {
    expect(() => selectFinalObjectivePaper([])).toThrow(/choice-dac|没有可抽题目/);
    const withoutNewVariants = quizQuestions.filter((question) => question.id < 605);
    expect(() => selectFinalObjectivePaper(withoutNewVariants)).toThrow(/choice-sa1-display|没有可抽题目/);
  });
});
