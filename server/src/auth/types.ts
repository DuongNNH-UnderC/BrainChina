export type AuthUser = {
  id: string;
  username: string;
};

export type StoredUser = AuthUser & {
  passwordHash: string;
};

export type AuthSession = {
  user: AuthUser;
  expiresAt: Date;
};

export class DuplicateUsernameError extends Error {
  constructor() {
    super('Username already exists.');
    this.name = 'DuplicateUsernameError';
  }
}

export interface AuthRepository {
  findUserByUsername(username: string): Promise<StoredUser | null>;
  createUser(username: string, passwordHash: string): Promise<StoredUser>;
  createSession(userId: string, tokenHash: string, expiresAt: Date): Promise<void>;
  findSession(tokenHash: string, now: Date): Promise<AuthSession | null>;
  deleteSession(tokenHash: string): Promise<void>;
}
