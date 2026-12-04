import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { DuplicateUsernameError } from '../src/auth/types.ts';
import type { AuthRepository, AuthSession, StoredUser } from '../src/auth/types.ts';
import { DuplicateWordError } from '../src/words/types.ts';
import type { WordInput, WordRecord, WordRepository } from '../src/words/types.ts';
import { practiceStub } from './practiceStub.ts';
import { dashboardStub } from './dashboardStub.ts';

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

    const user = { id: crypto.randomUUID(), username, passwordHash };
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
}

class MemoryWordRepository implements WordRepository {
  private readonly words = new Map<string, WordRecord>();

  async list(userId: string, search: string, dueOnly: boolean) {
    const normalizedSearch = search.toLocaleLowerCase();
    const items = [...this.words.values()]
      .filter((word) => word.userId === userId && word.deletedAt === null)
      .filter((word) => !dueOnly || word.dueAt <= new Date())
      .filter(
        (word) =>
          !normalizedSearch ||
          [word.hanzi, word.pinyin, word.meaningVi].some((value) =>
            value.toLocaleLowerCase().includes(normalizedSearch),
          ),
      )
      .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());

    const dueTotal = [...this.words.values()].filter(
      (word) => word.userId === userId && word.deletedAt === null && word.dueAt <= new Date(),
    ).length;

    return { items, total: items.length, dueTotal };
  }

  async findActiveById(userId: string, id: string) {
    const word = this.words.get(id);
    return word?.userId === userId && word.deletedAt === null ? word : null;
  }

  async findByIdentity(userId: string, hanzi: string, pinyin: string) {
    return (
      [...this.words.values()].find(
        (word) => word.userId === userId && word.hanzi === hanzi && word.pinyin === pinyin,
      ) ?? null
    );
  }

  async create(userId: string, input: WordInput): Promise<WordRecord> {
    const existing = await this.findByIdentity(userId, input.hanzi, input.pinyin);
    if (existing) {
      if (existing.deletedAt === null) {
        throw new DuplicateWordError();
      }

      return this.restore(userId, existing.id, input);
    }

    const now = new Date();
    const word: WordRecord = {
      ...input,
      id: crypto.randomUUID(),
      userId,
      level: 0,
      dueAt: now,
      lastReviewedAt: null,
      lastCorrect: null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    this.words.set(word.id, word);
    return word;
  }

  async restore(userId: string, id: string, input: WordInput): Promise<WordRecord> {
    const existing = this.words.get(id);
    if (!existing || existing.userId !== userId) {
      throw new Error('Word not found.');
    }

    const now = new Date();
    const word: WordRecord = {
      ...existing,
      ...input,
      deletedAt: null,
      level: 0,
      dueAt: now,
      lastReviewedAt: null,
      lastCorrect: null,
      updatedAt: now,
    };
    this.words.set(id, word);
    return word;
  }

  async update(userId: string, id: string, input: WordInput): Promise<WordRecord | null> {
    const existing = await this.findActiveById(userId, id);
    if (!existing) {
      return null;
    }

    const duplicate = await this.findByIdentity(userId, input.hanzi, input.pinyin);
    if (duplicate && duplicate.id !== id) {
      throw new DuplicateWordError();
    }

    const updated = { ...existing, ...input, updatedAt: new Date() };
    this.words.set(id, updated);
    return updated;
  }

  async softDelete(userId: string, id: string, deletedAt: Date): Promise<boolean> {
    const existing = await this.findActiveById(userId, id);
    if (!existing) {
      return false;
    }

    this.words.set(id, { ...existing, deletedAt, updatedAt: deletedAt });
    return true;
  }
}

const validWord = {
  hanzi: '学习',
  pinyin: 'xuéxí',
  meaningVi: 'học tập; nghiên cứu',
};

async function createAuthenticatedApp() {
  const authRepository = new MemoryAuthRepository();
  const wordRepository = new MemoryWordRepository();
  const app = createApp(authRepository, sessionSecret, wordRepository, practiceStub, dashboardStub);

  async function register(username: string) {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ username, password: 'secure-password-123' });
    expect(response.status).toBe(201);
    const cookie = response.headers['set-cookie']?.[0]?.split(';')[0];
    expect(cookie).toBeDefined();
    return cookie ?? '';
  }

  return { app, register };
}

describe('word dictionary API', () => {
  let app: ReturnType<typeof createApp>;
  let register: (username: string) => Promise<string>;
  let cookie: string;

  beforeEach(async () => {
    ({ app, register } = await createAuthenticatedApp());
    cookie = await register('learner');
  });

  it('creates words with required fields, trimmed values, and review defaults', async () => {
    const response = await request(app)
      .post('/api/words')
      .set('Cookie', cookie)
      .send({
        ...validWord,
        hanzi: ' 学习 ',
        pinyin: ' xuéxí ',
        meaningVi: ' học tập; nghiên cứu ',
        partOfSpeech: ' ',
        example: '',
        note: ' ',
      });

    expect(response.status).toBe(201);
    expect(response.body.item).toMatchObject({
      hanzi: '学习',
      pinyin: 'xuéxí',
      meaningVi: 'học tập; nghiên cứu',
      partOfSpeech: null,
      example: null,
      note: null,
      level: 0,
      lastReviewedAt: null,
      lastCorrect: null,
    });
    expect(new Date(response.body.item.dueAt).getTime()).toBeLessThanOrEqual(Date.now());
  });

  it('accepts null values for optional fields sent by the client', async () => {
    const response = await request(app)
      .post('/api/words')
      .set('Cookie', cookie)
      .send({
        ...validWord,
        partOfSpeech: null,
        example: null,
        note: null,
      });

    expect(response.status).toBe(201);
    expect(response.body.item).toMatchObject({
      partOfSpeech: null,
      example: null,
      note: null,
    });
  });

  it('validates required fields and maximum lengths', async () => {
    const missing = await request(app).post('/api/words').set('Cookie', cookie).send({});
    const oversized = await request(app)
      .post('/api/words')
      .set('Cookie', cookie)
      .send({ ...validWord, hanzi: '学'.repeat(101) });

    expect(missing.status).toBe(400);
    expect(oversized.status).toBe(400);
  });

  it('prevents duplicate active pairs but allows shared hanzi or pinyin alone', async () => {
    const first = await request(app).post('/api/words').set('Cookie', cookie).send(validWord);
    const duplicate = await request(app).post('/api/words').set('Cookie', cookie).send(validWord);
    const sameHanziDifferentPinyin = await request(app)
      .post('/api/words')
      .set('Cookie', cookie)
      .send({ ...validWord, pinyin: 'xue2xi2' });
    const samePinyinDifferentHanzi = await request(app)
      .post('/api/words')
      .set('Cookie', cookie)
      .send({ ...validWord, hanzi: '學習' });

    expect(first.status).toBe(201);
    expect(duplicate.status).toBe(409);
    expect(sameHanziDifferentPinyin.status).toBe(201);
    expect(samePinyinDifferentHanzi.status).toBe(201);
  });

  it('restores a soft-deleted word when that same word is added again', async () => {
    const created = await request(app).post('/api/words').set('Cookie', cookie).send(validWord);
    const wordId = created.body.item.id as string;
    await request(app).delete(`/api/words/${wordId}`).set('Cookie', cookie);

    const restored = await request(app)
      .post('/api/words')
      .set('Cookie', cookie)
      .send({ ...validWord, meaningVi: 'học lại' });
    const list = await request(app).get('/api/words').set('Cookie', cookie);

    expect(restored.status).toBe(201);
    expect(restored.body.item.id).toBe(wordId);
    expect(restored.body.item.meaningVi).toBe('học lại');
    expect(restored.body.item.level).toBe(0);
    expect(list.body.total).toBe(1);
  });

  it('searches by hanzi, pinyin, and Vietnamese meaning and excludes deleted words', async () => {
    await request(app).post('/api/words').set('Cookie', cookie).send(validWord);

    const byHanzi = await request(app).get('/api/words?search=%E5%AD%A6').set('Cookie', cookie);
    const byPinyin = await request(app).get('/api/words?search=xu%C3%A9').set('Cookie', cookie);
    const byMeaning = await request(app)
      .get('/api/words?search=nghi%C3%AAn%20c%E1%BB%A9u')
      .set('Cookie', cookie);
    const dueWords = await request(app).get('/api/words?due=true').set('Cookie', cookie);
    const noMatches = await request(app).get('/api/words?search=khong-co').set('Cookie', cookie);
    const invalidQuery = await request(app)
      .get(`/api/words?search=${'x'.repeat(101)}`)
      .set('Cookie', cookie);
    const invalidDueFilter = await request(app).get('/api/words?due=yes').set('Cookie', cookie);

    expect(byHanzi.body.total).toBe(1);
    expect(byPinyin.body.total).toBe(1);
    expect(byMeaning.body.total).toBe(1);
    expect(dueWords.body.total).toBe(1);
    expect(byPinyin.body.dueTotal).toBe(1);
    expect(noMatches.body).toMatchObject({ items: [], total: 0, dueTotal: 1 });
    expect(invalidQuery.status).toBe(400);
    expect(invalidDueFilter.status).toBe(400);

    const wordId = byHanzi.body.items[0].id as string;
    const deleted = await request(app).delete(`/api/words/${wordId}`).set('Cookie', cookie);
    const afterDelete = await request(app).get('/api/words?search=xuéxí').set('Cookie', cookie);

    expect(deleted.status).toBe(204);
    expect(afterDelete.body).toEqual({ items: [], total: 0, dueTotal: 0 });
  });

  it('updates words, rejects duplicates, and hides soft-deleted records', async () => {
    const first = await request(app).post('/api/words').set('Cookie', cookie).send(validWord);
    await request(app)
      .post('/api/words')
      .set('Cookie', cookie)
      .send({ ...validWord, hanzi: '学习者', pinyin: 'xuéxízhě' });
    const firstId = first.body.item.id as string;

    const updated = await request(app)
      .put(`/api/words/${firstId}`)
      .set('Cookie', cookie)
      .send({ ...validWord, meaningVi: 'việc học' });
    const duplicateUpdate = await request(app)
      .put(`/api/words/${firstId}`)
      .set('Cookie', cookie)
      .send({ ...validWord, hanzi: '学习者', pinyin: 'xuéxízhě' });
    const deleted = await request(app).delete(`/api/words/${firstId}`).set('Cookie', cookie);
    const updateDeleted = await request(app)
      .put(`/api/words/${firstId}`)
      .set('Cookie', cookie)
      .send(validWord);
    const deleteAgain = await request(app).delete(`/api/words/${firstId}`).set('Cookie', cookie);

    expect(updated.status).toBe(200);
    expect(updated.body.item.meaningVi).toBe('việc học');
    expect(duplicateUpdate.status).toBe(409);
    expect(deleted.status).toBe(204);
    expect(updateDeleted.status).toBe(404);
    expect(deleteAgain.status).toBe(404);
  });

  it('scopes list, update, and delete operations to the authenticated user', async () => {
    const created = await request(app).post('/api/words').set('Cookie', cookie).send(validWord);
    const ownerWordId = created.body.item.id as string;
    const otherCookie = await register('other_user');

    const otherList = await request(app).get('/api/words').set('Cookie', otherCookie);
    const otherUpdate = await request(app)
      .put(`/api/words/${ownerWordId}`)
      .set('Cookie', otherCookie)
      .send({ ...validWord, meaningVi: 'đã bị sửa' });
    const otherDelete = await request(app)
      .delete(`/api/words/${ownerWordId}`)
      .set('Cookie', otherCookie);
    const ownerList = await request(app).get('/api/words').set('Cookie', cookie);

    expect(otherList.body).toEqual({ items: [], total: 0, dueTotal: 0 });
    expect(otherUpdate.status).toBe(404);
    expect(otherDelete.status).toBe(404);
    expect(ownerList.body.items[0].meaningVi).toBe(validWord.meaningVi);
  });

  it('requires authentication and validates word ids', async () => {
    const unauthenticated = await request(app).get('/api/words');
    const invalidId = await request(app).delete('/api/words/not-a-uuid').set('Cookie', cookie);

    expect(unauthenticated.status).toBe(401);
    expect(invalidId.status).toBe(400);
  });
});
