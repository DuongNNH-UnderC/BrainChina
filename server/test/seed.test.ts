import { describe, expect, it, vi } from 'vitest';
import { sampleWords, seedWordsForUser } from '../src/seed.ts';
import type { SeedClient } from '../src/seed.ts';

function createSeedClient(userId: string | null) {
  const findUnique = vi.fn(async () => (userId ? { id: userId } : null));
  const createMany = vi.fn(async (args: Parameters<SeedClient['word']['createMany']>[0]) => ({
    count: args.data.length,
  }));
  const client: SeedClient = {
    user: { findUnique },
    word: { createMany },
  };

  return { client, findUnique, createMany };
}

describe('dictionary seed', () => {
  it('adds sample words only for the requested account and skips duplicates', async () => {
    const { client, findUnique, createMany } = createSeedClient('user-123');

    const inserted = await seedWordsForUser(' learner ', client);

    expect(inserted).toBe(sampleWords.length);
    expect(findUnique).toHaveBeenCalledWith({
      where: { username: 'learner' },
      select: { id: true },
    });
    expect(createMany).toHaveBeenCalledWith({
      data: sampleWords.map((word) => ({ ...word, userId: 'user-123' })),
      skipDuplicates: true,
    });
  });

  it('does not insert words when the target account does not exist', async () => {
    const { client, createMany } = createSeedClient(null);

    await expect(seedWordsForUser('missing', client)).rejects.toThrow(
      'No account found for username "missing".',
    );
    expect(createMany).not.toHaveBeenCalled();
  });

  it('rejects a blank target username before accessing the repository', async () => {
    const { client, findUnique, createMany } = createSeedClient(null);

    await expect(seedWordsForUser('   ', client)).rejects.toThrow('A target username is required.');
    expect(findUnique).not.toHaveBeenCalled();
    expect(createMany).not.toHaveBeenCalled();
  });
});
