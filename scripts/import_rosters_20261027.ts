import { readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const ROOT = process.env.ROSTER_IMPORT_DIR || '/Users/alex/tmp/roster_import_20261027';
const INITIAL_PASSWORD = process.env.ROSTER_INITIAL_PASSWORD ?? missingEnv();
function missingEnv(): never { throw new Error('set ROSTER_INITIAL_PASSWORD env var'); }

const CLASSES = [
  { name: '0872-001', courseName: '[0872]微控制器应用技术', semester: '2026-2027-1', inviteCode: 'MCU0872001', csv: '0872-001.csv' },
  { name: '0872-002', courseName: '[0872]微控制器应用技术', semester: '2026-2027-1', inviteCode: 'MCU0872002', csv: '0872-002.csv' },
  { name: '3084-001', courseName: '[3084]微控制器原理及应用技术', semester: '2026-2027-1', inviteCode: 'MCU3084001', csv: '3084-001.csv' },
  { name: '3084-002', courseName: '[3084]微控制器原理及应用技术', semester: '2026-2027-1', inviteCode: 'MCU3084002', csv: '3084-002.csv' },
] as const;

function studentAccountEmail(studentId: string) {
  return `${studentId.toLowerCase()}@students.educog.local`;
}

function parseCsv(text: string) {
  const lines = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter((l) => l.trim());
  const rows: { studentId: string; name: string; className: string }[] = [];
  for (let i = 0; i < lines.length; i++) {
    const cells = lines[i].split(',').map((c) => c.trim());
    if (i === 0 && (cells[0] === '学号' || cells[0].toLowerCase() === 'studentid')) continue;
    const [studentId, name, className = ''] = cells;
    if (!studentId || !name) throw new Error(`bad row ${i + 1}: ${lines[i]}`);
    rows.push({ studentId, name, className });
  }
  return rows;
}

async function main() {
  writeFileSync(path.join(ROOT, 'INITIAL_PASSWORD.txt'), INITIAL_PASSWORD + '\n', { mode: 0o600 });
  const teacher = await prisma.user.findFirst({
    where: { OR: [{ username: 'sunyancai' }, { role: 'TEACHER', name: '孙延才' }], status: 'ACTIVE' },
    select: { id: true, username: true, name: true, role: true },
  });
  if (!teacher) throw new Error('teacher sunyancai not found');
  console.log('teacher', teacher.username, teacher.name, teacher.id);

  const passwordHash = await bcrypt.hash(INITIAL_PASSWORD, 10);
  const report: any[] = [];

  for (const cls of CLASSES) {
    const rows = parseCsv(readFileSync(path.join(ROOT, cls.csv), 'utf8'));
    let classGroup = await prisma.classGroup.findFirst({ where: { name: cls.name, teacherId: teacher.id } });
    if (!classGroup) {
      classGroup = await prisma.classGroup.create({
        data: {
          name: cls.name,
          inviteCode: cls.inviteCode,
          courseName: cls.courseName,
          semester: cls.semester,
          teacherId: teacher.id,
          status: 'ACTIVE',
        },
      });
      console.log('created class', cls.name, classGroup.id);
    } else {
      console.log('reuse class', cls.name, classGroup.id);
    }

    await prisma.classEnrollment.upsert({
      where: { classId_userId: { classId: classGroup.id, userId: teacher.id } },
      update: { role: 'TEACHER', status: 'ACTIVE' },
      create: { classId: classGroup.id, userId: teacher.id, role: 'TEACHER', status: 'ACTIVE' },
    });

    const summary = { created: 0, enrolled: 0, unchanged: 0, failed: 0, errors: [] as string[] };
    for (const row of rows) {
      try {
        if (row.className && row.className !== cls.name) {
          summary.failed++; summary.errors.push(`${row.studentId}: class mismatch`); continue;
        }
        const email = studentAccountEmail(row.studentId);
        let user = await prisma.user.findUnique({ where: { studentId: row.studentId } });
        if (!user) user = await prisma.user.findUnique({ where: { username: row.studentId } });
        if (!user) {
          user = await prisma.user.create({
            data: {
              email,
              username: row.studentId,
              password: passwordHash,
              name: row.name,
              role: 'STUDENT',
              status: 'ACTIVE',
              studentId: row.studentId,
              class: cls.name,
            },
          });
          await prisma.classEnrollment.create({
            data: { classId: classGroup.id, userId: user.id, role: 'STUDENT', status: 'ACTIVE' },
          });
          summary.created++;
          continue;
        }
        if (user.role !== 'STUDENT') { summary.failed++; summary.errors.push(`${row.studentId}: not student`); continue; }
        if (user.status !== 'ACTIVE') { summary.failed++; summary.errors.push(`${row.studentId}: inactive`); continue; }
        if (!user.studentId) {
          await prisma.user.update({ where: { id: user.id }, data: { studentId: row.studentId, class: cls.name, name: user.name?.trim() ? user.name : row.name } });
        } else {
          await prisma.user.update({ where: { id: user.id }, data: { class: cls.name } });
        }
        const enr = await prisma.classEnrollment.findUnique({ where: { classId_userId: { classId: classGroup.id, userId: user.id } } });
        if (enr?.role === 'STUDENT' && enr.status === 'ACTIVE') { summary.unchanged++; continue; }
        await prisma.classEnrollment.upsert({
          where: { classId_userId: { classId: classGroup.id, userId: user.id } },
          update: { role: 'STUDENT', status: 'ACTIVE' },
          create: { classId: classGroup.id, userId: user.id, role: 'STUDENT', status: 'ACTIVE' },
        });
        summary.enrolled++;
      } catch (e: any) {
        summary.failed++;
        summary.errors.push(`${row.studentId}: ${e?.code || e?.message || 'fail'}`);
      }
    }
    const enrolledCount = await prisma.classEnrollment.count({ where: { classId: classGroup.id, role: 'STUDENT', status: 'ACTIVE' } });
    report.push({ class: cls.name, csvRows: rows.length, enrolledCount, summary });
    console.log(JSON.stringify({ class: cls.name, summary, enrolledCount }));
  }

  writeFileSync(path.join(ROOT, 'import_report.json'), JSON.stringify({ teacher, report, at: new Date().toISOString() }, null, 2));
  console.log('DONE');
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(async () => { await prisma.$disconnect(); });
