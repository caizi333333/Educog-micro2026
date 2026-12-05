import {
  gradeCloze,
  gradeSubmission,
  pickClozeBlanks,
  resolveParams,
  toPublicItem,
  validateItems,
  type CodeClozeItem,
} from '@/lib/assignment-items';

const ITEM: CodeClozeItem = {
  id: 'c1',
  type: 'cloze',
  question: '补全程序（{t}ms 定时）',
  code: 'MOV TMOD,#{{a}}\nMOV TH0,#{{b}}\nMOV TL0,#{{c}}\nSETB {{d}}\nMOV P1,#{{e}}\nCJNE R7,#{{f}},T0E',
  blanks: [
    { key: 'a', answer: '01H', accept: ['1', '01', '#01H'] },
    { key: 'b', answer: '{HEX(INT((65536-t*1000)/256))}' },
    { key: 'c', answer: '{HEX(MOD(65536-t*1000,256))}' },
    { key: 'd', answer: 'ET0', accept: ['IE.1', '0A9H', 'A9H'] },
    { key: 'e', answer: '0FFH', accept: ['FFH', '255'] },
    { key: 'f', answer: '8', accept: ['08H'] },
  ],
  pick: 4,
  score: 12,
  params: [{ name: 't', min: 1, max: 5, step: 1 }],
};

const CTX = { userId: 'stu-001', assignmentId: 'a-1' };

describe('code-cloze 题型', () => {
  it('抽子集确定性：同生同卷空位集稳定、顺序保留模板序', () => {
    const p1 = pickClozeBlanks(ITEM, 'stu-001', 'a-1').map((b) => b.key);
    const p2 = pickClozeBlanks(ITEM, 'stu-001', 'a-1').map((b) => b.key);
    expect(p1).toEqual(p2);
    expect(p1).toHaveLength(4);
    const src = ITEM.blanks.map((b) => b.key);
    expect([...p1].sort((a, b) => src.indexOf(a) - src.indexOf(b))).toEqual(p1);
  });

  it('多生抽位大多不同（防抄面）', () => {
    const sets = new Set(
      Array.from({ length: 12 }, (_, i) =>
        pickClozeBlanks(ITEM, `stu-${i}`, 'a-1').map((b) => b.key).join(',')
      ),
    );
    expect(sets.size).toBeGreaterThanOrEqual(3);
  });

  it('判分：等价写法全接受（#前缀/0x/H后缀/前导零/助记符别名）', () => {
    const t = resolveParams(ITEM, 'stu-001', 'a-1').t;
    const X = 65536 - t * 1000;
    const hi = Math.floor(X / 256).toString(16).toUpperCase();
    const lo = (X % 256).toString(16).toUpperCase();
    const picked = pickClozeBlanks(ITEM, 'stu-001', 'a-1').map((b) => b.key);
    const alias: Record<string, string> = {
      a: '#01H',
      b: `0x${hi}`,
      c: ` ${lo}h `,
      d: 'IE.1',
      e: '255',
      f: '08H',
    };
    const ans: Record<string, string> = {};
    for (const k of picked) ans[k] = alias[k];
    const r = gradeCloze(ITEM, { t }, ans, CTX);
    expect(r.earned).toBe(12);
    expect(r.blanks?.every((b) => b.correct)).toBe(true);
  });

  it('判分：错值不得分且保留 expected/got；未抽中的空位不计分不判', () => {
    const picked = pickClozeBlanks(ITEM, 'stu-001', 'a-1').map((b) => b.key);
    const ans = Object.fromEntries(picked.map((k) => [k, 'ZZZ']));
    ans[picked[0]] = '01H'; // 修正其中一空
    const r = gradeCloze(ITEM, { t: 2 }, ans, CTX);
    expect(r.blanks).toHaveLength(4);
    const correctCount = r.blanks!.filter((b) => b.correct).length;
    expect(r.earned).toBeCloseTo(3 * correctCount, 2);
    expect(r.blanks!.every((b) => picked.includes(b.key))).toBe(true);
  });

  it('toPublicItem：模板保留 {{key}} 空位标记、只暴露抽中空位 key、绝不带答案', () => {
    const params = resolveParams(ITEM, 'stu-001', 'a-1');
    const pub = toPublicItem(ITEM, params, CTX);
    expect(pub.type).toBe('cloze');
    if (pub.type !== 'cloze') return;
    expect(pub.code).toContain('{{a}}');
    const picked = pickClozeBlanks(ITEM, 'stu-001', 'a-1').map((b) => b.key);
    expect(pub.blankKeys).toEqual(picked);
    const json = JSON.stringify(pub);
    expect(json).not.toContain('ET0');
    expect(json).not.toContain('answer');
  });

  it('整卷批改把 cloze 计入客观分', () => {
    const t = resolveParams(ITEM, 'stu-001', 'a-1').t;
    const X = 65536 - t * 1000;
    const picked = pickClozeBlanks(ITEM, 'stu-001', 'a-1').map((b) => b.key);
    const truth: Record<string, string> = {
      a: '01H',
      b: `${Math.floor(X / 256).toString(16).toUpperCase()}H`,
      c: `${(X % 256).toString(16).toUpperCase()}H`,
      d: 'ET0',
      e: '0FFH',
      f: '8',
    };
    const answers = { c1: Object.fromEntries(picked.map((k) => [k, truth[k]])) };
    const graded = gradeSubmission([ITEM], 'a-1', 'stu-001', answers);
    expect(graded.objectiveScore).toBe(12);
    expect(graded.results[0].autoGraded).toBe(true);
  });

  it('validateItems：缺 code、空位无标记、pick 越界均被拦', () => {
    expect(validateItems([{ ...ITEM, code: undefined }]).ok).toBe(false);
    expect(validateItems([{ ...ITEM, code: 'MOV A,#0' }]).ok).toBe(false); // 无 {{key}}
    expect(validateItems([{ ...ITEM, pick: 99 }]).ok).toBe(false);
    expect(validateItems([{ ...ITEM, blanks: [{ key: 'q', answer: '1' }] }]).ok).toBe(false); // 模板无 {{q}}
    expect(validateItems([ITEM]).ok).toBe(true);
  });
});
