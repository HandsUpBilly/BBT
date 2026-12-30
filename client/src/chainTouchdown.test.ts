import { expect, it } from 'vitest';
import { seriesMembershipErrors, validateScenario } from '../../shared/scenarioValidation.js';
import { validateScoreSubmission } from '../../shared/scoreValidation.js';
import { key } from './bfs';
import {
  activeLines, chooseBlockTarget, chooseHandoffTarget, choosePush, clickSquare,
  declareBlock, declareHandoff, runSummary, selectBranch, splitOnBlock, startRun,
  toSubmissionTree, unresolvedLines, viewedLine, type BranchRun,
} from './branchRun';
import { scenarios } from './scenarios';
import { allSeries, resolveSeriesScenarios } from './series';
import type { Position } from './types';
import { applyClick, makeScenarioState } from './useGameState';

const series = allSeries.find(s => s.id === 'chain-reaction')!;
const challenges = resolveSeriesScenarios(series, scenarios);
const at = (col: number, row: number) => ({ col, row });
const start = (index: number) => startRun(makeScenarioState(challenges[index]));

it('publishes four one-turn touchdowns in order, with no one-block scorer', () => {
  expect(series.name).toBe('One Turn Touchdowns');
  expect(series.published).toBe(true);
  expect(seriesMembershipErrors(series, allSeries, scenarios)).toEqual([]);
  expect(challenges.map(c => c.id)).toEqual([1, 2, 3, 4].map(i => 'scenario-chain-' + i));
  for (const [i, puzzle] of challenges.entries()) {
    expect(validateScenario(puzzle)).toEqual([]);
    expect(puzzle.freePlay).toBe(false);
    expect(puzzle.objective).toBe('touchdown');
    const initial = makeScenarioState(puzzle);
    const attack = initial.pieces.filter(piece => piece.team === initial.activeTeam);
    // One block can displace each player by at most one row. Count every
    // potential receiver and both rushes, even on a completely clear pitch.
    const deficits = attack.map(piece => {
      expect(piece.position.row).toBeGreaterThanOrEqual(13);
      const selected = applyClick(initial, piece.position);
      return piece.position.row - selected.remainingMa - selected.remainingGfi;
    });
    expect(Math.min(...deficits)).toBe([2, 3, 3, 4][i]);
  }
});

function move(run: BranchRun, ...waypoints: Position[]) {
  for (const point of waypoints) run = clickSquare(run, point);
  return clickSquare(run, waypoints.at(-1)!);
}

function push(run: BranchRun, ...path: Position[]) {
  expect(viewedLine(run).state.blockChoice).not.toBeNull();
  run = splitOnBlock(run);
  for (const [i, point] of path.entries()) {
    expect(viewedLine(run).state.pushTargetKeys.has(key(point))).toBe(true);
    run = choosePush(run, point, i === path.length - 1 ? false : undefined);
  }
  expect(viewedLine(run).state.pendingBlockResolution).toBeNull();
  return run;
}

function block(run: BranchRun, attacker: string, target: Position, ...path: Position[]) {
  return push(chooseBlockTarget(declareBlock(run, attacker, false), target), ...path);
}

function finish(run: BranchRun, blocks: number, goal: Position) {
  // A standing marker changes the dodge or catch. Finish the lines that
  // stopped following the viewed branch when their rolls diverged.
  for (const { id } of unresolvedLines(run)) {
    if (run.lines[id].state.phase !== 'playing') continue;
    run = selectBranch(run, id);
    const state = viewedLine(run).state;
    const runner = state.pieces.find(piece => piece.id === 'Runner')!;
    if (state.isHandoffTargeting) run = chooseHandoffTarget(run, runner.position);
    if (!viewedLine(run).state.selectedPieceId) run = clickSquare(run, runner.position);
    run = clickSquare(run, goal);
  }
  expect(activeLines(run)).toHaveLength(2 ** blocks);
  for (const { state } of activeLines(run)) {
    expect(state.phase).toBe('touchdown');
    const runner = state.pieces.find(piece => piece.id === 'Runner')!;
    expect(runner.hasBall).toBe(true);
    expect(runner.position).toEqual(goal);
    const hits = state.actionLog.filter(entry => entry.kind === 'block');
    expect(hits).toHaveLength(blocks);
    for (const hit of hits) {
      const advance = hit.pushes?.find(step => step.pieceId === runner.id);
      expect(advance).toBeDefined();
      expect(advance!.to.row).toBe(advance!.from.row - 1);
    }
    expect(state.actionLog.filter(e => e.pieceName === runner.name && e.isGfi)).toHaveLength(2);
  }
  const { score, expectedDice } = runSummary(run);
  expect(score).toBeGreaterThan(0);
  const submission = validateScoreSubmission({
    name: 'Coach', probability: score, diceCount: expectedDice, tree: toSubmissionTree(run),
  });
  expect(submission.probability).toBeCloseTo(score, 12);
}

function openingBlitz() {
  const target = at(6, 12);
  let run = chooseBlockTarget(declareBlock(start(0), 'Blocker', true), target);
  run = clickSquare(run, at(5, 11));
  return push(chooseBlockTarget(run, target), at(7, 13), at(8, 13), at(9, 12));
}

it('leaving the gap open forces the next push onto empty grass', () => {
  const run = clickSquare(openingBlitz(), at(5, 11));
  for (const { state } of activeLines(run)) {
    const selected = applyClick(state, at(9, 12));
    expect([...selected.reachableKeys].some(k => k.endsWith(',0'))).toBe(false);
  }
  const next = splitOnBlock(chooseBlockTarget(declareBlock(run, 'east-0', false), at(10, 12)));
  for (const { state } of activeLines(next)) {
    expect(state.pushTargetKeys).toEqual(new Set(['9,11']));
  }
});

it('uses the rest of the blitz to close the gap for the second push', () => {
  let run = move(openingBlitz(), at(6, 10), at(8, 10), at(9, 11));
  run = block(run, 'east-0', at(10, 12), at(9, 12), at(8, 11));
  finish(run, 2, at(8, 0));
});

it('changes targets after a knockdown and delivers the ball from the backfield', () => {
  const target = at(5, 12);
  let run = chooseBlockTarget(declareBlock(start(1), 'Blocker', true), target);
  run = clickSquare(run, at(4, 11));
  run = push(chooseBlockTarget(run, target), at(6, 13), at(7, 13), at(8, 12));
  run = move(run, at(5, 10), at(6, 10), at(7, 11));
  run = move(run, at(8, 14), at(9, 13), at(9, 12), at(8, 11));

  // Re-block the first Orc if standing. The other line cannot replay this
  // target, so it gets a different support move and a fresh defender.
  const standing = activeLines(run).find(line => !line.state.pieces.find(p => p.id === 'Defender')!.down)!;
  const fallen = activeLines(run).find(line => line.id !== standing.id)!;
  for (const line of [standing, fallen]) {
    run = selectBranch(run, line.id);
    if (line === fallen) run = move(run, at(6, 14), at(4, 13), at(4, 11), at(5, 10), at(6, 11));
    run = block(run, 'west-0', line === fallen ? at(6, 12) : at(6, 13), at(7, 12), at(8, 12), at(9, 11));
    run = block(run, 'east-0', at(8, 12), at(9, 11), at(10, 10));
    run = move(declareHandoff(run, 'Thrower'), at(11, 14), at(11, 11));
  }
  finish(run, 3, at(10, 0));
});

it('closes both sides of the line and scores without a blitz', () => {
  expect(challenges[2].enabledActions).toEqual(['move', 'block']);
  let run = move(start(2), at(2, 13), at(3, 11), at(4, 10), at(5, 10), at(6, 11));
  run = move(run, at(3, 13), at(3, 11), at(4, 10), at(5, 11));
  run = move(run, at(11, 13), at(10, 12), at(9, 11));
  run = block(run, 'Blocker', at(5, 12), at(6, 12), at(7, 13), at(8, 13), at(9, 12));
  run = block(run, 'west-0', at(7, 13), at(8, 12), at(9, 12), at(10, 11));
  run = block(run, 'east-0', at(9, 12), at(10, 11), at(11, 10));
  finish(run, 3, at(11, 0));
});

it('uses a displaced teammate as the third blocker and saves the blitz for the screen', () => {
  let run = move(start(3), at(12, 13), at(11, 11), at(10, 10), at(9, 10), at(8, 11));
  run = move(run, at(11, 13), at(11, 11), at(10, 10), at(9, 11));
  run = move(run, at(2, 13), at(3, 12));
  run = block(run, 'Blocker', at(9, 12), at(8, 12), at(7, 13), at(6, 13), at(5, 12));
  run = block(run, 'east-0', at(4, 12), at(5, 12), at(6, 11));
  run = block(run, 'link-1', at(6, 12), at(6, 11), at(5, 10));
  run = chooseBlockTarget(declareBlock(run, 'Sweep', true), at(4, 10));
  run = clickSquare(clickSquare(clickSquare(run, at(2, 13)), at(2, 12)), at(3, 11));
  run = push(chooseBlockTarget(run, at(4, 10)), at(5, 10), at(6, 9));
  run = clickSquare(run, at(3, 11));
  finish(run, 4, at(7, 0));
});
