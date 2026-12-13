import { it, expect } from 'vitest';
import { routeExplanation } from './routeExplanation';
import type { ActionLogEntry } from './types';

it('uses the recorded cumulative probability rather than recomputing rerolls', () => {
  const entry = { kind: 'move', dodgeTarget: 3, dodgeSkillReroll: false, isGfi: false, actionProb: 2 / 3, cumulativeProb: 2 / 3 } as ActionLogEntry;
  expect(routeExplanation([entry])).toBe('Your route required 3+ dodge: 66.7% success.');
  expect(routeExplanation([])).toBe('Your route required no rolls: 100% success.');
});
