import { quizQuestions } from '@/lib/quiz-data';
import { subjectiveQuestions } from '@/lib/subjective-data';
import { subjectiveExamScope } from '@/lib/exam-scope';
import {
  classifySubjectiveSection,
  composeFullMockPaper,
  inScopeSubjectivePool,
  scaleSectionScore,
  SECTION_EXAM_WEIGHT,
  type FullMockSection,
} from '@/lib/final-full-mock';

const SECTIONS: FullMockSection[] = ['short-answer', 'write-instruction', 'comprehensive', 'drawing'];

describe('期末全真模拟组卷', () => {
  it('在纲主观题池：ch10/11 与红线关键词全部出局', () => {
    const pool = inScopeSubjectivePool(subjectiveQuestions);
    expect(pool.length).toBeGreaterThan(40);
    for (const q of pool) {
      expect(subjectiveExamScope(q.chapter, `${q.title}\n${q.questionText}`)).toBe('exam');
      expect([10, 11]).not.toContain(q.chapter);
    }
  });

  it('每道在纲主观题落入且仅落入一个分区，四分区和为池大小', () => {
    const pool = inScopeSubjectivePool(subjectiveQuestions);
    const counts = Object.fromEntries(SECTIONS.map((s) => [s, 0]));
    for (const q of pool) {
      counts[classifySubjectiveSection(q)] += 1;
    }
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(pool.length);
    // 各分区必须有题可组,否则真卷结构残缺
    for (const s of SECTIONS) {
      expect(counts[s]).toBeGreaterThan(0);
    }
  });

  it('种子横扫：30 组种子卷面全部合规——结构完整、零超纲、分值正数', () => {
    const seeds = Array.from({ length: 30 }, (_, i) => `fullmock-sweep-${i}`);
    const signatures = new Set<string>();
    for (const seed of seeds) {
      const paper = composeFullMockPaper(quizQuestions, subjectiveQuestions, { seed });
      expect(paper.objective).toHaveLength(26);
      // 四个主观分区都必须有题
      for (const s of SECTIONS) {
        const items = paper.subjective.filter((item) => item.section === s);
        expect(items.length).toBeGreaterThan(0);
        expect(paper.sectionPoints[s]).toBeGreaterThan(0);
      }
      // 零超纲:所有主观题过红线
      for (const item of paper.subjective) {
        expect(subjectiveExamScope(item.question.chapter, `${item.question.title}\n${item.question.questionText}`)).toBe('exam');
      }
      // 主观题 id 全卷不重复
      const ids = paper.subjective.map((item) => item.question.id);
      expect(new Set(ids).size).toBe(ids.length);
      signatures.add(ids.join(','));
    }
    // 组卷熵:30 卷至少 25 种不同主观题组成
    expect(signatures.size).toBeGreaterThanOrEqual(25);
  });

  it('同一种子卷面逐题一致（判分闭环前提）', () => {
    const a = composeFullMockPaper(quizQuestions, subjectiveQuestions, { seed: 'repeat-check-1' });
    const b = composeFullMockPaper(quizQuestions, subjectiveQuestions, { seed: 'repeat-check-1' });
    expect(a.objective.map((q) => q.question.id)).toEqual(b.objective.map((q) => q.question.id));
    expect(a.subjective.map((item) => item.question.id)).toEqual(b.subjective.map((item) => item.question.id));
    expect(a.sectionPoints).toEqual(b.sectionPoints);
  });

  it('折算规则：分区得分按真卷权重缩放且合计封顶 100', () => {
    // 单选 26 题全对 → 30 分档满
    expect(scaleSectionScore(26, 26, 'objective')).toBe(30);
    // 写指令卷面 22 分得 11 分 → 权重 20 折算 10
    expect(scaleSectionScore(11, 22, 'write-instruction')).toBe(10);
    // 权重合计 100
    expect(Object.values(SECTION_EXAM_WEIGHT).reduce((a, b) => a + b, 0)).toBe(100);
    expect(scaleSectionScore(0, 10, 'drawing')).toBe(0);
    expect(scaleSectionScore(5, 0, 'drawing')).toBe(0);
  });

  it('真实卷面分值结构巡审：写指令/综合分档与题数在合理区间', () => {
    for (const seed of ['audit-1', 'audit-2', 'audit-3']) {
      const paper = composeFullMockPaper(quizQuestions, subjectiveQuestions, { seed });
      const wi = paper.subjective.filter((item) => item.section === 'write-instruction');
      const comp = paper.subjective.filter((item) => item.section === 'comprehensive');
      expect(wi.length).toBeGreaterThanOrEqual(2);
      expect(comp.length).toBeGreaterThanOrEqual(2);
      // 分档贴合真卷:写指令 20 档、综合 30 档,容许最后一题超出但不得翻倍离谱
      expect(paper.sectionPoints['write-instruction']).toBeLessThanOrEqual(34);
      expect(paper.sectionPoints.comprehensive).toBeLessThanOrEqual(46);
    }
  });
});
