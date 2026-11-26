import { Prisma } from '../generated/prisma/client.ts';
import { prisma } from '../lib/prisma.ts';
import { DuplicateUsernameError } from './types.ts';
import type { AuthRepository } from './types.ts';

export const prismaAuthRepository: AuthRepository = {
  async findUserByUsername(username) {
    const user = await prisma.user.findUnique({
      where: { username },
      select: { id: true, username: true, passwordHash: true },
    });

    return user;
  },

  async createUser(username, passwordHash) {
    try {
      return await prisma.user.create({
        data: { username, passwordHash },
        select: { id: true, username: true, passwordHash: true },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new DuplicateUsernameError();
      }

      throw error;
    }
  },

  async createSession(userId, tokenHash, expiresAt) {
    await prisma.session.create({
      data: { userId, tokenHash, expiresAt },
    });
  },

  async findSession(tokenHash, now) {
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      select: {
        expiresAt: true,
        user: { select: { id: true, username: true } },
      },
    });

    if (!session || session.expiresAt <= now) {
      if (session) {
        await prisma.session.delete({ where: { tokenHash } });
      }

      return null;
    }

    return { user: session.user, expiresAt: session.expiresAt };
  },

  async deleteSession(tokenHash) {
    await prisma.session.deleteMany({ where: { tokenHash } });
  },
};
