import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDashboardMetrics } from './dashboard.ts';

function makeMetrics() {
  return {
    totalWords: 12,
    dueWords: 3,
    rememberedWords: 2,
    lifetimeAccuracy: { correct: 7, total: 10, percentage: 70 },
    last7DaysAccuracy: { correct: 2, total: 4, percentage: 50 },
    studyStreakDays: 2,
    dailyProgress: Array.from({ length: 30 }, (_, index) => ({
      date: new Date(Date.UTC(2026, 10, 6 + index)).toISOString().slice(0, 10),
      answered: 0,
      correct: 0,
    })),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('dashboard API', () => {
  it('loads authenticated metrics and validates the response', async () => {
    const metrics = makeMetrics();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => metrics,
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(getDashboardMetrics()).resolves.toEqual(metrics);
    expect(fetchMock).toHaveBeenCalledWith('/api/dashboard', { credentials: 'include' });
  });

  it('rejects malformed or incomplete metrics instead of showing success-shaped data', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ...makeMetrics(), dailyProgress: [] }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(getDashboardMetrics()).rejects.toThrow(
      'Dữ liệu tổng quan nhận được không hợp lệ.',
    );
  });

  it('surfaces server errors', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({ message: 'Tạm thời không khả dụng.' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(getDashboardMetrics()).rejects.toMatchObject({
      message: 'Tạm thời không khả dụng.',
      status: 503,
    });
  });
});
