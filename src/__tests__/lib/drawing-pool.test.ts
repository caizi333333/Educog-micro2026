import { subjectiveQuestions } from '@/lib/subjective-data';
import { inScopeSubjectivePool, classifySubjectiveSection, composeFullMockPaper } from '@/lib/final-full-mock';
import { quizQuestions } from '@/lib/quiz-data';

describe('作图题池扩充核验（QS78-82 录入后常驻守门）', () => {
  it('5 道新作图题全部在纲且入 drawing 桶', () => {
    const pool = inScopeSubjectivePool(subjectiveQuestions);
    const drawing = pool.filter((q) => classifySubjectiveSection(q) === 'drawing');
    const ids = drawing.map((q) => q.id).sort((a, b) => a - b);
    console.log('drawing pool ids:', ids);
    expect(ids).toContain(78);
    expect(ids).toContain(79);
    expect(ids).toContain(80);
    expect(ids).toContain(81);
    expect(ids).toContain(82);
    expect(drawing.length).toBeGreaterThanOrEqual(6);
  });

  it('跨种子作图题有差异（池子真正转动）', () => {
    const variants = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const paper = composeFullMockPaper(quizQuestions, subjectiveQuestions, { seed: `pool-check-${i}` });
      const drawing = paper.subjective.find((q) => q.section === 'drawing');
      expect(drawing).toBeDefined();
      variants.add(String(drawing!.question.id));
    }
    console.log('30 seeds drawing variants:', variants.size, [...variants]);
    expect(variants.size).toBeGreaterThanOrEqual(4);
  });
});
