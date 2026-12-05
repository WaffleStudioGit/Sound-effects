import type { Answer, Prompt, PromptDef, Tier } from './types';
import { PROMPT_DEFS } from './prompts.data';

function groups(raw: string | undefined): string[][] {
  if (!raw) return [];
  return raw
    .split(';')
    .map((chunk) => chunk.split('|').map((name) => name.trim()).filter(Boolean))
    .filter((names) => names.length > 0);
}

export function buildPrompt(def: PromptDef): Prompt {
  const answers: Answer[] = [];
  const add = (tier: Tier, names: string[], fact?: string) => {
    answers.push({ name: names[0], tier, aliases: names.slice(1), fact });
  };
  addGroups('plankton', def.plankton);
  addGroups('clever', def.clever);
  addGroups('schooler', def.schooler);
  addGroups('rare', def.rare);
  addGroups('deep', def.deep);
  for (const [names, fact] of def.krillion) add('krillion', splitNames(names), fact);

  function addGroups(tier: Tier, raw: string | undefined) {
    for (const names of groups(raw)) add(tier, names);
  }

  return {
    id: def.id,
    category: def.category,
    text: def.text,
    note: def.note,
    answers,
  };
}

function splitNames(raw: string): string[] {
  return raw.split('|').map((name) => name.trim()).filter(Boolean);
}

export const PROMPTS: Prompt[] = PROMPT_DEFS.map(buildPrompt);

export function promptById(id: string): Prompt | undefined {
  return PROMPTS.find((prompt) => prompt.id === id);
}
