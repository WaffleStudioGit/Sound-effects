import type { Answer, Prompt } from './types';

const FOLDS: Record<string, string> = {
  ø: 'o',
  æ: 'ae',
  œ: 'oe',
  ß: 'ss',
  ł: 'l',
  đ: 'd',
  ð: 'd',
  þ: 'th',
  ı: 'i',
};

const WORD_SWAPS: Record<string, string> = {
  st: 'saint',
  mt: 'mount',
  ft: 'fort',
  dr: 'doctor',
  vs: 'versus',
  '2': 'two',
  ii: 'two',
  '3': 'three',
  iii: 'three',
};

/** Lowercase, strip accents and punctuation, and unify common abbreviations. */
export function normalize(raw: string): string {
  const base = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[øæœßłđðþı]/g, (ch) => FOLDS[ch] ?? ch)
    .replace(/c\+\+/g, 'cplusplus')
    .replace(/f#/g, 'fsharp')
    .replace(/c#/g, 'csharp')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/&/g, ' and ')
    .replace(/['’`´.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/^(the|a|an) (?=\S)/, '');
  return base
    .split(' ')
    .map((word) => WORD_SWAPS[word] ?? word)
    .join(' ');
}

/** Comparison key: the normalized text with spaces removed. */
export function keyOf(raw: string): string {
  return normalize(raw).replace(/ /g, '');
}

/** Damerau-Levenshtein distance (adjacent transpositions count as one edit), capped at `max + 1`. */
export function editDistance(a: string, b: string, max: number): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prevPrev: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, prevPrev[j - 2] + 1);
      }
      row.push(value);
      if (value < rowMin) rowMin = value;
    }
    if (rowMin > max) return max + 1;
    prevPrev = prev;
    prev = row;
  }
  return prev[b.length];
}

function typoBudget(key: string): number {
  if (/\d/.test(key)) return 0;
  if (key.length < 5) return 0;
  if (key.length < 9) return 1;
  return 2;
}

export type MatchResult =
  | { kind: 'match'; answer: Answer; exact: boolean }
  | { kind: 'ambiguous' }
  | { kind: 'none' };

const indexCache = new WeakMap<Prompt, Map<string, Answer>>();

export function answerIndex(prompt: Prompt): Map<string, Answer> {
  let index = indexCache.get(prompt);
  if (!index) {
    index = new Map();
    for (const answer of prompt.answers) {
      for (const name of [answer.name, ...answer.aliases]) {
        const key = keyOf(name);
        if (key && !index.has(key)) index.set(key, answer);
      }
    }
    indexCache.set(prompt, index);
  }
  return index;
}

export function matchAnswer(prompt: Prompt, typed: string): MatchResult {
  const key = keyOf(typed);
  if (!key) return { kind: 'none' };
  const index = answerIndex(prompt);

  const exact = index.get(key);
  if (exact) return { kind: 'match', answer: exact, exact: true };

  const budget = typoBudget(key);
  if (budget === 0) return { kind: 'none' };

  let best: Answer | null = null;
  let bestDistance = budget + 1;
  let tied = false;
  for (const [candidate, answer] of index) {
    const allowed = Math.min(budget, typoBudget(candidate));
    if (allowed === 0) continue;
    const distance = editDistance(key, candidate, allowed);
    if (distance > allowed) continue;
    if (distance < bestDistance) {
      best = answer;
      bestDistance = distance;
      tied = false;
    } else if (distance === bestDistance && answer !== best) {
      tied = true;
    }
  }
  if (!best) return { kind: 'none' };
  if (tied) return { kind: 'ambiguous' };
  return { kind: 'match', answer: best, exact: false };
}
