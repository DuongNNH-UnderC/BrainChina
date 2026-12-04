export type WordInput = {
  hanzi: string;
  pinyin: string;
  meaningVi: string;
  partOfSpeech: string | null;
  example: string | null;
  note: string | null;
};

export type WordRecord = WordInput & {
  id: string;
  userId: string;
  level: number;
  dueAt: Date;
  lastReviewedAt: Date | null;
  lastCorrect: boolean | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

export type WordListResult = {
  items: WordRecord[];
  total: number;
  dueTotal: number;
};

export class DuplicateWordError extends Error {
  constructor() {
    super('An active word with the same hanzi and pinyin already exists.');
    this.name = 'DuplicateWordError';
  }
}

export interface WordRepository {
  list(userId: string, search: string, dueOnly: boolean): Promise<WordListResult>;
  findActiveById(userId: string, id: string): Promise<WordRecord | null>;
  findByIdentity(userId: string, hanzi: string, pinyin: string): Promise<WordRecord | null>;
  create(userId: string, input: WordInput): Promise<WordRecord>;
  restore(userId: string, id: string, input: WordInput): Promise<WordRecord>;
  update(userId: string, id: string, input: WordInput): Promise<WordRecord | null>;
  softDelete(userId: string, id: string, deletedAt: Date): Promise<boolean>;
}
