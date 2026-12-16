/**
 * 精准贴题的「题目与解答双向交互解析」引擎（零套话模板）：
 *  1) 从本题真实题干+答案中精准抽取细颗粒度知识点（绝不出现本题未考的概念）；
 *  2) 自动抽取本题关键得分锚点（十六进制码、寄存器、关键数值/公式词），与学生草稿实时比对；
 *  3) 将每条采分点组织为「不剧透命题考点 → 点击揭晓为什么这样答 → 现场自评拿分」的交互步进卡。
 */

import { parseRubricPoints, type RubricPoint } from '@/lib/rubric-breakdown';
import { SUBJECTIVE_GUIDES_PART1 } from '@/lib/subjective-guides-part1';
import { SUBJECTIVE_GUIDES_PART2 } from '@/lib/subjective-guides-part2';
import { SUBJECTIVE_GUIDES_PART3 } from '@/lib/subjective-guides-part3';
import { SUBJECTIVE_GUIDES_PART4 } from '@/lib/subjective-guides-part4';

export type SubjectiveDetailedGuide = {
  whyTested: string;
  keyInsight: string;
  whyAnsweredSteps: string[];
  traps: string[];
};

export const SUBJECTIVE_DETAILED_GUIDES: Record<string, SubjectiveDetailedGuide> = {
  ...SUBJECTIVE_GUIDES_PART1,
  ...SUBJECTIVE_GUIDES_PART2,
  ...SUBJECTIVE_GUIDES_PART3,
  ...SUBJECTIVE_GUIDES_PART4,
};

export type CodingHintPack = {
  /** 3~4 条写代码/写指令时的检查清单（不剧透具体数值） */
  checklist: string[];
  /** 可一键插入草稿框的 80C51 汇编填空骨架（用 __ 留空，逼学生自己算） */
  skeleton: string;
  /** 常用指令速查胶囊（点击可追加到草稿框） */
  quickTokens: string[];
};

export type PreAnswerAssist = {
  keyInsight: string;
  isCoding: boolean;
  codingHints: CodingHintPack | null;
};

/** 精准识别编程/汇编/指令/排错类题目 */
export function isCodingQuestion(q: { type?: string; title: string; questionText: string }): boolean {
  const probe = `${q.type ?? ''} ${q.title} ${q.questionText}`;
  return /编程|指令|汇编|读程|源码|勘误|纠错|程序|初始化|子程序|ISR|中断服务/.test(probe);
}

/** 按本题真实场景生成不剧透数值的 80C51 汇编骨架与编码检查清单 */
export function buildCodingHints(q: { chapter: number; title: string; questionText: string }): CodingHintPack {
  const probe = `${q.title} ${q.questionText}`;

  if (q.chapter === 6 || /串口|串行|波特率|\bSCON\b|\bSBUF\b|\bTI\b|\bRI\b/.test(probe)) {
    return {
      checklist: [
        '① 确认晶振频率与目标波特率，用 T1 方式 2（8位自动重装）算出 TH1=TL1 初值',
        '② 配置 TMOD（高4位为 0010B 即 20H）与 SCON（方式1：40H 只发 / 50H 允许接收）',
        '③ 置位 TR1 启动波特率发生器，写入/读出 SBUF 后必须用 JNB TI,$ + CLR TI（或 RI）',
      ],
      skeleton: [
        '; === 80C51 串行口方式1 汇编骨架（请填补 __） ===',
        'ORG 0000H',
        '    LJMP MAIN',
        'MAIN:',
        '    MOV TMOD, #__H      ; T1 方式2自动重装',
        '    MOV TH1,  #__H      ; 波特率初值',
        '    MOV TL1,  #__H',
        '    MOV SCON, #__H      ; 串口方式1 (发40H / 收50H)',
        '    SETB TR1            ; 启动 T1',
        'LOOP:',
        '    ; TODO: 写/读 SBUF，查询并软件清零 TI / RI',
        '    SJMP LOOP',
      ].join('\n'),
      quickTokens: ['MOV TMOD, #20H', 'MOV SCON, #50H', 'SETB TR1', 'JNB TI, $', 'CLR TI', 'CLR RI'],
    };
  }

  if (/定时|T0|T1|TMOD|中断|INT0|INT1|方波|闪烁|测频/.test(probe) || q.chapter === 5) {
    return {
      checklist: [
        '① 先算机器周期 Tcy=12/fosc，再按方式1（65536-N）或方式2（256-N）求初值',
        '② 写好向量入口（T0=000BH / T1=001BH / INT0=0003H / INT1=0013H）',
        '③ 主程序完成 TMOD → TH/TL → 开 EA/ETx → 置 TRx 四连配置',
        '④ 方式1 中断服务程序首行必须重装 TH/TL，末尾必须用 RETI 返回',
      ],
      skeleton: [
        '; === 80C51 定时/中断汇编骨架（请填补 __） ===',
        'ORG 0000H',
        '    LJMP MAIN',
        'ORG 00__H               ; 中断入口 (T0=0BH / T1=1BH)',
        '    LJMP ISR',
        'ORG 0030H',
        'MAIN:',
        '    MOV TMOD, #__H      ; 设置定时/计数方式',
        '    MOV TH0,  #__H      ; 装入初值高字节',
        '    MOV TL0,  #__H      ; 装入初值低字节',
        '    SETB EA             ; 开总中断',
        '    SETB ET0            ; 开对应分中断',
        '    SETB TR0            ; 启动定时器',
        'WAIT: SJMP WAIT',
        'ISR:',
        '    MOV TH0, #__H       ; 方式1必须软件重装初值',
        '    MOV TL0, #__H',
        '    ; TODO: 翻转端口/计数逻辑',
        '    RETI',
      ].join('\n'),
      quickTokens: ['ORG 000BH', 'MOV TMOD, #01H', 'SETB EA', 'SETB ET0', 'SETB TR0', 'CPL P1.0', 'RETI'],
    };
  }

  if (/步进|PWM|8155|H\s*桥|电机/.test(probe) || q.chapter === 10) {
    return {
      checklist: [
        '① 明确控制字端口地址（如 8155 PA/PB/命令口 或 P1 低位）与驱动极性（高有效/低有效取反）',
        '② 直流 PWM 明确高电平时间 t1、低电平时间 t2（t1+t2=T），急停输出 03H 短接制动',
        '③ 步进电机按拍序表（MOVC 查表或循环移位）输出，注意正反转步序方向与延时防失步',
      ],
      skeleton: [
        '; === 第10章 电机控制汇编骨架（请填补 __） ===',
        'MAIN:',
        '    MOV DPTR, #____H    ; 端口/控制口地址或拍码表首址',
        '    MOV A, #__H         ; 控制字（核对极性是否取反）',
        '    MOVX @DPTR, A       ; 输出至外部接口（或 MOV P1, A）',
        '    ACALL DELAY         ; 延时 t1 / 步进节拍延时',
        '    ; TODO: 切换下一状态或下一拍',
        '    SJMP MAIN',
      ].join('\n'),
      quickTokens: ['MOV DPTR, #', 'MOVX @DPTR, A', 'MOVC A, @A+DPTR', 'CPL A', 'ACALL DELAY', 'DJNZ R7, LOOP'],
    };
  }

  if (/ADC0809|DAC0832|CD4051/.test(probe) || q.chapter === 8) {
    return {
      checklist: [
        '① 明确外扩片选口地址，写启动/写数据一律用片外传送指令 MOVX @DPTR, A',
        '② ADC0809：先写通道启动（START/ALE），再等 EOC（查询或中断），最后用 MOVX A, @DPTR 读结果',
        '③ DAC0832 单缓冲：数据直接送对应口地址锁存输出，注意数字量 D 与模拟电压换算',
      ],
      skeleton: [
        '; === 模拟通道 A/D · D/A 汇编骨架（请填补 __） ===',
        '    MOV DPTR, #____H    ; 通道片选地址',
        '    MOVX @DPTR, A       ; 启动 ADC 转换 / 写 DAC 数据',
        '    ; TODO: 等待转换结束（查询 EOC 或等中断）',
        '    MOVX A, @DPTR       ; 读回转换结果',
        '    MOV __H, A          ; 存入目标片内 RAM 单元',
      ].join('\n'),
      quickTokens: ['MOV DPTR, #', 'MOVX @DPTR, A', 'MOVX A, @DPTR', 'JB P3.3, $', 'RET'],
    };
  }

  if (/数码管|键盘|按键|矩阵|蜂鸣|LCD/.test(probe) || q.chapter === 9) {
    return {
      checklist: [
        '① 数码管先确认共阴/共阳段码极性，动态扫描切换位选前务必先关位选/清段码消影',
        '② 按键检测必须加 10~20ms 软件延时消抖，并等待按键释放防连击',
        '③ 矩阵键盘用逐行送 0 读列（或线反转法），查表或计算键值后输出',
      ],
      skeleton: [
        '; === 人机接口（显示/按键）汇编骨架（请填补 __） ===',
        'SCAN:',
        '    MOV DPTR, #SEG_TAB  ; 段码表首址',
        '    MOV A, R0           ; 待显示数字索引',
        '    MOVC A, @A+DPTR     ; 查段码',
        '    MOV P__, #__H       ; 先消影再送段码/位选',
        '    ACALL DELAY_MS      ; 延时保持/消抖',
        '    RET',
      ].join('\n'),
      quickTokens: ['MOVC A, @A+DPTR', 'ACALL DELAY', 'JNB P3.2, $', 'ANL A, #0FH', 'RET'],
    };
  }

  return {
    checklist: [
      '① 先分清三个存储空间：片内 RAM 用 MOV、片外 RAM 用 MOVX、程序 ROM 查表用 MOVC',
      '② 区分立即数（带 #）与直接地址（不带 #），间址只能用 @R0/@R1/@DPTR',
      '③ 循环与分支重点核对 DJNZ 次数边界、CJNE 借位方向（A<源时 CY=1）及堆栈 SP 平衡',
    ],
    skeleton: [
      '; === 80C51 汇编解题骨架（请填补 __） ===',
      '    MOV R0, #__H        ; 数据区首地址',
      '    MOV R7, #__         ; 循环计数器',
      'LOOP:',
      '    MOV A, @R0          ; 取当前字节',
      '    ; TODO: 核心处理/比较/累加指令',
      '    INC R0',
      '    DJNZ R7, LOOP',
      '    RET',
    ].join('\n'),
    quickTokens: ['MOV A, @R0', 'MOVX A, @DPTR', 'MOVC A, @A+DPTR', 'CJNE A, #', 'DJNZ R7, LOOP', 'PUSH ACC'],
  };
}

/** 答题前提示包（不泄答案，仅给本题专属题眼 + 编程题阶梯提示与填空骨架） */
export function getPreAnswerAssist(q: { origId?: string; type?: string; chapter: number; title: string; questionText: string }): PreAnswerAssist {
  const guide = q.origId ? SUBJECTIVE_DETAILED_GUIDES[q.origId] : undefined;
  const keyInsight = guide?.keyInsight ?? '先拆题干给出的硬件/时钟条件，再分步对照考点作答。';
  const coding = isCodingQuestion(q);
  return {
    keyInsight,
    isCoding: coding,
    codingHints: coding ? buildCodingHints(q) : null,
  };
}

/** 从学生实时草稿中识别已写出的有效 80C51 关键语法（用于答题前实时正反馈，不剧透答案） */
export function detectDraftSyntaxTokens(draft: string): string[] {
  const matches = (draft || '').toUpperCase().match(/\b(ORG|MOVX|MOVC|MOV|TMOD|TH0|TL0|TH1|TL1|SCON|SBUF|PCON|SETB|CLR|CPL|CJNE|DJNZ|ACALL|LCALL|RETI|RET|PUSH|POP|DPTR|ANL|ORL|0?[0-9A-F]{2}H)\b/g) ?? [];
  return [...new Set(matches)].slice(0, 8);
}

export type KnowledgeChip = {
  tag: string;
  why: string;
};

/** 细颗粒度知识点规则库：仅当本题题干或答案真实出现对应特征时才命中，彻底杜绝文不对题 */
const FINE_KNOWLEDGE_RULES: ReadonlyArray<{ pattern: RegExp; tag: string; why: string }> = [
  { pattern: /PWM|占空比|Vmax|t1\s*=|t2\s*=/i, tag: 'PWM 占空比调速 (Vd=Vmax·D)', why: '考查由目标转速反算占空比 D 与通断时间 t1/t2 的定量设计能力' },
  { pattern: /H\s*桥|表\s*10-1|03H|能耗|刹车|滑行|8155/i, tag: 'H 桥四态控制字 (02/01/03/00H)', why: '考查直流电机正反转控制字、03H 短接能耗急停机理与防同侧直通红线' },
  { pattern: /步进|步距角|单三拍|双三拍|六拍|八拍|拍码|错齿/i, tag: '步进电机步距角 θb=360°/(Z·N)', why: '考查拍数 N（非相数）决定步距角、双三拍不减半与定位步数核算' },
  { pattern: /图\s*10-29|低电平有效|取反|反相接口|74LS04/i, tag: '驱动接口极性判别与按位取反', why: '考查识读反相驱动电路并正确写出低电平有效控制字的实战防错能力' },
  { pattern: /4N25|TIL113|光电隔离|光耦隔离/i, tag: '光电隔离（独立供电、严禁共地）', why: '考查弱电 5V 与强电侧彻底断地隔离以抑制干扰的抗干扰设计原则' },
  { pattern: /续流|反并|反电动势|继电器/i, tag: '感性负载反并续流二极管护管', why: '考查断电瞬态高压 L·di/dt 泄放回路与二极管极性防接反' },
  { pattern: /可控硅|MOC3041|过零|移相/i, tag: '可控硅过零导通 vs 移相调功', why: '考查区分“数周波”过零型器件与“切半周”随机相位移相调功的选型红线' },
  { pattern: /XTAL|晶振|机器周期/i, tag: '内部时钟与机器周期 (12/fosc)', why: '考查 80C51 晶振电路接法及由晶振频率推算机器周期的基本功' },
  { pattern: /RST|复位|\/EA/i, tag: '高电平 RC 复位与 /EA 片内选通', why: '考查 RST ≥2 机器周期高电平复位及 /EA 接 +5V 访片内 ROM 的最小系统条件' },
  { pattern: /ADC0809|START|ALE|EOC|OE|量化|1LSB/i, tag: 'ADC0809 时序控制与 EOC 反相中断', why: '考查 A/D 启动、转换结束 EOC 反相接 /INT1、读数 OE 及量化分辨率计算' },
  { pattern: /DAC0832|单缓冲|双缓冲|WR2|XFER|IOUT1/i, tag: 'DAC0832 缓冲方式与 I→V 转换', why: '考查单/双缓冲控制脚接法（/WR2+/XFER 接地直通）及输出电压公式' },
  { pattern: /CD4051|多路开关|INH|74LS138|74LS139/i, tag: 'CD4051 多片扩展与译码互斥', why: '考查低 3 位并联、高位译码控 /INH 低有效及 COM 并联高阻态原理' },
  { pattern: /TMOD|TH0|TL0|TH1|TL1|定时|方式\s*[012]|测频/i, tag: 'T0/T1 方式字 TMOD 与初值核算', why: '考查方式 1/2 定时初值计算、方式 1 中断软件重装及定时/计数协同' },
  { pattern: /SCON|SBUF|波特率|11\.0592|TI|RI/i, tag: '串口方式 1 波特率与 TI/RI 软件清零', why: '考查 11.0592MHz 零误差初值核算、SCON 配置与收发标志位清零' },
  { pattern: /数码管|段码|共阴|共阳|消影|动态扫描/i, tag: '数码管段码极性与动态消影', why: '考查共阴/共阳段码互反及动态扫描切换位选前先消影的工程规范' },
  { pattern: /矩阵键盘|按键|消抖|INT0|INT1/i, tag: '按键上拉/消抖与行列扫描编码', why: '考查外部中断下降沿触发、10~20ms 消抖及 4×4 矩阵键盘键值计算' },
  { pattern: /CJNE|DJNZ|ACALL|PUSH|POP|SP|MOVX|MOVC/i, tag: '汇编三空间寻址 / 标志位 / 堆栈跟踪', why: '考查指令空间分工、循环精确边界及子程序压栈对 SP 的影响' },
];

export type InteractiveStep = {
  id: string;
  index: number;
  promptFocus: string;
  answerDetail: string;
  rubricText: string;
  points: number;
  note?: string;
};

export type DraftMatchReport = {
  anchors: string[];
  hit: string[];
  missed: string[];
};

export type QuestionCoach = {
  knowledgeChips: KnowledgeChip[];
  whyTestedSummary: string;
  keyInsight: string;
  whyAnsweredSteps: string[];
  traps: string[];
  hasPerQuestionGuide: boolean;
  steps: InteractiveStep[];
  rubricPoints: RubricPoint[];
  anchors: string[];
};

/** 去掉采分细则里的具体数值答案，转成不剧透的“考察焦点”标题 */
function toSpoilerFreeFocus(rubricText: string, idx: number): string {
  const focus = rubricText
    .replace(/(?:共)?(?:给|占|得|计|各)\s*\d+(?:\.\d+)?\s*分/g, '')
    .replace(/=\s*[0-9A-Fa-f.]+H?(?:ms|μs|us|V|°|bps)?/g, '= ?')
    .replace(/\b0?[0-9A-F]{2}H\b/g, '控制码')
    .replace(/\b\d+(?:\.\d+)?\s*(?:°|度|步|ms|μs|us|mV|V|Hz|kHz|MHz|bps)\b/gi, '?')
    .replace(/（[^）]*扣[^）]*）/g, '')
    .replace(/[，,。；;共]+$/g, '')
    .trim();
  return focus ? `采分点 ${idx + 1} · ${focus.slice(0, 34)}${focus.length > 34 ? '…' : ''}` : `采分点 ${idx + 1}`;
}

/** 从标准答案与采分细则中自动提取关键可检测锚点（十六进制码、关键 SFR、关键指令） */
export function extractKeyAnchors(correctAnswer: string, rubric: string): string[] {
  const src = `${rubric}\n${correctAnswer}`;
  const found = new Set<string>();
  const hexMatches = src.match(/\b0?[0-9A-F]{2}H\b/g) ?? [];
  for (const h of hexMatches) {
    if (h !== '00H') found.add(h.toUpperCase());
  }
  const kwMatches = src.match(/\b(TMOD|SCON|PCON|SBUF|TH0|TL0|TH1|TL1|RETI|MOVC|MOVX|CJNE|DJNZ|CLR\s+TI|CLR\s+RI|SETB\s+EA|74LS04|74LS373|74LS138|74LS139|CD4051|ADC0809|DAC0832|XTAL1|RST|\/EA|EOC)\b/gi) ?? [];
  for (const kw of kwMatches) found.add(kw.toUpperCase().replace(/\s+/g, ' '));
  return [...found].slice(0, 8);
}

/** 实时比对学生草稿命中了哪些关键得分锚点 */
export function checkDraftAgainstAnchors(draft: string, anchors: readonly string[]): DraftMatchReport {
  const norm = (draft || '').toUpperCase().replace(/\s+/g, ' ');
  const hit: string[] = [];
  const missed: string[] = [];
  for (const a of anchors) {
    const alt = a.startsWith('0') && a.length === 4 && a.endsWith('H') ? a.slice(1) : a;
    if (norm.includes(a) || norm.includes(alt)) hit.push(a);
    else missed.push(a);
  }
  return { anchors: [...anchors], hit, missed };
}

export function buildQuestionCoach(
  question: { origId?: string; chapter: number; title: string; questionText: string; points: number },
  correctAnswer: string,
  rubric: string,
): QuestionCoach {
  const probe = `${question.title}\n${question.questionText}\n${correctAnswer}`;
  const knowledgeChips = FINE_KNOWLEDGE_RULES.filter((r) => r.pattern.test(probe))
    .slice(0, 5)
    .map(({ tag, why }) => ({ tag, why }));

  if (knowledgeChips.length === 0) {
    knowledgeChips.push({
      tag: `第${question.chapter}章核心考点`,
      why: '考查对 80C51 底层硬件机制与汇编程序控制逻辑的综合运用能力',
    });
  }

  const guide = question.origId ? SUBJECTIVE_DETAILED_GUIDES[question.origId] : undefined;
  const whyTestedSummary = guide?.whyTested ?? (knowledgeChips.map((k) => k.why).slice(0, 2).join('；') + '。');
  const keyInsight = guide?.keyInsight ?? '先拆题干给出的已知硬件/时钟条件，再逐条对照采分点落笔。';
  const whyAnsweredSteps = guide?.whyAnsweredSteps ?? [];
  const traps = guide?.traps ?? [];

  const rubricPoints = parseRubricPoints(rubric, question.points);
  const anchors = extractKeyAnchors(correctAnswer, rubric);

  const answerBlocks = (correctAnswer || '')
    .split(/(?=[①②③④⑤⑥]|\n(?=\d+[.、]))/)
    .map((s) => s.trim())
    .filter(Boolean);

  const steps: InteractiveStep[] = rubricPoints.map((rp, idx) => {
    const matchedAns = answerBlocks[idx] ?? (idx === rubricPoints.length - 1 ? answerBlocks.slice(idx).join('\n') : '');
    return {
      id: rp.id,
      index: idx + 1,
      promptFocus: toSpoilerFreeFocus(rp.text, idx),
      answerDetail: matchedAns || rp.text,
      rubricText: rp.text,
      points: rp.points,
      ...(rp.note ? { note: rp.note } : {}),
    };
  });

  return {
    knowledgeChips,
    whyTestedSummary,
    keyInsight,
    whyAnsweredSteps,
    traps,
    hasPerQuestionGuide: Boolean(guide),
    steps,
    rubricPoints,
    anchors,
  };
}
