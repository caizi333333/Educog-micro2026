'use client';

import {
  buildClassArchiveHtml,
  buildStudentReceiptHtml,
  type ClassArchiveInput,
  type StudentReceiptInput,
} from '@/lib/assignment-archive';
import { buildZipBytes, sanitizeArchiveFilename, utf8Bytes, type ZipEntryInput } from '@/lib/zip-store';

// A4 内容区按 180mm × 266mm（左右 15mm、上下 15.5mm 边距）折算到约 96dpi：
// 宽 680px、单页最大高度 990px（缩放至 180mm 宽时约 262mm，不超 A4 净高）
const PDF_CONTENT_WIDTH_PX = 680;
const PDF_MAX_PAGE_HEIGHT_PX = 990;
const PDF_MARGIN_MM = 15;
const PDF_CONTENT_WIDTH_MM = 180;

const PDF_SCOPED_CSS = `
  .pdf-render-host {
    position: fixed;
    left: -10000px;
    top: 0;
    width: ${PDF_CONTENT_WIDTH_PX}px;
    background: #ffffff;
    color: #111827;
    font-family: "SimSun", "Songti SC", "Noto Serif SC", "PingFang SC", "Microsoft YaHei", serif;
    font-size: 13px;
    line-height: 1.5;
    z-index: -1;
    pointer-events: none;
  }
  .pdf-render-host * {
    box-sizing: border-box;
    color: #111827;
  }
  .pdf-page-slice {
    width: ${PDF_CONTENT_WIDTH_PX}px;
    background: #ffffff;
    padding: 4px 2px 8px;
  }
  .pdf-render-host .doc-school {
    text-align: center;
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 2px;
    color: #0f172a;
  }
  .pdf-render-host .doc-title {
    margin: 4px 0 10px;
    text-align: center;
    font-size: 18px;
    font-weight: 700;
    color: #000000;
  }
  .pdf-render-host table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 10px;
    font-size: 11.5px;
    background: #ffffff;
  }
  .pdf-render-host th,
  .pdf-render-host td {
    border: 1px solid #334155;
    padding: 5px 6px;
    vertical-align: top;
    text-align: left;
    background: #ffffff;
  }
  .pdf-render-host th {
    background: #f1f5f9;
    font-weight: 700;
    color: #0f172a;
    white-space: nowrap;
  }
  .pdf-render-host .meta-label {
    background: #f8fafc;
    font-weight: 700;
    width: 15%;
    white-space: nowrap;
  }
  .pdf-render-host .num {
    text-align: center;
    font-family: "Menlo", "Consolas", monospace;
  }
  .pdf-render-host .pass { color: #047857; font-weight: 700; }
  .pdf-render-host .fail { color: #b91c1c; font-weight: 700; }
  .pdf-render-host .muted { color: #64748b; }
  .pdf-render-host .q-text { white-space: pre-wrap; word-break: break-word; }
  .pdf-render-host .opt-list { margin: 4px 0 0; padding-left: 16px; font-size: 11px; color: #334155; }
  .pdf-render-host .sign-box {
    margin-top: 12px;
    border: 1px solid #334155;
    padding: 10px 12px;
    background: #ffffff;
  }
  .pdf-render-host .sign-row {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 12px;
    margin-top: 12px;
    font-size: 12.5px;
  }
  .pdf-render-host .sign-line {
    display: inline-block;
    min-width: 115px;
    border-bottom: 1px solid #0f172a;
  }
  .pdf-render-host .date-line {
    display: inline-block;
    min-width: 26px;
    border-bottom: 1px solid #0f172a;
    text-align: center;
  }
  .pdf-render-host .stamp-note {
    margin-top: 8px;
    font-size: 10.5px;
    color: #475569;
    display: flex;
    justify-content: space-between;
  }
`;

export function downloadBlob(blob: Blob, filename: string): void {
  if (typeof window === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  window.setTimeout(() => {
    anchor.remove();
    URL.revokeObjectURL(url);
  }, 1500);
}

function paginateSourcePages(sourcePages: Element[], host: HTMLElement): HTMLElement[] {
  const slices: HTMLElement[] = [];

  const createSlice = () => {
    const div = document.createElement('div');
    div.className = 'pdf-page-slice';
    host.appendChild(div);
    slices.push(div);
    return div;
  };

  for (const source of sourcePages) {
    let current = createSlice();
    const children = Array.from(source.children);

    for (const child of children) {
      if (child.tagName === 'TABLE') {
        const thead = child.querySelector('thead');
        const tbody = child.querySelector('tbody');
        const rows = tbody ? Array.from(tbody.querySelectorAll('tr')) : [];

        // 行级分表仅用于带 thead 的题目表 / 名册表（超过 1 行时）
        if (thead && rows.length > 1) {
          const makeTableShell = () => {
            const tbl = document.createElement('table');
            tbl.appendChild(thead.cloneNode(true));
            const tb = document.createElement('tbody');
            tbl.appendChild(tb);
            return { tbl, tb };
          };

          let { tbl, tb } = makeTableShell();
          current.appendChild(tbl);

          for (const row of rows) {
            const clonedRow = row.cloneNode(true);
            tb.appendChild(clonedRow);
            if (current.scrollHeight > PDF_MAX_PAGE_HEIGHT_PX && tb.children.length > 1) {
              tb.removeChild(clonedRow);
              current = createSlice();
              const nextShell = makeTableShell();
              tbl = nextShell.tbl;
              tb = nextShell.tb;
              current.appendChild(tbl);
              tb.appendChild(clonedRow);
            } else if (current.scrollHeight > PDF_MAX_PAGE_HEIGHT_PX && current.children.length > 1) {
              // 表格刚放进第1行就已经超页，把整表移到下一页
              current.removeChild(tbl);
              current = createSlice();
              current.appendChild(tbl);
            }
          }
          continue;
        }
      }

      const cloned = child.cloneNode(true);
      current.appendChild(cloned);
      if (current.scrollHeight > PDF_MAX_PAGE_HEIGHT_PX && current.children.length > 1) {
        current.removeChild(cloned);
        current = createSlice();
        current.appendChild(cloned);
      }
    }
  }

  return slices.filter((s) => s.children.length > 0);
}

/**
 * 将归档 HTML 文档在浏览器离屏轻色容器中渲染为标准 A4 多页 PDF 字节流（行级防截断）。
 */
export async function htmlDocumentToPdfBytes(fullHtml: string): Promise<Uint8Array> {
  if (typeof window === 'undefined') {
    throw new Error('仅支持在浏览器环境中生成 PDF');
  }

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ]);

  const parsed = new DOMParser().parseFromString(fullHtml, 'text/html');
  const rawPages = Array.from(parsed.querySelectorAll('.page'));
  const sourcePages = rawPages.length > 0 ? rawPages : [parsed.body];

  const host = document.createElement('div');
  host.className = 'pdf-render-host';
  const styleEl = document.createElement('style');
  styleEl.textContent = PDF_SCOPED_CSS;
  host.appendChild(styleEl);
  document.body.appendChild(host);

  try {
    if (document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise<void>((resolve) => window.setTimeout(resolve, 800)),
      ]);
    }
    const slices = paginateSourcePages(sourcePages, host);
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    for (let i = 0; i < slices.length; i++) {
      if (i > 0) doc.addPage();
      const canvas = await html2canvas(slices[i]!, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
        width: PDF_CONTENT_WIDTH_PX,
        onclone: (clonedDoc) => {
          clonedDoc.documentElement.classList.remove('dark');
          if (clonedDoc.body) clonedDoc.body.style.background = '#ffffff';
        },
      });
      const imgData = canvas.toDataURL('image/jpeg', 0.92);
      const heightMm = (canvas.height * PDF_CONTENT_WIDTH_MM) / canvas.width;
      doc.addImage(imgData, 'JPEG', PDF_MARGIN_MM, PDF_MARGIN_MM, PDF_CONTENT_WIDTH_MM, heightMm);
    }

    const buf = doc.output('arraybuffer');
    return new Uint8Array(buf);
  } finally {
    host.remove();
  }
}

export async function downloadStudentPdf(input: StudentReceiptInput, filename: string): Promise<void> {
  const html = buildStudentReceiptHtml(input);
  const bytes = await htmlDocumentToPdfBytes(html);
  const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  downloadBlob(new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }), safeName);
}

function sortSubmissions<T extends { user: { studentId: string | null; username: string } }>(list: T[]): T[] {
  return [...list].sort((a, b) =>
    (a.user.studentId ?? a.user.username).localeCompare(b.user.studentId ?? b.user.username, 'zh-CN'),
  );
}

export async function downloadAllStudentsPdfZip(
  input: Omit<ClassArchiveInput, 'scope'>,
  onProgress?: (done: number, total: number, currentName: string) => void,
): Promise<void> {
  const sorted = sortSubmissions(input.submissions);
  const total = 1 + sorted.length;
  const entries: ZipEntryInput[] = [];

  onProgress?.(0, total, '班级成绩汇总表');
  const summaryHtml = buildClassArchiveHtml({ ...input, scope: 'summary' });
  const summaryPdf = await htmlDocumentToPdfBytes(summaryHtml);
  entries.push({
    name: `00_班级成绩汇总表_${sanitizeArchiveFilename(input.className)}.pdf`,
    data: summaryPdf,
  });
  onProgress?.(1, total, '班级成绩汇总表');

  for (let idx = 0; idx < sorted.length; idx++) {
    const sub = sorted[idx]!;
    const stuCode = sub.user.studentId ?? sub.user.username;
    const stuName = sub.user.name ?? sub.user.username;
    onProgress?.(1 + idx, total, `${stuCode} ${stuName}`);
    await new Promise((r) => window.setTimeout(r, 0));

    const html = buildStudentReceiptHtml({
      assignmentId: input.assignmentId,
      submissionId: sub.id,
      title: input.title,
      className: input.className,
      courseName: input.courseName,
      semester: input.semester,
      totalScore: input.totalScore,
      items: input.items,
      submission: sub,
      teacherName: input.teacherName,
      generatedAt: input.generatedAt,
    });
    const pdfBytes = await htmlDocumentToPdfBytes(html);
    const seq = String(idx + 1).padStart(2, '0');
    entries.push({
      name: `${seq}_${sanitizeArchiveFilename(stuCode)}_${sanitizeArchiveFilename(stuName)}.pdf`,
      data: pdfBytes,
    });
    onProgress?.(2 + idx, total, `${stuCode} ${stuName}`);
  }

  const zipBytes = buildZipBytes(entries);
  const zipName = `${sanitizeArchiveFilename(input.className)}_${sanitizeArchiveFilename(input.title)}_每生独立答卷PDF.zip`;
  downloadBlob(new Blob([zipBytes.buffer as ArrayBuffer], { type: 'application/zip' }), zipName);
}

export function downloadAllStudentsHtmlZip(input: Omit<ClassArchiveInput, 'scope'>): void {
  const sorted = sortSubmissions(input.submissions);
  const entries: ZipEntryInput[] = [
    {
      name: `00_班级成绩汇总表_${sanitizeArchiveFilename(input.className)}.html`,
      data: utf8Bytes(buildClassArchiveHtml({ ...input, scope: 'summary' })),
    },
  ];

  sorted.forEach((sub, idx) => {
    const stuCode = sub.user.studentId ?? sub.user.username;
    const stuName = sub.user.name ?? sub.user.username;
    const seq = String(idx + 1).padStart(2, '0');
    const html = buildStudentReceiptHtml({
      assignmentId: input.assignmentId,
      submissionId: sub.id,
      title: input.title,
      className: input.className,
      courseName: input.courseName,
      semester: input.semester,
      totalScore: input.totalScore,
      items: input.items,
      submission: sub,
      teacherName: input.teacherName,
      generatedAt: input.generatedAt,
    });
    entries.push({
      name: `${seq}_${sanitizeArchiveFilename(stuCode)}_${sanitizeArchiveFilename(stuName)}.html`,
      data: utf8Bytes(html),
    });
  });

  const zipBytes = buildZipBytes(entries);
  const zipName = `${sanitizeArchiveFilename(input.className)}_${sanitizeArchiveFilename(input.title)}_每生独立答卷HTML.zip`;
  downloadBlob(new Blob([zipBytes.buffer as ArrayBuffer], { type: 'application/zip' }), zipName);
}
