import type {
  PracticeConfig,
  PracticeQuestionData,
  PracticeSuggestion,
  PracticeWord,
} from './types.ts';
import { PracticeUnavailableError } from './types.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

export const leitnerIntervalsDays = [0, 1, 2, 4, 7, 15, 30] as const;

export function nextReview(
  level: number,
  isCorrect: boolean,
  now: Date,
): { level: number; dueAt: Date } {
  const nextLevel = isCorrect ? Math.min(6, Math.max(0, level) + 1) : 1;
  const intervalDays = leitnerIntervalsDays[nextLevel];
  if (intervalDays === undefined) {
    throw new Error('Review level is outside the configured Leitner schedule.');
  }
  return {
    level: nextLevel,
    dueAt: new Date(now.getTime() + intervalDays * DAY_MS),
  };
}

export function shuffle<T>(values: readonly T[], random: () => number = Math.random): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const otherIndex = Math.floor(random() * (index + 1));
    [result[index], result[otherIndex]] = [result[otherIndex]!, result[index]!];
  }
  return result;
}

export function selectPracticeWords(
  words: readonly PracticeWord[],
  config: PracticeConfig,
  now: Date,
  random: () => number = Math.random,
): PracticeWord[] {
  const activeWords =
    config.source === 'random'
      ? [...words]
      : [...words].sort((a, b) => {
          const aDue = a.dueAt.getTime() <= now.getTime();
          const bDue = b.dueAt.getTime() <= now.getTime();
          if (aDue !== bDue) {
            return aDue ? -1 : 1;
          }
          return (
            a.dueAt.getTime() - b.dueAt.getTime() || a.level - b.level || a.id.localeCompare(b.id)
          );
        });

  const orderedWords = config.source === 'random' ? shuffle(activeWords, random) : activeWords;
  return orderedWords.slice(0, config.requestedCount);
}

function answerLabel(word: PracticeWord, direction: PracticeConfig['direction']): string {
  return direction === 'zh_vi' ? word.meaningVi : `${word.hanzi}\u0000${word.pinyin}`;
}

export function createChoiceOptions(
  correctWord: PracticeWord,
  allWords: readonly PracticeWord[],
  direction: PracticeConfig['direction'],
  random: () => number = Math.random,
): PracticeWord[] {
  const usedLabels = new Set([answerLabel(correctWord, direction)]);
  const candidates = allWords.filter((word) => word.id !== correctWord.id);
  const preferred = correctWord.partOfSpeech
    ? candidates.filter((word) => word.partOfSpeech === correctWord.partOfSpeech)
    : [];
  const ordered = [...preferred, ...candidates.filter((word) => !preferred.includes(word))];
  const distractors: PracticeWord[] = [];

  for (const candidate of ordered) {
    const label = answerLabel(candidate, direction);
    if (usedLabels.has(label)) {
      continue;
    }

    usedLabels.add(label);
    distractors.push(candidate);
    if (distractors.length === 3) {
      break;
    }
  }

  if (distractors.length !== 3) {
    throw new PracticeUnavailableError(
      'Không đủ đáp án khác nhau để tạo câu trắc nghiệm. Hãy bổ sung từ có nghĩa hoặc chữ Hán khác.',
    );
  }

  return shuffle([correctWord, ...distractors], random);
}

function normalizePinyin(value: string): { sound: string; tones: string } {
  let sound = '';
  let tones = '';
  const toneMarks = new Map([
    ['\u0304', '1'],
    ['\u0301', '2'],
    ['\u030c', '3'],
    ['\u0300', '4'],
  ]);

  for (const character of value.toLocaleLowerCase().replace(/\s+/gu, '').normalize('NFD')) {
    if (character === '\u0308') {
      sound = sound.replace(/u$/u, 'ü');
    } else if (toneMarks.has(character)) {
      tones += toneMarks.get(character);
    } else if (/\p{M}/u.test(character)) {
      continue;
    } else if (/[0-5]/u.test(character)) {
      tones += character;
    } else {
      sound += character;
    }
  }

  return { sound, tones };
}

function hasExplicitTone(value: string): boolean {
  return /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]|[1-5]/iu.test(value);
}

export function suggestTypedMatch(
  userAnswer: string,
  question: Pick<PracticeQuestionData, 'hanzi' | 'pinyin'>,
  direction: PracticeConfig['direction'],
): PracticeSuggestion {
  if (direction === 'zh_vi') {
    return 'not_checked';
  }

  const answer = userAnswer.trim();
  if (answer === question.hanzi) {
    return 'hanzi';
  }

  const normalizedAnswer = normalizePinyin(answer);
  const normalizedExpected = normalizePinyin(question.pinyin);
  if (
    normalizedAnswer.sound === normalizedExpected.sound &&
    normalizedAnswer.tones === normalizedExpected.tones
  ) {
    return 'pinyin';
  }

  if (normalizedAnswer.sound === normalizedExpected.sound) {
    return hasExplicitTone(answer) ? 'tone_mismatch' : 'pinyin_tone_unchecked';
  }

  return 'incorrect';
}
