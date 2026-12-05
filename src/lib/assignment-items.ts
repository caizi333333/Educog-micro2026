// 作业系统题型核心库：参数化引擎 + 自动批改。
//
// 设计要点：
// 1. 参数化——题目文本/选项/答案里可以写 {n} 占位符与表达式 {BCD(n)}，
//    每位学生拿到由 userId+assignmentId+itemId 确定性播种的参数，
//    抄答案失效、AI 代写也必须真懂题。
// 2. 表达式求值器是白名单递归下降解析器，只支持四则运算/括号/参数名/
//    课程领域函数（BCD/HEX/BIN/TC 补码等），不接触 eval/Function，无注入面。
// 3. 批改器纯函数、无副作用，API 层负责落库。

// ============ 题型定义 ============

export type AssignmentParam = {
  name: string; // 占位符名，如 n / x
  min: number;
  max: number;
  step?: number; // 缺省 1
};

export type McqVariant = {
  question: string;
  options: string[];
  answer: number;
  params?: AssignmentParam[];
  explanation?: string;
};

export type McqItem = {
  id: string;
  type: 'mcq';
  question: string; // 支持 {expr} 插值
  options: string[]; // 支持 {expr} 插值；正确项与干扰项都随参数联动
  answer: number; // 正确选项下标（0 起）
  score: number;
  params?: AssignmentParam[];
  explanation?: string;
  variants?: McqVariant[]; // 同难度等价变体，按学生独立分卷
};

export type NumericBlank = {
  key: string; // 空位标识，如 a / b
  answer: string; // 支持 {expr} 插值
  tolerance?: number; // 数值容差，缺省 0（精确）
};

export type NumericVariant = {
  question: string;
  blanks: NumericBlank[];
  params?: AssignmentParam[];
  explanation?: string;
};

export type NumericItem = {
  id: string;
  type: 'numeric';
  question: string; // 支持 {expr}；空位用 {{key}} 双花括号标出或直接文字叙述
  blanks: NumericBlank[];
  score: number; // 全空合计满分；按空均分
  params?: AssignmentParam[];
  explanation?: string;
  variants?: NumericVariant[]; // 同难度等价变体，按学生独立分卷
};

export type SubjectiveVariant = {
  question: string;
  reference?: string;
  params?: AssignmentParam[];
};

export type SubjectiveItem = {
  id: string;
  type: 'subjective';
  question: string;
  reference?: string; // 参考答案，批改时展示给教师
  score: number;
  params?: AssignmentParam[];
  variants?: SubjectiveVariant[]; // 同难度等价变体，按学生独立分卷
};

export type ClozeBlank = {
  key: string; // 空位标识，如 a / b
  answer: string; // 支持 {expr} 插值
  accept?: string[]; // 等价写法（助记符/等价常量写法），逐项判定
  tolerance?: number; // 数值容差，缺省 0
};

export type CodeClozeVariant = {
  question: string;
  code: string; // 代码模板，空位用 {{key}} 标出
  blanks: ClozeBlank[];
  params?: AssignmentParam[];
  explanation?: string;
};

export type CodeClozeItem = {
  id: string;
  type: 'cloze';
  question: string; // 支持 {expr}
  code: string; // 代码模板，空位用 {{key}} 标出；支持 {expr} 插值
  blanks: ClozeBlank[]; // 候选空位全集
  pick?: number; // 每生随机抽取的空位数（缺省=全部），配合播种实现"每人挖空位置不同"
  score: number; // 全卷满分，按实际抽中空位均分
  params?: AssignmentParam[];
  explanation?: string;
  variants?: CodeClozeVariant[]; // 同难度等价变体（不同代码段/挖空集）
};

export type AssignmentItem = McqItem | NumericItem | SubjectiveItem | CodeClozeItem;

export type ResolvedParams = Record<string, number>; // { n: 92 }

// ============ 确定性播种 ============

function fnv1a(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 按学生与作业 ID 确定性抽取本题同难度等价变体（无 variants 时返回原题）。
 * 使用独立随机流（:var 后缀），不干扰参数流与选项洗牌流。 */
export function resolveItemVariant<T extends AssignmentItem>(
  item: T,
  userId: string,
  assignmentId: string,
): { item: T; variantIndex: number; variantCount: number } {
  const extras = item.variants;
  if (!Array.isArray(extras) || extras.length === 0) {
    return { item, variantIndex: 0, variantCount: 1 };
  }
  const variantCount = 1 + extras.length;
  const rng = mulberry32(fnv1a(`${userId}:${assignmentId}:${item.id}:var`));
  const variantIndex = Math.floor(rng() * variantCount);
  if (variantIndex === 0) {
    const clean = { ...item, variants: undefined } as T;
    return { item: clean, variantIndex: 0, variantCount };
  }
  const chosen = extras[variantIndex - 1];
  if (item.type === 'mcq') {
    const v = chosen as McqVariant;
    const materialized: McqItem = {
      id: item.id,
      type: 'mcq',
      score: item.score,
      question: v.question,
      options: v.options,
      answer: v.answer,
      params: v.params,
      explanation: v.explanation,
    };
    return { item: materialized as T, variantIndex, variantCount };
  }
  if (item.type === 'numeric') {
    const v = chosen as NumericVariant;
    const materialized: NumericItem = {
      id: item.id,
      type: 'numeric',
      score: item.score,
      question: v.question,
      blanks: v.blanks,
      params: v.params,
      explanation: v.explanation,
    };
    return { item: materialized as T, variantIndex, variantCount };
  }
  if (item.type === 'cloze') {
    const v = chosen as CodeClozeVariant;
    const materialized: CodeClozeItem = {
      id: item.id,
      type: 'cloze',
      score: item.score,
      pick: item.pick,
      question: v.question,
      code: v.code,
      blanks: v.blanks,
      params: v.params,
      explanation: v.explanation,
    };
    return { item: materialized as T, variantIndex, variantCount };
  }
  const v = chosen as SubjectiveVariant;
  const materialized: SubjectiveItem = {
    id: item.id,
    type: 'subjective',
    score: item.score,
    question: v.question,
    reference: v.reference,
    params: v.params,
  };
  return { item: materialized as T, variantIndex, variantCount };
}

/** 代码挖空题：按学生播种从候选空位中抽取本卷实际要填的空位（缺省全用）。
 * 使用独立随机流（:pick 后缀），不干扰参数流与选项洗牌流。 */
export function pickClozeBlanks(
  item: CodeClozeItem,
  userId: string,
  assignmentId: string,
): ClozeBlank[] {
  const all = item.blanks;
  const want = item.pick !== undefined && item.pick > 0 && item.pick < all.length ? item.pick : all.length;
  if (want >= all.length) return all;
  const rng = mulberry32(fnv1a(`${userId}:${assignmentId}:${item.id}:pick`));
  const idx = all.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  const chosen = new Set(idx.slice(0, want));
  return all.filter((_, i) => chosen.has(i));
}

/** 每位学生每个题拿到稳定且互不相同的参数。 */
export function resolveParams(
  item: AssignmentItem,
  userId: string,
  assignmentId: string,
): ResolvedParams {
  const active = resolveItemVariant(item, userId, assignmentId).item;
  const defs = active.params ?? [];
  if (defs.length === 0) return {};
  const rng = mulberry32(fnv1a(`${userId}:${assignmentId}:${active.id}`));
  const out: ResolvedParams = {};
  for (const def of defs) {
    const step = def.step && def.step > 0 ? def.step : 1;
    const slots = Math.floor((def.max - def.min) / step) + 1;
    out[def.name] = def.min + Math.floor(rng() * Math.max(slots, 1)) * step;
  }
  return out;
}

/** 选择题选项按学生播种洗牌：返回 显示位置→原始下标 的映射。
 * 使用独立随机流（:opts 后缀），不影响参数流。 */
export function shuffleMcqOrder(item: McqItem, userId: string, assignmentId: string): number[] {
  const rng = mulberry32(fnv1a(`${userId}:${assignmentId}:${item.id}:opts`));
  const order = item.options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

// ============ 白名单表达式求值器 ============

type Token =
  | { kind: 'num'; value: number }
  | { kind: 'ident'; name: string }
  | { kind: 'op'; op: string };

const DOMAIN_FUNCS: Record<string, (args: number[]) => number | string> = {
  // 十进制 → BCD 码二进制串（如 BCD(92) → '10010010'）。
  // 返回字符串而非数值：8bit 前导零是 BCD 位数语义的一部分，parseInt 会丢。
  BCD: ([n]) => {
    if (!Number.isInteger(n) || n < 0 || n > 99) throw new Error('BCD 仅支持 0-99');
    return n
      .toString()
      .padStart(2, '0')
      .split('')
      .map((d) => parseInt(d, 10).toString(2).padStart(4, '0'))
      .join('');
  },
  HEX: ([n]) => n, // 十进制值本身；格式化在插值层按 H 后缀处理（见 interpolate）
  BIN: ([n]) => n,
  // 8 位补码的原始码值：TC(-1) → 255 (FFH)
  TC: ([n]) => ((n % 256) + 256) % 256,
  ABS: ([x]) => Math.abs(x),
  INT: ([x]) => Math.trunc(x),
  MOD: ([a, b]) => a % b,
  POW: ([a, b]) => Math.pow(a, b),
};

// 结果需要按进制格式化的函数：BCD 输出二进制串、HEX/TC 输出十六进制大写
const HEX_FORMAT_FUNCS = new Set(['HEX', 'TC']);

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(input[i + 1] ?? ''))) {
      let j = i;
      if (ch === '0' && (input[i + 1] === 'x' || input[i + 1] === 'X')) {
        j = i + 2;
        while (j < input.length && /[0-9a-fA-F]/.test(input[j])) j++;
        tokens.push({ kind: 'num', value: parseInt(input.slice(i + 2, j), 16) });
      } else {
        while (j < input.length && /[0-9.]/.test(input[j])) j++;
        tokens.push({ kind: 'num', value: parseFloat(input.slice(i, j)) });
      }
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < input.length && /[A-Za-z0-9_]/.test(input[j])) j++;
      tokens.push({ kind: 'ident', name: input.slice(i, j) });
      i = j;
      continue;
    }
    if ('+-*/%(),'.includes(ch)) {
      tokens.push({ kind: 'op', op: ch });
      i++;
      continue;
    }
    throw new Error(`表达式含非法字符: ${ch}`);
  }
  return tokens;
}

function parseExpr(tokens: Token[], params: ResolvedParams): { value: number | string; pos: number } {
  // 递归下降：expr := term (('+'|'-') term)*
  function parseAdditive(pos: number): [number | string, number] {
    let [left, p] = parseMultiplicative(pos);
    while (p < tokens.length && tokens[p].kind === 'op' && ['+', '-'].includes((tokens[p] as { op: string }).op)) {
      const op = (tokens[p] as { op: string }).op;
      const [right, p2] = parseMultiplicative(p + 1);
      const l = typeof left === 'number' ? left : NaN;
      const r = typeof right === 'number' ? right : NaN;
      left = op === '+' ? l + r : l - r;
      p = p2;
    }
    return [left, p];
  }
  function parseMultiplicative(pos: number): [number | string, number] {
    let [left, p] = parseUnary(pos);
    while (p < tokens.length && tokens[p].kind === 'op' && ['*', '/', '%'].includes((tokens[p] as { op: string }).op)) {
      const op = (tokens[p] as { op: string }).op;
      const [right, p2] = parseUnary(p + 1);
      const l = typeof left === 'number' ? left : NaN;
      const r = typeof right === 'number' ? right : NaN;
      if (op === '*') left = l * r;
      else if (op === '/') left = l / r;
      else left = l % r;
      p = p2;
    }
    return [left, p];
  }
  function parseUnary(pos: number): [number | string, number] {
    const tok = tokens[pos];
    if (tok?.kind === 'op' && tok.op === '-') {
      const [v, p] = parseUnary(pos + 1);
      return [typeof v === 'number' ? -v : NaN, p];
    }
    return parsePrimary(pos);
  }
  function parsePrimary(pos: number): [number | string, number] {
    const tok = tokens[pos];
    if (!tok) throw new Error('表达式意外结束');
    if (tok.kind === 'num') return [tok.value, pos + 1];
    if (tok.kind === 'op' && tok.op === '(') {
      const [v, p] = parseAdditive(pos + 1);
      const close = tokens[p];
      if (!close || close.kind !== 'op' || close.op !== ')') throw new Error('括号未闭合');
      return [v, p + 1];
    }
    if (tok.kind === 'ident') {
      const name = tok.name;
      const next = tokens[pos + 1];
      if (next?.kind === 'op' && next.op === '(') {
        // 函数调用
        const func = DOMAIN_FUNCS[name.toUpperCase()];
        if (!func) throw new Error(`未知函数: ${name}`);
        const args: number[] = [];
        let p = pos + 2;
        const closePeek = tokens[p];
        if (!(closePeek?.kind === 'op' && closePeek.op === ')')) {
          for (;;) {
            const [v, p2] = parseAdditive(p);
            args.push(typeof v === 'number' ? v : NaN);
            const sep = tokens[p2];
            if (sep?.kind === 'op' && sep.op === ',') {
              p = p2 + 1;
              continue;
            }
            if (sep?.kind === 'op' && sep.op === ')') {
              p = p2 + 1;
              break;
            }
            throw new Error('函数参数列表格式错误');
          }
        } else {
          p = p + 1;
        }
        const result = func(args);
        // HEX/TC 需要按十六进制格式化时，这里先返回数值，格式化在 interpolate 层完成；
        // 但作为表达式中间量参与运算时必须保持数值语义，所以数值直接返回。
        void HEX_FORMAT_FUNCS;
        return [result, p];
      }
      if (!(name in params)) throw new Error(`未知参数: ${name}`);
      return [params[name], pos + 1];
    }
    throw new Error('表达式解析失败');
  }

  const [value, endPos] = parseAdditive(0);
  return { value, pos: endPos };
}

/** 求值单个表达式字符串，返回数值或字符串。 */
export function evalExpr(expr: string, params: ResolvedParams): number | string {
  const tokens = tokenize(expr);
  if (tokens.length === 0) throw new Error('空表达式');
  const { value, pos } = parseExpr(tokens, params);
  if (pos !== tokens.length) throw new Error('表达式存在多余内容');
  return value;
}

// ============ 插值 ============

const PLACEHOLDER_RE = /\{([^{}]+)\}/g;

function formatValue(raw: string, value: number | string): string {
  // 顶层就是 HEX(x)/TC(x) 形式时按十六进制大写+H后缀输出；BCD 二进制串；其余数值原样。
  const trimmed = raw.replace(/\s+/g, '');
  // 仅当整个表达式就是单一函数调用（如 TC(x)）时才按进制格式化；
  // TC(x)+1 这类混合运算输出数值，避免误格式化
  const topFunc = trimmed.match(/^([A-Za-z]+)\([\s\S]*\)$/);
  if (topFunc) {
    const fname = topFunc[1].toUpperCase();
    if (HEX_FORMAT_FUNCS.has(fname) && typeof value === 'number') {
      const digits = Math.round(value).toString(16).toUpperCase();
      // 80C51 汇编规则：A–F 开头的十六进制常数必须补前导 0（否则被当成标识符），
      // 学生照抄进 Keil 才不会报错；判分归一化本来就去前导零，不影响对错判定。
      const body = /^[A-F]/.test(digits) ? `0${digits}` : digits;
      return `${body}H`;
    }
  }
  if (typeof value === 'number') {
    return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(4)));
  }
  return String(value);
}

/** 把文本中的 {expr} 占位符替换为按参数求值后的结果。双花括号 {{x}} 保留为空位标记，不处理。 */
export function interpolate(text: string, params: ResolvedParams): string {
  // 先保护双花括号空位标记
  const protectedText = text.replace(/\{\{/g, '࿝').replace(/\}\}/g, '࿞');
  const out = protectedText.replace(PLACEHOLDER_RE, (raw, expr: string) => {
    try {
      const value = evalExpr(expr, params);
      return formatValue(expr, value);
    } catch {
      return raw; // 求值失败保留原文，教师预览时能直接看到问题
    }
  });
  return out.replace(/࿝/g, '{').replace(/࿞/g, '}');
}

/** 实验记录占位符注入：题干里的 {lab:title}/{lab:minutes}/{lab:at} 由该生实验留痕填充。
 * 纯函数，学生端与教师批改端共用；无记录时占位显示 —。 */
export interface LabRecordLike {
  experimentTitle: string;
  timeSpent: number | null;
  completedAt: Date | string | null;
}

export function injectLabTokens(text: string, record: LabRecordLike | null): string {
  const mins = record?.timeSpent != null ? Math.round(record.timeSpent / 60) : null;
  const at = record?.completedAt ? new Date(record.completedAt) : null;
  const pad = (n: number) => String(n).padStart(2, '0');
  const atText = at && !Number.isNaN(at.getTime())
    ? `${at.getMonth() + 1}/${at.getDate()} ${pad(at.getHours())}:${pad(at.getMinutes())}`
    : null;
  return text.replace(/\{lab:([a-zA-Z]+)\}/g, (_, key: string) => {
    if (key === 'title') return record?.experimentTitle ?? '—';
    if (key === 'minutes') return mins !== null ? `${mins} 分钟` : '—';
    if (key === 'at') return atText ?? '—';
    return '—';
  });
}

// ============ 学生可见视图（去答案） ============

export type PublicMcqItem = Omit<McqItem, 'answer' | 'explanation'>;
export type PublicNumericItem = Omit<NumericItem, 'blanks' | 'explanation'> & {
  blankKeys: string[];
};
export type PublicSubjectiveItem = Omit<SubjectiveItem, 'reference'>;
export type PublicClozeItem = Omit<CodeClozeItem, 'blanks' | 'explanation'> & {
  blankKeys: string[]; // 本卷实际要填的空位（按学生播种抽取）
};
export type PublicItem = PublicMcqItem | PublicNumericItem | PublicSubjectiveItem | PublicClozeItem;

export function toPublicItem(
  item: AssignmentItem,
  params: ResolvedParams,
  shuffleCtx?: { userId: string; assignmentId: string },
): PublicItem {
  const active = shuffleCtx
    ? resolveItemVariant(item, shuffleCtx.userId, shuffleCtx.assignmentId).item
    : item;
  if (active.type === 'mcq') {
    const interpolated = active.options.map((o) => interpolate(o, params));
    // 有洗牌上下文时按学生播种打乱选项顺序——正确项位置因人而异
    const options = shuffleCtx
      ? shuffleMcqOrder(active, shuffleCtx.userId, shuffleCtx.assignmentId).map((origIdx) => interpolated[origIdx])
      : interpolated;
    return {
      id: active.id,
      type: 'mcq',
      question: interpolate(active.question, params),
      options,
      score: active.score,
      params: undefined,
    } as PublicMcqItem;
  }
  if (active.type === 'numeric') {
    return {
      id: active.id,
      type: 'numeric',
      question: interpolate(active.question, params),
      blankKeys: active.blanks.map((b) => b.key),
      score: active.score,
      params: undefined,
    } as unknown as PublicNumericItem;
  }
  if (active.type === 'cloze') {
    const picked = shuffleCtx
      ? pickClozeBlanks(active, shuffleCtx.userId, shuffleCtx.assignmentId)
      : active.blanks;
    // interpolate 会把 {{key}} 坍缩成 {key}（数字题空位语义）；cloze 需恢复双花括号供前端切片
    let code = interpolate(active.code, params);
    for (const b of active.blanks) {
      const re = new RegExp(`\\{${b.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\}`, 'g');
      code = code.replace(re, `{{${b.key}}}`);
    }
    return {
      id: active.id,
      type: 'cloze',
      question: interpolate(active.question, params),
      code,
      blankKeys: picked.map((b) => b.key),
      score: active.score,
      params: undefined,
    } as unknown as PublicClozeItem;
  }
  return {
    id: active.id,
    type: 'subjective',
    question: interpolate(active.question, params),
    score: active.score,
    params: undefined,
  } as PublicSubjectiveItem;
}

// ============ 批改 ============

/**
 * 数字/十六进制答案归一化：大小写、进制前缀后缀、前导零、空白全部抹平。
 * hexHint=true（由标准答案的语义决定）时不剥二进制 B 后缀——
 * 否则十六进制答案 1BH 会坍缩成 1，学生瞎写 1 也判对。
 */
export function normalizeNumericAnswer(input: string, hexHint = false): string {
  let s = input.trim().toUpperCase().replace(/[\s_，,]/g, '');
  // 0x1C / 1CH / 1Ch → 1C（去掉进制标记后统一按裸数字串比较）
  s = s.replace(/^0X/, '');
  if (/^[0-9A-F]+H$/.test(s) && /[A-F]/.test(s.replace(/H$/, ''))) {
    s = s.slice(0, -1);
  } else if (/^[0-9]+H$/.test(s)) {
    s = s.slice(0, -1);
  }
  if (!hexHint && /^[01]+B$/.test(s) && s.length > 1) {
    // 二进制串后缀（如 10010010B）；仅在 key 非十六进制语义时剥除
    s = s.slice(0, -1);
  }
  // 去前导零（纯数字情形）
  if (/^[0-9]+$/.test(s)) s = s.replace(/^0+(?=\d)/, '');
  if (/^[0-9A-F]+$/.test(s) && /[A-F]/.test(s)) s = s.replace(/^0+(?=[0-9A-F])/, '');
  return s;
}

/**
 * 从标准答案原文判定进制语义并归一化。
 * 规则：显式 H 后缀/0x 前缀 → 十六进制；尾部 B 且主干全是 0/1 → 二进制；
 * 其余含 A-F 字母 → 十六进制；纯数字 → 十进制。
 * 必须先定语义再归一：否则 1BH 会先坍缩成 1，语义就丢了。
 */
function analyzeExpected(raw: string): { normalized: string; hex: boolean } {
  const s = raw.trim().toUpperCase().replace(/[\s_，,]/g, '').replace(/^0X/, '');
  const hasHMarker = /^[0-9A-F]+H$/.test(s);
  const stem = hasHMarker ? s.slice(0, -1) : s;
  let hex: boolean;
  if (hasHMarker) {
    hex = true;
  } else {
    const looksBinary = stem.endsWith('B') && /^[01]+$/.test(stem.slice(0, -1));
    hex = !looksBinary && /[A-F]/.test(stem);
  }
  return { normalized: normalizeNumericAnswer(raw, hex), hex };
}

export type BlankVerdict = { key: string; correct: boolean; expected: string; got: string };

export type ItemGradeResult = {
  itemId: string;
  type: AssignmentItem['type'];
  earned: number; // 得分
  max: number;
  autoGraded: boolean; // false = 待教师批改
  blanks?: BlankVerdict[];
  correctOption?: number;
  choseOption?: number;
};

export function gradeMcq(
  item: McqItem,
  params: ResolvedParams,
  answer: unknown,
  shuffleCtx?: { userId: string; assignmentId: string },
): ItemGradeResult {
  void params;
  const active = shuffleCtx
    ? resolveItemVariant(item, shuffleCtx.userId, shuffleCtx.assignmentId).item
    : item;
  const chose = typeof answer === 'number' ? answer : typeof answer === 'string' ? parseInt(answer, 10) : NaN;
  // 学生作答的是洗牌后的显示下标；correctOption 也按显示口径返回，方便前端对照展示
  let correctDisplay = active.answer;
  let choseOriginal = chose;
  if (shuffleCtx) {
    const order = shuffleMcqOrder(active, shuffleCtx.userId, shuffleCtx.assignmentId);
    correctDisplay = order.indexOf(active.answer);
    choseOriginal = Number.isNaN(chose) ? NaN : order[chose];
  }
  const correct = choseOriginal === active.answer;
  return {
    itemId: active.id,
    type: 'mcq',
    earned: correct ? active.score : 0,
    max: active.score,
    autoGraded: true,
    correctOption: correctDisplay,
    choseOption: Number.isNaN(chose) ? undefined : chose,
  };
}

export function gradeNumeric(
  item: NumericItem,
  params: ResolvedParams,
  answers: unknown,
  variantCtx?: { userId: string; assignmentId: string },
): ItemGradeResult {
  const active = variantCtx
    ? resolveItemVariant(item, variantCtx.userId, variantCtx.assignmentId).item
    : item;
  const record = (typeof answers === 'object' && answers !== null ? answers : {}) as Record<string, unknown>;
  const perBlank = active.blanks.length > 0 ? active.score / active.blanks.length : 0;
  const verdicts: BlankVerdict[] = [];
  let earned = 0;
  for (const blank of active.blanks) {
    const expectedRaw = interpolate(blank.answer, params);
    const gotRaw = typeof record[blank.key] === 'string' ? (record[blank.key] as string) : '';
    let correct = false;
    if (gotRaw.trim() !== '') {
      const { normalized: normExpected, hex } = analyzeExpected(expectedRaw);
      const normGot = normalizeNumericAnswer(gotRaw, hex);
      if (normExpected === normGot) {
        correct = true;
      } else {
        // 数值容差路径：两边都能按十进制解析时按容差比较
        const en = parseFloat(expectedRaw);
        const gn = parseFloat(gotRaw);
        const tol = blank.tolerance ?? 0;
        if (!Number.isNaN(en) && !Number.isNaN(gn) && tol > 0 && Math.abs(en - gn) <= tol) {
          correct = true;
        }
      }
    }
    if (correct) earned += perBlank;
    verdicts.push({ key: blank.key, correct, expected: expectedRaw, got: gotRaw });
  }
  // 防浮点毛刺
  earned = Math.round(earned * 100) / 100;
  return {
    itemId: active.id,
    type: 'numeric',
    earned,
    max: active.score,
    autoGraded: true,
    blanks: verdicts,
  };
}

/** 代码挖空空位判定：数值/十六进制走归一化+容差；助记符/寄存器名走文本归一（大小写、空白、前导#抹平）。 */
function matchClozeBlank(got: string, candidates: string[], tolerance?: number): boolean {
  const textNorm = (s: string) => s.trim().toUpperCase().replace(/\s+/g, '').replace(/^#/, '');
  for (const cand of candidates) {
    const stripped = cand.trim().replace(/^#\s*/, '');
    const { normalized: normExpected, hex } = analyzeExpected(stripped);
    const numericLike = hex || /^[-+]?\d*\.?\d+$/.test(stripped) || /^[01]+B$/i.test(stripped);
    if (numericLike) {
      const g = got.trim().replace(/^#\s*/, '');
      if (normExpected !== '' && normExpected === normalizeNumericAnswer(g, hex)) return true;
      const en = parseFloat(stripped);
      const gn = parseFloat(g);
      if (!Number.isNaN(en) && !Number.isNaN(gn) && (tolerance ?? 0) > 0 && Math.abs(en - gn) <= (tolerance ?? 0)) {
        return true;
      }
    }
    if (textNorm(got) !== '' && textNorm(got) === textNorm(cand)) return true;
  }
  return false;
}

export function gradeCloze(
  item: CodeClozeItem,
  params: ResolvedParams,
  answers: unknown,
  variantCtx?: { userId: string; assignmentId: string },
): ItemGradeResult {
  const active = variantCtx
    ? (resolveItemVariant(item, variantCtx.userId, variantCtx.assignmentId).item as CodeClozeItem)
    : item;
  const blanks = variantCtx
    ? pickClozeBlanks(active, variantCtx.userId, variantCtx.assignmentId)
    : active.blanks;
  const record = (typeof answers === 'object' && answers !== null ? answers : {}) as Record<string, unknown>;
  const perBlank = blanks.length > 0 ? active.score / blanks.length : 0;
  const verdicts: BlankVerdict[] = [];
  let earned = 0;
  for (const blank of blanks) {
    const candidates = [blank.answer, ...(blank.accept ?? [])].map((c) => interpolate(c, params));
    const expectedRaw = candidates[0] ?? '';
    const gotRaw = typeof record[blank.key] === 'string' ? (record[blank.key] as string) : '';
    const correct = gotRaw.trim() !== '' && matchClozeBlank(gotRaw, candidates, blank.tolerance);
    if (correct) earned += perBlank;
    verdicts.push({ key: blank.key, correct, expected: expectedRaw, got: gotRaw });
  }
  earned = Math.round(earned * 100) / 100;
  return { itemId: active.id, type: 'cloze', earned, max: active.score, autoGraded: true, blanks: verdicts };
}

export function gradeItem(
  item: AssignmentItem,
  params: ResolvedParams,
  answer: unknown,
  shuffleCtx?: { userId: string; assignmentId: string },
): ItemGradeResult {
  if (item.type === 'mcq') return gradeMcq(item, params, answer, shuffleCtx);
  if (item.type === 'numeric') return gradeNumeric(item, params, answer, shuffleCtx);
  if (item.type === 'cloze') return gradeCloze(item, params, answer, shuffleCtx);
  return { itemId: item.id, type: 'subjective', earned: 0, max: item.score, autoGraded: false };
}

/** 整卷批改：返回客观题合计与逐题明细。主观题留给教师。 */
export function gradeSubmission(
  items: AssignmentItem[],
  assignmentId: string,
  userId: string,
  answers: Record<string, unknown>,
): {
  objectiveScore: number;
  results: ItemGradeResult[];
  paramsByItem: Record<string, ResolvedParams>;
  variantByItem: Record<string, number>;
} {
  let objective = 0;
  const results: ItemGradeResult[] = [];
  const paramsByItem: Record<string, ResolvedParams> = {};
  const variantByItem: Record<string, number> = {};
  for (const item of items) {
    const { variantIndex } = resolveItemVariant(item, userId, assignmentId);
    variantByItem[item.id] = variantIndex;
    const params = resolveParams(item, userId, assignmentId);
    paramsByItem[item.id] = params;
    const result = gradeItem(item, params, answers[item.id], { userId, assignmentId });
    results.push(result);
    if (result.autoGraded) objective += result.earned;
  }
  objective = Math.round(objective * 100) / 100;
  return { objectiveScore: objective, results, paramsByItem, variantByItem };
}

// ============ 校验（教师端出题时的结构校验） ============

function validateSingleItemShape(
  type: AssignmentItem['type'],
  shape: {
    question?: unknown;
    options?: unknown;
    answer?: unknown;
    blanks?: unknown;
    params?: unknown;
    code?: unknown;
    pick?: unknown;
  },
  label: string,
): string | null {
  if (typeof shape.question !== 'string' || !shape.question.trim()) {
    return `${label} 缺少题干`;
  }
  if (type === 'mcq') {
    const options = shape.options;
    if (!Array.isArray(options) || options.length < 2 || options.length > 8) {
      return `选择题 ${label} 选项数须为 2-8`;
    }
    if (typeof shape.answer !== 'number' || shape.answer < 0 || shape.answer >= options.length) {
      return `选择题 ${label} 正确选项下标越界`;
    }
  } else if (type === 'numeric') {
    if (!Array.isArray(shape.blanks) || shape.blanks.length === 0) {
      return `填空题 ${label} 至少需要一个空位`;
    }
  } else if (type === 'cloze') {
    if (typeof shape.code !== 'string' || !shape.code.trim()) {
      return `代码挖空题 ${label} 缺少代码模板`;
    }
    if (!Array.isArray(shape.blanks) || shape.blanks.length === 0) {
      return `代码挖空题 ${label} 至少需要一个空位`;
    }
    for (const b of shape.blanks as ClozeBlank[]) {
      if (typeof b.key !== 'string' || !b.key.trim()) {
        return `代码挖空题 ${label} 存在缺少 key 的空位`;
      }
      if (typeof b.answer !== 'string' || !b.answer.trim()) {
        return `代码挖空题 ${label} 空位 (${b.key}) 缺少参考答案`;
      }
      if (!shape.code.includes(`{{${b.key}}}`)) {
        return `代码挖空题 ${label} 代码模板中找不到空位标记 {{${b.key}}}`;
      }
    }
    if (shape.pick !== undefined) {
      const pick = shape.pick;
      if (typeof pick !== 'number' || !Number.isInteger(pick) || pick < 1 || pick > (shape.blanks as unknown[]).length) {
        return `代码挖空题 ${label} pick 须为 1~空位总数的整数`;
      }
    }
  }
  // 参数定义校验 + 表达式试算（参数取中位数及边界极值试跑一遍，尽早暴露表达式错误）
  if (Array.isArray(shape.params)) {
    const typedParams = shape.params as AssignmentParam[];
    for (const p of typedParams) {
      if (typeof p.name !== 'string' || !/^[a-zA-Z_][a-zA-Z0-9_]{0,15}$/.test(p.name)) {
        return `${label} 参数名非法`;
      }
      if (typeof p.min !== 'number' || typeof p.max !== 'number' || p.min > p.max) {
        return `${label} 参数 ${p.name} 范围非法`;
      }
    }
    const mid: ResolvedParams = {};
    for (const p of typedParams) mid[p.name] = Math.round((p.min + p.max) / 2);
    const samples: ResolvedParams[] = [{ ...mid }];
    for (const p of typedParams) {
      samples.push({ ...mid, [p.name]: p.min });
      samples.push({ ...mid, [p.name]: p.max });
    }
    try {
      for (const sample of samples) {
        const probeWith = (text: string) => {
          const text2 = text.replace(/\{\{[^{}]*\}\}/g, '');
          const found = text2.match(PLACEHOLDER_RE) ?? [];
          for (const ph of found) {
            evalExpr(ph.slice(1, -1), sample);
          }
        };
        probeWith(shape.question);
        if (type === 'mcq' && Array.isArray(shape.options)) {
          (shape.options as string[]).forEach(probeWith);
        }
        if (type === 'numeric' && Array.isArray(shape.blanks)) {
          (shape.blanks as NumericBlank[]).forEach((b) => probeWith(b.answer));
        }
        if (type === 'cloze') {
          if (typeof shape.code === 'string') probeWith(shape.code);
          if (Array.isArray(shape.blanks)) {
            (shape.blanks as ClozeBlank[]).forEach((b) => {
              probeWith(b.answer);
              (b.accept ?? []).forEach(probeWith);
            });
          }
        }
      }
    } catch (err) {
      return `${label} 表达式错误: ${err instanceof Error ? err.message : '未知'}（请检查参数边界）`;
    }
  }
  return null;
}

export function validateItems(items: unknown): { ok: true; items: AssignmentItem[] } | { ok: false; error: string } {
  if (!Array.isArray(items) || items.length === 0) return { ok: false, error: '题目列表为空' };
  if (items.length > 200) return { ok: false, error: '单次作业题目数不能超过 200' };
  const ids = new Set<string>();
  for (const raw of items) {
    if (typeof raw !== 'object' || raw === null) return { ok: false, error: '题目格式错误' };
    const item = raw as Partial<AssignmentItem> & Record<string, unknown>;
    if (typeof item.id !== 'string' || !/^[a-zA-Z0-9_-]{1,32}$/.test(item.id)) {
      return { ok: false, error: '题目 id 须为 1-32 位字母数字' };
    }
    if (ids.has(item.id)) return { ok: false, error: `题目 id 重复: ${item.id}` };
    ids.add(item.id);
    if (typeof item.score !== 'number' || item.score <= 0 || item.score > 1000) {
      return { ok: false, error: `题目 ${item.id} 分值无效` };
    }
    if (item.type !== 'mcq' && item.type !== 'numeric' && item.type !== 'subjective' && item.type !== 'cloze') {
      return { ok: false, error: `题目 ${item.id} 类型未知` };
    }
    const baseErr = validateSingleItemShape(item.type, item, `题目 ${item.id}`);
    if (baseErr) return { ok: false, error: baseErr };

    if (item.variants !== undefined) {
      if (!Array.isArray(item.variants) || item.variants.length > 20) {
        return { ok: false, error: `题目 ${item.id} 变体数量须为 0-20` };
      }
      for (let vi = 0; vi < item.variants.length; vi++) {
        const rawVar = item.variants[vi];
        if (typeof rawVar !== 'object' || rawVar === null) {
          return { ok: false, error: `题目 ${item.id} 变体#${vi + 1} 格式错误` };
        }
        const varErr = validateSingleItemShape(
          item.type,
          rawVar as Record<string, unknown>,
          `题目 ${item.id} 变体#${vi + 1}`,
        );
        if (varErr) return { ok: false, error: varErr };
      }
    }
  }
  return { ok: true, items: items as AssignmentItem[] };
}
