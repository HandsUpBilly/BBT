import { cleanup, fireEvent, render, renderHook, screen, act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { allScenarios } from '../scenarios';
import { defaultSeries } from '../series';
import { ScenarioSelect } from '../ScenarioSelect';
import { Pitch } from '../Pitch';
import { makeScenarioState } from '../useGameState';
import { sculpt } from '../arena/sculpt';
import { paintFigure, SIZE } from './figure';
import { usePresentation, type Presentation } from './usePresentation';

const display: Presentation = {
  view: 'stadium', stadium: true, motion: false, camera: 'table', sound: false, change: vi.fn(),
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  history.replaceState(null, '', '/');
});

describe('Stadium presentation', () => {
  it('defaults to Classic, honours a temporary link and stores only explicit choices', () => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => data.set(k, v),
    });
    expect(renderHook(usePresentation).result.current.view).toBe('classic');
    history.replaceState(null, '', '/?view=stadium&other=1#here');
    const { result } = renderHook(usePresentation);
    expect(result.current.stadium).toBe(true);
    expect(data.size).toBe(0);
    act(() => result.current.change({ camera: 'overhead' }));
    history.replaceState(null, '', '/');
    expect(renderHook(usePresentation).result.current.view).toBe('classic');
    history.replaceState(null, '', '/?view=stadium&other=1#here');
    act(() => result.current.change({ view: 'classic' }));
    expect(location.search + location.hash).toBe('?view=classic&other=1#here');
    act(() => result.current.change({ view: 'stadium' }));
    history.replaceState(null, '', '/');
    expect(renderHook(usePresentation).result.current).toMatchObject({ view: 'stadium', camera: 'overhead' });
  });

  it('keeps switching in memory with blocked storage', () => {
    vi.stubGlobal('localStorage', {
      getItem() { throw Error('blocked'); },
      setItem() { throw Error('blocked'); },
    });
    const { result } = renderHook(usePresentation);
    act(() => result.current.change({ view: 'stadium' }));
    expect(result.current.stadium).toBe(true);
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

  it('renders a transparent, team-specific model', () => {
    const red = paintFigure('orc', 'lineman');
    const blue = paintFigure('human', 'thrower');
    expect(blue).toHaveLength(SIZE * SIZE * 4);
    expect(blue[3]).toBe(0);
    expect(blue[(64 * SIZE + 64) * 4 + 3]).toBe(255);
    expect(blue.some((v, i) => v !== red[i])).toBe(true);
  });

  it('changes mesh projection with yaw, pose, role and kit', () => {
    const rest = sculpt('human','lineman',72,.4,.25);
    for (const pose of [
      sculpt('human','lineman',72,2,.25),
      sculpt('human','lineman',72,.4,.25,'run',.25),
      sculpt('human','thrower',72,.4,.25),
      sculpt('orc','lineman',72,.4,.25),
    ]) {
      expect(pose[3]).toBe(0);
      expect(pose.some((n,i) => n !== rest[i])).toBe(true);
      expect(pose.some((n,i) => i%4 === 3 && n === 255)).toBe(true);
    }
  });

  it.each(allScenarios)('preserves the playable squares on $id', scenario => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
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
    expect(container.querySelectorAll('canvas.miniature')).toHaveLength(scenario.pieces.length);
    rerender(<Pitch {...props} display={{ ...display, camera: 'overhead' }} />);
    expect(container.querySelector('canvas.miniature')).toBeNull();
    expect(controls()).toEqual(classic);
    rerender(<Pitch {...props} display={{ ...display, view: 'arena' }} />);
    expect(controls()).toEqual(classic);
    expect(container.querySelectorAll('canvas.arena-model')).toHaveLength(scenario.pieces.length);
    rerender(<Pitch {...props} display={{ ...display, view: 'arena', reverse: true }} />);
    expect(controls()).toEqual([...classic].reverse());
  });
});
