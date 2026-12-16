import { buildQuestionCoach, checkDraftAgainstAnchors, detectDraftSyntaxTokens, getPreAnswerAssist } from '@/lib/question-coaching';
import { subjectiveQuestions } from '@/lib/subjective-data';

describe('精准贴题互动解析引擎（零套话模板 + 草稿实时锚点检测）', () => {
  it('全部 110 道大题 100% 命中一题一策手写专属详解，且采分点总分严格等于满分', () => {
    for (const q of subjectiveQuestions) {
      const coach = buildQuestionCoach(q, q.correctAnswer, q.rubric);
      expect(coach.hasPerQuestionGuide).toBe(true);
      expect(coach.whyAnsweredSteps.length).toBeGreaterThanOrEqual(2);
      expect(coach.traps.length).toBeGreaterThanOrEqual(2);
      expect(coach.knowledgeChips.length).toBeGreaterThanOrEqual(1);
      expect(coach.whyTestedSummary.length).toBeGreaterThan(20);
      expect(coach.steps.length).toBe(coach.rubricPoints.length);
      const sum = Math.round(coach.steps.reduce((a, s) => a + s.points, 0) * 10) / 10;
      expect(sum).toBe(q.points);
    }
  });

  it('QS95（直流PWM+步进，无光耦）绝不会误命中未考的“续流二极管”标签', () => {
    const q95 = subjectiveQuestions.find((q) => q.origId === 'QS95')!;
    const coach = buildQuestionCoach(q95, q95.correctAnswer, q95.rubric);
    const tags = coach.knowledgeChips.map((c) => c.tag).join('|');
    expect(tags).toContain('PWM');
    expect(tags).toContain('步进');
    expect(tags).not.toContain('续流');
    expect(tags).not.toContain('光电隔离');
  });

  it('草稿实时锚点检测能准确识别十六进制码（兼容前导0）', () => {
    const rep = checkDraftAgainstAnchors('反转用 01H，急停用 03H，初值 FAH', ['01H', '03H', '0FAH', '06H']);
    expect(rep.hit).toEqual(['01H', '03H', '0FAH']);
    expect(rep.missed).toEqual(['06H']);
  });

  it('编程/指令题自动提供不剧透数值的汇编填空骨架与检查清单，且实时语法雷达准确识别', () => {
    const codingQs = subjectiveQuestions.filter((q) => getPreAnswerAssist(q).isCoding);
    expect(codingQs.length).toBeGreaterThanOrEqual(40);
    for (const q of codingQs.slice(0, 15)) {
      const a = getPreAnswerAssist(q);
      expect(a.codingHints).not.toBeNull();
      expect(a.codingHints!.checklist.length).toBeGreaterThanOrEqual(3);
      expect(a.codingHints!.skeleton).toContain('__');
      expect(a.codingHints!.quickTokens.length).toBeGreaterThanOrEqual(4);
    }
    expect(detectDraftSyntaxTokens('MOV TMOD, #20H\nSETB TR1\nRETI')).toEqual(['MOV', 'TMOD', '20H', 'SETB', 'RETI']);
    // 防回归：第5章含 RETI 的 T0 定时题绝不能误判成串口方式1骨架
    const q06 = subjectiveQuestions.find((q) => q.origId === 'QS06')!;
    const a06 = getPreAnswerAssist(q06);
    expect(a06.codingHints?.skeleton).toContain('定时/中断汇编骨架');
    expect(a06.codingHints?.skeleton).not.toContain('SCON');
  });
});
