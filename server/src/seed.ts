import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { WordInput } from './words/types.ts';

export const sampleWords: WordInput[] = [
  {
    hanzi: '学习',
    pinyin: 'xuéxí',
    meaningVi: 'học tập',
    partOfSpeech: 'động từ',
    example: null,
    note: null,
  },
  {
    hanzi: '中文',
    pinyin: 'zhōngwén',
    meaningVi: 'tiếng Trung',
    partOfSpeech: 'danh từ',
    example: null,
    note: null,
  },
  {
    hanzi: '你好',
    pinyin: 'nǐhǎo',
    meaningVi: 'xin chào',
    partOfSpeech: 'thán từ',
    example: null,
    note: null,
  },
  {
    hanzi: '谢谢',
    pinyin: 'xièxie',
    meaningVi: 'cảm ơn',
    partOfSpeech: 'động từ',
    example: null,
    note: null,
  },
  {
    hanzi: '再见',
    pinyin: 'zàijiàn',
    meaningVi: 'tạm biệt',
    partOfSpeech: 'động từ',
    example: null,
    note: null,
  },
  {
    hanzi: '老师',
    pinyin: 'lǎoshī',
    meaningVi: 'giáo viên',
    partOfSpeech: 'danh từ',
    example: null,
    note: null,
  },
  {
    hanzi: '学生',
    pinyin: 'xuésheng',
    meaningVi: 'học sinh; sinh viên',
    partOfSpeech: 'danh từ',
    example: null,
    note: null,
  },
  {
    hanzi: '朋友',
    pinyin: 'péngyou',
    meaningVi: 'bạn bè',
    partOfSpeech: 'danh từ',
    example: null,
    note: null,
  },
  {
    hanzi: '家庭',
    pinyin: 'jiātíng',
    meaningVi: 'gia đình',
    partOfSpeech: 'danh từ',
    example: null,
    note: null,
  },
  {
    hanzi: '工作',
    pinyin: 'gōngzuò',
    meaningVi: 'công việc; làm việc',
    partOfSpeech: 'danh từ; động từ',
    example: null,
    note: null,
  },
  {
    hanzi: '时间',
    pinyin: 'shíjiān',
    meaningVi: 'thời gian',
    partOfSpeech: 'danh từ',
    example: null,
    note: null,
  },
  {
    hanzi: '今天',
    pinyin: 'jīntiān',
    meaningVi: 'hôm nay',
    partOfSpeech: 'danh từ',
    example: null,
    note: null,
  },
  {
    hanzi: '明天',
    pinyin: 'míngtiān',
    meaningVi: 'ngày mai',
    partOfSpeech: 'danh từ',
    example: null,
    note: null,
  },
  {
    hanzi: '喜欢',
    pinyin: 'xǐhuan',
    meaningVi: 'thích',
    partOfSpeech: 'động từ',
    example: null,
    note: null,
  },
  {
    hanzi: '需要',
    pinyin: 'xūyào',
    meaningVi: 'cần; cần thiết',
    partOfSpeech: 'động từ',
    example: null,
    note: null,
  },
  {
    hanzi: '问题',
    pinyin: 'wèntí',
    meaningVi: 'câu hỏi; vấn đề',
    partOfSpeech: 'danh từ',
    example: null,
    note: null,
  },
  {
    hanzi: '办法',
    pinyin: 'bànfǎ',
    meaningVi: 'cách; biện pháp',
    partOfSpeech: 'danh từ',
    example: null,
    note: null,
  },
  {
    hanzi: '重要',
    pinyin: 'zhòngyào',
    meaningVi: 'quan trọng',
    partOfSpeech: 'tính từ',
    example: null,
    note: null,
  },
  {
    hanzi: '认真',
    pinyin: 'rènzhēn',
    meaningVi: 'nghiêm túc; chăm chỉ',
    partOfSpeech: 'tính từ',
    example: null,
    note: null,
  },
  {
    hanzi: '希望',
    pinyin: 'xīwàng',
    meaningVi: 'hy vọng; mong muốn',
    partOfSpeech: 'động từ; danh từ',
    example: null,
    note: null,
  },
];

export interface SeedClient {
  user: {
    findUnique(args: {
      where: { username: string };
      select: { id: true };
    }): Promise<{ id: string } | null>;
  };
  word: {
    createMany(args: {
      data: Array<WordInput & { userId: string }>;
      skipDuplicates: true;
    }): Promise<{ count: number }>;
  };
}

export async function seedWordsForUser(username: string, client: SeedClient): Promise<number> {
  const normalizedUsername = username.trim();

  if (!normalizedUsername) {
    throw new Error('A target username is required.');
  }

  const user = await client.user.findUnique({
    where: { username: normalizedUsername },
    select: { id: true },
  });

  if (!user) {
    throw new Error(`No account found for username "${normalizedUsername}".`);
  }

  const result = await client.word.createMany({
    data: sampleWords.map((word) => ({ ...word, userId: user.id })),
    skipDuplicates: true,
  });

  return result.count;
}

async function runSeedCommand(): Promise<void> {
  const username = process.argv[2];
  if (!username?.trim()) {
    throw new Error('Usage: npm run db:seed --workspace server -- <username>');
  }

  const { prisma } = await import('./lib/prisma.ts');
  try {
    const inserted = await seedWordsForUser(username, prisma);
    console.log(
      `Added ${inserted} missing sample words for "${username}". Existing words were unchanged.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectExecution =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isDirectExecution) {
  await runSeedCommand();
}
