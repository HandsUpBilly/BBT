import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StadiumContext } from './stadium/context';
import { benchmarks, storyboard } from './stadium/storyboard';
import { PlayDiagram } from './PlayDiagram';
import { ActionLogDetail } from './ActionLogDetail';
import { buildMovementRoutes } from './playDiagramRoutes';
import type { ActionLogEntry, Scenario } from './types';

const scenario: Scenario = {
  id: 'diagram-test',
  name: 'Diagram Test',
  description: 'A completed play.',
  activeTeam: 'human',
  pieces: [
    {
      id: 'runner', team: 'human', role: 'catcher', name: 'Runner',
      ma: 7, st: 3, ag: 3, pa: 4, av: 8, skills: [],
      position: { col: 7, row: 6 }, hasBall: true,
    },
    {
      id: 'thrower', team: 'human', role: 'thrower', name: 'Thrower',
      ma: 6, st: 3, ag: 3, pa: 3, av: 8, skills: ['Pass'],
      position: { col: 8, row: 5 }, hasBall: false,
    },
    {
      id: 'defender', team: 'orc', role: 'lineman', name: 'Defender',
      ma: 5, st: 3, ag: 3, pa: 4, av: 9, skills: [],
      position: { col: 6, row: 10 }, hasBall: false,
    },
  ],
};

const actionLog: ActionLogEntry[] = [
  {
    kind: 'move', pieceName: 'Runner', pieceRole: 'catcher',
    from: { col: 7, row: 6 }, to: { col: 7, row: 7 }, steps: 1,
    dodgeTarget: null, isGfi: false, actionProb: 1, cumulativeProb: 1,
  },
  {
    kind: 'move', pieceName: 'Runner', pieceRole: 'catcher',
    from: { col: 7, row: 7 }, to: { col: 7, row: 8 }, steps: 1,
    dodgeTarget: null, isGfi: false, actionProb: 1, cumulativeProb: 1,
  },
  {
    kind: 'pass', pieceName: 'Thrower', pieceRole: 'thrower',
    receiverName: 'Runner', receiverRole: 'catcher',
    from: { col: 8, row: 5 }, to: { col: 7, row: 8 },
    passTarget: 3, rangeBand: 'quick', dodgeTarget: null, isGfi: false,
    actionProb: 2 / 3, cumulativeProb: 2 / 3,
  },
  {
    kind: 'pass-catch', pieceName: 'Runner', pieceRole: 'catcher',
    from: { col: 7, row: 8 }, to: { col: 7, row: 8 },
    catchTarget: 3, dodgeTarget: null, isGfi: false,
    actionProb: 2 / 3, cumulativeProb: 4 / 9,
  },
  {
    kind: 'block', isBlitz: false, pieceName: 'Runner', pieceRole: 'catcher',
    receiverName: 'Defender', receiverRole: 'lineman',
    from: { col: 7, row: 9 }, to: { col: 6, row: 10 }, diceCount: 1,
    picker: 'attacker', outcomeProbs: {
      'attacker-down': 1 / 6, 'both-down': 1 / 6, push: 1 / 6,
      'defender-stumbles': 1 / 6, 'defender-down': 1 / 6,
    },
    acceptedFaces: ['push'], resolvedFace: 'push', dodgeTarget: null, isGfi: false,
    pushes: [
      { pieceId: 'defender', from: { col: 6, row: 10 }, to: { col: 6, row: 11 } },
      { pieceId: 'screen', from: { col: 6, row: 11 }, to: { col: 6, row: 12 } },
    ],
    actionProb: 1 / 6, cumulativeProb: 2 / 27,
  },
];

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Stadium playback', () => {
  it('steps through the catch and both displacements without changing an earlier frame', () => {
    const extra = { ...scenario.pieces[2], id: 'screen', name: 'Screen', position: { col: 6, row: 11 } };
    const board = { ...scenario, pieces: [...scenario.pieces,extra] };
    const original = JSON.stringify([board,actionLog]);
    const frames = storyboard(board,actionLog)!;
    expect(frames).toHaveLength(actionLog.length + 1);
    expect(frames[1].players[0].position.row).toBe(7);
    expect(frames[4].players[0].hasBall).toBe(true);
    expect(frames[4].players.slice(2).map(p => p.position.row)).toEqual([10,11]);
    expect(frames[5].players.slice(2).map(p => p.position.row)).toEqual([11,12]);
    expect(JSON.stringify([board,actionLog])).toBe(original);
  });

  it('compares only recorded routes and keeps the film score immutable on a rewind', () => {
    const leader = {
      id: 'someone', name: 'Other', scenarioId: scenario.id, diceCount: 1, moves: [],
      date: '2026-01-01', probability: .88, playLog: actionLog.slice(0,2),
    };
    const prior = { ...leader, id: 'mine', name: 'Me', probability: .04 };
    expect(benchmarks([leader],[]).personal).toBeUndefined();
    const {container} = render(<StadiumContext.Provider value={{
      motion: false, rankings: [prior,leader], localIds: ['mine'], compare: true,
    }}>
      <ActionLogDetail replay scenario={scenario} actionLog={actionLog} />
    </StadiumContext.Provider>);
    expect(screen.getByText(/New personal best/)).toBeTruthy();
    expect(screen.getByRole('button',{name:'Routes'}).getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelector('canvas')).toBeNull();
    const slider = screen.getByRole('slider', { name: 'Replay step' }) as HTMLInputElement;
    expect(slider.value).toBe('1');
    expect(slider.max).toBe(String(actionLog.length + 1));
    const movement = () => container.querySelector('[data-route-kind="movement"]')?.getAttribute('points');
    const cursor = () => container.querySelector('.play-diagram__cursor circle');
    expect(movement()).toBe('148,168 168,168 188,168');
    expect(container.querySelectorAll('[data-route-kind="pass"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-route-kind="push"]')).toHaveLength(2);
    expect(cursor()).toBeNull();
    fireEvent.change(slider, {target:{ value:'2' }});
    expect(cursor()?.getAttribute('cx')).toBe('168');
    expect(movement()).toBe('148,168 168,168 188,168');
    fireEvent.change(slider, {target:{ value:slider.max }});
    expect(cursor()?.getAttribute('cx')).toBe(String(28 + 20 * actionLog.at(-1)!.to.row));
    fireEvent.change(slider, {target:{ value:'1' }});
    expect(cursor()).toBeNull();
    expect(container.querySelectorAll('[data-route-kind="push"]')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button',{name:'Pitch'}));
    expect(container.querySelectorAll('.film-player img')).toHaveLength(scenario.pieces.length);
    expect(screen.getByText('Starting formation')).toBeTruthy();
    expect(container.querySelector('.submit-modal__cum-value')?.textContent).toBe('7.4%');
    fireEvent.click(screen.getByRole('button',{name:'Compare'}));
    expect(screen.getByText(/Top route · Other · 88.0%/)).toBeTruthy();
    expect(screen.getByText(/previous best · 4.0%/)).toBeTruthy();
    expect(container.querySelectorAll('.play-diagram')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button',{name:'Pitch'}));
    expect(screen.getByText('Starting formation')).toBeTruthy();
  });
});

describe('buildMovementRoutes', () => {
  it('joins contiguous committed steps and starts a new route after a gap', () => {
    const separatedStep: ActionLogEntry = {
      kind: 'move', pieceName: 'Runner', pieceRole: 'catcher',
      from: { col: 5, row: 12 }, to: { col: 5, row: 13 }, steps: 1,
      dodgeTarget: null, isGfi: false, actionProb: 1, cumulativeProb: 1,
    };

    const routes = buildMovementRoutes([...actionLog, separatedStep]);

    expect(routes).toEqual([
      {
        pieceName: 'Runner',
        points: [{ col: 7, row: 6 }, { col: 7, row: 7 }, { col: 7, row: 8 }],
      },
      {
        pieceName: 'Runner',
        points: [{ col: 5, row: 12 }, { col: 5, row: 13 }],
      },
    ]);
  });
});

describe('PlayDiagram', () => {
  it('scrubs recorded moves without altering the score or the source actions', () => {
    const original = JSON.stringify(actionLog);
    const { container } = render(<ActionLogDetail replay scenario={scenario} actionLog={actionLog} />);
    const routes = () => container.querySelectorAll('[data-route-kind]');
    const total = routes().length;
    const slider = screen.getByRole('slider', { name: 'Replay step' });
    fireEvent.click(screen.getByRole('button', { name: 'Replay' }));
    expect(routes()).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    fireEvent.change(slider, { target: { value: '1' } });
    expect(routes()).toHaveLength(1);
    fireEvent.change(slider, { target: { value: String(actionLog.length) } });
    expect(routes()).toHaveLength(total);
    expect(JSON.stringify(actionLog)).toEqual(original);
  });

  it('renders the starting formation and the actions from this completed run', () => {
    const { container } = render(<PlayDiagram scenario={scenario} actionLog={actionLog} />);

    expect(screen.getByRole('img', { name: /1 movement route, 1 pass, 1 block/i })).toBeTruthy();
    expect(container.querySelectorAll('.play-diagram__player--active')).toHaveLength(2);
    expect(container.querySelectorAll('.play-diagram__player--opposition')).toHaveLength(1);
    expect(container.querySelectorAll('[data-route-kind="movement"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-route-kind="pass"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-route-kind="handoff"]')).toHaveLength(0);
    expect(container.querySelectorAll('[data-route-kind="block"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-route-kind="push"]')).toHaveLength(2);
    expect(container.querySelector('.play-diagram__ball')).not.toBeNull();

    // The diagram follows the live landscape pitch: state rows increase to
    // the right and state columns increase down the page.
    expect(container.querySelector('[data-route-kind="movement"]')?.getAttribute('points'))
      .toBe('148,168 168,168 188,168');
  });

  it('keeps a human scoring route at the left end of the landscape review', () => {
    const humanScore: ActionLogEntry[] = [{
      kind: 'move', pieceName: 'Runner', pieceRole: 'catcher',
      from: { col: 14, row: 1 }, to: { col: 14, row: 0 }, steps: 1,
      dodgeTarget: null, isGfi: false, actionProb: 1, cumulativeProb: 1,
    }];

    const { container } = render(<PlayDiagram scenario={scenario} actionLog={humanScore} />);

    expect(container.querySelector('[data-route-kind="movement"]')?.getAttribute('points'))
      .toBe('48,308 28,308');
  });

  it('transposes row/col onto x/y for a portrait review instead of mirroring either axis', () => {
    const { container } = render(
      <PlayDiagram scenario={scenario} actionLog={actionLog} orientation="portrait" />
    );

    // Same three squares as the landscape case above, but with row/col swapped
    // between x and y — not reversed, per the point() comment's warning.
    expect(container.querySelector('[data-route-kind="movement"]')?.getAttribute('points'))
      .toBe('168,148 168,168 168,188');
  });
});
