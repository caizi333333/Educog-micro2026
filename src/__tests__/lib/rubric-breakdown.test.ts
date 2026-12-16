import { parseRubricPoints } from '@/lib/rubric-breakdown';
import { subjectiveQuestions } from '@/lib/subjective-data';
import { WIRING_TASKS, gradeWiring } from '@/lib/wiring-exam';

describe('细颗粒度采分点对齐核验（主观大题 110 题 + 连线作图 8 题）', () => {
  it('全部 110 道主观大题的细颗粒度采分点正分总和严格等于题目满分', () => {
    for (const q of subjectiveQuestions) {
      const pts = parseRubricPoints(q.rubric, q.points);
      expect(pts.length).toBeGreaterThanOrEqual(1);
      const sum = Math.round(pts.reduce((a, p) => a + p.points, 0) * 10) / 10;
      expect(sum).toBe(q.points);
    }
  });

  it('全部 8 套交互连线题的逐网采分点明细总分严格等于题目满分', () => {
    for (const task of WIRING_TASKS) {
      const g = gradeWiring(task, []);
      expect(g.netBreakdown.length).toBe(g.netsTotal);
      const sum = Math.round(g.netBreakdown.reduce((a, n) => a + n.maxPoints, 0) * 10) / 10;
      expect(sum).toBe(task.points);
    }
  });
});
