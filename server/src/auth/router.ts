import { Router } from 'express';
import { compare, hash } from 'bcrypt';
import { z } from 'zod';
import type { AuthRepository } from './types.ts';
import { DuplicateUsernameError } from './types.ts';
import {
  clearSessionCookie,
  createSessionToken,
  getSessionToken,
  hashSessionToken,
  SESSION_DURATION_MS,
  setSessionCookie,
} from './session.ts';
import type { AuthUser } from './types.ts';

const credentialsSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Tên đăng nhập phải có ít nhất 3 ký tự.')
    .max(30, 'Tên đăng nhập không được vượt quá 30 ký tự.')
    .regex(/^[A-Za-z0-9_]+$/, 'Tên đăng nhập chỉ gồm chữ cái, chữ số và dấu gạch dưới.')
    .transform((username) => username.toLowerCase()),
  password: z.string().min(8, 'Mật khẩu phải có ít nhất 8 ký tự.').max(72),
});

function toAuthUser(user: AuthUser): AuthUser {
  return { id: user.id, username: user.username };
}

function validationMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Thông tin không hợp lệ.';
}

export function authRouter(repository: AuthRepository, sessionSecret: string): Router {
  const router = Router();

  router.post('/register', async (request, response, next) => {
    const parsed = credentialsSchema.safeParse(request.body);

    if (!parsed.success) {
      response.status(400).json({ message: validationMessage(parsed.error) });
      return;
    }

    try {
      const passwordHash = await hash(parsed.data.password, 12);
      const user = await repository.createUser(parsed.data.username, passwordHash);
      const token = createSessionToken();
      const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

      await repository.createSession(user.id, hashSessionToken(token, sessionSecret), expiresAt);
      setSessionCookie(response, token, expiresAt);
      response.status(201).json({ user: toAuthUser(user) });
    } catch (error) {
      if (error instanceof DuplicateUsernameError) {
        response.status(409).json({ message: 'Tên đăng nhập đã được sử dụng.' });
        return;
      }

      next(error);
    }
  });

  router.post('/login', async (request, response, next) => {
    const parsed = credentialsSchema.safeParse(request.body);

    if (!parsed.success) {
      response.status(400).json({ message: validationMessage(parsed.error) });
      return;
    }

    try {
      const user = await repository.findUserByUsername(parsed.data.username);
      const passwordMatches = user ? await compare(parsed.data.password, user.passwordHash) : false;

      if (!user || !passwordMatches) {
        response.status(401).json({ message: 'Tên đăng nhập hoặc mật khẩu không đúng.' });
        return;
      }

      const token = createSessionToken();
      const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

      await repository.createSession(user.id, hashSessionToken(token, sessionSecret), expiresAt);
      setSessionCookie(response, token, expiresAt);
      response.status(200).json({ user: toAuthUser(user) });
    } catch (error) {
      next(error);
    }
  });

  router.post('/logout', async (request, response, next) => {
    const token = getSessionToken(request);

    try {
      if (token) {
        await repository.deleteSession(hashSessionToken(token, sessionSecret));
      }

      clearSessionCookie(response);
      response.sendStatus(204);
    } catch (error) {
      next(error);
    }
  });

  router.get('/me', async (request, response, next) => {
    const token = getSessionToken(request);

    if (!token) {
      response.status(401).json({ message: 'Vui lòng đăng nhập để tiếp tục.' });
      return;
    }

    try {
      const session = await repository.findSession(
        hashSessionToken(token, sessionSecret),
        new Date(),
      );

      if (!session) {
        clearSessionCookie(response);
        response.status(401).json({ message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' });
        return;
      }

      response.status(200).json({ user: session.user });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
