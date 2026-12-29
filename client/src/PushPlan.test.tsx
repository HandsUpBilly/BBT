// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { applyPushChoice, makeEmptyState } from './useGameState';
import { PushPlan } from './PushPlan';
import { RouteReadout } from './RouteReadout';

it('tracks the displaced player, legal exits and chosen exit without moving pieces early', () => {
  const state = makeEmptyState();
  const pos = (row: number) => ({ col: 5, row });
  state.pieces = ['A', 'B', 'C'].map((name, i) => ({
    id: name, name, team: 'human', position: pos(3 + i), ma: 6, st: 3, ag: 3,
    pa: 3, av: 9, skills: [], activated: false, down: false, hasBall: false,
  }));
  state.pendingBlockResolution = {
    attackerId: 'A', defenderId: 'B', defenderFrom: pos(4), resolvedFace: 'push',
    defenderFalls: false, offerFollowUp: true, isBlitz: false,
  };
  state.pushTargetKeys = new Set(['5,5']);
  const chain = applyPushChoice(state, pos(5));
  expect(chain.pieces).toBe(state.pieces);
  const { container, rerender, unmount } = render(<>
    <PushPlan state={chain} portrait reverse={false} />
    <RouteReadout state={chain} />
  </>);
  expect(container.textContent).toContain('Push 2 · C');
  expect(container.querySelectorAll('.push-plan__link')).toHaveLength(1);
  expect(container.querySelectorAll('.push-plan__option')).toHaveLength(3);
  rerender(<PushPlan state={chain} portrait={false} reverse chosen={pos(6)} />);
  expect(container.querySelectorAll('.push-plan__link')).toHaveLength(2);
  expect(Array.from(container.querySelectorAll('.push-plan__projection title'), el => el.textContent)).toEqual(['B', 'C']);
  expect(container.querySelectorAll('.push-plan__option')).toHaveLength(0);
  expect(container.querySelector('.push-plan__active')?.getAttribute('cx')).toBe('20.5');
  const resolved = applyPushChoice(chain, pos(6), false);
  expect(resolved.pieces.map(p => p.position)).toEqual([pos(3), pos(5), pos(6)]);
  rerender(<PushPlan state={resolved} portrait reverse={false} />);
  expect(container.querySelector('svg')).toBeNull();
  unmount();
});
