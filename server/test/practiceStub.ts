import type { PracticeRepository } from '../src/practice/types.ts';

export const practiceStub: PracticeRepository = {
  async getAvailability() {
    return { total: 0, due: 0 };
  },
  async start() {
    throw new Error('Practice repository is not used in this test.');
  },
  async get() {
    return null;
  },
  async answer() {
    return null;
  },
};
