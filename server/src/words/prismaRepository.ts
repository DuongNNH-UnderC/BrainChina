import { Prisma } from '../generated/prisma/client.ts';
import { prisma } from '../lib/prisma.ts';
import { DuplicateWordError } from './types.ts';
import type { WordInput, WordRecord, WordRepository } from './types.ts';

function isDuplicateError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

export const prismaWordRepository: WordRepository = {
  async list(userId, search, dueOnly) {
    const now = new Date();
    const where: Prisma.WordWhereInput = {
      userId,
      deletedAt: null,
      ...(dueOnly ? { dueAt: { lte: now } } : {}),
      ...(search
        ? {
            OR: [
              { hanzi: { contains: search } },
              { pinyin: { contains: search } },
              { meaningVi: { contains: search } },
            ],
          }
        : {}),
    };
    const [items, total, dueTotal] = await prisma.$transaction([
      prisma.word.findMany({
        where,
        orderBy: dueOnly
          ? [{ dueAt: 'asc' }, { level: 'asc' }, { id: 'asc' }]
          : [{ createdAt: 'desc' }, { id: 'asc' }],
        take: 200,
      }),
      prisma.word.count({ where }),
      prisma.word.count({
        where: { userId, deletedAt: null, dueAt: { lte: now } },
      }),
    ]);

    return { items, total, dueTotal };
  },

  findActiveById(userId, id) {
    return prisma.word.findFirst({
      where: { id, userId, deletedAt: null },
    });
  },

  findByIdentity(userId, hanzi, pinyin) {
    return prisma.word.findUnique({
      where: {
        userId_hanzi_pinyin: { userId, hanzi, pinyin },
      },
    });
  },

  async create(userId, input) {
    const existing = await this.findByIdentity(userId, input.hanzi, input.pinyin);

    if (existing) {
      if (existing.deletedAt === null) {
        throw new DuplicateWordError();
      }

      return this.restore(userId, existing.id, input);
    }

    try {
      return await prisma.word.create({
        data: { userId, ...input },
      });
    } catch (error) {
      if (isDuplicateError(error)) {
        throw new DuplicateWordError();
      }

      throw error;
    }
  },

  async restore(userId, id, input) {
    try {
      return await prisma.word.update({
        where: { id, userId },
        data: {
          ...input,
          deletedAt: null,
          level: 0,
          dueAt: new Date(),
          lastReviewedAt: null,
          lastCorrect: null,
        },
      });
    } catch (error) {
      if (isDuplicateError(error)) {
        throw new DuplicateWordError();
      }

      throw error;
    }
  },

  async update(userId, id, input: WordInput): Promise<WordRecord | null> {
    const active = await this.findActiveById(userId, id);

    if (!active) {
      return null;
    }

    const duplicate = await this.findByIdentity(userId, input.hanzi, input.pinyin);

    if (duplicate && duplicate.id !== id && duplicate.deletedAt === null) {
      throw new DuplicateWordError();
    }

    try {
      return await prisma.word.update({
        where: { id, userId },
        data: input,
      });
    } catch (error) {
      if (isDuplicateError(error)) {
        throw new DuplicateWordError();
      }

      throw error;
    }
  },

  async softDelete(userId, id, deletedAt) {
    const result = await prisma.word.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt },
    });

    return result.count > 0;
  },
};
