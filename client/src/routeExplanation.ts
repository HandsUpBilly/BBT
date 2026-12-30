import type { ActionLogEntry } from './types';
export function routeExplanation(log: ActionLogEntry[]): string {
  const rolls: string[] = [];
  for (const entry of log) {
    if (entry.kind === 'move') {
      if (entry.dodgeTarget) rolls.push(`${entry.dodgeTarget}+ dodge${entry.dodgeSkillReroll ? ' (Dodge reroll included)' : ''}`);
      if (entry.isGfi) rolls.push('2+ rush');
      if (entry.pickupTarget) rolls.push(`${entry.pickupTarget}+ pickup`);
    } else if (entry.kind === 'handoff' || entry.kind === 'pass-catch') rolls.push(`${entry.catchTarget}+ catch`);
    else if (entry.kind === 'pass') rolls.push(`${entry.passTarget}+ pass`);
    else if (entry.kind === 'block') rolls.push('block outcome');
    else if (entry.kind === 'foul') rolls.push('foul injury outcome');
  }
  const probability = ((log.at(-1)?.cumulativeProb ?? 1) * 100).toFixed(1);
  return rolls.length ? `Your route required ${rolls.join(', ')}: ${probability}% success.` : 'Your route required no rolls: 100% success.';
}
