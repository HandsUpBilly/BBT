import { describe, it, expect } from 'vitest';
import { makeState, humanThrower, humanCatcher } from './test/gameState';
import { applyHandoffAction } from './useGameState';
import { transferGuidance } from './transferGuidance';

describe('hand-off confirmation guidance', () => {
  it('warns before ending out of range without changing activation or probability', () => {
    const state = applyHandoffAction(makeState([humanThrower(), humanCatcher()]), 'thrower');
    const before = structuredClone(state);
    expect(transferGuidance(state)).toContain('spend this activation');
    expect(state).toEqual(before);
  });
  it('accepts a standing adjacent teammate even after their activation', () => {
    const state = applyHandoffAction(makeState([humanThrower(), humanCatcher({ position: { col: 7, row: 9 }, activated: true })]), 'thrower');
    expect(transferGuidance(state)).toBeNull();
  });
  it('does not accept a downed receiver or a carrier without the loose ball', () => {
    const state = applyHandoffAction(makeState([humanThrower(), humanCatcher({ position: { col: 7, row: 9 }, down: true })]), 'thrower');
    expect(transferGuidance(state)).toContain('standing teammate');
    state.pieces[0].hasBall = false;
    expect(transferGuidance(state)).toContain('Pick up the ball');
  });
});

it('permits a touchdown instead of trapping a declared hand-off at the scoring square', () => {
  const state = applyHandoffAction(makeState([humanThrower(), humanCatcher()]), 'thrower');
  expect(transferGuidance(state, { col: 7, row: 0 })).toBeNull();
});

it('allows a pass from the current position to an in-range receiver', () => {
  const state = applyHandoffAction(makeState([humanThrower(), humanCatcher()]), 'thrower');
  state.pendingHandoff = false;
  state.pendingPass = true;
  expect(transferGuidance(state)).toBeNull();
});

it('recognises a pickup in the route being confirmed without mutating the ball', () => {
  const state = applyHandoffAction(makeState([humanThrower({ hasBall: false }), humanCatcher()], 'human', { col: 7, row: 9 }), 'thrower');
  state.pathPreview = [{ pos: { col: 7, row: 9 }, requiresDodge: false, dodgeTarget: null, isGfi: false, pickupTarget: 3 }];
  expect(transferGuidance(state, { col: 7, row: 9 })).toBeNull();
  expect(state.ballPosition).toEqual({ col: 7, row: 9 });
  expect(state.pieces[0].hasBall).toBe(false);
});
