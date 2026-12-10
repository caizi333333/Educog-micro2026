import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import {
  WORKSHOP_EXPERIMENT_IDS,
  coreExperimentsByLab,
  coreExperimentsForCourse,
  extensionExperiments,
} from '@/lib/experiment-registry';
import { parseCourseCode, type CourseCode } from '@/lib/course-scope';
import { getDataProvenance } from '@/lib/env';
import { CURRENT_SEMESTER, filterTeachingRoster, isSmokeTestUsername, shouldCapSmokeTests } from '@/lib/current-term';
import { resolveTeachingScope } from '@/lib/teaching-scope';

const DEMO_ACCOUNT_PREFIX = 'demo_';
const DEMO_ACCOUNT_EXCLUSION = '账号名以 demo_ 开头的专用演示学生不纳入教学分析';

type ClassSummary = {
  id: string;
  name: string;
  courseName: string | null;
  semester: string | null;
  courseCode?: string | null;
};

type DashboardStudent = {
  id: string;
  name: string;
  username: string;
  studentId: string | null;
  class: string | null;
  totalPoints?: number;
  lastLoginAt: Date | null;
  classId: string | null;
  classGroup: ClassSummary | null;
};

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const dataProvenance = getDataProvenance();
    const authorization = request.headers.get('authorization');
    if (!authorization?.startsWith('Bearer ')) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    const token = authorization.substring(7);
    const payload = await verifyToken(token);
    if (!payload) {
      return NextResponse.json({ error: '令牌无效' }, { status: 401 });
    }

    if (payload.role !== 'TEACHER' && payload.role !== 'ADMIN') {
      return NextResponse.json({ error: '权限不足' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const requestedAsOf = searchParams.get('asOf');
    const asOf = requestedAsOf ? new Date(requestedAsOf) : new Date();
    if (Number.isNaN(asOf.getTime())) {
      return NextResponse.json({ error: '数据截止时间格式无效' }, { status: 400 });
    }
    const resolvedScope = await resolveTeachingScope(payload, searchParams);
    if (!resolvedScope.ok) {
      return NextResponse.json({ error: resolvedScope.error }, { status: resolvedScope.status });
    }
    const { classIds: activeClassIds, classes: scopedClasses, scope: teachingScope, accessibleClassIds } = resolvedScope.value;
    const requestedClassId = resolvedScope.value.explicitClassId;

    const classEnrollmentWhere = {
      role: 'STUDENT',
      status: 'ACTIVE',
      joinedAt: { lte: asOf },
      ...(activeClassIds.length > 0 ? { classId: { in: activeClassIds } } : {}),
      user: { role: 'STUDENT', status: 'ACTIVE' },
    };

    const loadedEnrollments = activeClassIds.length === 0
      ? []
      : await prisma.classEnrollment.findMany({
        where: classEnrollmentWhere,
        include: {
          classGroup: { select: { id: true, name: true, courseName: true, semester: true, courseCode: true } },
          user: { select: { id: true, name: true, username: true, studentId: true, class: true, totalPoints: true, lastLoginAt: true } },
        },
        orderBy: { joinedAt: 'desc' },
      });
    const roster = filterTeachingRoster(
      loadedEnrollments,
      (enrollment) => ({
        userId: enrollment.user.id,
        classId: enrollment.classId,
        username: enrollment.user.username,
      }),
      shouldCapSmokeTests(scopedClasses),
    );
    const classEnrollments = roster.rows;

    // 兼容完全没有班级数据的旧库：管理员仍能看全部学生。
    // 已有班级但当前范围被滤空时，不能把往期学生倒灌进默认总览。
    let students: DashboardStudent[];
    if (payload.role === 'ADMIN' && !requestedClassId && accessibleClassIds.length === 0 && classEnrollments.length === 0) {
      const unassignedStudents = await prisma.user.findMany({
        where: { role: 'STUDENT', status: 'ACTIVE' },
        select: { id: true, name: true, username: true, studentId: true, class: true, totalPoints: true, lastLoginAt: true },
        orderBy: { name: 'asc' },
      });
      students = unassignedStudents.map((student) => ({
        ...student,
        name: student.name ?? student.username,
        classId: null,
        classGroup: null,
      }));
    } else {
      students = classEnrollments.map((enrollment) => ({
        ...enrollment.user,
        name: enrollment.user.name ?? enrollment.user.username,
        class: enrollment.classGroup.name ?? enrollment.user.class,
        classId: enrollment.classId,
        classGroup: enrollment.classGroup,
      }));
    }

    // 同一学生可能加入多个班级。名册人数与分析样本都必须先按 userId 去重。
    const seenIds = new Set<string>();
    const uniqueStudents = students.filter((student) => {
      if (seenIds.has(student.id)) return false;
      seenIds.add(student.id);
      return true;
    });
    const analysisStudents = uniqueStudents.filter(
      (student) => !student.username.toLowerCase().startsWith(DEMO_ACCOUNT_PREFIX),
    );
    const studentIds = analysisStudents.map((student) => student.id);
    const excludedDemoCount = uniqueStudents.length - analysisStudents.length;

    // 生产连接池上限较小；单次看板请求不再同时占用五个连接，
    // 以免教师页和周期/复核接口并发加载时触发 Prisma P2024。
    const quizAttempts = await prisma.quizAttempt.findMany({
      where: { userId: { in: studentIds }, completedAt: { lte: asOf } },
      select: { userId: true, quizId: true, score: true, completedAt: true },
    });
    const experiments = await prisma.userExperiment.findMany({
      where: {
        userId: { in: studentIds },
        experimentId: { in: [...WORKSHOP_EXPERIMENT_IDS] },
        createdAt: { lte: asOf },
        updatedAt: { lte: asOf },
      },
      select: { userId: true, experimentId: true, status: true, score: true },
    });
    const learningProgress = await prisma.learningProgress.findMany({
      where: { userId: { in: studentIds }, updatedAt: { lte: asOf } },
      select: { userId: true, chapterId: true, progress: true, timeSpent: true },
    });
    const activities = await prisma.userActivity.findMany({
      where: {
        userId: { in: studentIds },
        createdAt: {
          gte: new Date(asOf.getTime() - 24 * 60 * 60 * 1000),
          lte: asOf,
        },
      },
      select: { userId: true },
      distinct: ['userId'],
    });
    const learningEvents = await prisma.learningEvent.findMany({
      where: {
        userId: { in: studentIds },
        createdAt: {
          gte: new Date(asOf.getTime() - 24 * 60 * 60 * 1000),
          lte: asOf,
        },
        ...(requestedClassId ? { classId: requestedClassId } : activeClassIds.length > 0 ? { classId: { in: activeClassIds } } : {}),
      },
      select: { userId: true, eventType: true },
    });
    const publishedAssignments = (studentIds.length > 0 && activeClassIds.length > 0 && prisma.assignment?.findMany
      ? await prisma.assignment.findMany({
        where: { classId: { in: activeClassIds }, status: 'PUBLISHED', createdAt: { lte: asOf } },
        select: { id: true, classId: true },
      })
      : []) ?? [];
    const publishedAssignmentIds = publishedAssignments.map((assignment) => assignment.id);
    const shouldQuerySubmissions = studentIds.length > 0
      && Boolean(prisma.assignmentSubmission?.findMany)
      && (activeClassIds.length === 0 || publishedAssignmentIds.length > 0);
    const assignmentSubmissions = (shouldQuerySubmissions
      ? await prisma.assignmentSubmission.findMany({
        where: {
          userId: { in: studentIds },
          submittedAt: { lte: asOf },
          ...(publishedAssignmentIds.length > 0
            ? { assignmentId: { in: publishedAssignmentIds } }
            : { assignment: { status: 'PUBLISHED' } }),
        },
        select: { userId: true, assignmentId: true, totalScore: true, objectiveScore: true },
      })
      : []) ?? [];
    const userAchievements = (studentIds.length > 0 && prisma.userAchievement?.findMany
      ? await prisma.userAchievement.findMany({
        where: { userId: { in: studentIds }, unlockedAt: { lte: asOf } },
        select: { userId: true, achievementId: true, name: true, icon: true, points: true, source: true, unlockedAt: true },
        orderBy: { unlockedAt: 'desc' },
      })
      : []) ?? [];

    const assignmentsByClass: Record<string, string[]> = {};
    for (const assignment of publishedAssignments) {
      if (!assignmentsByClass[assignment.classId]) assignmentsByClass[assignment.classId] = [];
      assignmentsByClass[assignment.classId].push(assignment.id);
    }

    const studentScopedClassIds: Record<string, Set<string>> = {};
    for (const enrollment of classEnrollments) {
      if (!studentScopedClassIds[enrollment.user.id]) studentScopedClassIds[enrollment.user.id] = new Set();
      studentScopedClassIds[enrollment.user.id].add(enrollment.classId);
    }

    const studentAssignmentStats: Record<string, { submittedIds: Set<string>; scoreSum: number; scoreCount: number }> = {};
    for (const sub of assignmentSubmissions) {
      if (!studentAssignmentStats[sub.userId]) {
        studentAssignmentStats[sub.userId] = { submittedIds: new Set(), scoreSum: 0, scoreCount: 0 };
      }
      const stat = studentAssignmentStats[sub.userId];
      if (!stat.submittedIds.has(sub.assignmentId)) {
        stat.submittedIds.add(sub.assignmentId);
        const numericScore = sub.totalScore ?? sub.objectiveScore;
        if (typeof numericScore === 'number') {
          stat.scoreSum += numericScore;
          stat.scoreCount += 1;
        }
      }
    }

    type EarnedBadgeRow = {
      achievementId: string;
      name: string;
      icon: string | null;
      points: number;
      source: string | null;
      unlockedAt: string;
    };
    const studentEarnedAchievements: Record<string, EarnedBadgeRow[]> = {};
    for (const ua of userAchievements) {
      if (!studentEarnedAchievements[ua.userId]) studentEarnedAchievements[ua.userId] = [];
      studentEarnedAchievements[ua.userId].push({
        achievementId: ua.achievementId,
        name: ua.name,
        icon: ua.icon ?? null,
        points: ua.points ?? 0,
        source: ua.source ?? null,
        unlockedAt: ua.unlockedAt instanceof Date ? ua.unlockedAt.toISOString() : String(ua.unlockedAt),
      });
    }

    // 按学生聚合测验分数（按 chapterId / quizId 分组）
    const studentQuizScores: Record<string, Record<string, number>> = {};
    const studentQuizAttemptCount: Record<string, number> = {};
    for (const qa of quizAttempts) {
      if (!studentQuizScores[qa.userId]) studentQuizScores[qa.userId] = {};
      studentQuizAttemptCount[qa.userId] = (studentQuizAttemptCount[qa.userId] ?? 0) + 1;
      const key = qa.quizId;
      // 取最高分
      const scores = studentQuizScores[qa.userId];
      if (!(key in scores) || qa.score > scores[key]) scores[key] = qa.score;
    }

    // 按学生聚合工坊实验完成：只认 COMPLETED 行并按实验去重，
    // 「完成几个」是课内必做集的去重计数，分母为该生课程的课内实验总数。
    const studentCompletedExpIds: Record<string, Set<string>> = {};
    for (const exp of experiments) {
      if (exp.status !== 'COMPLETED') continue;
      if (!studentCompletedExpIds[exp.userId]) studentCompletedExpIds[exp.userId] = new Set();
      studentCompletedExpIds[exp.userId].add(exp.experimentId);
    }
    const coreIdsByCourse: Record<CourseCode | 'all', Set<string>> = {
      '0872': new Set(coreExperimentsForCourse('0872').map((e) => e.id)),
      '3084': new Set(coreExperimentsForCourse('3084').map((e) => e.id)),
      all: new Set(coreExperimentsForCourse(null).map((e) => e.id)),
    };
    const coreTotalByCourse: Record<CourseCode | 'all', number> = {
      '0872': coreExperimentsForCourse('0872').length,
      '3084': coreExperimentsForCourse('3084').length,
      all: coreExperimentsForCourse(null).length,
    };
    const courseKeyOf = (course: CourseCode | null): CourseCode | 'all' => course ?? 'all';

    // 兼容已有 chapterMastery 字段名；值来自学习进度，不是掌握度评分。
    const studentChapterMastery: Record<string, Record<string, number>> = {};
    const studentTimeSpent: Record<string, number> = {};
    const studentLearningProgressCount: Record<string, number> = {};
    for (const lp of learningProgress) {
      studentLearningProgressCount[lp.userId] = (studentLearningProgressCount[lp.userId] ?? 0) + 1;
      studentTimeSpent[lp.userId] = (studentTimeSpent[lp.userId] ?? 0) + (lp.timeSpent ?? 0);
      if (!lp.chapterId) continue;
      if (!studentChapterMastery[lp.userId]) studentChapterMastery[lp.userId] = {};
      studentChapterMastery[lp.userId][lp.chapterId] = lp.progress;
    }

    // 实验完成统计（每个实验有多少人完成）
    const experimentCompletion: Record<string, number> = {};
    for (const exp of experiments) {
      if (exp.status === 'COMPLETED') {
        experimentCompletion[exp.experimentId] = (experimentCompletion[exp.experimentId] ?? 0) + 1;
      }
    }

    // Filter out test classes (验证测试班, LinkClass_*, DBClass_*)
    const isTestClass = (name?: string | null): boolean =>
      !name || /^(验证测试班|LinkClass_|DBClass_|TestClass_)/.test(name);

    // Build per-student list of class affiliations (exclude test classes)
    const studentClasses: Record<string, { id: string; name: string }[]> = {};
    for (const enrollment of classEnrollments) {
      const uid = enrollment.user.id;
      const cls = enrollment.classGroup;
      if (!isTestClass(cls.name)) {
        if (!studentClasses[uid]) studentClasses[uid] = [];
        if (!studentClasses[uid].some((c) => c.id === cls.id)) {
          studentClasses[uid].push({ id: cls.id, name: cls.name });
        }
      }
    }

    // 构建学生列表
    const studentList = uniqueStudents.map((student) => {
      const quizScores = studentQuizScores[student.id] ?? {};
      const quizValues = Object.values(quizScores);
      const avgQuiz = quizValues.length > 0
        ? Math.round(quizValues.reduce((sum, v) => sum + v, 0) / quizValues.length)
        : 0;

      const studentCourse = parseCourseCode(student.classGroup?.courseCode ?? null);
      const courseKey = courseKeyOf(studentCourse);
      const coreIds = coreIdsByCourse[courseKey];
      const completedIds = studentCompletedExpIds[student.id] ?? new Set<string>();
      let coreCompleted = 0;
      for (const id of completedIds) if (coreIds.has(id)) coreCompleted++;
      const expData = { completed: coreCompleted, total: coreTotalByCourse[courseKey] };
      const chapterMastery = studentChapterMastery[student.id] ?? {};
      const activityCount = learningEvents.filter((event) => event.userId === student.id).length;
      const scopedIdsForStudent = studentScopedClassIds[student.id] ?? new Set(student.classId ? [student.classId] : []);
      const assignedIdsForStudent = new Set<string>();
      for (const cid of scopedIdsForStudent) {
        for (const aid of assignmentsByClass[cid] ?? []) assignedIdsForStudent.add(aid);
      }
      const assignmentStat = studentAssignmentStats[student.id];
      const assignmentsSubmitted = assignmentStat?.submittedIds.size ?? 0;
      const assignmentsTotal = assignedIdsForStudent.size;
      const avgAssignmentScore = assignmentStat && assignmentStat.scoreCount > 0
        ? Math.round(assignmentStat.scoreSum / assignmentStat.scoreCount)
        : null;

      return {
        id: student.id,
        name: student.name,
        studentId: student.studentId,
        class: student.class,
        classId: student.classId,
        classGroup: student.classGroup,
        classes: studentClasses[student.id] ?? [],
        analysisEligible: !student.username.toLowerCase().startsWith(DEMO_ACCOUNT_PREFIX),
        isSmokeTest: isSmokeTestUsername(student.username),
        avgQuizScore: avgQuiz,
        quizAttemptCount: studentQuizAttemptCount[student.id] ?? 0,
        experimentsCompleted: expData.completed,
        experimentsTotal: expData.total,
        chapterMastery,
        totalTimeSpent: studentTimeSpent[student.id] ?? 0,
        learningProgressCount: studentLearningProgressCount[student.id] ?? 0,
        activityCount,
        assignmentsSubmitted,
        assignmentsTotal,
        avgAssignmentScore,
        totalPoints: student.totalPoints ?? 0,
        earnedAchievements: studentEarnedAchievements[student.id] ?? [],
        lastActive: student.lastLoginAt,
      };
    });

    // 汇总统计（用去重后的学生数，不是班级注册记录数）
    const totalStudents = uniqueStudents.length;
    // 与课中「近7日有学习事件」同一事件源，只改时间窗口，避免两处口径打架
    const activeToday = new Set(learningEvents.map((event) => event.userId)).size;
    const studentAvgQuizScores = studentList
      .filter((student) => student.analysisEligible && student.quizAttemptCount > 0)
      .map((student) => student.avgQuizScore);
    const avgQuizScore = studentAvgQuizScores.length > 0
      ? Math.round(studentAvgQuizScores.reduce((sum, score) => sum + score, 0) / studentAvgQuizScores.length)
      : 0;

    const analysisExpRows = studentList.filter((student) => student.analysisEligible);
    const allExpCompleted = analysisExpRows.reduce((s, student) => s + (student.experimentsCompleted ?? 0), 0);
    const allExpTotal = analysisExpRows.reduce((s, student) => s + (student.experimentsTotal ?? 0), 0);
    const avgExpCompletion = allExpTotal > 0 ? Math.round(allExpCompleted / allExpTotal * 100) : 0;
    const measuredTimeValues = Object.values(studentTimeSpent).filter((value) => value > 0);
    const totalTimeSpent = measuredTimeValues.reduce((sum, value) => sum + value, 0);

    // 预警学生（有作答且平均分 < 60）— 无作答不按 0 分预警，真实 0 分必须保留。
    const alertStudents = studentList
      .filter((student) => student.analysisEligible && student.quizAttemptCount > 0 && student.avgQuizScore < 60)
      .map((student) => {
        const weakChapters = Object.entries(student.chapterMastery)
          .filter(([, progress]) => progress < 60)
          .map(([chapter, progress]) => ({ chapter, progress }))
          .sort((a, b) => a.progress - b.progress)
          .slice(0, 3);
        return {
          id: student.id,
          name: student.name,
          studentId: student.studentId ?? null,
          avg: student.avgQuizScore,
          quizAttemptCount: student.quizAttemptCount,
          experimentsCompleted: student.experimentsCompleted,
          experimentsTotal: student.experimentsTotal,
          weakChapters,
        };
      });

    // 实验完成分布目录：以工坊注册表为准，课内按实验一~八分组、拓展单独分层。
    // 目录课程口径跟随范围内学生——单一课程班级只看自己大纲的课内集，
    // 混合/无归属时取并集，避免另一门课的专属实验在教师端长期挂零。
    const coursesInScope = new Set<CourseCode>();
    for (const student of analysisStudents) {
      const code = parseCourseCode(student.classGroup?.courseCode ?? null);
      if (code) coursesInScope.add(code);
    }
    const catalogCourse: CourseCode | null = coursesInScope.size === 1 ? [...coursesInScope][0] ?? null : null;
    const labGroups = coreExperimentsByLab(catalogCourse);
    const coreForDashboard = labGroups.flatMap((group) =>
      group.items.map((item) => ({
        id: item.id,
        name: item.title,
        layer: 'core' as const,
        labNumber: group.meta.labNumber,
        labLabel: group.meta.label,
        labTopic: group.meta.topic,
        completed: experimentCompletion[item.id] ?? 0,
      })),
    );
    const extensionForDashboard = extensionExperiments().map((item) => ({
      id: item.id,
      name: item.title,
      layer: item.layer,
      labNumber: null,
      labLabel: null,
      labTopic: null,
      completed: experimentCompletion[item.id] ?? 0,
    }));
    const experimentsForDashboard = [...coreForDashboard, ...extensionForDashboard];
    const experimentLabsForDashboard = labGroups.map((group) => ({
      labNumber: group.meta.labNumber,
      label: group.meta.label,
      topic: group.meta.topic,
      itemCount: group.items.length,
    }));

    const classesById = new Map<string, ClassSummary>();
    for (const classGroup of scopedClasses) {
      if (!isTestClass(classGroup.name)) classesById.set(classGroup.id, classGroup);
    }

    const eventActivity = learningEvents.reduce<Record<string, number>>((acc, event) => {
      acc[event.eventType] = (acc[event.eventType] ?? 0) + 1;
      return acc;
    }, {});

    return NextResponse.json({
      dataProvenance,
      scoreAggregation: 'BEST_SCORE_PER_QUIZ_THEN_STUDENT_MEAN',
      scope: {
        asOf: asOf.toISOString(),
        basis: payload.role === 'ADMIN' && !requestedClassId && classEnrollments.length === 0
          ? 'ACTIVE_STUDENT_ACCOUNT'
          : 'ACTIVE_CLASS_ENROLLMENT',
        accessibleClassCount: activeClassIds.length,
        enrolledStudentCount: uniqueStudents.length,
        includedStudentCount: analysisStudents.length,
        excludedStudentCount: excludedDemoCount,
        teachingScope,
        semester: CURRENT_SEMESTER,
        omittedSmokeTestCount: roster.omittedSmokeTestCount,
        exclusions: [
          ...(excludedDemoCount > 0
            ? [{ code: 'DEMO_ACCOUNT', label: DEMO_ACCOUNT_EXCLUSION, count: excludedDemoCount }]
            : []),
          ...(roster.omittedSmokeTestCount > 0
            ? [{ code: 'EXTRA_SMOKE_TEST', label: '本学期每个班级只保留一个 TEST 自测账号', count: roster.omittedSmokeTestCount }]
            : []),
        ],
        metricSamples: {
          quizStudents: Object.keys(studentQuizAttemptCount).length,
          learningTimeStudents: measuredTimeValues.length,
          experimentStudents: new Set(experiments.map((experiment) => experiment.userId)).size,
          repeatedAttemptStudents: 0,
        },
      },
      overview: {
        totalStudents,
        activeToday,
        avgQuizScore,
        avgExpCompletion,
        totalTimeSpent,
        avgTimeSpent: measuredTimeValues.length > 0
          ? Math.round(totalTimeSpent / measuredTimeValues.length)
          : 0,
        quizAttemptCount: quizAttempts.length,
        experimentRecordCount: experiments.length,
        learningProgressCount: learningProgress.length,
      },
      classes: [...classesById.values()],
      students: studentList,
      experiments: experimentsForDashboard,
      experimentLabs: experimentLabsForDashboard,
      experimentCompletion,
      eventActivity,
      alertStudents,
    });
  } catch (error) {
    console.error('Teacher dashboard API error:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}
