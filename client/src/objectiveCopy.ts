import type { Objective } from './types';

const OBJECTIVE_TEXT: Record<Objective, string> = {
  touchdown: 'Score a touchdown this turn.',
  'crowd-surf': 'Push an opposing player into the crowd this turn.',
  'injure-by-foul': 'Injure an opposing player with a foul this turn.',
};

export function puzzleObjectiveText(objective: Objective = 'touchdown'): string {
  return OBJECTIVE_TEXT[objective];
}

/** The objective already has its own line on the Stadium match cards. */
export function matchDescription(description: string, objective: Objective = 'touchdown'): string {
  if (objective === 'touchdown') return description.replace(/^OBJECTIVE:\s*Score a touchdown\.\s*/i, '');
  return description.replace(/^OBJECTIVE:\s*/i, '');
}

/** Shared player-facing explanation of how every puzzle is scored. */
export const OBJECTIVE_GUIDANCE =
  "Find the sequence of moves with the highest probability of meeting the puzzle's stated objective.";
