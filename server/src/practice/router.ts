import { Router } from 'express';
import { z } from 'zod';
import { suggestTypedMatch } from './logic.ts';
import type {
  PracticeAnswerInput,
  PracticeConfig,
  PracticeQuestionData,
  PracticeRepository,
  PracticeSessionData,
} from './types.ts';
import { PracticeConflictError, PracticeUnavailableError } from './types.ts';

const configSchema = z
  .object({
    direction: z.enum(['zh_vi', 'vi_zh']),
    mode: z.enum(['choice', 'typed']),
    source: z.enum(['due', 'random']),
    requestedCount: z.union([z.literal(5), z.literal(10), z.literal(15), z.literal(20)]),
  })
  .strict();

const answerSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('choice'), choiceWordId: z.string().uuid() }).strict(),
  z
    .object({
      kind: z.literal('typed'),
      isCorrect: z.boolean(),
      userAnswer: z.string().trim().max(2000).nullable().optional(),
    })
    .strict(),
]);

const previewSchema = z.object({ userAnswer: z.string().max(2000) }).strict();
const idSchema = z.string().uuid();

function toQuestionView(
  question: PracticeQuestionData,
  config: Pick<PracticeConfig, 'direction' | 'mode'>,
) {
  const prompt =
    config.direction === 'zh_vi'
      ? { hanzi: question.hanzi, pinyin: question.pinyin }
      : { meaningVi: question.meaningVi };

  return {
    id: question.questionId,
    position: question.position,
    prompt,
    ...(config.mode === 'typed'
      ? {
          expectedAnswer: config.direction === 'zh_vi' ? question.meaningVi : question.hanzi,
          pinyin: config.direction === 'vi_zh' ? question.pinyin : undefined,
        }
      : {
          choices: question.choices.map((choice) => ({
            id: choice.wordId,
            hanzi: choice.hanzi,
            pinyin: choice.pinyin,
            meaningVi: choice.meaningVi,
          })),
        }),
  };
}

function toSessionView(session: PracticeSessionData) {
  const completed = session.finishedAt !== null;
  const questionsByPosition = new Map(
    session.questions.map((question) => [question.position, question]),
  );
  const answersByPosition = new Map(session.answers.map((answer) => [answer.position, answer]));

  return {
    id: session.id,
    direction: session.direction,
    mode: session.mode,
    source: session.source,
    requestedCount: session.requestedCount,
    questionCount: session.questions.length,
    answeredCount: session.answers.length,
    startedAt: session.startedAt,
    finishedAt: session.finishedAt,
    ...(session.questions.length < session.requestedCount
      ? { shortfall: session.requestedCount - session.questions.length }
      : {}),
    currentQuestion: completed
      ? null
      : session.questions[session.answers.length]
        ? toQuestionView(session.questions[session.answers.length]!, session)
        : null,
    ...(completed
      ? {
          results: session.questions.map((question) => {
            const answer = answersByPosition.get(question.position);
            return {
              position: question.position,
              prompt:
                session.direction === 'zh_vi'
                  ? { hanzi: question.hanzi, pinyin: question.pinyin }
                  : { meaningVi: question.meaningVi },
              expectedAnswer: session.direction === 'zh_vi' ? question.meaningVi : question.hanzi,
              userAnswer: answer?.userAnswer ?? null,
              isCorrect: answer?.isCorrect ?? false,
            };
          }),
          correctCount: session.answers.filter((answer) => answer.isCorrect).length,
        }
      : {}),
    nextPosition: questionsByPosition.has(session.answers.length) ? session.answers.length : null,
  };
}

function parseId(value: string): string | null {
  const parsed = idSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

function validationMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Thông tin luyện tập không hợp lệ.';
}

function expectedAnswer(question: PracticeQuestionData, direction: PracticeConfig['direction']) {
  return direction === 'zh_vi' ? question.meaningVi : question.hanzi;
}

export function practiceRouter(repository: PracticeRepository): Router {
  const router = Router();

  router.get('/availability', async (request, response, next) => {
    try {
      const availability = await repository.getAvailability(request.authUser!.id);
      response.status(200).json(availability);
    } catch (error) {
      next(error);
    }
  });

  router.post('/sessions', async (request, response, next) => {
    const config = configSchema.safeParse(request.body);
    if (!config.success) {
      response.status(400).json({ message: validationMessage(config.error) });
      return;
    }

    try {
      const session = await repository.start(request.authUser!.id, config.data);
      response.status(201).json(toSessionView(session));
    } catch (error) {
      if (error instanceof PracticeUnavailableError) {
        response.status(422).json({ message: error.message });
        return;
      }
      next(error);
    }
  });

  router.get('/sessions/:id', async (request, response, next) => {
    const sessionId = parseId(request.params.id);
    if (!sessionId) {
      response.status(400).json({ message: 'Mã lượt luyện không hợp lệ.' });
      return;
    }

    try {
      const session = await repository.get(request.authUser!.id, sessionId);
      if (!session) {
        response.status(404).json({ message: 'Không tìm thấy lượt luyện.' });
        return;
      }
      response.status(200).json(toSessionView(session));
    } catch (error) {
      next(error);
    }
  });

  router.post('/sessions/:id/preview', async (request, response, next) => {
    const sessionId = parseId(request.params.id);
    const body = previewSchema.safeParse(request.body);
    if (!sessionId) {
      response.status(400).json({ message: 'Mã lượt luyện không hợp lệ.' });
      return;
    }
    if (!body.success) {
      response.status(400).json({ message: validationMessage(body.error) });
      return;
    }

    try {
      const session = await repository.get(request.authUser!.id, sessionId);
      if (!session) {
        response.status(404).json({ message: 'Không tìm thấy lượt luyện.' });
        return;
      }
      if (session.mode !== 'typed' || session.finishedAt) {
        response.status(409).json({ message: 'Lượt này không có câu tự nhập đang chờ trả lời.' });
        return;
      }

      const question = session.questions[session.answers.length];
      if (!question) {
        response.status(409).json({ message: 'Lượt luyện không còn câu hỏi chưa trả lời.' });
        return;
      }

      response.status(200).json({
        expectedAnswer: expectedAnswer(question, session.direction),
        suggestion: suggestTypedMatch(body.data.userAnswer, question, session.direction),
      });
    } catch (error) {
      next(error);
    }
  });

  router.post('/sessions/:id/answers', async (request, response, next) => {
    const sessionId = parseId(request.params.id);
    const input = answerSchema.safeParse(request.body);
    if (!sessionId) {
      response.status(400).json({ message: 'Mã lượt luyện không hợp lệ.' });
      return;
    }
    if (!input.success) {
      response.status(400).json({ message: validationMessage(input.error) });
      return;
    }

    const answer: PracticeAnswerInput =
      input.data.kind === 'choice'
        ? input.data
        : {
            kind: 'typed',
            isCorrect: input.data.isCorrect,
            userAnswer: input.data.userAnswer ?? null,
          };

    try {
      const result = await repository.answer(request.authUser!.id, sessionId, answer);
      if (!result) {
        response.status(404).json({ message: 'Không tìm thấy lượt luyện.' });
        return;
      }
      response.status(200).json({
        session: toSessionView(result.session),
        answered: result.answered,
      });
    } catch (error) {
      if (error instanceof PracticeConflictError) {
        response.status(409).json({ message: error.message });
        return;
      }
      next(error);
    }
  });

  return router;
}
