import { ApiError } from './auth.ts';

export type PracticeDirection = 'zh_vi' | 'vi_zh';
export type PracticeMode = 'choice' | 'typed';
export type PracticeSource = 'due' | 'random';
export type PracticeCount = 5 | 10 | 15 | 20;

export type PracticeConfig = {
  direction: PracticeDirection;
  mode: PracticeMode;
  source: PracticeSource;
  requestedCount: PracticeCount;
};

export type PracticeAvailability = {
  total: number;
  due: number;
};

export type PracticeChoice = {
  id: string;
  hanzi: string;
  pinyin: string;
  meaningVi: string;
};

export type PracticeQuestion = {
  id: string;
  position: number;
  prompt: { hanzi: string; pinyin: string } | { meaningVi: string };
  expectedAnswer?: string;
  pinyin?: string;
  choices?: PracticeChoice[];
};

export type PracticeResult = {
  position: number;
  prompt: { hanzi: string; pinyin: string } | { meaningVi: string };
  expectedAnswer: string;
  userAnswer: string | null;
  isCorrect: boolean;
};

export type PracticeSession = PracticeConfig & {
  id: string;
  questionCount: number;
  answeredCount: number;
  startedAt: string;
  finishedAt: string | null;
  shortfall?: number;
  currentQuestion: PracticeQuestion | null;
  results?: PracticeResult[];
  correctCount?: number;
};

export type PracticeSuggestion =
  'hanzi' | 'pinyin' | 'pinyin_tone_unchecked' | 'tone_mismatch' | 'incorrect' | 'not_checked';

const practiceDirections = ['zh_vi', 'vi_zh'] as const;
const practiceModes = ['choice', 'typed'] as const;
const practiceSources = ['due', 'random'] as const;
const practiceCounts = [5, 10, 15, 20] as const;
const practiceSuggestions = [
  'hanzi',
  'pinyin',
  'pinyin_tone_unchecked',
  'tone_mismatch',
  'incorrect',
  'not_checked',
] as const;

function isPracticeDirection(value: unknown): value is PracticeDirection {
  return typeof value === 'string' && practiceDirections.includes(value as PracticeDirection);
}

function isPracticeMode(value: unknown): value is PracticeMode {
  return typeof value === 'string' && practiceModes.includes(value as PracticeMode);
}

function isPracticeSource(value: unknown): value is PracticeSource {
  return typeof value === 'string' && practiceSources.includes(value as PracticeSource);
}

function isPracticeCount(value: unknown): value is PracticeCount {
  return typeof value === 'number' && practiceCounts.includes(value as PracticeCount);
}

function isPracticeSuggestion(value: unknown): value is PracticeSuggestion {
  return typeof value === 'string' && practiceSuggestions.includes(value as PracticeSuggestion);
}

export type PracticeAnswerResponse = {
  session: PracticeSession;
  answered: {
    position: number;
    isCorrect: boolean;
    userAnswer: string | null;
    expectedAnswer: string;
    suggestion: PracticeSuggestion | null;
  };
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function request(path: string, init?: RequestInit): Promise<unknown> {
  return fetch(`/api/practice${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  }).then(async (response) => {
    const body: unknown = response.status === 204 ? undefined : await response.json();

    if (!response.ok) {
      const message =
        isRecord(body) && typeof body.message === 'string'
          ? body.message
          : 'Đã xảy ra lỗi. Vui lòng thử lại.';
      throw new ApiError(message, response.status);
    }

    return body;
  });
}

function parseQuestion(value: unknown): PracticeQuestion | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.position !== 'number' ||
    !isRecord(value.prompt)
  ) {
    return null;
  }

  const prompt =
    typeof value.prompt.hanzi === 'string' && typeof value.prompt.pinyin === 'string'
      ? { hanzi: value.prompt.hanzi, pinyin: value.prompt.pinyin }
      : typeof value.prompt.meaningVi === 'string'
        ? { meaningVi: value.prompt.meaningVi }
        : null;
  if (!prompt) {
    return null;
  }

  let choices: PracticeChoice[] | undefined;
  if (value.choices !== undefined) {
    if (!Array.isArray(value.choices)) {
      return null;
    }
    const parsedChoices = value.choices.map((choice): PracticeChoice | null =>
      isRecord(choice) &&
      typeof choice.id === 'string' &&
      typeof choice.hanzi === 'string' &&
      typeof choice.pinyin === 'string' &&
      typeof choice.meaningVi === 'string'
        ? {
            id: choice.id,
            hanzi: choice.hanzi,
            pinyin: choice.pinyin,
            meaningVi: choice.meaningVi,
          }
        : null,
    );
    if (parsedChoices.some((choice) => choice === null)) {
      return null;
    }
    choices = parsedChoices.filter((choice): choice is PracticeChoice => choice !== null);
  }

  if (value.expectedAnswer !== undefined && typeof value.expectedAnswer !== 'string') {
    return null;
  }
  if (value.pinyin !== undefined && typeof value.pinyin !== 'string') {
    return null;
  }

  return {
    id: value.id,
    position: value.position,
    prompt,
    ...(typeof value.expectedAnswer === 'string' ? { expectedAnswer: value.expectedAnswer } : {}),
    ...(typeof value.pinyin === 'string' ? { pinyin: value.pinyin } : {}),
    ...(choices ? { choices } : {}),
  };
}

function parseSession(value: unknown): PracticeSession {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    !isPracticeDirection(value.direction) ||
    !isPracticeMode(value.mode) ||
    !isPracticeSource(value.source) ||
    !isPracticeCount(value.requestedCount) ||
    typeof value.questionCount !== 'number' ||
    typeof value.answeredCount !== 'number' ||
    typeof value.startedAt !== 'string' ||
    !(typeof value.finishedAt === 'string' || value.finishedAt === null)
  ) {
    throw new Error('Dữ liệu lượt luyện nhận được không hợp lệ.');
  }

  const currentQuestion =
    value.currentQuestion === null ? null : parseQuestion(value.currentQuestion);
  if (value.currentQuestion !== null && !currentQuestion) {
    throw new Error('Dữ liệu câu hỏi nhận được không hợp lệ.');
  }

  let results: PracticeResult[] | undefined;
  if (value.results !== undefined) {
    if (!Array.isArray(value.results)) {
      throw new Error('Dữ liệu kết quả nhận được không hợp lệ.');
    }
    const parsedResults = value.results.map((result): PracticeResult | null => {
      if (
        !isRecord(result) ||
        typeof result.position !== 'number' ||
        !isRecord(result.prompt) ||
        typeof result.expectedAnswer !== 'string' ||
        !(typeof result.userAnswer === 'string' || result.userAnswer === null) ||
        typeof result.isCorrect !== 'boolean'
      ) {
        return null;
      }
      const prompt =
        typeof result.prompt.hanzi === 'string' && typeof result.prompt.pinyin === 'string'
          ? { hanzi: result.prompt.hanzi, pinyin: result.prompt.pinyin }
          : typeof result.prompt.meaningVi === 'string'
            ? { meaningVi: result.prompt.meaningVi }
            : null;
      return prompt
        ? {
            position: result.position,
            prompt,
            expectedAnswer: result.expectedAnswer,
            userAnswer: result.userAnswer,
            isCorrect: result.isCorrect,
          }
        : null;
    });
    if (parsedResults.some((result) => result === null)) {
      throw new Error('Dữ liệu kết quả nhận được không hợp lệ.');
    }
    results = parsedResults.filter((result): result is PracticeResult => result !== null);
  }

  if (value.correctCount !== undefined && typeof value.correctCount !== 'number') {
    throw new Error('Dữ liệu kết quả nhận được không hợp lệ.');
  }
  if (value.shortfall !== undefined && typeof value.shortfall !== 'number') {
    throw new Error('Dữ liệu lượt luyện nhận được không hợp lệ.');
  }

  return {
    id: value.id,
    direction: value.direction,
    mode: value.mode,
    source: value.source,
    requestedCount: value.requestedCount,
    questionCount: value.questionCount,
    answeredCount: value.answeredCount,
    startedAt: value.startedAt,
    finishedAt: value.finishedAt,
    currentQuestion,
    ...(typeof value.shortfall === 'number' ? { shortfall: value.shortfall } : {}),
    ...(results ? { results } : {}),
    ...(typeof value.correctCount === 'number' ? { correctCount: value.correctCount } : {}),
  };
}

export async function getPracticeAvailability(): Promise<PracticeAvailability> {
  const body: unknown = await request('/availability');
  if (
    !isRecord(body) ||
    typeof body.total !== 'number' ||
    typeof body.due !== 'number' ||
    body.total < 0 ||
    body.due < 0
  ) {
    throw new Error('Dữ liệu số từ vựng nhận được không hợp lệ.');
  }
  return { total: body.total, due: body.due };
}

export async function startPractice(config: PracticeConfig): Promise<PracticeSession> {
  return parseSession(await request('/sessions', { method: 'POST', body: JSON.stringify(config) }));
}

export async function getPracticeSession(sessionId: string): Promise<PracticeSession> {
  return parseSession(await request(`/sessions/${encodeURIComponent(sessionId)}`));
}

export async function previewTypedAnswer(
  sessionId: string,
  userAnswer: string,
): Promise<{ expectedAnswer: string; suggestion: PracticeSuggestion }> {
  const body: unknown = await request(`/sessions/${encodeURIComponent(sessionId)}/preview`, {
    method: 'POST',
    body: JSON.stringify({ userAnswer }),
  });
  if (
    !isRecord(body) ||
    typeof body.expectedAnswer !== 'string' ||
    !isPracticeSuggestion(body.suggestion)
  ) {
    throw new Error('Dữ liệu gợi ý nhận được không hợp lệ.');
  }

  return {
    expectedAnswer: body.expectedAnswer,
    suggestion: body.suggestion,
  };
}

export async function submitPracticeAnswer(
  sessionId: string,
  answer:
    | { kind: 'choice'; choiceWordId: string }
    | { kind: 'typed'; isCorrect: boolean; userAnswer: string | null },
): Promise<PracticeAnswerResponse> {
  const body: unknown = await request(`/sessions/${encodeURIComponent(sessionId)}/answers`, {
    method: 'POST',
    body: JSON.stringify(answer),
  });
  if (!isRecord(body) || !isRecord(body.answered)) {
    throw new Error('Dữ liệu câu trả lời nhận được không hợp lệ.');
  }
  const answered = body.answered;
  if (
    typeof answered.position !== 'number' ||
    typeof answered.isCorrect !== 'boolean' ||
    !(typeof answered.userAnswer === 'string' || answered.userAnswer === null) ||
    typeof answered.expectedAnswer !== 'string' ||
    !(answered.suggestion === null || isPracticeSuggestion(answered.suggestion))
  ) {
    throw new Error('Dữ liệu câu trả lời nhận được không hợp lệ.');
  }

  return {
    session: parseSession(body.session),
    answered: {
      position: answered.position,
      isCorrect: answered.isCorrect,
      userAnswer: answered.userAnswer,
      expectedAnswer: answered.expectedAnswer,
      suggestion: answered.suggestion,
    },
  };
}
