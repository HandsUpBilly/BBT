import { expect, it } from 'vitest';
import { applyBlockAction, applyBlockTarget, applyClick, applyPushChoice, makeScenarioState } from './useGameState';
import { splitOnBlock, startRun } from './branchRun';
import type { Scenario, ScenarioPieceDef } from './types';

// Unpublished design fixtures for #455. The carrier starts one square
// beyond maximum range. Each extra rank adds an occupied link.
function challenge(ranks: number): Scenario {
  const pieces: ScenarioPieceDef[] = [];
  function add(id: string, col: number, row: number) {
    pieces.push({
      id, name: id, team: id === 'Defender' ? 'orc' : 'human', position: { col, row },
      ma: 6, st: 3, ag: 3, pa: 4, av: 9, skills: [], hasBall: id === 'Runner',
    });
  }
  add('Blocker', 7, 10 + ranks);
  add('Defender', 7, 9 + ranks);
  for (let i = 0; i < ranks; i++) {
    add('Left ' + i, 6, 9 + i);
    add(i === 0 ? 'Runner' : 'Link ' + i, 7, 9 + i);
    add('Right ' + i, 8, 9 + i);
  }
  return {
    id: 'chain-' + ranks, name: 'One square short ' + ranks, activeTeam: 'human',
    description: 'Push the carrier into scoring range.', pieces, objective: 'touchdown',
    enabledActions: ['move', 'block'],
  };
}

it.each([1, 2, 3])('verifies a touchdown through %i occupied ranks on both push outcomes', ranks => {
  const pos = (row: number) => ({ col: 7, row });
  const initial = makeScenarioState(challenge(ranks));
  expect(applyClick(initial, pos(9)).reachableKeys.has('7,0')).toBe(false);
  const declared = applyBlockTarget(applyBlockAction(initial, 'Blocker', false), pos(9 + ranks));
  const run = splitOnBlock(startRun(declared));
  const lines = Object.values(run.lines).filter(line => line.state.pendingBlockResolution);
  expect(lines).toHaveLength(2);
  for (const line of lines) {
    let state = line.state;
    for (let row = 8 + ranks; row >= 8; row--) {
      expect(state.pushTargetKeys.has('7,' + row)).toBe(true);
      state = applyPushChoice(state, pos(row), row === 8 ? false : undefined);
    }
    expect(state.pieces.find(p => p.id === 'Runner')?.position).toEqual(pos(8));
    const result = applyClick(applyClick(state, pos(8)), pos(0));
    expect(result.phase).toBe('touchdown');
    expect(result.actionLog.filter(e => e.isGfi)).toHaveLength(2);
    const marked = ranks === 1 && !line.state.pendingBlockResolution?.defenderFalls;
    expect(result.actionLog.flatMap(e => e.dodgeTarget ? [e.dodgeTarget] : [])).toEqual(marked ? [3] : []);
    expect(result.actionLog.at(-1)?.cumulativeProb).toBeCloseTo((marked ? 2 / 3 : 1) * 25 / 36);
  }
});
