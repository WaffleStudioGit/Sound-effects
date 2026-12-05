import { matchAnswer } from './match';
import { keyOf } from './match';
import { METERS_PER_POINT, MISS_SQUARE, TIERS } from './tiers';
import type { Answer, Outcome, Prompt } from './types';
import type { DaySave, Stats } from './storage';
import { shiftDate } from './daily';
import { formatMeters } from './tiers';

export type Guess =
  | { kind: 'empty' }
  | { kind: 'unknown' }
  | { kind: 'ambiguous' }
  | { kind: 'correct'; answer: Answer; exact: boolean };

export function judge(prompt: Prompt, typed: string): Guess {
  if (!keyOf(typed)) return { kind: 'empty' };
  const result = matchAnswer(prompt, typed);
  if (result.kind === 'none') return { kind: 'unknown' };
  if (result.kind === 'ambiguous') return { kind: 'ambiguous' };
  return { kind: 'correct', answer: result.answer, exact: result.exact };
}

export function depthOf(outcomes: Outcome[]): number {
  return outcomes.reduce((sum, outcome) => sum + outcome.points, 0) * METERS_PER_POINT;
}

export function missedOutcome(promptId: string, misses: number): Outcome {
  return { promptId, answer: null, tier: null, points: 0, misses };
}

export function correctOutcome(promptId: string, answer: Answer, misses: number): Outcome {
  return {
    promptId,
    answer: answer.name,
    tier: answer.tier,
    points: TIERS[answer.tier].points,
    fact: answer.fact,
    misses,
  };
}

export function applyStats(stats: Stats, save: DaySave): Stats {
  const depth = depthOf(save.outcomes);
  const krillions = save.outcomes.filter((outcome) => outcome.tier === 'krillion').length;
  const continued = stats.lastDate === shiftDate(save.dateKey, -1);
  const currentStreak = continued ? stats.currentStreak + 1 : 1;
  return {
    played: stats.played + 1,
    bestDepth: Math.max(stats.bestDepth, depth),
    krillions: stats.krillions + krillions,
    currentStreak,
    bestStreak: Math.max(stats.bestStreak, currentStreak),
    lastDate: save.dateKey,
    history: [...stats.history, { date: save.dateKey, depth }].slice(-30),
  };
}

export function shareText(save: DaySave): string {
  const squares = save.outcomes
    .map((outcome) => (outcome.tier ? TIERS[outcome.tier].square : MISS_SQUARE))
    .join('');
  const depth = depthOf(save.outcomes);
  return `Krillion #${save.dive}\n${squares}\n${formatMeters(depth)}`;
}
