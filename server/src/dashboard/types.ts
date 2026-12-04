export type DashboardAccuracy = {
  correct: number;
  total: number;
  percentage: number | null;
};

export type DashboardDailyProgress = {
  date: string;
  answered: number;
  correct: number;
};

export type DashboardMetrics = {
  totalWords: number;
  dueWords: number;
  rememberedWords: number;
  lifetimeAccuracy: DashboardAccuracy;
  last7DaysAccuracy: DashboardAccuracy;
  studyStreakDays: number;
  dailyProgress: DashboardDailyProgress[];
};

export interface DashboardRepository {
  getMetrics(userId: string): Promise<DashboardMetrics>;
}
