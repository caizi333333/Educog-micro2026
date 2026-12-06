import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { ALL_ACHIEVEMENTS, type Achievement } from '@/lib/achievements-v2';
import { VALID_FEEDBACK_STAT } from '@/lib/feedback-medals';
import { MATCH_CLEAR_EVENT } from '@/lib/practice-match';
import { summarizePracticeClears } from '@/lib/practice-medals';
import { summarizeGameAttempts } from '@/lib/game-medals';
import { summarizeStudyActivity } from '@/lib/study-activity';

export interface AchievementCheck {
  achievementId: string;
  points: number;
  unlocked: boolean;
}

// Cooldown map: userId → lastCheckTime
const checkCooldown = new Map<string, number>();
const COOLDOWN_MS = 60_000; // 1 minute between checks for same user

export async function checkAndUpdateAchievements(
  userId: string,
  triggeredBy: 'quiz' | 'learning' | 'experiment' | 'daily_check' = 'daily_check'
): Promise<AchievementCheck[]> {
  // Cooldown check
  const now = Date.now();
  const lastCheck = checkCooldown.get(userId) || 0;
  if (now - lastCheck < COOLDOWN_MS) return [];
  checkCooldown.set(userId, now);

  const newAchievements: AchievementCheck[] = [];

  try {
    const [
      learningStats,
      allQuizAttempts,
      experimentStats,
      user,
      existingAchievements,
      completedModules,
      validFeedbackCount,
      practiceClearRows,
      assignmentsSubmittedCount,
      distinctExperimentRows,
      assignmentHighScoreCount,
      resourceOpenedRows,
    ] = await Promise.all([
      prisma.learningProgress.aggregate({
        where: { userId },
        _sum: { timeSpent: true },
        _count: { _all: true }
      }),
      prisma.quizAttempt.findMany({
        where: { userId },
        select: { quizId: true, score: true, answers: true, completedAt: true }
      }),
      prisma.userExperiment.aggregate({
        where: { userId, status: 'COMPLETED' },
        _sum: { timeSpent: true },
        _count: { _all: true }
      }),
      prisma.user.findUnique({
        where: { id: userId },
        select: { totalPoints: true }
      }),
      prisma.userAchievement.findMany({
        where: { userId },
        select: { achievementId: true }
      }),
      prisma.learningProgress.count({
        where: { userId, status: 'COMPLETED' }
      }),
      prisma.siteFeedback.count({ where: { userId } }),
      prisma.learningEvent.findMany({
        where: { userId, eventType: MATCH_CLEAR_EVENT },
        select: { targetId: true, createdAt: true },
      }),
      prisma.assignmentSubmission
        ? prisma.assignmentSubmission.count({ where: { userId } })
        : Promise.resolve(0),
      prisma.userExperiment.findMany({
        where: { userId, status: 'COMPLETED' },
        select: { experimentId: true },
        distinct: ['experimentId'],
      }),
      prisma.assignmentSubmission
        ? prisma.assignmentSubmission.count({
            where: { userId, status: 'GRADED', totalScore: { gte: 90 } },
          })
        : Promise.resolve(0),
      prisma.learningEvent.findMany({
        where: { userId, eventType: 'RESOURCE_OPENED' },
        select: { targetId: true },
        distinct: ['targetId'],
      }),
    ]);

    const learningStreak = await calculateLearningStreak(userId);
    const gameAttempts = allQuizAttempts.filter((q) => typeof q.quizId === 'string' && q.quizId.startsWith('game:'));
    const regularQuizAttempts = allQuizAttempts.filter((q) => !(typeof q.quizId === 'string' && q.quizId.startsWith('game:')));
    const perfectScores = regularQuizAttempts.filter((q) => q.score === 100).length;
    // 平均分样本量门槛：少于 3 次测评不计入，避免一次满分直接拿到"成绩优异"。
    const quizAverage = regularQuizAttempts.length >= 3
      ? regularQuizAttempts.reduce((sum, q) => sum + q.score, 0) / regularQuizAttempts.length
      : 0;
    // 知错能改：同一 quizId 最早一次与之后最高分之差的最大值。
    const quizImprovement = ((): number => {
      const byQuiz = new Map<string, { first: number; firstAt: number; bestLater: number }>();
      const sorted = [...regularQuizAttempts].sort((a, b) =>
        new Date(a.completedAt ?? 0).getTime() - new Date(b.completedAt ?? 0).getTime(),
      );
      for (const q of sorted) {
        const at = new Date(q.completedAt ?? 0).getTime();
        const entry = byQuiz.get(q.quizId);
        if (!entry) {
          byQuiz.set(q.quizId, { first: q.score, firstAt: at, bestLater: q.score });
        } else if (at > entry.firstAt) {
          entry.bestLater = Math.max(entry.bestLater, q.score);
        }
      }
      let best = 0;
      for (const entry of byQuiz.values()) {
        best = Math.max(best, entry.bestLater - entry.first);
      }
      return best;
    })();
    const quizVariety = new Set(regularQuizAttempts.map((q) => q.quizId)).size;

    const currentValues: Record<string, number> = {
      learning_time: learningStats._sum.timeSpent || 0,
      modules_completed: completedModules,
      learning_streak: learningStreak,
      quizzes_completed: regularQuizAttempts.length,
      perfect_scores: perfectScores,
      quiz_average: quizAverage,
      assignments_submitted: assignmentsSubmittedCount,
      // 实验完成按不同实验去重：反复刷同一个实验不再累计勋章进度。
      experiments_completed: distinctExperimentRows.length,
      experiment_time: experimentStats._sum.timeSpent || 0,
      total_points: user?.totalPoints || 0,
      achievements_unlocked: existingAchievements.length,
      daily_streak: learningStreak,
      perfect_quiz: perfectScores,
      quiz_improvement: quizImprovement,
      quiz_variety: quizVariety,
      resources_opened: resourceOpenedRows.length,
      assignment_high_scores: assignmentHighScoreCount,
      [VALID_FEEDBACK_STAT]: validFeedbackCount,
      ...summarizePracticeClears(practiceClearRows, new Date()),
      ...summarizeGameAttempts(gameAttempts),
    };

    const existingSet = new Set(existingAchievements.map(a => a.achievementId));
    const eligibleAchievements = ALL_ACHIEVEMENTS.filter((achievement) => {
      if (existingSet.has(achievement.id)) return false;
      const criteriaType = achievement.criteria.type as string;
      const criteriaTarget = achievement.criteria.target as number;
      if (!Number.isFinite(criteriaTarget) || criteriaTarget <= 0) return false;
      return (currentValues[criteriaType] || 0) >= criteriaTarget;
    });

    newAchievements.push(...await grantAchievementsInTransaction(userId, eligibleAchievements, triggeredBy));

  } catch (error) {
    checkCooldown.delete(userId);
    console.error('Error checking achievements:', error);
  }

  return newAchievements;
}

async function persistGrantedAchievements(
  tx: Prisma.TransactionClient,
  userId: string,
  achievements: Achievement[],
  triggeredBy: string,
): Promise<AchievementCheck[]> {
  if (achievements.length === 0) return [];

  const inserted = await tx.userAchievement.createManyAndReturn({
      data: achievements.map((achievement) => ({
        userId,
        achievementId: achievement.id,
        name: achievement.title,
        description: achievement.description,
        icon: achievement.icon,
        category: achievement.category,
        progress: 100,
        points: achievement.points,
        source: 'SYSTEM',
      })),
      skipDuplicates: true,
      select: { achievementId: true },
    });
    if (inserted.length === 0) return [];

    const insertedIds = new Set(inserted.map((row) => row.achievementId));
    const granted = achievements.filter((achievement) => insertedIds.has(achievement.id));
    const positivePointAchievements = granted.filter((achievement) => achievement.points > 0);
    const totalPoints = positivePointAchievements.reduce((sum, achievement) => sum + achievement.points, 0);

    if (positivePointAchievements.length > 0) {
      await tx.userPointsTransaction.createMany({
        data: positivePointAchievements.map((achievement) => ({
          userId,
          points: achievement.points,
          type: 'ACHIEVEMENT_UNLOCK',
          description: `解锁成就: ${achievement.title}`,
          metadata: JSON.stringify({ achievementId: achievement.id }),
        })),
      });
      await tx.user.update({
        where: { id: userId },
        data: { totalPoints: { increment: totalPoints } },
      });
    }

    await tx.userActivity.createMany({
      data: granted.map((achievement) => ({
        userId,
        action: 'UNLOCK_ACHIEVEMENT',
        details: JSON.stringify({
          achievementId: achievement.id,
          name: achievement.title,
          category: achievement.category,
          triggeredBy,
        }),
      })),
    });

    await tx.achievementAuditLog.createMany({
      data: granted.map((achievement) => ({
        userId,
        achievementId: achievement.id,
        action: 'GRANT',
        newState: JSON.stringify({ points: achievement.points, source: 'SYSTEM', triggeredBy }),
      })),
    });

  return granted.map((achievement) => ({
    achievementId: achievement.id,
    points: achievement.points,
    unlocked: true,
  }));
}

async function grantAchievementsInTransaction(
  userId: string,
  achievements: Achievement[],
  triggeredBy: string,
): Promise<AchievementCheck[]> {
  if (achievements.length === 0) return [];
  return prisma.$transaction((tx) => persistGrantedAchievements(tx, userId, achievements, triggeredBy));
}

/**
 * Grant catalog medals by id. Unique (userId, achievementId) makes this idempotent:
 * an already-unlocked medal is not inserted again and does not award points twice.
 * Pass an open transaction when the grant must commit with the triggering write.
 */
export async function grantCatalogAchievements(
  userId: string,
  achievementIds: readonly string[],
  triggeredBy: string,
  tx?: Prisma.TransactionClient,
): Promise<AchievementCheck[]> {
  const wanted = new Set(achievementIds);
  const achievements = ALL_ACHIEVEMENTS.filter((achievement) => wanted.has(achievement.id));
  if (tx) return persistGrantedAchievements(tx, userId, achievements, triggeredBy);
  return grantAchievementsInTransaction(userId, achievements, triggeredBy);
}

async function calculateLearningStreak(userId: string): Promise<number> {
  const rows = await prisma.learningProgress.findMany({
    where: { userId },
    select: { lastAccessAt: true },
  });
  return summarizeStudyActivity(rows.map((row) => row.lastAccessAt)).streakDays;
}

export async function checkAchievementsForQuiz(userId: string, _score: number, _quizId: string) {
  return checkAndUpdateAchievements(userId, 'quiz');
}

export async function checkAchievementsForLearning(userId: string, _moduleId: string, _chapterId: string) {
  return checkAndUpdateAchievements(userId, 'learning');
}

export async function checkAchievementsForExperiment(userId: string, _experimentId: string) {
  return checkAndUpdateAchievements(userId, 'experiment');
}

export async function checkDailyAchievements(userId: string) {
  return checkAndUpdateAchievements(userId, 'daily_check');
}

export const checkAllAchievements = checkAndUpdateAchievements;
