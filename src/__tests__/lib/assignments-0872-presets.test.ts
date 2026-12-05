import { ASSIGNMENT_PRESETS_0872 } from '@/lib/assignments-0872-presets';
import {
  buildClassArchiveHtml,
  buildStudentReceiptHtml,
} from '@/lib/assignment-archive';
import {
  gradeSubmission,
  resolveParams,
  toPublicItem,
  validateItems,
} from '@/lib/assignment-items';

describe('0872 新大纲全自动批改作业预设与归档导出', () => {
  it('全部 4 套预设通过 validateItems 边界校验、满分 100 且不含任何主观题或超纲词', () => {
    expect(ASSIGNMENT_PRESETS_0872).toHaveLength(4);
    const forbidden = /\bC51\b|C语言|\bsbit\b|\bvoid\b|I2C|IIC|\bSPI\b|DS18B20|AT24C|PCB|Gerber|ADC080[49]|DAC0832|CD4051|步进电机|直流电机|蜂鸣器|LCD|1602|RISC-V|ESP8266|MQTT/i;

    for (const preset of ASSIGNMENT_PRESETS_0872) {
      const checked = validateItems(preset.items);
      expect(checked).toEqual(expect.objectContaining({ ok: true }));

      const total = preset.items.reduce((sum, item) => sum + item.score, 0);
      expect(total).toBe(100);
      expect(preset.items.some((item) => item.type === 'subjective')).toBe(false);

      const serialized = JSON.stringify(preset);
      expect(serialized).not.toMatch(forbidden);
    }
  });

  it('按学生播种的参数化题目均能通过自动批改拿到满分（涵盖 4 套预设）', () => {
    for (const preset of ASSIGNMENT_PRESETS_0872) {
      for (const userId of ['stu-001', 'stu-002', 'stu-103']) {
        const answers: Record<string, unknown> = {};
        for (const item of preset.items) {
          const params = resolveParams(item, userId, preset.key);
          const pub = toPublicItem(item, params, { userId, assignmentId: preset.key });
          if (item.type === 'mcq') {
            const expectedText = item.options[item.answer];
            // 反查洗牌后正确答案在学生视图中的下标
            const displayIdx = pub.type === 'mcq'
              ? pub.options.findIndex((o) => {
                  const expectedResolved = toPublicItem({ ...item, options: [expectedText], answer: 0 }, params);
                  return expectedResolved.type === 'mcq' && o === expectedResolved.options[0];
                })
              : -1;
            expect(displayIdx).toBeGreaterThanOrEqual(0);
            answers[item.id] = displayIdx;
          } else if (item.type === 'numeric') {
            // 先拿正确数值，验证 gradeSubmission 可全对
            const seeded = gradeSubmission([item], preset.key, userId, {});
            const firstRes = seeded.results[0];
            const ansMap: Record<string, string> = {};
            for (const b of firstRes?.blanks ?? []) {
              ansMap[b.key] = b.expected;
            }
            answers[item.id] = ansMap;
          }
        }
        const graded = gradeSubmission(preset.items, preset.key, userId, answers);
        expect(graded.objectiveScore).toBe(100);
      }
    }
  });

  it('生成合规 A4 归档 HTML：含校名、统计、未交名单、每生参数答卷及任课教师签字栏，且转义 XSS', () => {
    const preset = ASSIGNMENT_PRESETS_0872[0]!;
    const submissions = ['u1', 'u2', 'u3', 'u4'].map((uid, idx) => {
      const score = [100, 82, 68, 40][idx]!;
      return {
        id: `sub_${uid}_abcd1234`,
        userId: uid,
        answers: { q1: idx === 0 ? 0 : 1 },
        objectiveScore: score,
        manualScore: null,
        totalScore: score,
        feedback: idx === 0 ? '<script>alert(1)</script>优秀' : null,
        status: 'GRADED',
        submittedAt: '2026-12-05T10:15:00.000Z',
        user: {
          id: uid,
          name: `学生${idx + 1}`,
          username: `stu0${idx + 1}`,
          studentId: `2024000${4 - idx}`,
        },
      };
    });

    const sampleHtml = buildClassArchiveHtml({
      assignmentId: 'asgn_0872_hw1',
      title: preset.title,
      className: '0872智工1-2班',
      courseName: '[0872] 微控制器应用技术',
      semester: '2026-2027 学年第 1 学期',
      totalScore: 100,
      items: preset.items,
      submissions,
      missingStudents: [{ id: 'u5', name: '张缺交', username: 'stu05', studentId: '20240009' }],
      scope: 'sample',
      teacherName: '孙延才',
    });

    expect(sampleHtml).toContain('桂林航天工业学院');
    expect(sampleHtml).toContain('课程平时作业考核与成绩留痕记录表');
    expect(sampleHtml).toContain('任课教师签字');
    expect(sampleHtml).toContain('教研室 / 复核人签字');
    expect(sampleHtml).toContain('任课教师复核签字');
    expect(sampleHtml).toContain('孙延才');
    expect(sampleHtml).toContain('张缺交');
    expect(sampleHtml).toContain('代表样卷·最高分段');
    expect(sampleHtml).toContain('代表样卷·中等分段');
    expect(sampleHtml).toContain('代表样卷·最低分段');
    // 确认 XSS 被转义
    expect(sampleHtml).not.toContain('<script>alert(1)</script>');
    expect(sampleHtml).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');

    const receiptHtml = buildStudentReceiptHtml({
      assignmentId: 'asgn_0872_hw1',
      title: preset.title,
      className: '0872智工1-2班',
      totalScore: 100,
      items: preset.items,
      submission: submissions[0]!,
    });
    expect(receiptHtml).toContain('课程平时作业电子留痕归档单');
    expect(receiptHtml).toContain('任课教师复核签字');
  });
});
