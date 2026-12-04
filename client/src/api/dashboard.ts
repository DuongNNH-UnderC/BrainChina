import { ApiError } from './auth.ts';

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function parseAccuracy(value: unknown): DashboardAccuracy | null {
  if (
    !isRecord(value) ||
    !isCount(value.correct) ||
    !isCount(value.total) ||
    value.correct > value.total ||
    !(
      value.percentage === null ||
      (typeof value.percentage === 'number' &&
        Number.isFinite(value.percentage) &&
        value.percentage >= 0 &&
        value.percentage <= 100)
    ) ||
    (value.total === 0) !== (value.percentage === null)
  ) {
    return null;
  }

  return {
    correct: value.correct,
    total: value.total,
    percentage: value.percentage,
  };
}

function isDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsedDate = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === value;
}

export function parseDashboardMetrics(value: unknown): DashboardMetrics | null {
  if (
    !isRecord(value) ||
    !isCount(value.totalWords) ||
    !isCount(value.dueWords) ||
    !isCount(value.rememberedWords) ||
    value.dueWords > value.totalWords ||
    value.rememberedWords > value.totalWords ||
    !isCount(value.studyStreakDays) ||
    !Array.isArray(value.dailyProgress)
  ) {
    return null;
  }

  const lifetimeAccuracy = parseAccuracy(value.lifetimeAccuracy);
  const last7DaysAccuracy = parseAccuracy(value.last7DaysAccuracy);
  if (!lifetimeAccuracy || !last7DaysAccuracy || value.dailyProgress.length !== 30) {
    return null;
  }

  const dailyProgress = value.dailyProgress.map((entry): DashboardDailyProgress | null => {
    if (
      !isRecord(entry) ||
      !isDateKey(entry.date) ||
      !isCount(entry.answered) ||
      !isCount(entry.correct) ||
      entry.correct > entry.answered
    ) {
      return null;
    }

    return { date: entry.date, answered: entry.answered, correct: entry.correct };
  });
  if (dailyProgress.some((entry) => entry === null)) {
    return null;
  }

  return {
    totalWords: value.totalWords,
    dueWords: value.dueWords,
    rememberedWords: value.rememberedWords,
    lifetimeAccuracy,
    last7DaysAccuracy,
    studyStreakDays: value.studyStreakDays,
    dailyProgress: dailyProgress.filter((entry): entry is DashboardDailyProgress => entry !== null),
  };
}

export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  const response = await fetch('/api/dashboard', { credentials: 'include' });
  const body: unknown = await response.json();

  if (!response.ok) {
    const message =
      isRecord(body) && typeof body.message === 'string'
        ? body.message
        : 'Không thể tải dữ liệu tổng quan.';
    throw new ApiError(message, response.status);
  }

  const metrics = parseDashboardMetrics(body);
  if (!metrics) {
    throw new Error('Dữ liệu tổng quan nhận được không hợp lệ.');
  }

  return metrics;
}
