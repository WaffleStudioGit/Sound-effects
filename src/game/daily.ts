import { PROMPTS_PER_DIVE } from './tiers';
import type { Prompt } from './types';
import { PROMPTS } from './prompts';

/** Dive 1 is 16 July 2026, which makes 3 December 2026 dive 141. */
export const DIVE_EPOCH_UTC = Date.UTC(2026, 6, 16);
export const TIME_ZONE = 'America/Detroit';

const schedule = new Map<number, Prompt[]>();

export function dateKey(now = new Date(), timeZone = TIME_ZONE): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function formatDate(key: string): string {
  const [year, month, day] = key.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function shiftDate(key: string, days: number): string {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

export function diveNumber(key: string): number {
  const [year, month, day] = key.split('-').map(Number);
  const utc = Date.UTC(year, month - 1, day);
  return Math.round((utc - DIVE_EPOCH_UTC) / 86_400_000) + 1;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], rand: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function byCategory(prompts: Prompt[]): Map<string, Prompt[]> {
  const groups = new Map<string, Prompt[]>();
  for (const prompt of prompts) {
    const list = groups.get(prompt.category);
    if (list) list.push(prompt);
    else groups.set(prompt.category, [prompt]);
  }
  return groups;
}

/** Seven prompts, one per category. `avoid` drops ids when a category still has another. */
export function deal(seed: number, prompts: Prompt[], avoid: string[] = []): Prompt[] {
  const skip = new Set(avoid);
  const rand = mulberry32(seed >>> 0);
  const groups = byCategory(prompts);
  const chosen: Prompt[] = [];
  for (const category of shuffle([...groups.keys()], rand)) {
    if (chosen.length >= PROMPTS_PER_DIVE) break;
    const list = shuffle(groups.get(category) ?? [], rand);
    chosen.push(list.find((prompt) => !skip.has(prompt.id)) ?? list[0]);
  }
  return chosen;
}

/** The daily set. Consecutive dives never share a prompt. */
export function dailyPrompts(dive: number, prompts: Prompt[] = PROMPTS): Prompt[] {
  const target = Math.max(1, Math.floor(dive));
  const cache = prompts === PROMPTS ? schedule : new Map<number, Prompt[]>();
  for (let day = 1; day <= target; day++) {
    if (cache.has(day)) continue;
    const previous = day > 1 ? cache.get(day - 1) : undefined;
    cache.set(day, deal(day, prompts, previous ? previous.map((prompt) => prompt.id) : []));
  }
  return cache.get(target) ?? [];
}
