import { expect, it } from 'vitest';
import { applyBlockAction, applyBlockTarget, applyClick, applyPushChoice, makeScenarioState } from './useGameState';
import { splitOnBlock, startRun } from './branchRun';
import { scenarios } from './scenarios';
import { allSeries, resolveSeriesScenarios } from './series';

const series = allSeries.find(s => s.id === 'chain-reaction')!;
const challenges = resolveSeriesScenarios(series, scenarios);

it('publishes three ordered puzzles in Chain Reaction', () => {
  expect(series.published).toBe(true);
  expect(challenges.map(c => c.id)).toEqual(['scenario-chain-1', 'scenario-chain-2', 'scenario-chain-3']);
});

it.each([1, 2, 3])('verifies a touchdown through %i occupied ranks on both push outcomes', ranks => {
  const pos = (row: number) => ({ col: 7, row });
  const initial = makeScenarioState(challenges[ranks - 1]);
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
