/**
 * 主观大题评分细则（rubric）细颗粒度采分点解析器。
 * 把一段评分细则拆解为逐条可勾选的采分点清单，确保“得分点 / 采分点 / 细颗粒度考察点”一一对应，
 * 并自动校验正分项合计与题目满分一致。
 */

export type RubricPoint = {
  id: string;
  /** 细颗粒度考察点描述 */
  text: string;
  /** 本条采分点分值（正分） */
  points: number;
  /** 是否为扣分/易错提醒项（不计入正分累加） */
  note?: string;
};

/** 从单条采分点文本中提取分值，例如 “给 3 分”、“占 2.5 分”、“3 分” */
function extractPoints(clause: string): number | null {
  const m1 = clause.match(/(?:给|占|得|计|各)\s*(\d+(?:\.\d+)?)\s*分/);
  if (m1) return Number(m1[1]);
  const m2 = clause.match(/(\d+(?:\.\d+)?)\s*分(?:\s*[（(]|$)/);
  if (m2) return Number(m2[1]);
  const m3 = clause.match(/(\d+(?:\.\d+)?)\s*分/);
  if (m3) return Number(m3[1]);
  return null;
}

/**
 * 将 rubric 字符串拆分为细颗粒度采分点数组，正分项总和严格对齐 totalPoints。
 */
export function parseRubricPoints(rubric: string, totalPoints: number): RubricPoint[] {
  const cleaned = (rubric || '').trim();
  if (!cleaned) {
    return [{ id: 'p0', text: '完整作答并符合核心原理要求', points: totalPoints }];
  }

  // 按中文分号/句号/换行切分，保留括号内说明不切断
  const rawClauses = cleaned
    .split(/[；;\n]+/)
    .map((s) => s.trim().replace(/[。．.]+$/, ''))
    .filter((s) => s.length > 0);

  const items: Array<{ text: string; pts: number | null; isPenaltyOnly: boolean }> = rawClauses.map((clause) => {
    // 若整句只是纯扣分说明（如“漏写扣1分”且不含给/占/得分），标为提醒项
    const isPenaltyOnly = /扣\s*\d/.test(clause) && !/(?:给|占|得|计)\s*\d/.test(clause) && !/^\D*\d+(?:\.\d+)?\s*分/.test(clause);
    const pts = isPenaltyOnly ? null : extractPoints(clause);
    return { text: clause, pts, isPenaltyOnly };
  });

  const positive = items.filter((it) => !it.isPenaltyOnly);
  const penalties = items.filter((it) => it.isPenaltyOnly).map((it) => it.text);

  if (positive.length === 0) {
    return [{
      id: 'p0',
      text: cleaned,
      points: totalPoints,
    }];
  }

  // 计算已解析出的分值之和，将未标分值的项均分剩余分值，确保合计严格等于 totalPoints
  const knownSum = positive.reduce((acc, it) => acc + (it.pts ?? 0), 0);
  const unknownCount = positive.filter((it) => it.pts === null).length;

  let finalPoints: number[];
  if (unknownCount === 0 && Math.abs(knownSum - totalPoints) < 0.01) {
    finalPoints = positive.map((it) => it.pts!);
  } else if (unknownCount > 0 && knownSum < totalPoints) {
    const rem = totalPoints - knownSum;
    const each = Math.round((rem / unknownCount) * 10) / 10;
    let allocated = knownSum;
    let seenUnknown = 0;
    finalPoints = positive.map((it) => {
      if (it.pts !== null) return it.pts;
      seenUnknown++;
      if (seenUnknown === unknownCount) {
        return Math.max(0.5, Math.round((totalPoints - allocated) * 10) / 10);
      }
      allocated += each;
      return each;
    });
  } else if (knownSum > 0) {
    // 比例缩放到 totalPoints（0.5 步进，末项兜底齐平）
    let acc = 0;
    finalPoints = positive.map((it, idx) => {
      const base = it.pts ?? knownSum / positive.length;
      if (idx === positive.length - 1) {
        return Math.max(0.5, Math.round((totalPoints - acc) * 10) / 10);
      }
      const scaled = Math.max(0.5, Math.round(((base / (knownSum || 1)) * totalPoints) * 2) / 2);
      acc += scaled;
      return scaled;
    });
  } else {
    // 均分
    let acc = 0;
    const each = Math.round((totalPoints / positive.length) * 2) / 2;
    finalPoints = positive.map((_, idx) => {
      if (idx === positive.length - 1) {
        return Math.max(0.5, Math.round((totalPoints - acc) * 10) / 10);
      }
      acc += each;
      return each;
    });
  }

  return positive.map((it, idx) => ({
    id: `p${idx}`,
    text: it.text,
    points: finalPoints[idx]!,
    ...(idx === positive.length - 1 && penalties.length > 0 ? { note: penalties.join('；') } : {}),
  }));
}
