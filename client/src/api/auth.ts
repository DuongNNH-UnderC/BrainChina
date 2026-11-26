export type User = {
  id: string;
  username: string;
};

type AuthResponse = {
  user: User;
};

function parseAuthResponse(value: unknown): AuthResponse {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('user' in value) ||
    typeof value.user !== 'object' ||
    value.user === null ||
    !('id' in value.user) ||
    typeof value.user.id !== 'string' ||
    !('username' in value.user) ||
    typeof value.user.username !== 'string'
  ) {
    throw new Error('Phản hồi máy chủ không hợp lệ.');
  }

  return { user: { id: value.user.id, username: value.user.username } };
}

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request(path: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(`/api${path}`, {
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
      typeof body === 'object' &&
      body !== null &&
      'message' in body &&
      typeof body.message === 'string'
        ? body.message
        : 'Đã xảy ra lỗi. Vui lòng thử lại.';
    throw new ApiError(message, response.status);
  }

  return body;
}

export async function getCurrentUser(): Promise<User | null> {
  try {
    const response = parseAuthResponse(await request('/auth/me'));
    return response.user;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null;
    }

    throw error;
  }
}

export async function register(username: string, password: string): Promise<User> {
  const response = parseAuthResponse(
    await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  );

  return response.user;
}

export async function login(username: string, password: string): Promise<User> {
  const response = parseAuthResponse(
    await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  );

  return response.user;
}

export async function logout(): Promise<void> {
  await request('/auth/logout', { method: 'POST' });
}
