import {
  gradeSubmission,
  resolveItemVariant,
  resolveParams,
  toPublicItem,
  type AssignmentItem,
  type ItemGradeResult,
  type PublicItem,
} from '@/lib/assignment-items';

export type ArchiveScope = 'summary' | 'sample' | 'all';

export type ArchiveStudentUser = {
  id: string;
  name: string | null;
  username: string;
  studentId: string | null;
};

export type ArchiveSubmission = {
  id: string;
  userId: string;
  answers: Record<string, unknown>;
  objectiveScore: number | null;
  manualScore: number | null;
  totalScore: number | null;
  feedback: string | null;
  status: string;
  submittedAt: string;
  user: ArchiveStudentUser;
};

export type ClassArchiveInput = {
  assignmentId: string;
  title: string;
  description?: string | null;
  className: string;
  courseName?: string | null;
  semester?: string | null;
  deadline?: string | null;
  totalScore: number;
  items: AssignmentItem[];
  submissions: ArchiveSubmission[];
  missingStudents: ArchiveStudentUser[];
  scope: ArchiveScope;
  teacherName?: string | null;
  generatedAt?: string;
};

export type StudentReceiptInput = {
  assignmentId: string;
  submissionId?: string;
  title: string;
  className: string;
  courseName?: string | null;
  semester?: string | null;
  totalScore: number;
  items: Array<AssignmentItem | PublicItem>;
  submission: ArchiveSubmission;
  results?: ItemGradeResult[];
  teacherName?: string | null;
  generatedAt?: string;
};

export function escapeHtml(raw: unknown): string {
  const s = raw === null || raw === undefined ? '' : String(raw);
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function effectiveScore(sub: ArchiveSubmission): number {
  if (typeof sub.totalScore === 'number') return sub.totalScore;
  if (typeof sub.objectiveScore === 'number' && typeof sub.manualScore === 'number') {
    return Math.round((sub.objectiveScore + sub.manualScore) * 100) / 100;
  }
  if (typeof sub.objectiveScore === 'number') return sub.objectiveScore;
  return 0;
}

function sortByStudentId<T extends { user: ArchiveStudentUser }>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    const ka = a.user.studentId ?? a.user.username;
    const kb = b.user.studentId ?? b.user.username;
    return ka.localeCompare(kb, 'zh-CN');
  });
}

function pickSampleSubmissions(submissions: ArchiveSubmission[]): ArchiveSubmission[] {
  if (submissions.length <= 3) return sortByStudentId(submissions);
  const byScore = [...submissions].sort((a, b) => effectiveScore(b) - effectiveScore(a));
  const picks: ArchiveSubmission[] = [];
  const seen = new Set<string>();
  const indices = [0, Math.floor(byScore.length / 2), byScore.length - 1];
  for (const idx of indices) {
    const candidate = byScore[idx];
    if (candidate && !seen.has(candidate.id)) {
      seen.add(candidate.id);
      picks.push(candidate);
    }
  }
  return picks;
}

export const ARCHIVE_CSS = `
  @page { size: A4 portrait; margin: 15mm 15mm 16mm 15mm; }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    color: #111827;
    font-family: "SimSun", "Songti SC", "Noto Serif SC", "PingFang SC", "Microsoft YaHei", serif;
    font-size: 10.5pt;
    line-height: 1.5;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .toolbar {
    position: sticky;
    top: 0;
    z-index: 20;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 20px;
    background: #f8fafc;
    border-bottom: 1px solid #cbd5e1;
    font-family: "PingFang SC", "Microsoft YaHei", sans-serif;
    font-size: 13px;
  }
  .toolbar-btn {
    padding: 7px 16px;
    border-radius: 6px;
    border: 1px solid #0f172a;
    background: #0f172a;
    color: #ffffff;
    font-weight: 600;
    cursor: pointer;
  }
  .page {
    max-width: 190mm;
    margin: 0 auto;
    padding: 6mm 0;
  }
  .page-break {
    page-break-before: always;
    break-before: page;
  }
  .doc-school {
    text-align: center;
    font-size: 13pt;
    font-weight: 700;
    letter-spacing: 2px;
    color: #0f172a;
  }
  .doc-title {
    margin: 4px 0 10px;
    text-align: center;
    font-size: 15pt;
    font-weight: 700;
    color: #000000;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 10px;
    font-size: 9.5pt;
  }
  th, td {
    border: 1px solid #334155;
    padding: 5px 7px;
    vertical-align: top;
    text-align: left;
  }
  th {
    background: #f1f5f9;
    font-weight: 700;
    color: #0f172a;
    white-space: nowrap;
  }
  .meta-label {
    background: #f8fafc;
    font-weight: 700;
    width: 15%;
    white-space: nowrap;
  }
  .num { text-align: center; font-family: "Menlo", "Consolas", monospace; }
  .pass { color: #047857; font-weight: 700; }
  .fail { color: #b91c1c; font-weight: 700; }
  .muted { color: #64748b; }
  .q-text { white-space: pre-wrap; word-break: break-word; }
  .opt-list { margin: 4px 0 0; padding-left: 14px; font-size: 8.8pt; color: #334155; }
  .code-block { margin: 4px 0 0; padding: 6px 8px; background: #f1f5f9; border: 0.5pt solid #cbd5e1; border-radius: 4px; font-family: 'Courier New', monospace; font-size: 8.4pt; white-space: pre-wrap; color: #0f172a; }
  .sign-box {
    margin-top: 14px;
    border: 1px solid #334155;
    padding: 10px 14px;
    background: #ffffff;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .sign-row {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 12px;
    margin-top: 12px;
    font-size: 10pt;
  }
  .sign-line {
    display: inline-block;
    min-width: 120px;
    border-bottom: 1px solid #0f172a;
  }
  .date-line {
    display: inline-block;
    min-width: 28px;
    border-bottom: 1px solid #0f172a;
    text-align: center;
  }
  .stamp-note {
    margin-top: 8px;
    font-size: 8.5pt;
    color: #475569;
    display: flex;
    justify-content: space-between;
  }
  @media print {
    .toolbar { display: none !important; }
    .page { max-width: none; padding: 0; }
  }
`;

function shortVariantSignature(items: AssignmentItem[], userId: string, assignmentId: string): string {
  let hash = 0x811c9dc5;
  for (const it of items) {
    const { variantIndex } = resolveItemVariant(it, userId, assignmentId);
    const p = resolveParams(it, userId, assignmentId);
    const seg = `${it.id}#${variantIndex}:${Object.entries(p).map(([k, v]) => `${k}=${v}`).join(',')};`;
    for (let i = 0; i < seg.length; i++) {
      hash ^= seg.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
  }
  return (hash >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 6);
}

function renderStudentSheetHtml(params: {
  assignmentId: string;
  title: string;
  className: string;
  courseName: string;
  semester: string;
  totalScore: number;
  items: Array<AssignmentItem | PublicItem>;
  submission: ArchiveSubmission;
  precomputedResults?: ItemGradeResult[];
  teacherName?: string | null;
  pageBreak: boolean;
  sampleTag?: string;
}): string {
  const {
    assignmentId,
    title,
    className,
    courseName,
    semester,
    totalScore,
    items,
    submission,
    precomputedResults,
    teacherName,
    pageBreak,
    sampleTag,
  } = params;
  const userId = submission.userId;
  const hasFullItems = items.every((it) => {
    if (it.type === 'mcq') return 'answer' in it;
    if (it.type === 'numeric' || it.type === 'cloze') return 'blanks' in it;
    return true;
  });
  const results = precomputedResults
    ?? (hasFullItems
      ? gradeSubmission(items as AssignmentItem[], assignmentId, userId, submission.answers).results
      : []);
  const resultMap = new Map(results.map((r) => [r.itemId, r]));
  const finalScore = effectiveScore(submission);
  const subTail = submission.id.slice(-8).toUpperCase();
  const paperCode = hasFullItems
    ? `V${shortVariantSignature(items as AssignmentItem[], userId, assignmentId)}-${subTail.slice(-4)}`
    : subTail;

  const itemRows = items
    .map((item, idx) => {
      const pub: PublicItem = hasFullItems
        ? toPublicItem(
            item as AssignmentItem,
            resolveParams(item as AssignmentItem, userId, assignmentId),
            { userId, assignmentId },
          )
        : (item as PublicItem);
      const grade = resultMap.get(item.id);
      const rawAns = submission.answers[item.id];

      let studentAnsText = '（未作答）';
      let expectedAnsText = '—';
      let stemHtml = `<div class="q-text">${escapeHtml(pub.question)}</div>`;

      if (item.type === 'mcq') {
        const opts = pub.type === 'mcq' ? pub.options : [];
        const chosenIdx = typeof rawAns === 'number' ? rawAns : parseInt(String(rawAns ?? ''), 10);
        if (!Number.isNaN(chosenIdx) && opts[chosenIdx] !== undefined) {
          studentAnsText = `${String.fromCharCode(65 + chosenIdx)}. ${opts[chosenIdx]}`;
        }
        if (grade?.correctOption !== undefined && opts[grade.correctOption] !== undefined) {
          expectedAnsText = `${String.fromCharCode(65 + grade.correctOption)}. ${opts[grade.correctOption]}`;
        }
        stemHtml += `<ol class="opt-list" type="A">${opts.map((o) => `<li>${escapeHtml(o)}</li>`).join('')}</ol>`;
      } else if (item.type === 'numeric' || item.type === 'cloze') {
        const ansRec = typeof rawAns === 'object' && rawAns !== null ? (rawAns as Record<string, unknown>) : {};
        const blanks = grade?.blanks ?? [];
        if (blanks.length > 0) {
          studentAnsText = blanks.map((b) => `(${b.key}) ${String(ansRec[b.key] ?? '未填')}`).join('；');
          expectedAnsText = blanks.map((b) => `(${b.key}) ${b.expected}`).join('；');
        }
        if (item.type === 'cloze' && 'code' in pub && typeof pub.code === 'string') {
          stemHtml += `<pre class="code-block">${escapeHtml(pub.code)}</pre>`;
        }
      } else {
        studentAnsText = typeof rawAns === 'string' && rawAns.trim() ? rawAns : '（未作答）';
        expectedAnsText = 'reference' in item && item.reference ? item.reference : '人工批阅项';
      }

      const earned = grade?.earned ?? 0;
      const isFull = grade?.autoGraded ? earned >= item.score : false;
      const verdictHtml = grade?.autoGraded
        ? isFull
          ? `<span class="pass">✓ 正确</span>`
          : `<span class="fail">✗ 有误</span>`
        : `<span class="muted">教师评定</span>`;

      return `
        <tr>
          <td class="num">${idx + 1}</td>
          <td>${stemHtml}</td>
          <td>${escapeHtml(studentAnsText)}</td>
          <td>${escapeHtml(expectedAnsText)}</td>
          <td class="num">${verdictHtml}</td>
          <td class="num"><strong>${earned}</strong> / ${item.score}</td>
        </tr>
      `;
    })
    .join('');

  return `
    <div class="page${pageBreak ? ' page-break' : ''}">
      <div class="doc-school">桂林航天工业学院</div>
      <h2 class="doc-title">课程平时作业电子留痕归档单${sampleTag ? `（${escapeHtml(sampleTag)}）` : ''}</h2>

      <table>
        <tbody>
          <tr>
            <td class="meta-label">课程名称</td>
            <td>${escapeHtml(courseName)}</td>
            <td class="meta-label">学年学期</td>
            <td>${escapeHtml(semester)}</td>
          </tr>
          <tr>
            <td class="meta-label">授课班级</td>
            <td>${escapeHtml(className)}</td>
            <td class="meta-label">作业名称</td>
            <td>${escapeHtml(title)}</td>
          </tr>
          <tr>
            <td class="meta-label">学生姓名</td>
            <td><strong>${escapeHtml(submission.user.name ?? submission.user.username)}</strong></td>
            <td class="meta-label">学号/账号</td>
            <td class="num" style="text-align:left">${escapeHtml(submission.user.studentId ?? submission.user.username)}</td>
          </tr>
          <tr>
            <td class="meta-label">提交时间</td>
            <td>${escapeHtml(fmtDateTime(submission.submittedAt))}</td>
            <td class="meta-label">核定总分</td>
            <td><strong>${finalScore}</strong> / ${totalScore} 分（${submission.status === 'GRADED' ? '已自动核分' : '待复核'}）</td>
          </tr>
        </tbody>
      </table>

      <table>
        <thead>
          <tr>
            <th style="width:6%" class="num">题号</th>
            <th style="width:42%">题目内容（该生实得异卷参数版）</th>
            <th style="width:17%">学生作答</th>
            <th style="width:17%">标准答案</th>
            <th style="width:9%" class="num">判分</th>
            <th style="width:9%" class="num">得分</th>
          </tr>
        </thead>
        <tbody>
          ${itemRows}
        </tbody>
      </table>

      ${submission.feedback ? `<p style="margin:6px 0;font-size:9.5pt;"><strong>教师评语：</strong>${escapeHtml(submission.feedback)}</p>` : ''}

      <div class="sign-box">
        <div style="font-size:9.5pt;">
          <strong>归档核验说明：</strong>本电子作业通过统一平台登录提交，系统按学生学号自动抽取同难度变体与独立参数（卷号特征 / 防抄校验码：<code>${escapeHtml(paperCode)}</code>${teacherName ? ` · 授课教师：${escapeHtml(teacherName)}` : ''}）。
        </div>
        <div class="sign-row">
          <div>任课教师复核签字：<span class="sign-line"></span></div>
          <div>
            签字日期：<span class="date-line" style="min-width:44px"></span> 年
            <span class="date-line"></span> 月
            <span class="date-line"></span> 日
          </div>
        </div>
      </div>
    </div>
  `;
}

export function buildClassArchiveHtml(input: ClassArchiveInput): string {
  const {
    assignmentId,
    title,
    className,
    courseName,
    semester,
    deadline,
    totalScore,
    items,
    submissions,
    missingStudents,
    scope,
    teacherName,
    generatedAt,
  } = input;

  const resolvedCourse = courseName?.trim() || '[0872] 微控制器应用技术';
  const resolvedSemester = semester?.trim() || '2026-2027 学年第 1 学期';
  const printTime = fmtDateTime(generatedAt ?? new Date().toISOString());

  const sortedSubmitted = sortByStudentId(submissions);
  const sortedMissing = [...missingStudents].sort((a, b) =>
    (a.studentId ?? a.username).localeCompare(b.studentId ?? b.username, 'zh-CN'),
  );

  const enrolledTotal = sortedSubmitted.length + sortedMissing.length;
  const scores = sortedSubmitted.map(effectiveScore);
  const avgScore = scores.length > 0 ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : 0;
  const passCount = scores.filter((s) => s >= totalScore * 0.6).length;
  const excelCount = scores.filter((s) => s >= totalScore * 0.85).length;
  const passRate = scores.length > 0 ? Math.round((passCount / scores.length) * 1000) / 10 : 0;
  const excelRate = scores.length > 0 ? Math.round((excelCount / scores.length) * 1000) / 10 : 0;
  const submitRate = enrolledTotal > 0 ? Math.round((sortedSubmitted.length / enrolledTotal) * 1000) / 10 : 0;

  let seq = 0;
  const rosterRows = [
    ...sortedSubmitted.map((sub) => {
      seq += 1;
      const score = effectiveScore(sub);
      const isLate = deadline ? new Date(sub.submittedAt) > new Date(deadline) : false;
      const note = sub.feedback ? sub.feedback : isLate ? '逾期补交' : '正常按时完成（防抄参数自动核分）';
      return `
        <tr>
          <td class="num">${seq}</td>
          <td class="num">${escapeHtml(sub.user.studentId ?? sub.user.username)}</td>
          <td>${escapeHtml(sub.user.name ?? sub.user.username)}</td>
          <td class="num">${escapeHtml(fmtDateTime(sub.submittedAt))}</td>
          <td class="num">${sub.objectiveScore ?? '—'}</td>
          <td class="num"><strong>${score}</strong></td>
          <td class="num">${sub.status === 'GRADED' ? '<span class="pass">已核分</span>' : '待批改'}</td>
          <td>${escapeHtml(note)}</td>
        </tr>
      `;
    }),
    ...sortedMissing.map((st) => {
      seq += 1;
      return `
        <tr>
          <td class="num">${seq}</td>
          <td class="num">${escapeHtml(st.studentId ?? st.username)}</td>
          <td>${escapeHtml(st.name ?? st.username)}</td>
          <td class="num muted">—</td>
          <td class="num muted">—</td>
          <td class="num fail">0</td>
          <td class="num fail">未提交</td>
          <td class="muted">缺交记录</td>
        </tr>
      `;
    }),
  ].join('');

  let detailSheets = '';
  if (scope === 'sample') {
    const samples = pickSampleSubmissions(sortedSubmitted);
    const sampleTags = ['代表样卷·最高分段', '代表样卷·中等分段', '代表样卷·最低分段'];
    detailSheets = samples
      .map((sub, i) =>
        renderStudentSheetHtml({
          assignmentId,
          title,
          className,
          courseName: resolvedCourse,
          semester: resolvedSemester,
          totalScore,
          items,
          submission: sub,
          teacherName,
          pageBreak: true,
          sampleTag: samples.length === 3 ? sampleTags[i] : '代表样卷',
        }),
      )
      .join('');
  } else if (scope === 'all') {
    detailSheets = sortedSubmitted
      .map((sub) =>
        renderStudentSheetHtml({
          assignmentId,
          title,
          className,
          courseName: resolvedCourse,
          semester: resolvedSemester,
          totalScore,
          items,
          submission: sub,
          teacherName,
          pageBreak: true,
        }),
      )
      .join('');
  }

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} - ${escapeHtml(className)} 归档记录</title>
  <style>${ARCHIVE_CSS}</style>
</head>
<body>
  <div class="toolbar">
    <span>提示：请在系统打印弹窗中选择 <strong>「存储为 PDF」</strong> 或直接打印，纸张选 A4 纵向、建议勾选背景图形。</span>
    <button type="button" class="toolbar-btn" onclick="window.print()">打印 / 另存为 PDF</button>
  </div>

  <div class="page">
    <div class="doc-school">桂林航天工业学院</div>
    <h1 class="doc-title">课程平时作业考核与成绩留痕记录表</h1>

    <table>
      <tbody>
        <tr>
          <td class="meta-label">课程名称</td>
          <td>${escapeHtml(resolvedCourse)}</td>
          <td class="meta-label">学年学期</td>
          <td>${escapeHtml(resolvedSemester)}</td>
        </tr>
        <tr>
          <td class="meta-label">授课班级</td>
          <td>${escapeHtml(className)}</td>
          <td class="meta-label">作业名称</td>
          <td>${escapeHtml(title)}</td>
        </tr>
        <tr>
          <td class="meta-label">截止时间</td>
          <td>${escapeHtml(deadline ? fmtDateTime(deadline) : '未限截止')}</td>
          <td class="meta-label">满分 / 题数</td>
          <td>${totalScore} 分 / 共 ${items.length} 题（系统自动核分）</td>
        </tr>
        <tr>
          <td class="meta-label">提交统计</td>
          <td>应交 <strong>${enrolledTotal}</strong> 人 · 实交 <strong>${sortedSubmitted.length}</strong> 人 · 未交 <strong>${sortedMissing.length}</strong> 人（提交率 ${submitRate}%）</td>
          <td class="meta-label">成绩统计</td>
          <td>实交均分 <strong>${avgScore}</strong> · 及格率 ${passRate}% · 优秀率 ${excelRate}%</td>
        </tr>
      </tbody>
    </table>

    <table>
      <thead>
        <tr>
          <th style="width:6%" class="num">序号</th>
          <th style="width:15%" class="num">学号</th>
          <th style="width:12%">姓名</th>
          <th style="width:17%" class="num">提交时间</th>
          <th style="width:9%" class="num">客观分</th>
          <th style="width:9%" class="num">总分</th>
          <th style="width:9%" class="num">状态</th>
          <th style="width:23%">留痕说明</th>
        </tr>
      </thead>
      <tbody>
        ${rosterRows || '<tr><td colspan="8" class="num muted">当前班级暂无学生名单</td></tr>'}
      </tbody>
    </table>

    <div class="sign-box">
      <div style="font-size:9.5pt;">
        <strong>考核与留痕确认：</strong>
        □ 已核验全部客观与参数化计算题系统判分规则及每生防抄参数快照；
        □ 已核对未提交学生名单与总评平时成绩台账。
      </div>
      <div class="sign-row">
        <div>
          任课教师签字：<span class="sign-line">${teacherName ? escapeHtml(teacherName) : ''}</span>
        </div>
        <div>
          签字日期：<span class="date-line" style="min-width:44px"></span> 年
          <span class="date-line"></span> 月
          <span class="date-line"></span> 日
        </div>
      </div>
      <div class="sign-row" style="margin-top:14px;">
        <div>教研室 / 复核人签字：<span class="sign-line"></span></div>
        <div>
          复核日期：<span class="date-line" style="min-width:44px"></span> 年
          <span class="date-line"></span> 月
          <span class="date-line"></span> 日
        </div>
      </div>
      <div class="stamp-note">
        <span>归档编号：ASGN-${escapeHtml(assignmentId.slice(-8).toUpperCase())}</span>
        <span>打印生成时间：${escapeHtml(printTime)}</span>
      </div>
    </div>
  </div>

  ${detailSheets}
</body>
</html>`;
}

export function buildStudentReceiptHtml(input: StudentReceiptInput): string {
  const {
    assignmentId,
    title,
    className,
    courseName,
    semester,
    totalScore,
    items,
    submission,
    results,
    teacherName,
    generatedAt,
  } = input;

  const sheet = renderStudentSheetHtml({
    assignmentId: assignmentId,
    title,
    className,
    courseName: courseName?.trim() || '[0872] 微控制器应用技术',
    semester: semester?.trim() || '2026-2027 学年第 1 学期',
    totalScore,
    items,
    submission,
    precomputedResults: results,
    teacherName,
    pageBreak: false,
  });

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} - 个人留痕回执</title>
  <style>${ARCHIVE_CSS}</style>
</head>
<body>
  <div class="toolbar">
    <span>提示：点击右侧按钮并在打印对话框选择 <strong>「存储为 PDF」</strong> 即可保存 A4 归档留痕单。</span>
    <button type="button" class="toolbar-btn" onclick="window.print()">打印 / 另存为 PDF</button>
  </div>
  ${sheet}
  <div class="page" style="padding-top:0;">
    <div class="stamp-note">
      <span>回执编号：SUB-${escapeHtml((input.submissionId ?? submission.id).slice(-8).toUpperCase())}</span>
      <span>打印生成时间：${escapeHtml(fmtDateTime(generatedAt ?? new Date().toISOString()))}</span>
    </div>
  </div>
</body>
</html>`;
}

export function openPrintableHtml(html: string): boolean {
  if (typeof window === 'undefined') return false;
  const win = window.open('', '_blank', 'noopener,noreferrer');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
    window.setTimeout(() => {
      try {
        win.focus();
        win.print();
      } catch {
        // User can click the toolbar print button inside the preview window.
      }
    }, 250);
    return true;
  }

  // Fallback when popup window is blocked: print via temporary hidden iframe.
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    return false;
  }
  doc.open();
  doc.write(html);
  doc.close();
  window.setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      window.setTimeout(() => iframe.remove(), 2000);
    }
  }, 250);
  return true;
}
