import { compare } from 'bcrypt';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { DuplicateUsernameError } from '../src/auth/types.ts';
import type { AuthRepository, AuthSession, StoredUser } from '../src/auth/types.ts';
import type { WordRepository } from '../src/words/types.ts';
import { practiceStub } from './practiceStub.ts';
import { dashboardStub } from './dashboardStub.ts';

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
    throw new Error('Not implemented in auth tests.');
  },
  async restore() {
    throw new Error('Not implemented in auth tests.');
  },
  async update() {
    return null;
  },
  async softDelete() {
    return false;
  },
};

const sessionSecret = 'test-session-secret-with-more-than-32-characters';

class MemoryAuthRepository implements AuthRepository {
  private readonly users = new Map<string, StoredUser>();
  private readonly sessions = new Map<string, { userId: string; expiresAt: Date }>();

  async findUserByUsername(username: string): Promise<StoredUser | null> {
    return this.users.get(username) ?? null;
  }

  async createUser(username: string, passwordHash: string): Promise<StoredUser> {
    if (this.users.has(username)) {
      throw new DuplicateUsernameError();
    }

    const user = { id: `user-${this.users.size + 1}`, username, passwordHash };
    this.users.set(username, user);
    return user;
  }

  async createSession(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    this.sessions.set(tokenHash, { userId, expiresAt });
  }

  async findSession(tokenHash: string, now: Date): Promise<AuthSession | null> {
    const session = this.sessions.get(tokenHash);

    if (!session || session.expiresAt <= now) {
      this.sessions.delete(tokenHash);
      return null;
    }

    const user = [...this.users.values()].find((candidate) => candidate.id === session.userId);

    return user
      ? { user: { id: user.id, username: user.username }, expiresAt: session.expiresAt }
      : null;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    this.sessions.delete(tokenHash);
  }

  async getUser(username: string): Promise<StoredUser | null> {
    return this.users.get(username) ?? null;
  }
}

describe('authentication API', () => {
  let repository: MemoryAuthRepository;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    repository = new MemoryAuthRepository();
    app = createApp(repository, sessionSecret, emptyWordRepository, practiceStub, dashboardStub);
  });

  it('registers a user without returning or storing the raw password', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ username: 'Student_01', password: 'secure-password-123' });

    expect(response.status).toBe(201);
    expect(response.body.user).toEqual({ id: 'user-1', username: 'student_01' });
    expect(JSON.stringify(response.body)).not.toContain('secure-password-123');

    const storedUser = await repository.getUser('student_01');
    expect(storedUser).not.toBeNull();
    expect(storedUser?.passwordHash).not.toBe('secure-password-123');
    expect(await compare('secure-password-123', storedUser?.passwordHash ?? '')).toBe(true);

    const cookies = response.headers['set-cookie'];
    expect(cookies?.[0]).toContain('HttpOnly');
    expect(cookies?.[0]).toContain('SameSite=Lax');
  });

  it('rejects missing and invalid registration fields', async () => {
    const missing = await request(app).post('/api/auth/register').send({});
    const shortPassword = await request(app)
      .post('/api/auth/register')
      .send({ username: 'learner', password: 'short' });

    expect(missing.status).toBe(400);
    expect(shortPassword.status).toBe(400);
  });

  it('rejects duplicate usernames', async () => {
    const payload = { username: 'learner', password: 'secure-password-123' };
    await request(app).post('/api/auth/register').send(payload);

    const duplicate = await request(app).post('/api/auth/register').send(payload);

    expect(duplicate.status).toBe(409);
  });

  it('authenticates valid credentials and rejects invalid credentials', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ username: 'learner', password: 'secure-password-123' });

    const invalid = await request(app)
      .post('/api/auth/login')
      .send({ username: 'learner', password: 'wrong-password-123' });
    const valid = await request(app)
      .post('/api/auth/login')
      .send({ username: 'LEARNER', password: 'secure-password-123' });

    expect(invalid.status).toBe(401);
    expect(valid.status).toBe(200);
    expect(valid.body.user.username).toBe('learner');
    expect(valid.headers['set-cookie']?.[0]).toContain('HttpOnly');
  });

  it('protects application APIs and allows access with a valid session', async () => {
    const unauthenticated = await request(app).get('/api/dashboard');
    const unauthenticatedWords = await request(app).get('/api/words');
    const unauthenticatedPractice = await request(app).get('/api/practice');
    const login = await request(app)
      .post('/api/auth/register')
      .send({ username: 'learner', password: 'secure-password-123' });
    const cookie = login.headers['set-cookie']?.[0]?.split(';')[0];

    expect(unauthenticated.status).toBe(401);
    expect(unauthenticatedWords.status).toBe(401);
    expect(unauthenticatedPractice.status).toBe(401);
    expect(cookie).toBeDefined();
    const authenticated = await request(app)
      .get('/api/dashboard')
      .set('Cookie', cookie ?? '');
    expect(authenticated.status).toBe(200);
  });

  it('logs out and invalidates the session cookie', async () => {
    const login = await request(app)
      .post('/api/auth/register')
      .send({ username: 'learner', password: 'secure-password-123' });
    const cookie = login.headers['set-cookie']?.[0]?.split(';')[0] ?? '';

    const logout = await request(app).post('/api/auth/logout').set('Cookie', cookie);
    const afterLogout = await request(app).get('/api/dashboard').set('Cookie', cookie);

    expect(logout.status).toBe(204);
    expect(logout.headers['set-cookie']?.[0]).toContain('Max-Age=0');
    expect(afterLogout.status).toBe(401);
  });

  it('rejects state-changing requests from an untrusted origin', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .set('Origin', 'https://untrusted.example')
      .send({ username: 'learner', password: 'secure-password-123' });

    expect(response.status).toBe(403);
  });

  it('serves the public health check', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });
});
