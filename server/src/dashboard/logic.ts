import type { DashboardAccuracy, DashboardDailyProgress, DashboardMetrics } from './types.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const CHART_DAY_COUNT = 30;
const RECENT_WINDOW_MS = 7 * DAY_MS;

export type DashboardAnswer = {
  isCorrect: boolean;
  answeredAt: Date;
};

export type DashboardMetricsInput = {
  timezone: string;
  totalWords: number;
  dueWords: number;
  rememberedWords: number;
  answers: DashboardAnswer[];
};

function createDateKeyFormatter(timezone: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat('en', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

function dateKeyInTimezone(date: Date, formatter: Intl.DateTimeFormat): string {
  const parts = formatter.formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;

  if (!year || !month || !day) {
    throw new Error('Could not format a study date for the account timezone.');
  }

  return `${year}-${month}-${day}`;
}

function addDays(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day! + days));
  const yearText = String(date.getUTCFullYear()).padStart(4, '0');
  const monthText = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dayText = String(date.getUTCDate()).padStart(2, '0');

  return `${yearText}-${monthText}-${dayText}`;
}

function createAccuracy(correct: number, total: number): DashboardAccuracy {
  return {
    correct,
    total,
    percentage: total === 0 ? null : Math.round((correct / total) * 1000) / 10,
  };
}

function countCorrect(answers: DashboardAnswer[]): number {
  return answers.reduce((count, answer) => count + Number(answer.isCorrect), 0);
}

function createStudyStreak(practicedDays: Set<string>, today: string): number {
  let currentDay: string | null = practicedDays.has(today)
    ? today
    : practicedDays.has(addDays(today, -1))
      ? addDays(today, -1)
      : null;
  let streak = 0;

  while (currentDay && practicedDays.has(currentDay)) {
    streak += 1;
    currentDay = addDays(currentDay, -1);
  }

  return streak;
}

function createDailyProgress(
  answers: DashboardAnswer[],
  formatter: Intl.DateTimeFormat,
  today: string,
): DashboardDailyProgress[] {
  const startDay = addDays(today, -(CHART_DAY_COUNT - 1));
  const progressByDate = new Map<string, DashboardDailyProgress>();

  for (let offset = 0; offset < CHART_DAY_COUNT; offset += 1) {
    const date = addDays(startDay, offset);
    progressByDate.set(date, { date, answered: 0, correct: 0 });
  }

  for (const answer of answers) {
    const date = dateKeyInTimezone(answer.answeredAt, formatter);
    const day = progressByDate.get(date);
    if (day) {
      day.answered += 1;
      if (answer.isCorrect) {
        day.correct += 1;
      }
    }
  }

  return [...progressByDate.values()];
}

export function buildDashboardMetrics(input: DashboardMetricsInput, now: Date): DashboardMetrics {
  const formatter = createDateKeyFormatter(input.timezone);
  const currentTime = now.getTime();
  const validAnswers = input.answers.filter((answer) => answer.answeredAt.getTime() <= currentTime);
  const recentAnswers = validAnswers.filter(
    (answer) => currentTime - answer.answeredAt.getTime() <= RECENT_WINDOW_MS,
  );
  const practicedDays = new Set(
    validAnswers.map((answer) => dateKeyInTimezone(answer.answeredAt, formatter)),
  );
  const today = dateKeyInTimezone(now, formatter);

  return {
    totalWords: input.totalWords,
    dueWords: input.dueWords,
    rememberedWords: input.rememberedWords,
    lifetimeAccuracy: createAccuracy(countCorrect(validAnswers), validAnswers.length),
    last7DaysAccuracy: createAccuracy(countCorrect(recentAnswers), recentAnswers.length),
    studyStreakDays: createStudyStreak(practicedDays, today),
    dailyProgress: createDailyProgress(validAnswers, formatter, today),
  };
}
