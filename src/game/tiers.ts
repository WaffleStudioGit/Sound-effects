import type { Tier } from './types';

export interface TierInfo {
  id: Tier;
  label: string;
  points: number;
  blurb: string;
  color: string;
  ink: string;
  square: string;
}

export const METERS_PER_POINT = 10;
export const PROMPTS_PER_DIVE = 7;
export const SECONDS_PER_PROMPT = 25;
export const MAX_POINTS = 100 * PROMPTS_PER_DIVE;
export const MAX_DEPTH = MAX_POINTS * METERS_PER_POINT;

export const TIERS: Record<Tier, TierInfo> = {
  plankton: {
    id: 'plankton',
    label: 'Plankton',
    points: 10,
    blurb: 'The answer everybody gives.',
    color: '#8ee6b0',
    ink: '#06301a',
    square: '🟩',
  },
  clever: {
    id: 'clever',
    label: 'Too Clever',
    points: 15,
    blurb: 'Technically right. Nice try.',
    color: '#ffd166',
    ink: '#3d2a00',
    square: '🟨',
  },
  schooler: {
    id: 'schooler',
    label: 'Schooler',
    points: 30,
    blurb: 'Swimming with the school.',
    color: '#63ccff',
    ink: '#02283d',
    square: '🟦',
  },
  rare: {
    id: 'rare',
    label: 'Rare',
    points: 60,
    blurb: 'Genuinely uncommon.',
    color: '#b79bff',
    ink: '#1d0a4d',
    square: '🟪',
  },
  deep: {
    id: 'deep',
    label: 'Deep Cut',
    points: 85,
    blurb: 'Hardly anyone goes there.',
    color: '#ff8fc7',
    ink: '#4a0428',
    square: '🟥',
  },
  krillion: {
    id: 'krillion',
    label: 'One in a Krillion',
    points: 100,
    blurb: 'Hand-picked rarest of the rare.',
    color: '#ff8a6b',
    ink: '#3d0e00',
    square: '🦐',
  },
};

export const TIER_ORDER: Tier[] = ['plankton', 'clever', 'schooler', 'rare', 'deep', 'krillion'];

export const MISS_SQUARE = '⬛';

export interface Zone {
  name: string;
  from: number;
  flavor: string;
}

export const ZONES: Zone[] = [
  { name: 'Sunlight Zone', from: 0, flavor: 'Still splashing around with the plankton.' },
  { name: 'Twilight Zone', from: 200, flavor: 'The light is fading. Lanternfish country.' },
  { name: 'Midnight Zone', from: 1000, flavor: 'Pitch black. Anglerfish are watching.' },
  { name: 'Abyssal Zone', from: 4000, flavor: 'Crushing pressure, near-freezing water, and you.' },
  { name: 'Hadal Zone', from: 6000, flavor: 'Trench depth. Almost nobody makes it down here.' },
];

export function zoneFor(depth: number): Zone {
  let zone = ZONES[0];
  for (const z of ZONES) if (depth >= z.from) zone = z;
  return zone;
}

export function formatMeters(depth: number): string {
  return `${Math.round(depth).toLocaleString('en-US')} m`;
}
