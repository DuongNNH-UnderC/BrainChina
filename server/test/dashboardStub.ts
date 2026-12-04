import type { DashboardRepository } from '../src/dashboard/types.ts';

export const dashboardStub: DashboardRepository = {
  async getMetrics() {
    return {
      totalWords: 0,
      dueWords: 0,
      rememberedWords: 0,
      lifetimeAccuracy: { correct: 0, total: 0, percentage: null },
      last7DaysAccuracy: { correct: 0, total: 0, percentage: null },
      studyStreakDays: 0,
      dailyProgress: [],
    };
  },
};
