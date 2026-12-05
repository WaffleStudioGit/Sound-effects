import type { Outcome } from './types';

export interface DaySave {
  dateKey: string;
  dive: number;
  mode: 'daily' | 'practice';
  promptIds: string[];
  outcomes: Outcome[];
  done: boolean;
  recorded: boolean;
}

export interface Stats {
  played: number;
  bestDepth: number;
  krillions: number;
  currentStreak: number;
  bestStreak: number;
  lastDate: string | null;
  history: { date: string; depth: number }[];
}

export const EMPTY_STATS: Stats = {
  played: 0,
  bestDepth: 0,
  krillions: 0,
  currentStreak: 0,
  bestStreak: 0,
  lastDate: null,
  history: [],
};

const DAY_KEY = 'krillion.day.v1';
const PRACTICE_KEY = 'krillion.practice.v1';
const STATS_KEY = 'krillion.stats.v1';

function bin(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

function read(key: string): unknown {
  const raw = bin()?.getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    bin()?.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode and full disks both end up here. The dive still works.
  }
}

function isSave(value: unknown): value is DaySave {
  if (!value || typeof value !== 'object') return false;
  const save = value as DaySave;
  return typeof save.dateKey === 'string' && Array.isArray(save.promptIds) && Array.isArray(save.outcomes);
}

export function loadDaily(today: string): DaySave | null {
  const save = read(DAY_KEY);
  return isSave(save) && save.dateKey === today ? save : null;
}

export function saveDaily(save: DaySave): void {
  write(DAY_KEY, save);
}

export function loadPractice(): DaySave | null {
  const save = read(PRACTICE_KEY);
  return isSave(save) ? save : null;
}

export function savePractice(save: DaySave): void {
  write(PRACTICE_KEY, save);
}

export function loadStats(): Stats {
  const value = read(STATS_KEY);
  if (!value || typeof value !== 'object') return { ...EMPTY_STATS };
  const stats = value as Stats;
  return {
    ...EMPTY_STATS,
    ...stats,
    history: Array.isArray(stats.history) ? stats.history : [],
  };
}

export function saveStats(stats: Stats): void {
  write(STATS_KEY, stats);
}

export function freshSave(
  partial: Pick<DaySave, 'dateKey' | 'dive' | 'mode' | 'promptIds'>,
): DaySave {
  return { ...partial, outcomes: [], done: false, recorded: false };
}
