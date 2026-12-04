import type {
  PracticeDirection,
  PracticeMode,
  PracticeSource,
} from '../generated/prisma/client.ts';

export type PracticeConfig = {
  direction: PracticeDirection;
  mode: PracticeMode;
  source: PracticeSource;
  requestedCount: 5 | 10 | 15 | 20;
};

export type PracticeWord = {
  id: string;
  hanzi: string;
  pinyin: string;
  meaningVi: string;
  partOfSpeech: string | null;
  level: number;
  dueAt: Date;
};

export type PracticeChoiceData = Pick<PracticeWord, 'id' | 'hanzi' | 'pinyin' | 'meaningVi'> & {
  wordId: string;
  position: number;
};

export type PracticeQuestionData = Pick<PracticeWord, 'hanzi' | 'pinyin' | 'meaningVi'> & {
  questionId: string;
  wordId: string;
  position: number;
  choices: PracticeChoiceData[];
};

export type PracticeAnswerData = {
  questionId: string;
  wordId: string;
  position: number;
  isCorrect: boolean;
  userAnswer: string | null;
  answeredAt: Date;
};

export type PracticeSessionData = PracticeConfig & {
  id: string;
  startedAt: Date;
  finishedAt: Date | null;
  questions: PracticeQuestionData[];
  answers: PracticeAnswerData[];
};

export type PracticeAnswerFeedback = {
  position: number;
  isCorrect: boolean;
  userAnswer: string | null;
  expectedAnswer: string;
  suggestion: PracticeSuggestion | null;
};

export type PracticeAnswerInput =
  | { kind: 'choice'; choiceWordId: string }
  | { kind: 'typed'; isCorrect: boolean; userAnswer: string | null };

export type PracticeSuggestion =
  'hanzi' | 'pinyin' | 'pinyin_tone_unchecked' | 'tone_mismatch' | 'incorrect' | 'not_checked';

export class PracticeUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PracticeUnavailableError';
  }
}

export class PracticeConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PracticeConflictError';
  }
}

export interface PracticeRepository {
  getAvailability(userId: string): Promise<{ total: number; due: number }>;
  start(userId: string, config: PracticeConfig): Promise<PracticeSessionData>;
  get(userId: string, sessionId: string): Promise<PracticeSessionData | null>;
  answer(
    userId: string,
    sessionId: string,
    input: PracticeAnswerInput,
  ): Promise<{ session: PracticeSessionData; answered: PracticeAnswerFeedback } | null>;
}
