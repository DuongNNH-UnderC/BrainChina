import { Prisma } from '../generated/prisma/client.ts';
import { prisma } from '../lib/prisma.ts';
import {
  createChoiceOptions,
  nextReview,
  selectPracticeWords,
  suggestTypedMatch,
} from './logic.ts';
import { PracticeConflictError, PracticeUnavailableError } from './types.ts';
import type {
  PracticeAnswerFeedback,
  PracticeConfig,
  PracticeQuestionData,
  PracticeRepository,
  PracticeSessionData,
} from './types.ts';

const sessionInclude = {
  questions: {
    orderBy: { position: 'asc' },
    include: { choices: { orderBy: { position: 'asc' } } },
  },
  answers: { orderBy: { answeredAt: 'asc' } },
} satisfies Prisma.PracticeSessionInclude;

type SessionRecord = Prisma.PracticeSessionGetPayload<{ include: typeof sessionInclude }>;

function isRequestedCount(value: number): value is PracticeConfig['requestedCount'] {
  return value === 5 || value === 10 || value === 15 || value === 20;
}

function mapQuestion(question: SessionRecord['questions'][number]): PracticeQuestionData {
  return {
    questionId: question.id,
    wordId: question.wordId,
    position: question.position,
    hanzi: question.hanzi,
    pinyin: question.pinyin,
    meaningVi: question.meaningVi,
    choices: question.choices.map((choice) => ({
      wordId: choice.wordId,
      id: choice.wordId,
      position: choice.position,
      hanzi: choice.hanzi,
      pinyin: choice.pinyin,
      meaningVi: choice.meaningVi,
    })),
  };
}

function mapSession(session: SessionRecord): PracticeSessionData {
  if (!isRequestedCount(session.requestedCount)) {
    throw new Error('Stored practice session has an invalid requested question count.');
  }
  const questions = session.questions.map(mapQuestion);
  const positions = new Map(questions.map((question) => [question.questionId, question.position]));

  return {
    id: session.id,
    direction: session.direction,
    mode: session.mode,
    source: session.source,
    requestedCount: session.requestedCount,
    startedAt: session.startedAt,
    finishedAt: session.finishedAt,
    questions,
    answers: session.answers
      .map((answer) => ({
        questionId: answer.questionId,
        wordId: answer.wordId,
        position: positions.get(answer.questionId) ?? Number.MAX_SAFE_INTEGER,
        isCorrect: answer.isCorrect,
        userAnswer: answer.userAnswer,
        answeredAt: answer.answeredAt,
      }))
      .sort((left, right) => left.position - right.position),
  };
}

function expectedAnswer(question: PracticeQuestionData, direction: PracticeConfig['direction']) {
  return direction === 'zh_vi' ? question.meaningVi : question.hanzi;
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

export const prismaPracticeRepository: PracticeRepository = {
  async getAvailability(userId) {
    const now = new Date();
    const where = { userId, deletedAt: null };
    const [total, due] = await prisma.$transaction([
      prisma.word.count({ where }),
      prisma.word.count({ where: { ...where, dueAt: { lte: now } } }),
    ]);

    return { total, due };
  },

  async start(userId, config) {
    const allWords = await prisma.word.findMany({
      where: { userId, deletedAt: null },
      select: {
        id: true,
        hanzi: true,
        pinyin: true,
        meaningVi: true,
        partOfSpeech: true,
        level: true,
        dueAt: true,
      },
    });

    if (config.mode === 'choice' && allWords.length < 4) {
      throw new PracticeUnavailableError('Cần ít nhất 4 từ trong từ điển để luyện trắc nghiệm.');
    }
    if (config.mode === 'typed' && allWords.length < 1) {
      throw new PracticeUnavailableError('Thêm ít nhất 1 từ vào từ điển để bắt đầu luyện tập.');
    }

    const selectedWords = selectPracticeWords(allWords, config, new Date());
    if (selectedWords.length === 0) {
      throw new PracticeUnavailableError('Không có từ phù hợp để bắt đầu lượt luyện.');
    }

    const created = await prisma.practiceSession.create({
      data: {
        userId,
        direction: config.direction,
        mode: config.mode,
        source: config.source,
        requestedCount: config.requestedCount,
        questions: {
          create: selectedWords.map((word, position) => ({
            wordId: word.id,
            position,
            hanzi: word.hanzi,
            pinyin: word.pinyin,
            meaningVi: word.meaningVi,
            ...(config.mode === 'choice'
              ? {
                  choices: {
                    create: createChoiceOptions(word, allWords, config.direction).map(
                      (choice, choicePosition) => ({
                        wordId: choice.id,
                        position: choicePosition,
                        hanzi: choice.hanzi,
                        pinyin: choice.pinyin,
                        meaningVi: choice.meaningVi,
                      }),
                    ),
                  },
                }
              : {}),
          })),
        },
      },
      select: { id: true },
    });

    const session = await this.get(userId, created.id);
    if (!session) {
      throw new Error('Could not load the newly created practice session.');
    }
    return session;
  },

  async get(userId, sessionId) {
    const session = await prisma.practiceSession.findFirst({
      where: { id: sessionId, userId },
      include: sessionInclude,
    });
    return session ? mapSession(session) : null;
  },

  async answer(userId, sessionId, input) {
    try {
      return await prisma.$transaction(async (transaction) => {
        const session = await transaction.practiceSession.findFirst({
          where: { id: sessionId, userId },
          include: sessionInclude,
        });
        if (!session) {
          return null;
        }
        if (session.finishedAt) {
          throw new PracticeConflictError('Lượt luyện này đã kết thúc.');
        }

        const mappedSession = mapSession(session);
        const question = mappedSession.questions[mappedSession.answers.length];
        if (!question) {
          throw new PracticeConflictError('Lượt luyện không còn câu hỏi chưa trả lời.');
        }

        let isCorrect: boolean;
        let userAnswer: string | null;
        if (input.kind === 'choice') {
          if (session.mode !== 'choice') {
            throw new PracticeConflictError('Lượt này không sử dụng chế độ trắc nghiệm.');
          }
          const chosen = question.choices.find((choice) => choice.wordId === input.choiceWordId);
          if (!chosen) {
            throw new PracticeConflictError('Đáp án không thuộc câu hỏi hiện tại.');
          }
          isCorrect = chosen.wordId === question.wordId;
          userAnswer = session.direction === 'zh_vi' ? chosen.meaningVi : chosen.hanzi;
        } else {
          if (session.mode !== 'typed') {
            throw new PracticeConflictError('Lượt này không sử dụng chế độ tự nhập.');
          }
          isCorrect = input.isCorrect;
          userAnswer = input.userAnswer?.trim() || null;
        }

        const now = new Date();
        await transaction.practiceAnswer.create({
          data: {
            sessionId,
            questionId: question.questionId,
            userId,
            wordId: question.wordId,
            isCorrect,
            userAnswer,
            answeredAt: now,
          },
        });

        const reviewedWord = await transaction.word.findFirst({
          where: { id: question.wordId, userId },
          select: { level: true },
        });
        if (!reviewedWord) {
          throw new PracticeConflictError('Không thể cập nhật lịch ôn cho từ này.');
        }
        const schedule = nextReview(reviewedWord.level, isCorrect, now);
        const updated = await transaction.word.updateMany({
          where: { id: question.wordId, userId },
          data: {
            level: schedule.level,
            dueAt: schedule.dueAt,
            lastReviewedAt: now,
            lastCorrect: isCorrect,
          },
        });
        if (updated.count !== 1) {
          throw new PracticeConflictError('Không thể cập nhật lịch ôn cho từ này.');
        }

        if (mappedSession.answers.length + 1 === mappedSession.questions.length) {
          await transaction.practiceSession.update({
            where: { id: sessionId },
            data: { finishedAt: now },
          });
        }

        const refreshed = await transaction.practiceSession.findUnique({
          where: { id: sessionId },
          include: sessionInclude,
        });
        if (!refreshed) {
          throw new Error('Practice session disappeared during answer recording.');
        }

        const answered: PracticeAnswerFeedback = {
          position: question.position,
          isCorrect,
          userAnswer,
          expectedAnswer: expectedAnswer(question, session.direction),
          suggestion:
            input.kind === 'typed'
              ? suggestTypedMatch(userAnswer ?? '', question, session.direction)
              : null,
        };

        return { session: mapSession(refreshed), answered };
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new PracticeConflictError('Câu hỏi này đã được trả lời.');
      }
      throw error;
    }
  },
};
