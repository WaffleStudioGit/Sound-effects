import { describe, expect, it } from 'vitest';
import { dailyPrompts, dateKey, deal, diveNumber, shiftDate } from './daily';
import { editDistance, keyOf, matchAnswer } from './match';
import { applyStats, depthOf, judge } from './play';
import { buildPrompt, PROMPTS } from './prompts';
import { EMPTY_STATS, freshSave } from './storage';
import { PROMPTS_PER_DIVE, TIERS, zoneFor } from './tiers';
import type { Prompt, Tier } from './types';

function collisions(prompt: Prompt): string[] {
  const owner = new Map<string, string>();
  const problems: string[] = [];
  for (const answer of prompt.answers) {
    for (const name of [answer.name, ...answer.aliases]) {
      const key = keyOf(name);
      if (!key) {
        problems.push(`${prompt.id}: empty name "${name}"`);
        continue;
      }
      const previous = owner.get(key);
      if (previous && previous !== answer.name) {
        problems.push(`${prompt.id}: "${name}" matches ${previous} and ${answer.name}`);
      } else {
        owner.set(key, answer.name);
      }
    }
  }
  return problems;
}

describe('answer matching', () => {
  it('ignores case, articles, and punctuation', () => {
    const movie = PROMPTS.find((prompt) => prompt.id === 'long-movie');
    expect(movie).toBeTruthy();
    if (!movie) return;
    expect(judge(movie, '  The Godfather! ').kind).toBe('correct');
    expect(keyOf('Avengers: Endgame')).toBe(keyOf('avengers endgame'));
  });

  it('folds world war numerals and c++ onto the listed answers', () => {
    const war = PROMPTS.find((prompt) => prompt.id === 'war');
    const language = PROMPTS.find((prompt) => prompt.id === 'programming-language');
    expect(war && judge(war, 'ww2')).toMatchObject({ kind: 'correct' });
    expect(war && judge(war, 'World War II')).toMatchObject({ kind: 'correct' });
    expect(language && judge(language, 'C++')).toMatchObject({ kind: 'correct' });
    expect(language && judge(language, 'c#')).toMatchObject({ kind: 'correct', answer: { tier: 'schooler' } });
    expect(language && judge(language, 'html')).toMatchObject({ kind: 'correct', answer: { tier: 'clever' } });
  });

  it('accepts a single transposition and rejects an empty guess', () => {
    const movie = PROMPTS.find((prompt) => prompt.id === 'long-movie');
    expect(movie && judge(movie, 'oppenhiemer')).toMatchObject({ kind: 'correct', exact: false });
    expect(movie && judge(movie, '   ').kind).toBe('empty');
    expect(movie && judge(movie, 'definitely not a film').kind).toBe('unknown');
    expect(editDistance('salmon', 'salomn', 2)).toBe(1);
  });

  it('refuses to guess when two answers are equally close', () => {
    const prompt = buildPrompt({
      id: 'ambiguous',
      category: 'Culture',
      text: 'Name a test',
      plankton: 'stone; store',
      schooler: 'other',
      rare: 'further',
      deep: 'furthest',
      krillion: [['rarest', 'A fact.']],
    });
    expect(matchAnswer(prompt, 'stome')).toEqual({ kind: 'ambiguous' });
  });
});

describe('the prompt bank', () => {
  it('has a full week of categories and no overlapping answers', () => {
    expect(PROMPTS.length).toBeGreaterThanOrEqual(21);
    const categories = new Set(PROMPTS.map((prompt) => prompt.category));
    expect(categories.size).toBeGreaterThanOrEqual(7);
    const problems = PROMPTS.flatMap(collisions);
    expect(problems).toEqual([]);
    for (const prompt of PROMPTS) {
      const counts = new Map<Tier, number>();
      for (const answer of prompt.answers) counts.set(answer.tier, (counts.get(answer.tier) ?? 0) + 1);
      expect(counts.get('plankton') ?? 0, prompt.id).toBeGreaterThanOrEqual(4);
      expect(counts.get('schooler') ?? 0, prompt.id).toBeGreaterThanOrEqual(4);
      expect(counts.get('rare') ?? 0, prompt.id).toBeGreaterThanOrEqual(4);
      expect(counts.get('deep') ?? 0, prompt.id).toBeGreaterThanOrEqual(4);
      expect(counts.get('krillion') ?? 0, prompt.id).toBeGreaterThanOrEqual(3);
      for (const answer of prompt.answers) {
        if (answer.tier === 'krillion') expect(answer.fact, answer.name).toBeTruthy();
        expect(TIERS[answer.tier].points).toBeGreaterThan(0);
      }
    }
  });
});

describe('the daily dive', () => {
  it('numbers 3 December 2026 as dive 141 in Detroit', () => {
    expect(dateKey(new Date('2026-12-03T20:50:00Z'))).toBe('2026-12-03');
    expect(dateKey(new Date('2026-12-04T04:30:00Z'))).toBe('2026-12-03');
    expect(dateKey(new Date('2026-12-04T05:30:00Z'))).toBe('2026-12-04');
    expect(diveNumber('2026-07-16')).toBe(1);
    expect(diveNumber('2026-12-03')).toBe(141);
    expect(shiftDate('2026-12-03', -1)).toBe('2026-12-02');
  });

  it('deals seven different categories and never repeats a prompt the next day', () => {
    for (let day = 1; day <= 40; day++) {
      const today = dailyPrompts(day);
      const tomorrow = dailyPrompts(day + 1);
      expect(today).toHaveLength(PROMPTS_PER_DIVE);
      expect(new Set(today.map((prompt) => prompt.category)).size).toBe(PROMPTS_PER_DIVE);
      expect(new Set(today.map((prompt) => prompt.id)).size).toBe(PROMPTS_PER_DIVE);
      const overlap = today.filter((prompt) => tomorrow.some((next) => next.id === prompt.id));
      expect(overlap, `day ${day}`).toEqual([]);
    }
    expect(dailyPrompts(141).map((prompt) => prompt.id)).toEqual(dailyPrompts(141).map((prompt) => prompt.id));
  });

  it('keeps a seeded deal stable', () => {
    const first = deal(4, PROMPTS).map((prompt) => prompt.id);
    expect(deal(4, PROMPTS).map((prompt) => prompt.id)).toEqual(first);
  });
});

describe('scoring', () => {
  it('turns points into depth and keeps a streak across calendar days', () => {
    const prompt = PROMPTS[0];
    const correct = judge(prompt, prompt.answers[0].name);
    expect(correct.kind).toBe('correct');
    if (correct.kind !== 'correct') return;
    const save = freshSave({
      dateKey: '2026-12-03',
      dive: 141,
      mode: 'daily',
      promptIds: [prompt.id],
    });
    save.outcomes = [
      {
        promptId: prompt.id,
        answer: correct.answer.name,
        tier: correct.answer.tier,
        points: TIERS[correct.answer.tier].points,
        misses: 1,
      },
    ];
    save.done = true;
    expect(depthOf(save.outcomes)).toBe(TIERS[correct.answer.tier].points * 10);
    const once = applyStats(EMPTY_STATS, save);
    expect(once.played).toBe(1);
    expect(once.currentStreak).toBe(1);
    const next = applyStats(once, { ...save, dateKey: '2026-12-04' });
    expect(next.currentStreak).toBe(2);
    expect(next.bestStreak).toBe(2);
    const skipped = applyStats(next, { ...save, dateKey: '2026-12-06' });
    expect(skipped.currentStreak).toBe(1);
    expect(skipped.bestStreak).toBe(2);
    expect(zoneFor(0).name).toBe('Sunlight Zone');
    expect(zoneFor(7000).name).toBe('Hadal Zone');
    expect(zoneFor(1000).name).toBe('Midnight Zone');
  });
});
