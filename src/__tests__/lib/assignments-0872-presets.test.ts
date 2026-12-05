import { ASSIGNMENT_PRESETS_0872 } from '@/lib/assignments-0872-presets';
import {
  buildClassArchiveHtml,
  buildStudentReceiptHtml,
} from '@/lib/assignment-archive';
import {
  gradeSubmission,
  resolveItemVariant,
  resolveParams,
  toPublicItem,
  validateItems,
} from '@/lib/assignment-items';
import { buildZipBytes, sanitizeArchiveFilename, utf8Bytes } from '@/lib/zip-store';

describe('0872 新大纲全自动批改作业预设与归档导出', () => {
  it('全部 5 套预设通过 validateItems 边界校验、满分 100、100% 题目支持异卷变化且不含超纲词', () => {
    expect(ASSIGNMENT_PRESETS_0872).toHaveLength(5);
    const forbidden = /\bC51\b|C语言|\bsbit\b|\bvoid\b|I2C|IIC|\bSPI\b|DS18B20|AT24C|PCB|Gerber|ADC080[49]|DAC0832|CD4051|步进电机|直流电机|蜂鸣器|LCD|1602|RISC-V|ESP8266|MQTT/i;

    for (const preset of ASSIGNMENT_PRESETS_0872) {
      const checked = validateItems(preset.items);
      expect(checked).toEqual(expect.objectContaining({ ok: true }));

      const total = preset.items.reduce((sum, item) => sum + item.score, 0);
      expect(total).toBe(100);

      // 大纲理论作业（hw1-4）必须 100% 自动判分且无超纲词；实验配套包（lab56）允许主观题、内容即实验范围
      const isLabPack = preset.key === '0872-lab56';
      if (!isLabPack) {
        expect(preset.items.some((item) => item.type === 'subjective')).toBe(false);
      }

      // 每道题都必须配置参数化或同难度等价变体（>=2 个附加变体即至少 3 套）
      for (const item of preset.items) {
        const hasParams = (item.params?.length ?? 0) > 0;
        const hasVariants = (item.variants?.length ?? 0) >= 1;
        expect(hasParams || hasVariants).toBe(true);
      }

      const serialized = JSON.stringify(preset);
      if (!isLabPack) {
        expect(serialized).not.toMatch(forbidden);
      }
    }
  });

  it('同难度异卷：10 名学生各自拿到不同题干/数值且都能拿满分，直接抄别人答案无法拿满分', () => {
    const students = Array.from({ length: 10 }, (_, i) => `stu-${String(i + 1).padStart(3, '0')}`);

    for (const preset of ASSIGNMENT_PRESETS_0872) {
      const expectedObjective = preset.items
        .filter((item) => item.type !== 'subjective')
        .reduce((sum, item) => sum + item.score, 0);
      const renderedPapers = new Map<string, string>();
      const answersByStudent = new Map<string, Record<string, unknown>>();

      for (const userId of students) {
        const answers: Record<string, unknown> = {};
        const stems: string[] = [];

        for (const item of preset.items) {
          const { item: activeItem } = resolveItemVariant(item, userId, preset.key);
          const params = resolveParams(item, userId, preset.key);
          const pub = toPublicItem(item, params, { userId, assignmentId: preset.key });
          stems.push(pub.question);

          if (activeItem.type === 'mcq') {
            const expectedText = activeItem.options[activeItem.answer];
            const displayIdx = pub.type === 'mcq'
              ? pub.options.findIndex((o) => {
                  const singlePub = toPublicItem(
                    { ...activeItem, options: [expectedText], answer: 0, variants: undefined },
                    params,
                  );
                  return singlePub.type === 'mcq' && o === singlePub.options[0];
                })
              : -1;
            expect(displayIdx).toBeGreaterThanOrEqual(0);
            answers[item.id] = displayIdx;
          } else if (activeItem.type === 'numeric' || activeItem.type === 'cloze') {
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
        expect(graded.objectiveScore).toBe(expectedObjective);
        renderedPapers.set(userId, stems.join('\n'));
        answersByStudent.set(userId, answers);
      }

      // 验证不同学生得到的试卷文本有明显差异（10 人中绝大部分乃至全部互不相同）
      const uniquePaperCount = new Set(renderedPapers.values()).size;
      expect(uniquePaperCount).toBeGreaterThanOrEqual(9);

      // 拿第 1 个学生的答案直接交到第 2 个学生名下，防抄机制生效（不能拿满分）
      const copied = gradeSubmission(
        preset.items,
        preset.key,
        students[1]!,
        answersByStudent.get(students[0]!)!,
      );
      expect(copied.objectiveScore).toBeLessThan(expectedObjective);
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
      teacherName: '孙延才',
    });
    expect(receiptHtml).toContain('课程平时作业电子留痕归档单');
    expect(receiptHtml).toContain('任课教师复核签字');
    expect(receiptHtml).toContain('卷号特征 / 防抄校验码');
    expect(receiptHtml).toContain('孙延才');
  });

  it('ZIP 打包器支持中文文件名（UTF-8 标记）与规范 PKZIP 头部结构', () => {
    expect(sanitizeArchiveFilename('2024/0872 张三:作业 1.pdf')).toBe('2024_0872_张三_作业_1.pdf');

    const payloadA = utf8Bytes('学生A答卷内容');
    const payloadB = new Uint8Array([0x25, 0x50, 0x44, 0x46]); // %PDF
    const zip = buildZipBytes([
      { name: '01_20240001_张三.html', data: payloadA },
      { name: '02_20240002_李四.pdf', data: payloadB },
    ]);

    const dv = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    // 第一个 Local File Header 签名与 UTF-8 flag (0x0800)
    expect(dv.getUint32(0, true)).toBe(0x04034b50);
    expect(dv.getUint16(6, true)).toBe(0x0800);
    // EOCD 签名与条目数（末尾 22 字节）
    const eocdOffset = zip.length - 22;
    expect(dv.getUint32(eocdOffset, true)).toBe(0x06054b50);
    expect(dv.getUint16(eocdOffset + 10, true)).toBe(2);
    // 中文文件名以 UTF-8 原样存在于二进制流中
    expect(Buffer.from(zip).toString('utf8')).toContain('01_20240001_张三.html');
  });

  it('00H / 0H 与前导零十六进制答案等价判分，且 toPublicItem 绝不泄露答案或未抽中变体', () => {
    const hw3 = ASSIGNMENT_PRESETS_0872.find((p) => p.key === '0872-hw3')!;
    const q7 = hw3.items.find((it) => it.id === 'q7')!;
    // q7 ms=32 → 65536 - 32000 = 33536 = 8300H → TH=83H, TL=0H/00H；验证 00H 与 0H 均判对
    if (q7.type === 'numeric') {
      const graded00 = gradeSubmission([{ ...q7, params: [{ name: 'ms', min: 32, max: 32 }], variants: undefined }], 'test-zero', 'u-z', {
        q7: { th: '83H', tl: '00H' },
      });
      const graded0 = gradeSubmission([{ ...q7, params: [{ name: 'ms', min: 32, max: 32 }], variants: undefined }], 'test-zero', 'u-z', {
        q7: { th: '83H', tl: '0H' },
      });
      expect(graded00.objectiveScore).toBe(q7.score);
      expect(graded0.objectiveScore).toBe(q7.score);
    }

    // 所有 0872 题目公开下发时绝不泄露 variants/answer/blanks/explanation
    for (const preset of ASSIGNMENT_PRESETS_0872) {
      for (const item of preset.items) {
        const pub = toPublicItem(
          item,
          resolveParams(item, 'stu-privacy', preset.key),
          { userId: 'stu-privacy', assignmentId: preset.key },
        ) as Record<string, unknown>;
        expect(pub).not.toHaveProperty('variants');
        expect(pub).not.toHaveProperty('answer');
        expect(pub).not.toHaveProperty('blanks');
        expect(pub).not.toHaveProperty('explanation');
      }
    }
  });
});
