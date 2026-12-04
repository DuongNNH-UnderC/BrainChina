import { describe, expect, it } from 'vitest';
import { buildDashboardMetrics } from '../src/dashboard/logic.ts';
import type { DashboardAnswer } from '../src/dashboard/logic.ts';

const now = new Date('2026-12-05T05:00:00.000Z');

function answer(answeredAt: string, isCorrect: boolean): DashboardAnswer {
  return { answeredAt: new Date(answeredAt), isCorrect };
}

describe('dashboard metrics', () => {
  it('returns zero counts, null accuracy, and all 30 chart days when there is no history', () => {
    const metrics = buildDashboardMetrics(
      {
        timezone: 'Asia/Ho_Chi_Minh',
        totalWords: 0,
        dueWords: 0,
        rememberedWords: 0,
        answers: [],
      },
      now,
    );

    expect(metrics.lifetimeAccuracy).toEqual({ correct: 0, total: 0, percentage: null });
    expect(metrics.last7DaysAccuracy).toEqual({ correct: 0, total: 0, percentage: null });
    expect(metrics.studyStreakDays).toBe(0);
    expect(metrics.dailyProgress).toHaveLength(30);
    expect(metrics.dailyProgress[0]).toEqual({
      date: '2026-11-06',
      answered: 0,
      correct: 0,
    });
    expect(metrics.dailyProgress[29]).toEqual({
      date: '2026-12-05',
      answered: 0,
      correct: 0,
    });
  });

  it('calculates accuracy, local-day progress, remembered counts, and a continuous streak', () => {
    const metrics = buildDashboardMetrics(
      {
        timezone: 'Asia/Ho_Chi_Minh',
        totalWords: 12,
        dueWords: 3,
        rememberedWords: 2,
        answers: [
          answer('2026-12-05T01:00:00.000Z', true),
          answer('2026-12-04T16:30:00.000Z', false),
          answer('2026-12-04T12:00:00.000Z', true),
          answer('2026-11-28T17:00:00.000Z', false),
          answer('2026-11-01T12:00:00.000Z', true),
        ],
      },
      now,
    );

    expect(metrics).toMatchObject({
      totalWords: 12,
      dueWords: 3,
      rememberedWords: 2,
      lifetimeAccuracy: { correct: 3, total: 5, percentage: 60 },
      last7DaysAccuracy: { correct: 2, total: 4, percentage: 50 },
      studyStreakDays: 2,
    });
    expect(metrics.dailyProgress[28]).toEqual({
      date: '2026-12-04',
      answered: 2,
      correct: 1,
    });
    expect(metrics.dailyProgress[29]).toEqual({
      date: '2026-12-05',
      answered: 1,
      correct: 1,
    });
  });

  it('keeps the streak when only yesterday was studied, but stops at a missing day', () => {
    const yesterdayMetrics = buildDashboardMetrics(
      {
        timezone: 'Asia/Ho_Chi_Minh',
        totalWords: 0,
        dueWords: 0,
        rememberedWords: 0,
        answers: [
          answer('2026-12-04T16:30:00.000Z', true),
          answer('2026-12-03T16:30:00.000Z', true),
        ],
      },
      now,
    );
    const gapMetrics = buildDashboardMetrics(
      {
        timezone: 'Asia/Ho_Chi_Minh',
        totalWords: 0,
        dueWords: 0,
        rememberedWords: 0,
        answers: [
          answer('2026-12-05T01:00:00.000Z', true),
          answer('2026-12-03T16:30:00.000Z', true),
        ],
      },
      now,
    );

    expect(yesterdayMetrics.studyStreakDays).toBe(2);
    expect(gapMetrics.studyStreakDays).toBe(1);
  });

  it('uses the account timezone when the local date differs from UTC', () => {
    const afterLocalMidnight = new Date('2026-12-05T17:30:00.000Z');
    const metrics = buildDashboardMetrics(
      {
        timezone: 'Asia/Ho_Chi_Minh',
        totalWords: 0,
        dueWords: 0,
        rememberedWords: 0,
        answers: [answer('2026-12-05T16:30:00.000Z', true)],
      },
      afterLocalMidnight,
    );

    expect(metrics.studyStreakDays).toBe(1);
    expect(metrics.dailyProgress.at(-1)).toMatchObject({
      date: '2026-12-06',
      answered: 0,
      correct: 0,
    });
    expect(metrics.dailyProgress.at(-2)).toMatchObject({
      date: '2026-12-05',
      answered: 1,
      correct: 1,
    });
  });

  it('includes answers at the seven-day boundary but excludes older answers', () => {
    const metrics = buildDashboardMetrics(
      {
        timezone: 'Asia/Ho_Chi_Minh',
        totalWords: 0,
        dueWords: 0,
        rememberedWords: 0,
        answers: [
          answer(new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString(), true),
          answer(new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000 - 1).toISOString(), false),
        ],
      },
      now,
    );

    expect(metrics.lifetimeAccuracy).toEqual({ correct: 1, total: 2, percentage: 50 });
    expect(metrics.last7DaysAccuracy).toEqual({ correct: 1, total: 1, percentage: 100 });
  });
});
