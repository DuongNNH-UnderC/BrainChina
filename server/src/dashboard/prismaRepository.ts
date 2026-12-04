import { prisma } from '../lib/prisma.ts';
import { buildDashboardMetrics } from './logic.ts';
import type { DashboardRepository } from './types.ts';

export const prismaDashboardRepository: DashboardRepository = {
  async getMetrics(userId) {
    const now = new Date();
    const activeWords = { userId, deletedAt: null };
    const [user, totalWords, dueWords, rememberedWords, answers] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { timezone: true },
      }),
      prisma.word.count({ where: activeWords }),
      prisma.word.count({ where: { ...activeWords, dueAt: { lte: now } } }),
      prisma.word.count({
        where: { ...activeWords, level: { gte: 4 }, lastCorrect: true },
      }),
      prisma.practiceAnswer.findMany({
        where: { userId },
        select: { isCorrect: true, answeredAt: true },
      }),
    ]);

    if (!user) {
      throw new Error('Cannot load dashboard metrics for a missing user.');
    }

    return buildDashboardMetrics(
      {
        timezone: user.timezone,
        totalWords,
        dueWords,
        rememberedWords,
        answers,
      },
      now,
    );
  },
};
