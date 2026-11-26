import { createHmac, randomBytes } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { AuthRepository, AuthUser } from './types.ts';

export const SESSION_COOKIE_NAME = 'brainchina_session';
export const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

declare module 'express-serve-static-core' {
  interface Request {
    authUser?: AuthUser;
  }
}

export function hashSessionToken(token: string, secret: string): string {
  return createHmac('sha256', secret).update(token).digest('hex');
}

function getCookie(request: Request, name: string): string | null {
  const cookieHeader = request.get('cookie');

  if (!cookieHeader) {
    return null;
  }

  const cookie = cookieHeader.split(';').find((entry) => entry.trim().startsWith(`${name}=`));

  if (!cookie) {
    return null;
  }

  const value = cookie.trim().slice(name.length + 1);

  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

export function setSessionCookie(response: Response, token: string, expiresAt: Date): void {
  const maxAge = Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000));
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';

  response.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`,
  );
}

export function clearSessionCookie(response: Response): void {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';

  response.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`,
  );
}

export function createSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

export function createRequireAuthentication(repository: AuthRepository, secret: string) {
  return async function requireAuthentication(
    request: Request,
    response: Response,
    next: NextFunction,
  ): Promise<void> {
    const token = getCookie(request, SESSION_COOKIE_NAME);

    if (!token) {
      response.status(401).json({ message: 'Vui lòng đăng nhập để tiếp tục.' });
      return;
    }

    try {
      const session = await repository.findSession(hashSessionToken(token, secret), new Date());

      if (!session) {
        clearSessionCookie(response);
        response.status(401).json({ message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' });
        return;
      }

      request.authUser = session.user;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function getSessionToken(request: Request): string | null {
  return getCookie(request, SESSION_COOKIE_NAME);
}
