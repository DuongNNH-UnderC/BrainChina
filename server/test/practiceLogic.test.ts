import { describe, expect, it } from 'vitest';
import {
  createChoiceOptions,
  nextReview,
  selectPracticeWords,
  suggestTypedMatch,
} from '../src/practice/logic.ts';
import type { PracticeConfig, PracticeWord } from '../src/practice/types.ts';

const now = new Date('2026-12-05T00:00:00.000Z');

function word(
  id: string,
  dueAt: string,
  level = 0,
  partOfSpeech: string | null = 'danh từ',
): PracticeWord {
  return {
    id,
    hanzi: `词${id}`,
    pinyin: `cí${id}`,
    meaningVi: `nghĩa ${id}`,
    partOfSpeech,
    level,
    dueAt: new Date(dueAt),
  };
}

const baseConfig: PracticeConfig = {
  direction: 'zh_vi',
  mode: 'typed',
  source: 'due',
  requestedCount: 5,
};

describe('practice selection and answer suggestions', () => {
  it('prioritizes the most overdue words, then lower levels, and fills from nearest future due dates', () => {
    const words = [
      word('later', '2026-12-07T00:00:00.000Z', 0),
      word('less-overdue', '2026-12-04T00:00:00.000Z', 1),
      word('old-level-high', '2026-12-01T00:00:00.000Z', 4),
      word('old-level-low', '2026-12-01T00:00:00.000Z', 1),
    ];

    const selected = selectPracticeWords(words, baseConfig, now);

    expect(selected.map(({ id }) => id)).toEqual([
      'old-level-low',
      'old-level-high',
      'less-overdue',
      'later',
    ]);
  });

  it('selects no repeated words for random sessions and caps at the number available', () => {
    const words = [
      word('one', '2026-12-04T00:00:00.000Z'),
      word('two', '2026-12-04T00:00:00.000Z'),
      word('three', '2026-12-04T00:00:00.000Z'),
    ];

    const selected = selectPracticeWords(
      words,
      { ...baseConfig, source: 'random', requestedCount: 20 },
      now,
      () => 0,
    );

    expect(selected).toHaveLength(3);
    expect(new Set(selected.map(({ id }) => id)).size).toBe(3);
  });

  it('creates exactly four unique choices and prefers words of the same part of speech', () => {
    const words = [
      word('target', '2026-12-04T00:00:00.000Z'),
      word('same-1', '2026-12-04T00:00:00.000Z'),
      word('same-2', '2026-12-04T00:00:00.000Z'),
      word('same-3', '2026-12-04T00:00:00.000Z'),
      word('other', '2026-12-04T00:00:00.000Z', 0, 'động từ'),
    ];

    const options = createChoiceOptions(words[0]!, words, 'zh_vi', () => 0);

    expect(options).toHaveLength(4);
    expect(new Set(options.map(({ meaningVi }) => meaningVi)).size).toBe(4);
    expect(
      options
        .filter(({ id }) => id !== 'target')
        .every(({ partOfSpeech }) => partOfSpeech === 'danh từ'),
    ).toBe(true);
  });

  it('fails clearly when four distinct answer choices cannot be generated', () => {
    const words = [
      { ...word('one', '2026-12-04T00:00:00.000Z'), meaningVi: 'cùng nghĩa' },
      { ...word('two', '2026-12-04T00:00:00.000Z'), meaningVi: 'cùng nghĩa' },
      { ...word('three', '2026-12-04T00:00:00.000Z'), meaningVi: 'cùng nghĩa' },
      { ...word('four', '2026-12-04T00:00:00.000Z'), meaningVi: 'cùng nghĩa' },
    ];

    expect(() => createChoiceOptions(words[0]!, words, 'zh_vi')).toThrow(
      'Không đủ đáp án khác nhau',
    );
  });

  it('suggests exact Hanzi, numbered or marked tones, and toneless pinyin distinctly', () => {
    const question = { hanzi: '学习', pinyin: 'xuéxí' };
    const diphthongQuestion = { hanzi: '学校', pinyin: 'xuéxiào' };

    expect(suggestTypedMatch(' 学习 ', question, 'vi_zh')).toBe('hanzi');
    expect(suggestTypedMatch('XUE2 XI2', question, 'vi_zh')).toBe('pinyin');
    expect(suggestTypedMatch('xuexi', question, 'vi_zh')).toBe('pinyin_tone_unchecked');
    expect(suggestTypedMatch('xue4xi2', question, 'vi_zh')).toBe('tone_mismatch');
    expect(suggestTypedMatch('xue2xiao4', diphthongQuestion, 'vi_zh')).toBe('pinyin');
    expect(suggestTypedMatch('xue3xiao4', diphthongQuestion, 'vi_zh')).toBe('tone_mismatch');
    expect(suggestTypedMatch('học tập', question, 'zh_vi')).toBe('not_checked');
  });

  it('maps correct and incorrect answers to the agreed Leitner intervals', () => {
    expect(nextReview(0, true, now)).toEqual({
      level: 1,
      dueAt: new Date('2026-12-06T00:00:00.000Z'),
    });
    expect(nextReview(4, true, now)).toEqual({
      level: 5,
      dueAt: new Date('2026-12-20T00:00:00.000Z'),
    });
    expect(nextReview(6, true, now)).toEqual({
      level: 6,
      dueAt: new Date('2027-01-04T00:00:00.000Z'),
    });
    expect(nextReview(5, false, now)).toEqual({
      level: 1,
      dueAt: new Date('2026-12-06T00:00:00.000Z'),
    });
  });
});
