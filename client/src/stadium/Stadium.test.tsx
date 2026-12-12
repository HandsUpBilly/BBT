import { cleanup, fireEvent, render, renderHook, screen, act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { allScenarios } from '../scenarios';
import { defaultSeries } from '../series';
import { ScenarioSelect } from '../ScenarioSelect';
import { Pitch } from '../Pitch';
import { makeScenarioState } from '../useGameState';
import { ViewSwitch } from './ViewSwitch';
import { playerPortraitFor } from '../playerPortraits';
import { usePresentation, type Presentation } from './usePresentation';

const display: Presentation = {
  view: 'stadium', stadium: true, motion: false, lights: true, sound: false, change: vi.fn(),
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  history.replaceState(null, '', '/');
});

describe('Stadium presentation', () => {
  it('defaults to Stadium, honours a temporary link and stores only explicit choices', () => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => data.set(k, v),
    });
    expect(renderHook(usePresentation).result.current.view).toBe('stadium');
    history.replaceState(null, '', '/?view=classic&other=1#here');
    const { result } = renderHook(usePresentation);
    expect(result.current.stadium).toBe(false);
    expect(data.size).toBe(0);
    act(() => result.current.change({ lights: false }));
    history.replaceState(null, '', '/');
    expect(renderHook(usePresentation).result.current.view).toBe('stadium');
    history.replaceState(null, '', '/?view=stadium&other=1#here');
    act(() => result.current.change({ view: 'classic' }));
    expect(location.search + location.hash).toBe('?view=classic&other=1#here');
    history.replaceState(null, '', '/');
    expect(renderHook(usePresentation).result.current.view).toBe('classic');
    act(() => result.current.change({ view: 'stadium' }));
    history.replaceState(null, '', '/');
    expect(renderHook(usePresentation).result.current).toMatchObject({ view: 'stadium', lights: false });
  });

  it('keeps switching in memory with blocked storage', () => {
    vi.stubGlobal('localStorage', {
      getItem() { throw Error('blocked'); },
      setItem() { throw Error('blocked'); },
    });
    const { result } = renderHook(usePresentation);
    expect(result.current.view).toBe('stadium');
    act(() => result.current.change({ view: 'classic' }));
    expect(result.current.stadium).toBe(false);
  });

  it.each(['broken JSON', '{"view":"unknown"}'])('uses Stadium with invalid storage (%s)', value => {
    vi.stubGlobal('localStorage', { getItem: () => value });
    expect(renderHook(usePresentation).result.current.view).toBe('stadium');
  });

  it('does not count a different guest as the current player', () => {
    const board = { ...allScenarios[0], freePlay: true };
    const series = { ...defaultSeries, scenarioIds: [board.id] };
    const onPlay = vi.fn();
    render(<ScenarioSelect display={display} series={series} scenarios={[board]}
      onStartSeries={vi.fn()} onPlay={onPlay} onLeaderboard={vi.fn()} onSeriesLeaderboard={vi.fn()}
      onAdmin={vi.fn()} onHelp={vi.fn()} onSettings={vi.fn()} onAbout={vi.fn()} userMenu={null}
      isAdmin={false} progress={{ series: [], scenarios: { [board.id]: [{
        id: 'another-device', name: 'Another guest', scenarioId: board.id, probability: .75,
        diceCount: 1, date: '2026-01-01', moves: [],
      }] } }} />);
    expect(screen.getByText('0 / 1 played')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Free Play' }));
    expect(screen.getByText('Not played, 1 ranked')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(onPlay).toHaveBeenCalledWith(board);
  });

  it('accepts a legacy preview URL without changing the saved interface', () => {
    const setItem = vi.fn();
    vi.stubGlobal('localStorage', { getItem: () => '{"view":"classic"}', setItem });
    history.replaceState(null, '', '/?view=arena');
    const { result } = renderHook(usePresentation);
    expect(result.current.view).toBe('stadium');
    expect(setItem).not.toHaveBeenCalled();
    act(() => result.current.change({ lights: false }));
    expect(JSON.parse(setItem.mock.calls[0][1])).toEqual({ view: 'classic', lights: false, motion: true });
    act(() => result.current.change({ view: 'classic' }));
    expect(location.search).toBe('?view=classic');
  });

  it('opens saved Arena sessions in Stadium with two interface choices', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => '{"view":"arena","camera":"table","motion":false}',
      setItem: vi.fn(),
    });
    const { result } = renderHook(usePresentation);
    expect(result.current).toMatchObject({ view: 'stadium', lights: true, motion: false });
    render(<ViewSwitch display={result.current} />);
    expect(screen.getAllByRole('button').map(button => button.textContent)).toEqual(['Classic', 'Stadium']);
    expect(screen.getByRole('button', { name: 'Stadium' }).getAttribute('aria-pressed')).toBe('true');
  });

  it.each(allScenarios)('preserves the playable squares on $id', scenario => {
    const state = makeScenarioState(scenario);
    const props = {
      state, onSquareClick: vi.fn(), onPieceClick: vi.fn(), onSquareHover: vi.fn(), onSquareLeave: vi.fn(),
    };
    const { container, rerender } = render(<Pitch {...props} />);
    const controls = () => Array.from(container.querySelectorAll('[data-square]'), el => [
      el.getAttribute('data-square'), el.getAttribute('aria-label'), el.getAttribute('tabindex'),
    ]);
    const classic = controls();
    expect(classic).toHaveLength(390);
    rerender(<Pitch {...props} display={display} />);
    expect(controls()).toEqual(classic);
    const portraits = () => Array.from(container.querySelectorAll('img.piece__portrait'),
      image => image.getAttribute('src')).sort();
    const roster = scenario.pieces.map(p => playerPortraitFor(p.team, p.role)).sort();
    expect(portraits()).toEqual(roster);
    expect(container.querySelector('canvas')).toBeNull();
    rerender(<Pitch {...props} display={{ ...display, lights: false, zoom: 2, reverse: true }} />);
    expect(portraits()).toEqual(roster);
    expect(container.querySelector('canvas')).toBeNull();
    expect(controls()).toEqual([...classic].reverse());
  });
});
