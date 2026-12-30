import type { ActionLogEntry, Position } from './types';

export function pitchCalls(entries: readonly ActionLogEntry[]) {
  const calls: { label: string; at: Position }[] = [];
  for (const e of entries) {
    const add = (label: string, at = e.to) => calls.push({ label, at });
    switch (e.kind) {
      case 'block': add(e.isBlitz ? 'Blitz' : 'Block'); break;
      case 'handoff': add('Hand-off', e.from); add('Catch'); break;
      case 'pass': add('Pass', e.from); break;
      case 'pass-catch': add('Catch'); break;
      case 'foul': add('Foul'); break;
      case 'move':
        if (e.dodgeTarget) add('Dodge');
        if (e.isGfi) add('Rush');
        if (e.pickupTarget) add('Pick-up');
    }
  }
  return calls;
}
