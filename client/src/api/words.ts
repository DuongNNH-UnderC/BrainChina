import { ApiError } from './auth.ts';

export type Word = {
  id: string;
  hanzi: string;
  pinyin: string;
  meaningVi: string;
  partOfSpeech: string | null;
  example: string | null;
  note: string | null;
  level: number;
  dueAt: string;
  lastReviewedAt: string | null;
  lastCorrect: boolean | null;
  createdAt: string;
  updatedAt: string;
};

export type WordInput = Pick<
  Word,
  'hanzi' | 'pinyin' | 'meaningVi' | 'partOfSpeech' | 'example' | 'note'
>;

type WordList = {
  items: Word[];
  total: number;
  dueTotal: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseWord(value: unknown): Word | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.hanzi !== 'string' ||
    typeof value.pinyin !== 'string' ||
    typeof value.meaningVi !== 'string' ||
    typeof value.level !== 'number' ||
    typeof value.dueAt !== 'string' ||
    typeof value.createdAt !== 'string' ||
    typeof value.updatedAt !== 'string' ||
    !(typeof value.partOfSpeech === 'string' || value.partOfSpeech === null) ||
    !(typeof value.example === 'string' || value.example === null) ||
    !(typeof value.note === 'string' || value.note === null) ||
    !(typeof value.lastReviewedAt === 'string' || value.lastReviewedAt === null) ||
    !(typeof value.lastCorrect === 'boolean' || value.lastCorrect === null)
  ) {
    return null;
  }

  return {
    id: value.id,
    hanzi: value.hanzi,
    pinyin: value.pinyin,
    meaningVi: value.meaningVi,
    partOfSpeech: value.partOfSpeech,
    example: value.example,
    note: value.note,
    level: value.level,
    dueAt: value.dueAt,
    lastReviewedAt: value.lastReviewedAt,
    lastCorrect: value.lastCorrect,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  };
}

async function request(path: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(`/api/words${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });

  if (response.status === 204) {
    return undefined;
  }

  const body: unknown = await response.json();

  if (!response.ok) {
    const message =
      isRecord(body) && typeof body.message === 'string'
        ? body.message
        : 'Đã xảy ra lỗi. Vui lòng thử lại.';
    throw new ApiError(message, response.status);
  }

  return body;
}

export async function listWords(search = '', dueOnly = false): Promise<WordList> {
  const params = new URLSearchParams();
  if (search.trim()) {
    params.set('search', search.trim());
  }
  if (dueOnly) {
    params.set('due', 'true');
  }
  const query = params.size > 0 ? `?${params.toString()}` : '';
  const body = await request(query);

  if (
    !isRecord(body) ||
    typeof body.total !== 'number' ||
    !Number.isInteger(body.total) ||
    body.total < 0 ||
    typeof body.dueTotal !== 'number' ||
    !Number.isInteger(body.dueTotal) ||
    body.dueTotal < 0 ||
    !Array.isArray(body.items)
  ) {
    throw new Error('Phản hồi danh sách từ không hợp lệ.');
  }

  const items = body.items.map(parseWord);
  if (items.some((item) => item === null)) {
    throw new Error('Dữ liệu từ vựng nhận được không hợp lệ.');
  }

  return {
    items: items.filter((item): item is Word => item !== null),
    total: body.total,
    dueTotal: body.dueTotal,
  };
}

export async function createWord(input: WordInput): Promise<Word> {
  const body = await request('', { method: 'POST', body: JSON.stringify(input) });
  const word = isRecord(body) ? parseWord(body.item) : null;

  if (!word) {
    throw new Error('Phản hồi từ máy chủ không hợp lệ.');
  }

  return word;
}

export async function updateWord(id: string, input: WordInput): Promise<Word> {
  const body = await request(`/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  const word = isRecord(body) ? parseWord(body.item) : null;

  if (!word) {
    throw new Error('Phản hồi từ máy chủ không hợp lệ.');
  }

  return word;
}

export async function deleteWord(id: string): Promise<void> {
  await request(`/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
