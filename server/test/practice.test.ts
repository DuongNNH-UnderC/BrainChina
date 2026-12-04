import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { DuplicateUsernameError } from '../src/auth/types.ts';
import type { AuthRepository, AuthSession, StoredUser } from '../src/auth/types.ts';
import type {
  PracticeAnswerFeedback,
  PracticeAnswerInput,
  PracticeConfig,
  PracticeRepository,
  PracticeSessionData,
} from '../src/practice/types.ts';
import { suggestTypedMatch } from '../src/practice/logic.ts';
import type { WordRepository } from '../src/words/types.ts';
import { dashboardStub } from './dashboardStub.ts';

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
    const user = { id: crypto.randomUUID(), username, passwordHash };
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

class MemoryPracticeRepository implements PracticeRepository {
  private readonly sessions = new Map<string, { userId: string; data: PracticeSessionData }>();
  readonly answer = vi.fn(
    async (
      userId: string,
      sessionId: string,
      input: PracticeAnswerInput,
    ): Promise<{ session: PracticeSessionData; answered: PracticeAnswerFeedback } | null> => {
      const record = this.sessions.get(sessionId);
      if (!record || record.userId !== userId) {
        return null;
      }

      const question = record.data.questions[record.data.answers.length];
      if (!question) {
        return null;
      }
      const userAnswer = input.kind === 'typed' ? input.userAnswer : null;
      const isCorrect =
        input.kind === 'typed' ? input.isCorrect : input.choiceWordId === question.wordId;
      const answeredAt = new Date();
      record.data.answers.push({
        questionId: question.questionId,
        wordId: question.wordId,
        position: question.position,
        isCorrect,
        userAnswer,
        answeredAt,
      });
      record.data.finishedAt = answeredAt;

      return {
        session: record.data,
        answered: {
          position: question.position,
          isCorrect,
          userAnswer,
          expectedAnswer: record.data.direction === 'zh_vi' ? question.meaningVi : question.hanzi,
          suggestion:
            input.kind === 'typed'
              ? suggestTypedMatch(userAnswer ?? '', question, record.data.direction)
              : null,
        },
      };
    },
  );

  async getAvailability() {
    return { total: 4, due: 2 };
  }

  async start(userId: string, config: PracticeConfig) {
    const id = crypto.randomUUID();
    const wordId = crypto.randomUUID();
    const questionId = crypto.randomUUID();
    const session: PracticeSessionData = {
      id,
      ...config,
      startedAt: new Date(),
      finishedAt: null,
      questions: [
        {
          questionId,
          wordId,
          position: 0,
          hanzi: '学习',
          pinyin: 'xuéxí',
          meaningVi: 'học tập',
          choices:
            config.mode === 'choice'
              ? Array.from({ length: 4 }, (_, position) => ({
                  id: position === 0 ? wordId : crypto.randomUUID(),
                  wordId: position === 0 ? wordId : crypto.randomUUID(),
                  position,
                  hanzi: position === 0 ? '学习' : `词${position}`,
                  pinyin: position === 0 ? 'xuéxí' : `cí${position}`,
                  meaningVi: position === 0 ? 'học tập' : `nghĩa ${position}`,
                }))
              : [],
        },
      ],
      answers: [],
    };
    this.sessions.set(id, { userId, data: session });
    return session;
  }

  async get(userId: string, sessionId: string) {
    const record = this.sessions.get(sessionId);
    return record?.userId === userId ? record.data : null;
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
    throw new Error('Not used in practice tests.');
  },
  async restore() {
    throw new Error('Not used in practice tests.');
  },
  async update() {
    return null;
  },
  async softDelete() {
    return false;
  },
};

describe('practice API', () => {
  let app: ReturnType<typeof createApp>;
  let practiceRepository: MemoryPracticeRepository;
  let register: (username: string) => Promise<string>;

  beforeEach(() => {
    const authRepository = new MemoryAuthRepository();
    practiceRepository = new MemoryPracticeRepository();
    app = createApp(
      authRepository,
      sessionSecret,
      emptyWordRepository,
      practiceRepository,
      dashboardStub,
    );
    register = async (username) => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({ username, password: 'secure-password-123' });
      const cookie = response.headers['set-cookie']?.[0]?.split(';')[0];
      return cookie ?? '';
    };
  });

  it('requires authentication and rejects unsupported session settings', async () => {
    const unauthenticated = await request(app).get('/api/practice/availability');
    const cookie = await register('learner');
    const invalidConfig = await request(app)
      .post('/api/practice/sessions')
      .set('Cookie', cookie)
      .send({ direction: 'zh_vi', mode: 'choice', source: 'due', requestedCount: 6 });

    expect(unauthenticated.status).toBe(401);
    expect(invalidConfig.status).toBe(400);
  });

  it('reveals typed answers, returns suggestions, and preserves the learner self-mark', async () => {
    const cookie = await register('learner');
    const config: PracticeConfig = {
      direction: 'vi_zh',
      mode: 'typed',
      source: 'random',
      requestedCount: 5,
    };
    const started = await request(app)
      .post('/api/practice/sessions')
      .set('Cookie', cookie)
      .send(config);
    const sessionId = started.body.id as string;
    const preview = await request(app)
      .post(`/api/practice/sessions/${sessionId}/preview`)
      .set('Cookie', cookie)
      .send({ userAnswer: 'xuexi' });
    const saved = await request(app)
      .post(`/api/practice/sessions/${sessionId}/answers`)
      .set('Cookie', cookie)
      .send({ kind: 'typed', isCorrect: false, userAnswer: 'xuexi' });

    expect(started.status).toBe(201);
    expect(started.body.currentQuestion).toMatchObject({
      prompt: { meaningVi: 'học tập' },
      expectedAnswer: '学习',
      pinyin: 'xuéxí',
    });
    expect(started.body.shortfall).toBe(4);
    expect(preview.body).toEqual({
      expectedAnswer: '学习',
      suggestion: 'pinyin_tone_unchecked',
    });
    expect(saved.status).toBe(200);
    expect(saved.body.answered.isCorrect).toBe(false);
    expect(saved.body.session.correctCount).toBe(0);
    expect(practiceRepository.answer).toHaveBeenCalledWith(expect.any(String), sessionId, {
      kind: 'typed',
      isCorrect: false,
      userAnswer: 'xuexi',
    });
  });

  it('does not expose another account’s practice session', async () => {
    const ownerCookie = await register('owner');
    const otherCookie = await register('other');
    const started = await request(app)
      .post('/api/practice/sessions')
      .set('Cookie', ownerCookie)
      .send({
        direction: 'zh_vi',
        mode: 'typed',
        source: 'due',
        requestedCount: 5,
      });

    const response = await request(app)
      .get(`/api/practice/sessions/${started.body.id as string}`)
      .set('Cookie', otherCookie);

    expect(response.status).toBe(404);
  });
});
