/**
 * Enhanced Achievement System V2 (Unified)
 *
 * Single source of truth for all achievement definitions.
 * Legacy tiered achievements from achievement-system.ts are expanded
 * into flat entries and merged here.
 */

import type { Achievement, AchievementCategory, AchievementRarity } from '../types/global';
import { POINTS_CONFIG } from '@/lib/points-system';

// Re-export Achievement type for other modules
export type { Achievement };

// Legacy export kept empty for backward compatibility with older imports.
export const ACHIEVEMENTS_LEGACY_FLAT: Achievement[] = [];

// Unified, non-duplicated catalog of 41 attainable achievements across 6 real learning dimensions.
const ACHIEVEMENTS_CATALOG: Achievement[] = [
  // === 课程学习（progress: 6） ===
  {
    id: 'first_login',
    title: '初次登录',
    description: '完成账号注册或首次登录',
    icon: '🎯',
    category: 'progress',
    criteria: { type: 'achievements_unlocked', target: 1 },
    points: 0,
    rarity: 'common',
  },
  {
    id: 'first_steps',
    title: '初露锋芒',
    description: '完成第 1 个课程学习模块',
    icon: '🌱',
    category: 'progress',
    criteria: { type: 'modules_completed', target: 1 },
    points: 20,
    rarity: 'common',
  },
  {
    id: 'modules_completed_silver',
    title: '稳步推进',
    description: '累计完成 5 个课程学习模块',
    icon: '📘',
    category: 'progress',
    criteria: { type: 'modules_completed', target: 5 },
    points: 50,
    rarity: 'rare',
    tier: 'silver',
  },
  {
    id: 'knowledge_seeker',
    title: '融会贯通',
    description: '累计完成 10 个课程学习模块',
    icon: '🎓',
    category: 'progress',
    criteria: { type: 'modules_completed', target: 10 },
    points: 120,
    rarity: 'epic',
    tier: 'gold',
  },
  {
    id: 'learning_time_bronze',
    title: '专注一小时',
    description: '累计在线学习达到 1 小时',
    icon: '⏱️',
    category: 'progress',
    criteria: { type: 'learning_time', target: 3600 },
    points: 30,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'learning_time_silver',
    title: '学海拾贝',
    description: '累计在线学习达到 10 小时',
    icon: '⏳',
    category: 'progress',
    criteria: { type: 'learning_time', target: 36000 },
    points: 100,
    rarity: 'rare',
    tier: 'silver',
  },

  // === 课内练一练（practice: 15，与各章卡片配对共用） ===
  {
    id: 'interrupt_source_flags',
    title: '中断标志对上了',
    description: '在第 5 章练一练里，把 80C51 的 5 个中断源对上各自的请求标志',
    icon: '🔔',
    category: 'practice',
    criteria: { type: 'practice_clears:u5-interrupt-source-flags', target: 1 },
    points: 10,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'interrupt_vectors',
    title: '向量地址对上了',
    description: '在第 5 章练一练里，把 80C51 的 5 个中断源对上各自的入口地址',
    icon: '🧭',
    category: 'practice',
    criteria: { type: 'practice_clears:u5-interrupt-vectors', target: 1 },
    points: 10,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'interrupt_ie_enables',
    title: '允许位对上了',
    description: '在第 5 章练一练里，把 80C51 的 IE 分开关 EX0、ET0、EX1、ET1、ES 对上各自的中断源',
    icon: '🔓',
    category: 'practice',
    criteria: { type: 'practice_clears:u5-interrupt-ie-enables', target: 1 },
    points: 10,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'tcon_control_bits',
    title: 'TCON 对上了',
    description: '在第 5 章练一练里，把 80C51 的 TCON 位 TR0、TR1、TF0、TF1、IT0、IT1 对上各自的含义',
    icon: '🎚️',
    category: 'practice',
    criteria: { type: 'practice_clears:u5-tcon-control-bits', target: 1 },
    points: 10,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'interrupt_priority',
    title: '优先级对上了',
    description: '在第 5 章练一练里，把 80C51 的 IP 优先级位 PX0、PT0、PX1、PT1、PS 对上各自的中断源',
    icon: '📶',
    category: 'practice',
    criteria: { type: 'practice_clears:u5-interrupt-priority', target: 1 },
    points: 10,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'timer_tmod_modes',
    title: 'TMOD 对上了',
    description: '在第 5 章练一练里，把 80C51 定时器 TMOD 的四种方式和 GATE、C/T 对上各自的含义',
    icon: '⏱️',
    category: 'practice',
    criteria: { type: 'practice_clears:u5-timer-tmod-modes', target: 1 },
    points: 10,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'addressing_modes',
    title: '寻址方式对上了',
    description: '在第 3 章练一练里，把 80C51 的 7 条代表指令对上七种寻址方式',
    icon: '📍',
    category: 'practice',
    criteria: { type: 'practice_clears:u3-addressing-modes', target: 1 },
    points: 10,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'cpu_structure_home',
    title: 'CPU 结构归位',
    description: '在第 2 章练一练里，把 80C51 CPU 的 6 块结构碎片放回运算器、控制器和其他寄存器',
    icon: '🧩',
    category: 'practice',
    criteria: { type: 'practice_clears:u2-cpu-structure', target: 1 },
    points: 10,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'memory_regions',
    title: '存储区分清了',
    description: '在第 2 章练一练里，把 80C51 片内四个存储区和片外数据存储器对上地址范围或访问方式',
    icon: '🗺️',
    category: 'practice',
    criteria: { type: 'practice_clears:u2-memory-regions', target: 1 },
    points: 10,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'external_bus',
    title: '总线对上了',
    description: '在第 2 章练一练里，把 80C51 扩展外部存储器时的 P0、P2、ALE、PSEN、EA 和 RD/WR 对上各自的作用',
    icon: '🔌',
    category: 'practice',
    criteria: { type: 'practice_clears:u2-external-bus', target: 1 },
    points: 10,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'instruction_teams',
    title: '指令大类对上了',
    description: '在第 4 章练一练里，把 80C51 的指令五大类对上各自的代表助记符和功能',
    icon: '📘',
    category: 'practice',
    criteria: { type: 'practice_clears:u4-instruction-teams', target: 1 },
    points: 10,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'serial_scon_bits',
    title: '串口控制位摸清了',
    description: '在第 6 章练一练里，把 SCON 各位与 PCON.7(SMOD) 对上各自的真实功能',
    icon: '📡',
    category: 'practice',
    criteria: { type: 'practice_clears:u6-serial-scon-bits', target: 1 },
    points: 10,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'serial_baud_th1',
    title: '波特率初值算准了',
    description: '在第 6 章练一练里，把 11.0592MHz 下五档标准波特率对上正确的 TH1 初值与 SMOD',
    icon: '🧮',
    category: 'practice',
    criteria: { type: 'practice_clears:u6-serial-baud-th1', target: 1 },
    points: 10,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'practice_streak_3',
    title: '连对三次',
    description: '同一道 80C51 练一练记下 3 次正确通关。两次至少隔 10 分钟，答错不计',
    icon: '🔥',
    category: 'practice',
    criteria: { type: 'practice_same_board_clears', target: 3 },
    points: POINTS_CONFIG.PRACTICE_MATCH_STREAK,
    rarity: 'rare',
    tier: 'silver',
  },
  {
    id: 'practice_daily',
    title: '今天练过了',
    description: '北京时间当天，任意一道 80C51 练一练第一次正确通关',
    icon: '☀️',
    category: 'practice',
    criteria: { type: 'practice_daily_participation', target: 1 },
    points: POINTS_CONFIG.PRACTICE_MATCH_DAILY,
    rarity: 'common',
    tier: 'bronze',
  },

  // === 趣味闯关（games: 5） ===
  {
    id: 'games_first_clear',
    title: '初试闯关',
    description: '通关任意 1 款趣味闯关实验室',
    icon: '🎮',
    category: 'games',
    criteria: { type: 'games_cleared', target: 1 },
    points: 30,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'games_three_cleared',
    title: '闯关能手',
    description: '累计通关 3 款不同的趣味闯关',
    icon: '🕹️',
    category: 'games',
    criteria: { type: 'games_cleared', target: 3 },
    points: 60,
    rarity: 'rare',
    tier: 'silver',
  },
  {
    id: 'games_all_cleared',
    title: '芯系列全通',
    description: '通关全部 7 款趣味闯关实验室',
    icon: '👑',
    category: 'games',
    criteria: { type: 'games_cleared', target: 7 },
    points: 150,
    rarity: 'epic',
    tier: 'gold',
  },
  {
    id: 'games_three_stars',
    title: '满星精兵',
    description: '在任意一款趣味闯关中获得 3 星评价',
    icon: '⭐',
    category: 'games',
    criteria: { type: 'games_three_star_count', target: 1 },
    points: 50,
    rarity: 'rare',
    tier: 'silver',
  },
  {
    id: 'games_stars_15',
    title: '星耀实验室',
    description: '在趣味闯关中累计获得 15 颗星',
    icon: '🌟',
    category: 'games',
    criteria: { type: 'games_total_stars', target: 15 },
    points: 120,
    rarity: 'legendary',
    tier: 'platinum',
  },

  // === 测评与作业（quiz: 6） ===
  {
    id: 'first_quiz_special',
    title: '首次测评',
    description: '完成第 1 次在线测评',
    icon: '📝',
    category: 'quiz',
    criteria: { type: 'quizzes_completed', target: 1 },
    points: 30,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'quizzes_completed_silver',
    title: '勤测善思',
    description: '累计完成 10 次在线测评',
    icon: '📊',
    category: 'quiz',
    criteria: { type: 'quizzes_completed', target: 10 },
    points: 80,
    rarity: 'rare',
    tier: 'silver',
  },
  {
    id: 'perfect_score',
    title: '满分答卷',
    description: '在在线测评中获得 1 次满分',
    icon: '💯',
    category: 'quiz',
    criteria: { type: 'perfect_quiz', target: 1 },
    points: 80,
    rarity: 'rare',
    tier: 'silver',
  },
  {
    id: 'perfect_score_3',
    title: '百发百中',
    description: '累计 3 次测评拿到满分',
    icon: '🎯',
    category: 'quiz',
    criteria: { type: 'perfect_quiz', target: 3 },
    points: 80,
    rarity: 'rare',
    tier: 'silver',
  },
  {
    id: 'comeback_kid',
    title: '知错能改',
    description: '同一份测评重测比首测提高 30 分以上',
    icon: '📈',
    category: 'quiz',
    criteria: { type: 'quiz_improvement', target: 30 },
    points: 50,
    rarity: 'rare',
    tier: 'bronze',
  },
  {
    id: 'quiz_variety_5',
    title: '博采众长',
    description: '完成 5 份不同的测评（章节/综合不限）',
    icon: '🧩',
    category: 'quiz',
    criteria: { type: 'quiz_variety', target: 5 },
    points: 40,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'resource_explorer_5',
    title: '博览群书',
    description: '打开学习过 5 件不同的讲解课件',
    icon: '📚',
    category: 'progress',
    criteria: { type: 'resources_opened', target: 5 },
    points: 30,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'resource_explorer_15',
    title: '手不释卷',
    description: '打开学习过 15 件不同的讲解课件',
    icon: '📖',
    category: 'progress',
    criteria: { type: 'resources_opened', target: 15 },
    points: 80,
    rarity: 'rare',
    tier: 'silver',
  },
  {
    id: 'experiment_time_30',
    title: '潜心实验',
    description: '仿真实验累计投入 30 分钟',
    icon: '🔬',
    category: 'experiment',
    criteria: { type: 'experiment_time', target: 1800 },
    points: 40,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'assignment_excellent',
    title: '精益求精',
    description: '任一作业经批改后总分达到 90 分以上',
    icon: '💎',
    category: 'quiz',
    criteria: { type: 'assignment_high_scores', target: 1 },
    points: 90,
    rarity: 'epic',
    tier: 'gold',
  },
  {
    id: 'quiz_average_silver',
    title: '成绩优异',
    description: '在线测评平均分达到 85 分',
    icon: '🏅',
    category: 'quiz',
    criteria: { type: 'quiz_average', target: 85 },
    points: 100,
    rarity: 'epic',
    tier: 'gold',
  },
  {
    id: 'assignment_first',
    title: '按时交作业',
    description: '提交第 1 次课程作业',
    icon: '✍️',
    category: 'quiz',
    criteria: { type: 'assignments_submitted', target: 1 },
    points: 30,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'assignment_five',
    title: '作业全勤',
    description: '累计提交 5 次课程作业',
    icon: '📑',
    category: 'quiz',
    criteria: { type: 'assignments_submitted', target: 5 },
    points: 100,
    rarity: 'rare',
    tier: 'silver',
  },

  // === 实验工坊（experiment: 3） ===
  {
    id: 'first_experiment_special',
    title: '实验入门',
    description: '完成第 1 个仿真实验',
    icon: '🔬',
    category: 'experiment',
    criteria: { type: 'experiments_completed', target: 1 },
    points: 40,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'experiments_completed_silver',
    title: '实验骨干',
    description: '累计完成 4 个仿真实验',
    icon: '🔧',
    category: 'experiment',
    criteria: { type: 'experiments_completed', target: 4 },
    points: 100,
    rarity: 'rare',
    tier: 'silver',
  },
  {
    id: 'experiments_completed_gold',
    title: '实验全通',
    description: '完成全部 8 个课程仿真实验',
    icon: '⚡',
    category: 'experiment',
    criteria: { type: 'experiments_completed', target: 8 },
    points: 200,
    rarity: 'epic',
    tier: 'gold',
  },

  // === 坚持与反馈（social: 6） ===
  {
    id: 'learning_streak_bronze',
    title: '三日打卡',
    description: '连续学习 3 天',
    icon: '🔥',
    category: 'social',
    criteria: { type: 'learning_streak', target: 3 },
    points: 30,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'daily_learner',
    title: '一周坚持',
    description: '连续学习 7 天',
    icon: '📅',
    category: 'social',
    criteria: { type: 'daily_streak', target: 7 },
    points: 60,
    rarity: 'rare',
    tier: 'silver',
  },
  {
    id: 'dedicated_student',
    title: '半月精进',
    description: '连续学习 14 天',
    icon: '🏆',
    category: 'social',
    criteria: { type: 'daily_streak', target: 14 },
    points: 120,
    rarity: 'epic',
    tier: 'gold',
  },
  {
    id: 'feedback_first',
    title: '首次反馈',
    description: '向课程站点提交第 1 条有效反馈',
    icon: '✉️',
    category: 'social',
    criteria: { type: 'valid_feedbacks', target: 1 },
    points: 40,
    rarity: 'common',
    tier: 'bronze',
  },
  {
    id: 'feedback_second',
    title: '二次反馈',
    description: '向课程站点提交第 2 条有效反馈',
    icon: '📨',
    category: 'social',
    criteria: { type: 'valid_feedbacks', target: 2 },
    points: 60,
    rarity: 'rare',
    tier: 'silver',
  },
  {
    id: 'feedback_third',
    title: '三次反馈',
    description: '向课程站点提交第 3 条有效反馈',
    icon: '🏅',
    category: 'social',
    criteria: { type: 'valid_feedbacks', target: 3 },
    points: 100,
    rarity: 'epic',
    tier: 'gold',
  },
];

export const ALL_ACHIEVEMENTS: Achievement[] = ACHIEVEMENTS_CATALOG;

// Backward-compatible alias: ACHIEVEMENTS_V2 now points to the unified list
export { ALL_ACHIEVEMENTS as ACHIEVEMENTS_V2 };

// 成就进度追踪
export interface AchievementProgress {
  achievementId: string;
  progress: number;
  unlocked: boolean;
  unlockedAt?: Date;
  notified?: boolean;
}

// 成就通知
export interface AchievementNotification {
  achievement: Achievement;
  message: string;
  confetti?: boolean;
}

/**
 * 检查成就解锁条件
 */
export function checkAchievementUnlock(
  achievement: Achievement,
  userStats: Record<string, number>
): { unlocked: boolean; progress: number } {
  const criteriaType = achievement.criteria.type as string;
  const criteriaTarget = achievement.criteria.target as number;
  const current = userStats[criteriaType] || 0;
  const progress = criteriaTarget > 0 ? Math.min(100, (current / criteriaTarget) * 100) : 0;
  const unlocked = criteriaTarget > 0 && current >= criteriaTarget;

  return { unlocked, progress };
}

/**
 * 检查隐藏成就是否应该显示
 * 隐藏成就只有在满足以下条件之一时才显示：
 * 1. 已经解锁
 * 2. 进度达到50%以上
 * 3. 用户已解锁同类别的其他高级成就
 */
export function shouldShowHiddenAchievement(
  achievement: Achievement,
  userProgress: AchievementProgress[],
  userStats: Record<string, number>
): boolean {
  if (!achievement.hidden) {
    return true; // 非隐藏成就总是显示
  }

  const progress = userProgress.find(p => p.achievementId === achievement.id);
  
  // 已解锁的隐藏成就总是显示
  if (progress?.unlocked) {
    return true;
  }

  // 检查进度是否达到50%
  const unlockInfo = checkAchievementUnlock(achievement, userStats);
  if (unlockInfo.progress >= 50) {
    return true;
  }

  // 检查是否已解锁同类别的高级成就
  const categoryAchievements = ACHIEVEMENTS_CATALOG.filter(
    a => a.category === achievement.category && !a.hidden
  );
  
  const unlockedInCategory = categoryAchievements.filter(a => {
    const p = userProgress.find(up => up.achievementId === a.id);
    return p?.unlocked && (a.rarity === 'epic' || a.rarity === 'legendary');
  });

  // 如果已解锁同类别的史诗或传说成就，则显示隐藏成就
  return unlockedInCategory.length > 0;
}

/**
 * 获取成就稀有度标签
 */
export function getRarityLabel(rarity: string): { label: string; color: string } {
  switch (rarity) {
    case 'common':
      return { label: '常见', color: 'text-gray-500' };
    case 'uncommon':
      return { label: '稀有', color: 'text-green-500' };
    case 'rare':
      return { label: '罕见', color: 'text-blue-500' };
    case 'epic':
      return { label: '史诗', color: 'text-purple-500' };
    case 'legendary':
      return { label: '传说', color: 'text-orange-500' };
    default:
      return { label: '未知', color: 'text-gray-400' };
  }
}

/**
 * 获取稀有度对应的样式
 */
export function getRarityStyles(rarity: string): {
  bgColor: string;
  borderColor: string;
  textColor: string;
  glowColor?: string;
} {
  switch (rarity) {
    case 'common':
      return {
        bgColor: 'bg-gray-100 dark:bg-gray-800/20',
        borderColor: 'border-gray-400',
        textColor: 'text-gray-700 dark:text-gray-400',
      };
    case 'rare':
      return {
        bgColor: 'bg-blue-100 dark:bg-blue-900/20',
        borderColor: 'border-blue-400',
        textColor: 'text-blue-700 dark:text-blue-400',
      };
    case 'epic':
      return {
        bgColor: 'bg-purple-100 dark:bg-purple-900/20',
        borderColor: 'border-purple-400',
        textColor: 'text-purple-700 dark:text-purple-400',
        glowColor: 'shadow-purple-400/50',
      };
    case 'legendary':
      return {
        bgColor: 'bg-yellow-100 dark:bg-yellow-900/20',
        borderColor: 'border-yellow-400',
        textColor: 'text-yellow-700 dark:text-yellow-400',
        glowColor: 'shadow-yellow-400/50',
      };
    default:
      return {
        bgColor: 'bg-gray-100',
        borderColor: 'border-gray-300',
        textColor: 'text-gray-600',
      };
  }
}

/**
 * 获取等级对应的样式 (向后兼容)
 * @deprecated 请使用 getRarityStyles 替代
 */
export function getTierStyles(tier: string): {
  bgColor: string;
  borderColor: string;
  textColor: string;
  glowColor?: string;
} {
  // 将 tier 映射到 rarity 以保持向后兼容
  const rarityMapping: Record<string, string> = {
    'bronze': 'common',
    'silver': 'rare',
    'gold': 'epic',
    'platinum': 'legendary'
  };
  
  const mappedRarity = rarityMapping[tier] || tier;
  return getRarityStyles(mappedRarity);
}

/**
 * 生成成就解锁消息
 */
export function generateUnlockMessage(achievement: Achievement): string {
  const messages: Record<string, string[]> = {
    common: ['不错的开始！', '继续努力！', '初见成效！'],
    uncommon: ['表现不错！', '继续加油！', '有所进步！'],
    rare: ['表现出色！', '令人印象深刻！', '越来越棒了！'],
    epic: ['太棒了！', '卓越成就！', '金光闪闪！'],
    legendary: ['传奇诞生！', '无与伦比！', '巅峰时刻！'],
  };
  
  // 隐藏成就有特殊的解锁消息
  if (achievement.hidden) {
    const hiddenMessages = [
      '🎉 发现隐藏成就！',
      '✨ 秘密解锁！',
      '🔓 隐藏宝藏发现！',
      '🌟 意外惊喜！',
      '🎊 神秘成就达成！'
    ];
    const message = hiddenMessages[Math.floor(Math.random() * hiddenMessages.length)];
    return message || '🔓 隐藏成就解锁！';
  }
  
  const rarity = achievement.rarity || 'common';
  const rarityMessages = messages[rarity] || messages.common;
  if (!rarityMessages || rarityMessages.length === 0) {
    return messages.common?.[0] || '恭喜获得成就！';
  }
  const message = rarityMessages[Math.floor(Math.random() * rarityMessages.length)];
  return message || '恭喜获得成就！';
}

// Re-export types from global for backward compatibility
export type { AchievementCategory, AchievementRarity } from '../types/global';

// Additional V2 specific types
export type ExtendedAchievementCategory = AchievementCategory;
export type ExtendedAchievementRarity = AchievementRarity;

// Rarity styles for UI
export const RARITY_STYLES = {
  common: {
    color: 'text-gray-600',
    bgColor: 'bg-gray-100',
    borderColor: 'border-gray-300',
    glowColor: 'shadow-gray-400/50',
  },
  uncommon: {
    color: 'text-green-600',
    bgColor: 'bg-green-100',
    borderColor: 'border-green-300',
    glowColor: 'shadow-green-400/50',
  },
  rare: {
    color: 'text-blue-600',
    bgColor: 'bg-blue-100',
    borderColor: 'border-blue-300',
    glowColor: 'shadow-blue-400/50',
  },
  epic: {
    color: 'text-purple-600',
    bgColor: 'bg-purple-100',
    borderColor: 'border-purple-300',
    glowColor: 'shadow-purple-400/50',
  },
  legendary: {
    color: 'text-yellow-600',
    bgColor: 'bg-yellow-100',
    borderColor: 'border-yellow-300',
    glowColor: 'shadow-yellow-400/50',
  },
};

// Get achievements by category
export function getAchievementsByCategory(category: string): Achievement[] {
  return ALL_ACHIEVEMENTS.filter(achievement => achievement.category === category);
}

interface UserProgressStats {
  [key: string]: number;
}

// Format achievement display
export function formatAchievementDisplay(achievement: Achievement, userProgress?: UserProgressStats) {
  // Handle hidden achievements
  if (achievement.hidden && !(achievement as any).dateUnlocked) {
    return {
      displayName: '???',
      displayDescription: '隐藏成就',
      progressPercentage: 0,
      progressText: '',
    };
  }
  
  const displayName = achievement.title;
  const displayDescription = achievement.description;
  
  let progressPercentage = 0;
  let progressText = '';
  
  if (userProgress && achievement.criteria) {
    const criteriaType = achievement.criteria.type as string;
    const criteriaTarget = achievement.criteria.target as number;
    const current = userProgress[criteriaType] || 0;
    progressPercentage = criteriaTarget > 0 ? Math.min((current / criteriaTarget) * 100, 100) : 0;
    progressText = `${current} / ${criteriaTarget}`;
  }
  
  return {
    displayName,
    displayDescription,
    progressPercentage,
    progressText,
  };
}

/**
 * 获取隐藏成就的显示信息
 * 对于未解锁且不应显示的隐藏成就，返回模糊的信息
 */
export function getHiddenAchievementDisplay(achievement: Achievement, shouldShow: boolean) {
  if (!achievement.hidden || shouldShow) {
    return {
      title: achievement.title,
      description: achievement.description,
      icon: achievement.icon,
      isHidden: false
    };
  }

  return {
    title: '???',
    description: '完成特定条件解锁',
    icon: '❓',
    isHidden: true
  };
}
