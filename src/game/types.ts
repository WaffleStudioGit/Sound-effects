export type Tier = 'plankton' | 'clever' | 'schooler' | 'rare' | 'deep' | 'krillion';

export type Category =
  | 'Geography'
  | 'Nature'
  | 'Science'
  | 'Screen'
  | 'Games'
  | 'Food'
  | 'History'
  | 'Sports'
  | 'Culture'
  | 'Tech';

/**
 * Authoring format for a prompt. Each tier is a `;`-separated list of
 * answers, and each answer may carry `|`-separated aliases:
 * `"Eswatini|Swaziland; Lesotho"`.
 */
export interface PromptDef {
  id: string;
  category: Category;
  text: string;
  note?: string;
  plankton: string;
  clever?: string;
  schooler: string;
  rare: string;
  deep: string;
  /** Hand-picked rarest answers, each with a fun fact: [names, fact]. */
  krillion: [names: string, fact: string][];
}

export interface Answer {
  name: string;
  tier: Tier;
  aliases: string[];
  fact?: string;
}

export interface Prompt {
  id: string;
  category: Category;
  text: string;
  note?: string;
  answers: Answer[];
}

export interface Outcome {
  promptId: string;
  /** Canonical answer that was accepted, or null when time ran out. */
  answer: string | null;
  tier: Tier | null;
  points: number;
  fact?: string;
  misses: number;
}
