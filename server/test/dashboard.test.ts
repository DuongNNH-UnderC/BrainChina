import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { DuplicateUsernameError } from '../src/auth/types.ts';
import type { AuthRepository, AuthSession, StoredUser } from '../src/auth/types.ts';
import type { DashboardMetrics, DashboardRepository } from '../src/dashboard/types.ts';
import type { WordRepository } from '../src/words/types.ts';
import { practiceStub } from './practiceStub.ts';

const sessionSecret = 'test-session-secret-with-more-than-32-characters';

class MemoryAuthRepository implements AuthRepository {
  private readonly users = new Map<string, StoredUser>();
  private readonly sessions = new Map<string, { userId: string; expiresAt: Date }>();

  async findUserByUsername(username: string) {
    return this.users.get(username) ?? null;
  }

  async createUser(username: string, passwordHash: string) {
    if (this.users.has(username)) {
      throw new DuplicateUsernameError();
    }

    const user = { id: `user-${username}`, username, passwordHash };
    this.users.set(username, user);
    return user;
  }

  async createSession(userId: string, tokenHash: string, expiresAt: Date) {
    this.sessions.set(tokenHash, { userId, expiresAt });
  }

  async findSession(tokenHash: string, now: Date): Promise<AuthSession | null> {
    const session = this.sessions.get(tokenHash);
    if (!session || session.expiresAt <= now) {
      return null;
    }

    const user = [...this.users.values()].find((candidate) => candidate.id === session.userId);
    return user
      ? { user: { id: user.id, username: user.username }, expiresAt: session.expiresAt }
      : null;
  }

  async deleteSession(tokenHash: string) {
    this.sessions.delete(tokenHash);
  }
}

const emptyWordRepository: WordRepository = {
  async list() {
    return { items: [], total: 0, dueTotal: 0 };
  },
  async findActiveById() {
    return null;
  },
  async findByIdentity() {
    return null;
  },
  async create() {
    throw new Error('Not used in dashboard tests.');
  },
  async restore() {
    throw new Error('Not used in dashboard tests.');
  },
  async update() {
    return null;
  },
  async softDelete() {
    return false;
  },
};

function metrics(totalWords: number): DashboardMetrics {
  return {
    totalWords,
    dueWords: 0,
    rememberedWords: 0,
    lifetimeAccuracy: { correct: 0, total: 0, percentage: null },
    last7DaysAccuracy: { correct: 0, total: 0, percentage: null },
    studyStreakDays: 0,
    dailyProgress: [],
  };
}

describe('dashboard API', () => {
  it('requires authentication and scopes metrics to the signed-in user', async () => {
    const authRepository = new MemoryAuthRepository();
    const dashboardRepository: DashboardRepository = {
      getMetrics: vi.fn(async (userId) => metrics(userId === 'user-owner' ? 8 : 2)),
    };
    const app = createApp(
      authRepository,
      sessionSecret,
      emptyWordRepository,
      practiceStub,
      dashboardRepository,
    );
    const unauthorized = await request(app).get('/api/dashboard');
    const owner = await request(app)
      .post('/api/auth/register')
      .send({ username: 'owner', password: 'secure-password-123' });
    const other = await request(app)
      .post('/api/auth/register')
      .send({ username: 'other', password: 'secure-password-123' });
    const ownerCookie = owner.headers['set-cookie']?.[0]?.split(';')[0] ?? '';
    const otherCookie = other.headers['set-cookie']?.[0]?.split(';')[0] ?? '';
    const ownerMetrics = await request(app)
      .get('/api/dashboard?userId=user-other')
      .set('Cookie', ownerCookie);
    const otherMetrics = await request(app).get('/api/dashboard').set('Cookie', otherCookie);

    expect(unauthorized.status).toBe(401);
    expect(ownerMetrics.status).toBe(200);
    expect(ownerMetrics.body.totalWords).toBe(8);
    expect(otherMetrics.status).toBe(200);
    expect(otherMetrics.body.totalWords).toBe(2);
    expect(dashboardRepository.getMetrics).toHaveBeenNthCalledWith(1, 'user-owner');
    expect(dashboardRepository.getMetrics).toHaveBeenNthCalledWith(2, 'user-other');
  });
});
