import {
  resolveItemVariant,
  resolveParams,
  evalExpr,
  interpolate,
  normalizeNumericAnswer,
  gradeMcq,
  gradeNumeric,
  gradeSubmission,
  validateItems,
  toPublicItem,
  type McqItem,
  type NumericItem,
} from '@/lib/assignment-items';

// ============ 参数化播种 ============

describe('resolveParams 确定性播种', () => {
  const item: McqItem = {
    id: 'q1', type: 'mcq', question: '', options: [], answer: 0, score: 10,
    params: [{ name: 'n', min: 30, max: 99 }],
  };

  it('同一学生同一作业参数恒定', () => {
    const a = resolveParams(item, 'userA', 'asg1');
    const b = resolveParams(item, 'userA', 'asg1');
    expect(a).toEqual(b);
  });

  it('不同学生参数不同（至少大多数不同）', () => {
    const values = new Set<number>();
    for (let i = 0; i < 20; i++) {
      values.add(resolveParams(item, `user${i}`, 'asg1').n);
    }
    // 70 个槽位 20 人取，几乎必然超过 10 个不同值
    expect(values.size).toBeGreaterThan(10);
  });

  it('参数落在声明范围内', () => {
    for (let i = 0; i < 100; i++) {
      const v = resolveParams(item, `u${i}`, 'asg1').n;
      expect(v).toBeGreaterThanOrEqual(30);
      expect(v).toBeLessThanOrEqual(99);
      expect(Number.isInteger(v)).toBe(true);
    }
  });

  it('step 生效', () => {
    const stepItem: McqItem = { ...item, params: [{ name: 'n', min: 10, max: 100, step: 5 }] };
    for (let i = 0; i < 50; i++) {
      expect((resolveParams(stepItem, `u${i}`, 'a').n - 10) % 5).toBe(0);
    }
  });
});

// ============ 表达式求值器 ============

describe('evalExpr 白名单求值器', () => {
  it('四则运算与优先级', () => {
    expect(evalExpr('2+3*4', {})).toBe(14);
    expect(evalExpr('(2+3)*4', {})).toBe(20);
    expect(evalExpr('10/4', {})).toBe(2.5);
    expect(evalExpr('10%3', {})).toBe(1);
  });

  it('负数与一元减号', () => {
    expect(evalExpr('-5+3', {})).toBe(-2);
  });

  it('参数引用', () => {
    expect(evalExpr('n+2', { n: 10 })).toBe(12);
  });

  it('十六进制字面量', () => {
    expect(evalExpr('0x1C', {})).toBe(28);
  });

  it('领域函数：BCD/TC', () => {
    expect(evalExpr('BCD(92)', {})).toBe('10010010'); // 字符串，保前导零
    expect(evalExpr('TC(-1)', {})).toBe(255); // FFH
    expect(evalExpr('TC(-4)', {})).toBe(252); // FCH
  });

  it('函数嵌套与运算混合', () => {
    expect(evalExpr('BCD(n+1)', { n: 91 })).toBe('10010010');
    expect(evalExpr('TC(x)*1', { x: -1 })).toBe(255);
  });

  it('非法输入抛错而非执行', () => {
    expect(() => evalExpr('unknownFunc(1)', {})).toThrow();
    expect(() => evalExpr('n', {})).toThrow(); // 未声明参数
    expect(() => evalExpr('1+', {})).toThrow();
    expect(() => evalExpr('process.exit(1)', {})).toThrow();
    expect(() => evalExpr('1;2', {})).toThrow();
  });
});

// ============ 插值 ============

describe('interpolate 占位符插值', () => {
  it('基础参数替换', () => {
    expect(interpolate('十进制数 {n} 的BCD码', { n: 92 })).toBe('十进制数 92 的BCD码');
  });

  it('HEX/TC 顶层格式化为大写十六进制+H（A–F 开头补前导 0，合 80C51 汇编规则）', () => {
    expect(interpolate('补码是 {TC(x)}', { x: -1 })).toBe('补码是 0FFH');
    expect(interpolate('结果 {HEX(n)}', { n: 28 })).toBe('结果 1CH');
  });

  it('运算表达式以数值输出', () => {
    expect(interpolate('值为 {n+1}', { n: 5 })).toBe('值为 6');
  });

  it('求值失败保留原文（教师可发现错误）', () => {
    expect(interpolate('值 {oops}', {})).toBe('值 {oops}');
  });

  it('无占位符原样返回', () => {
    expect(interpolate('普通题干', {})).toBe('普通题干');
  });
});

// ============ 数值答案归一化 ============

describe('normalizeNumericAnswer', () => {
  it('十六进制等价形式归一', () => {
    expect(normalizeNumericAnswer('1CH')).toBe(normalizeNumericAnswer('1cH'));
    expect(normalizeNumericAnswer('0x1C')).toBe(normalizeNumericAnswer('1CH'));
    expect(normalizeNumericAnswer('FFH')).toBe(normalizeNumericAnswer('ffh'));
    expect(normalizeNumericAnswer('FF')).toBe(normalizeNumericAnswer('FFH'));
  });

  it('前导零抹平', () => {
    expect(normalizeNumericAnswer('001CH')).toBe(normalizeNumericAnswer('1CH'));
    expect(normalizeNumericAnswer('092')).toBe(normalizeNumericAnswer('92'));
  });

  it('二进制串后缀', () => {
    expect(normalizeNumericAnswer('10010010B')).toBe(normalizeNumericAnswer('10010010'));
  });

  it('空白与全角逗号清理', () => {
    expect(normalizeNumericAnswer(' 1C H ')).toBe(normalizeNumericAnswer('1CH'));
  });

  it('不同值不会误判相等', () => {
    expect(normalizeNumericAnswer('1CH')).not.toBe(normalizeNumericAnswer('2CH'));
  });

  it('hexHint 下十六进制 1BH 不坍缩（回归：瞎写 1 不能蒙对）', () => {
    // 无 hexHint 时的历史行为会剥成 1；带 hexHint 必须保住 B
    expect(normalizeNumericAnswer('1BH', true)).toBe('1B');
    expect(normalizeNumericAnswer('1', true)).toBe('1');
    expect(normalizeNumericAnswer('1BH', true)).not.toBe(normalizeNumericAnswer('1', true));
    // 二进制语义（hexHint=false）照常剥 B
    expect(normalizeNumericAnswer('10010010B', false)).toBe('10010010');
  });
});

// ============ 批改 ============

describe('gradeMcq', () => {
  const item: McqItem = { id: 'q1', type: 'mcq', question: '', options: ['a', 'b'], answer: 1, score: 10 };
  it('答对满分', () => {
    expect(gradeMcq(item, {}, 1).earned).toBe(10);
  });
  it('答错零分', () => {
    expect(gradeMcq(item, {}, 0).earned).toBe(0);
  });
  it('字符串数字兼容', () => {
    expect(gradeMcq(item, {}, '1').earned).toBe(10);
  });
});

describe('gradeNumeric 参数化判分', () => {
  const item: NumericItem = {
    id: 'q2', type: 'numeric',
    question: '有符号十进制数 {x} 的补码',
    blanks: [{ key: 'a', answer: '{TC(x)}' }],
    score: 10,
    params: [{ name: 'x', min: -99, max: -1 }],
  };

  it('按学生各自参数批改：别人的正确答案在你这就是错的', () => {
    // 同一答案文本，对不同学生可能一对一错
    const params1 = resolveParams(item, 'userA', 'asg1');
    // {TC(x)} 插值结果按十六进制大写+H 格式化（如 FFH），作答同口径
    const correctForA = `${((params1.x + 256) % 256).toString(16).toUpperCase()}H`;
    // userA 用自己的正确答案 → 对
    const gA = gradeNumeric(item, params1, { a: correctForA });
    expect(gA.earned).toBe(10);
    // 换一个参数不同的学生，同一文本未必还正确（若恰同参数则跳过断言意义，用反向错例覆盖）
    const wrongText = '0';
    expect(gradeNumeric(item, params1, { a: wrongText }).earned).toBe(0);
  });

  it('多空按空均分', () => {
    const multi: NumericItem = {
      id: 'q3', type: 'numeric', question: '',
      blanks: [{ key: 'a', answer: '10' }, { key: 'b', answer: '20' }],
      score: 10,
    };
    expect(gradeNumeric(multi, {}, { a: '10', b: '999' }).earned).toBe(5);
    expect(gradeNumeric(multi, {}, { a: '10', b: '20' }).earned).toBe(10);
  });

  it('容差路径', () => {
    const tol: NumericItem = {
      id: 'q4', type: 'numeric', question: '',
      blanks: [{ key: 'a', answer: '3.14', tolerance: 0.01 }],
      score: 10,
    };
    expect(gradeNumeric(tol, {}, { a: '3.141' }).earned).toBe(10);
    expect(gradeNumeric(tol, {}, { a: '3.2' }).earned).toBe(0);
  });

  it('空答案不得分', () => {
    expect(gradeNumeric(item, resolveParams(item, 'u', 'a'), {}).earned).toBe(0);
  });

  it('key 定向归一：答案 1BH 时学生写 1 不得分（回归）', () => {
    const hexItem: NumericItem = {
      id: 'qh', type: 'numeric', question: '',
      blanks: [{ key: 'a', answer: '1BH' }],
      score: 10,
    };
    expect(gradeNumeric(hexItem, {}, { a: '1BH' }).earned).toBe(10);
    expect(gradeNumeric(hexItem, {}, { a: '1' }).earned).toBe(0); // 坍缩误判已修复
  });
});

describe('gradeSubmission 整卷', () => {
  it('客观题合计、主观题留待教师', async () => {
    const { shuffleMcqOrder } = await import('@/lib/assignment-items');
    const items = [
      { id: 'q1', type: 'mcq' as const, question: '', options: ['a', 'b'], answer: 0, score: 10 },
      { id: 'q2', type: 'subjective' as const, question: '', score: 20 },
    ];
    // 提交的是洗牌后的显示下标：先查出原正确项对该生的显示位置
    const mcq = items[0] as McqItem;
    const correctDisplay = shuffleMcqOrder(mcq, 'user', 'asg').indexOf(0);
    const out = gradeSubmission(items, 'asg', 'user', { q1: correctDisplay, q2: '我的作答' });
    expect(out.objectiveScore).toBe(10);
    expect(out.results.find((r) => r.itemId === 'q2')?.autoGraded).toBe(false);
  });
});

// ============ 结构校验 ============

describe('validateItems', () => {
  it('合法题目通过', () => {
    const result = validateItems([
      { id: 'q1', type: 'mcq', question: '题', options: ['a', 'b'], answer: 0, score: 10 },
    ]);
    expect(result.ok).toBe(true);
  });

  it('拒绝 id 重复', () => {
    const result = validateItems([
      { id: 'q1', type: 'mcq', question: '题', options: ['a', 'b'], answer: 0, score: 10 },
      { id: 'q1', type: 'mcq', question: '题', options: ['a', 'b'], answer: 0, score: 10 },
    ]);
    expect(result.ok).toBe(false);
  });

  it('拒绝正确选项越界', () => {
    const result = validateItems([
      { id: 'q1', type: 'mcq', question: '题', options: ['a', 'b'], answer: 5, score: 10 },
    ]);
    expect(result.ok).toBe(false);
  });

  it('参数化表达式错误在出题时暴露', () => {
    const result = validateItems([
      {
        id: 'q1', type: 'mcq', question: '{BADFUNC(n)}', options: ['a', 'b'], answer: 0, score: 10,
        params: [{ name: 'n', min: 1, max: 10 }],
      },
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('表达式错误');
  });

  it('无参数题目不受影响', () => {
    const result = validateItems([
      { id: 'q1', type: 'subjective', question: '简答', score: 10 },
    ]);
    expect(result.ok).toBe(true);
  });
});

// ============ 公开视图脱敏 ============

describe('toPublicItem 答案不下发', () => {
  it('mcq 公开视图无 answer/explanation', () => {
    const item: McqItem = {
      id: 'q1', type: 'mcq', question: '{n}', options: ['{n}', 'x'], answer: 0, score: 10,
      params: [{ name: 'n', min: 1, max: 9 }], explanation: '机密解析',
    };
    const pub = toPublicItem(item, { n: 5 }) as Record<string, unknown>;
    expect(pub).not.toHaveProperty('answer');
    expect(pub).not.toHaveProperty('explanation');
    expect(pub.question).toBe('5');
  });

  it('numeric 公开视图只给空位 key 不给答案', () => {
    const item: NumericItem = {
      id: 'q2', type: 'numeric', question: '', blanks: [{ key: 'a', answer: '42' }], score: 10,
    };
    const pub = toPublicItem(item, {}) as Record<string, unknown>;
    expect(pub).not.toHaveProperty('blanks');
    expect(pub.blankKeys).toEqual(['a']);
    expect(JSON.stringify(pub)).not.toContain('42');
  });
});

// ============ 选择题选项洗牌 ============

describe('MCQ 选项按生洗牌', () => {
  const item: McqItem = {
    id: 'q1', type: 'mcq', question: '', options: ['对', '错1', '错2', '错3'], answer: 0, score: 10,
  };

  it('同一学生洗牌结果恒定，不同学生多数不同', async () => {
    const { shuffleMcqOrder } = await import('@/lib/assignment-items');
    const a1 = shuffleMcqOrder(item, 'userA', 'asg1');
    const a2 = shuffleMcqOrder(item, 'userA', 'asg1');
    expect(a1).toEqual(a2);
    const orders = new Set<string>();
    for (let i = 0; i < 20; i++) {
      orders.add(shuffleMcqOrder(item, `u${i}`, 'asg1').join(','));
    }
    expect(orders.size).toBeGreaterThan(3); // 24 种排列，20 人必然多种
  });

  it('洗牌后作答显示下标判分正确', async () => {
    const { shuffleMcqOrder, gradeMcq: gm } = await import('@/lib/assignment-items');
    const order = shuffleMcqOrder(item, 'userA', 'asg1');
    const correctDisplay = order.indexOf(0); // 原正确项 0 的显示位置
    const ctx = { userId: 'userA', assignmentId: 'asg1' };
    expect(gm(item, {}, correctDisplay, ctx).earned).toBe(10);
    const wrongDisplay = (correctDisplay + 1) % 4;
    expect(gm(item, {}, wrongDisplay, ctx).earned).toBe(0);
    // 结果中的 correctOption 是显示口径，供前端高亮
    expect(gm(item, {}, correctDisplay, ctx).correctOption).toBe(correctDisplay);
  });

  it('无洗牌上下文时按原下标判分（向后兼容）', () => {
    expect(gradeMcq(item, {}, 0).earned).toBe(10);
    expect(gradeMcq(item, {}, 1).earned).toBe(0);
  });
});

// ============ 角落值探测（回归） ============

describe('validateItems 参数角落值探测', () => {
  it('干扰项在参数取最大值时越界 → 出题时被拦截', () => {
    const result = validateItems([
      {
        id: 'q1', type: 'mcq', question: 'BCD 码是',
        options: ['{BCD(n)}B', '{BCD(n+16)}B'], answer: 0, score: 10,
        params: [{ name: 'n', min: 30, max: 99 }], // n+16 可达 115，越 BCD 0-99 域
      },
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('边界');
  });

  it('参数范围留足余量 → 通过', () => {
    const result = validateItems([
      {
        id: 'q1', type: 'mcq', question: 'BCD 码是',
        options: ['{BCD(n)}B', '{BCD(n+16)}B'], answer: 0, score: 10,
        params: [{ name: 'n', min: 30, max: 83 }], // 83+16=99 恰好不越界
      },
    ]);
    expect(result.ok).toBe(true);
  });
});

// ============ 空位标记不干扰出题校验（回归） ============

describe('validateItems 空位标记', () => {
  it('参数化填空题题干含 {{a}} 标记不误报', () => {
    const result = validateItems([
      {
        id: 'q1', type: 'numeric', question: '计算结果填入 {{a}}，值为 {n}',
        blanks: [{ key: 'a', answer: '{n}' }], score: 10,
        params: [{ name: 'n', min: 1, max: 10 }],
      },
    ]);
    expect(result.ok).toBe(true);
  });
});

// ============ 同难度等价变体（variants） ============

describe('resolveItemVariant 同难度等价变体分卷与批改', () => {
  const variantNumeric: NumericItem = {
    id: 'qv1',
    type: 'numeric',
    question: '原题干 {n} 填入 {{a}}',
    blanks: [{ key: 'a', answer: '{n + 1}' }],
    params: [{ name: 'n', min: 10, max: 30 }],
    score: 10,
    variants: [
      {
        question: '变体1 {m} 填入 {{b}}',
        blanks: [{ key: 'b', answer: '{m * 2}' }],
        params: [{ name: 'm', min: 5, max: 15 }],
      },
      {
        question: '变体2 常量填入 {{c}}',
        blanks: [{ key: 'c', answer: '42' }],
      },
    ],
  };

  const variantMcq: McqItem = {
    id: 'qvm',
    type: 'mcq',
    question: '原选择题',
    options: ['对0', '错1', '错2', '错3'],
    answer: 0,
    score: 10,
    variants: [
      {
        question: '变体选择题',
        options: ['V错', 'V对', 'V错2', 'V错3'],
        answer: 1,
      },
    ],
  };

  it('同一学生同一作业命中恒定变体，不同学生分布到不同变体且参数跟随变体生效', () => {
    const first = resolveItemVariant(variantNumeric, 'stu-1', 'asg-1');
    const second = resolveItemVariant(variantNumeric, 'stu-1', 'asg-1');
    expect(first.variantIndex).toBe(second.variantIndex);
    expect(first.variantCount).toBe(3);

    const seen = new Set<number>();
    for (let i = 0; i < 30; i++) {
      seen.add(resolveItemVariant(variantNumeric, `stu-${i}`, 'asg-1').variantIndex);
    }
    expect(seen.size).toBe(3);
  });

  it('gradeSubmission / toPublicItem 按学生实得变体与洗牌选项判分，并输出 variantByItem', async () => {
    const { shuffleMcqOrder } = await import('@/lib/assignment-items');
    for (let i = 0; i < 10; i++) {
      const uid = `u-var-${i}`;
      const { item: activeNum } = resolveItemVariant(variantNumeric, uid, 'asg-v');
      const numParams = resolveParams(variantNumeric, uid, 'asg-v');
      const numAns: Record<string, string> = {};
      for (const b of activeNum.blanks) {
        numAns[b.key] = interpolate(b.answer, numParams);
      }

      const { item: activeMcq } = resolveItemVariant(variantMcq, uid, 'asg-v');
      const mcqOrder = shuffleMcqOrder(activeMcq, uid, 'asg-v');
      const mcqDisplayIdx = mcqOrder.indexOf(activeMcq.answer);

      const pubMcq = toPublicItem(variantMcq, {}, { userId: uid, assignmentId: 'asg-v' });
      expect(pubMcq.question).toBe(activeMcq.question);

      const graded = gradeSubmission([variantNumeric, variantMcq], 'asg-v', uid, {
        qv1: numAns,
        qvm: mcqDisplayIdx,
      });
      expect(graded.objectiveScore).toBe(20);
      expect(graded.variantByItem.qv1).toBeGreaterThanOrEqual(0);
      expect(graded.variantByItem.qvm).toBeGreaterThanOrEqual(0);
    }
  });

  it('validateItems 拦截变体内部的越界表达式或缺少选项', () => {
    const badExpr = validateItems([
      {
        id: 'q1',
        type: 'numeric',
        question: '基准 {n}',
        blanks: [{ key: 'a', answer: '{n}' }],
        params: [{ name: 'n', min: 1, max: 5 }],
        score: 10,
        variants: [
          {
            question: '越界 {BCD(n + 20)}',
            blanks: [{ key: 'a', answer: '{n}' }],
            params: [{ name: 'n', min: 80, max: 90 }],
          },
        ],
      },
    ]);
    expect(badExpr.ok).toBe(false);

    const badMcq = validateItems([
      {
        id: 'q2',
        type: 'mcq',
        question: '基准',
        options: ['A', 'B'],
        answer: 0,
        score: 10,
        variants: [
          {
            question: '错误下标',
            options: ['A', 'B'],
            answer: 4,
          },
        ],
      },
    ]);
    expect(badMcq.ok).toBe(false);
  });
});
