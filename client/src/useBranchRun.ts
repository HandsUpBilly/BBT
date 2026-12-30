/**
 * React wrapper over the pure branch run in branchRun.ts.
 *
 * Deliberately thin: every transition is a pure `BranchRun -> BranchRun`, so
 * this hook is a `useState` and a handful of callbacks. All the behaviour worth
 * testing lives in branchRun.ts and is tested without React.
 *
 * The returned shape deliberately mirrors `useGameState` — same `state`, same
 * handler names, same signatures — so `App` can pick between the two models
 * with one line instead of forking every call site. `state` is the *viewed*
 * branch's board, which is what the pitch draws.
 *
 * This is the standard game model. Before a block splits the board it behaves
 * as a single line; afterward it authors the Parallel Universes together.
 */

import { useCallback, useMemo, useState } from 'react';
import { navigate, type Navigation, type Transition } from './runNavigation';
import type { GameState } from './types';
import { applySquareHover, applySquareLeave } from './useGameState';
import {
  branchStrip,
  branchTreeView,
  cancelActivation,
  chooseBlockTarget,
  chooseHandoffTarget,
  choosePassTarget,
  choosePush,
  clickSquare,
  concedeBranch,
  declareBlock,
  declareHandoff,
  declarePass,
  declareFoul,
  chooseFoulTarget,
  isBlockPending,
  isRunComplete,
  runSummary,
  resetBranchActivation,
  resetBranchToPoint,
  resetMovement,
  selectBranch,
  splitOnBlock,
  startRun,
  updateViewedState,
  viewedLine,
} from './branchRun';

type StateUpdate = GameState | ((prev: GameState) => GameState);

export function useBranchRun(initialState: GameState) {
  const [{ run, notice }, setNavigation] = useState<Navigation>(() => ({ run: startRun(initialState) }));
  const setRun = useCallback((change: Transition) => {
    setNavigation(previous => navigate(previous, change));
  }, []);

  const viewed = viewedLine(run);

  // Recomputed whenever the run changes, which is what keeps branch weights
  // honest while the player authors: improving one branch moves the others.
  const summary = useMemo(() => runSummary(run), [run]);
  const strip = useMemo(() => branchStrip(run), [run]);
  const tree = useMemo(() => branchTreeView(run), [run]);

  /**
   * `useGameState`-shaped setter.
   *
   * A whole `GameState` means "start again from this board" — loading a
   * scenario or resetting a puzzle — so it restarts the run. An updater
   * function edits the viewed branch only, as an escape hatch; it bypasses
   * lockstep, so it is not the way to author play.
   */
  const setState = useCallback((next: StateUpdate) => {
    setRun(prev => (typeof next === 'function'
      ? updateViewedState(prev, next as (prev: GameState) => GameState)
      : startRun(next)));
  }, [setRun]);

  return {
    // ── useGameState-compatible surface ──
    state: viewed.state,
    setState,
    handleSquareClick: useCallback((col: number, row: number) => {
      setRun(prev => clickSquare(prev, { col, row }));
    }, [setRun]),
    // Hover is preview-only, so update only the viewed universe.
    handleSquareHover: useCallback((col: number, row: number) => {
      setRun(prev => updateViewedState(prev, state => applySquareHover(state, { col, row })));
    }, [setRun]),
    handleSquareLeave: useCallback(() => {
      setRun(prev => updateViewedState(prev, applySquareLeave));
    }, [setRun]),
    handleCancelSelection: useCallback(() => setRun(cancelActivation), [setRun]),
    handleResetMovement: useCallback(() => setRun(resetMovement), [setRun]),
    handleHandoffAction: useCallback((pieceId: string) => {
      setRun(prev => declareHandoff(prev, pieceId));
    }, [setRun]),
    handleHandoffTarget: useCallback((col: number, row: number) => {
      setRun(prev => chooseHandoffTarget(prev, { col, row }));
    }, [setRun]),
    handlePassAction: useCallback((pieceId: string) => {
      setRun(prev => declarePass(prev, pieceId));
    }, [setRun]),
    handlePassTarget: useCallback((col: number, row: number) => {
      setRun(prev => choosePassTarget(prev, { col, row }));
    }, [setRun]),
    handleFoulAction: useCallback((pieceId: string) => {
      setRun(prev => declareFoul(prev, pieceId));
    }, [setRun]),
    handleFoulTarget: useCallback((col: number, row: number) => {
      setRun(prev => chooseFoulTarget(prev, { col, row }));
    }, [setRun]),
    handleBlockAction: useCallback((pieceId: string, isBlitz: boolean) => {
      setRun(prev => declareBlock(prev, pieceId, isBlitz));
    }, [setRun]),
    handleBlockTarget: useCallback((col: number, row: number) => {
      setRun(prev => chooseBlockTarget(prev, { col, row }));
    }, [setRun]),
    handlePushChoice: useCallback((col: number, row: number, followUp?: boolean) => {
      setRun(prev => choosePush(prev, { col, row }, followUp));
    }, [setRun]),

    // ── branch-only surface ──
    run,
    notice,
    dismissNotice: useCallback(() => setNavigation(({ run }) => ({ run })), []),
    summary,
    strip,
    tree,
    complete: isRunComplete(run),
    hasSplit: Object.values(run.lines).some(line => line.split !== null),
    /** A block has been targeted and is waiting for splitOnBlock — see blockPending. */
    blockPending: isBlockPending(run),
    /** Roll the declared block: splits the viewed branch's group into its board states. */
    handleResolveBlock: useCallback(() => setRun(splitOnBlock), [setRun]),
    handleSelectBranch: useCallback((id: string) => {
      setRun(prev => selectBranch(prev, id));
    }, [setRun]),
    handleConcedeBranch: useCallback((id: string) => {
      setRun(prev => concedeBranch(prev, id));
    }, [setRun]),
    handleResetBranch: useCallback((id: string) => {
      setRun(prev => resetBranchActivation(prev, id));
    }, [setRun]),
    handleResetBranchToPoint: useCallback((id: string) => {
      setRun(prev => resetBranchToPoint(prev, id));
    }, [setRun]),
  };
}
