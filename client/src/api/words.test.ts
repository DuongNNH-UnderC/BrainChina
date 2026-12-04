import { afterEach, describe, expect, it, vi } from 'vitest';
import { listWords } from './words.ts';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('word dictionary API', () => {
  it('returns the total due-word count with the filtered list', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ items: [], total: 0, dueTotal: 3 }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(listWords('', true)).resolves.toEqual({ items: [], total: 0, dueTotal: 3 });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/words?due=true',
      expect.objectContaining({ credentials: 'include' }),
    );
  });

  it('rejects a response missing the due count', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ items: [], total: 0 }),
      }),
    );

    await expect(listWords()).rejects.toThrow('Phản hồi danh sách từ không hợp lệ.');
  });
});
