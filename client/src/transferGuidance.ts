import type { GameState, Position } from './types';
import { attacksTopEndZone } from './teamPresentation';
import { key, computePassRange } from './bfs';

export function transferGuidance(state: GameState, destination?: Position): string | null {
  if (!state.pendingHandoff && !state.pendingPass) return null;
  const carrier = state.pieces.find(piece => piece.id === state.selectedPieceId);
  if (!carrier) return null;
  const position = destination ?? state.committedPath.at(-1) ?? carrier.position;
  const walked = [...state.walkedSquares, ...(destination ? state.pathPreview.map(step => step.pos) : [])];
  const pickedUp = state.ballPosition && walked.some(square => key(square) === key(state.ballPosition!));
  if (!carrier.hasBall && !pickedUp) return 'Pick up the ball before choosing a receiver. Ending here would spend this activation without transferring the ball.';
  if (state.objective === 'touchdown' && position.row === (attacksTopEndZone(carrier.team) ? 0 : 25)) return null;
  const passRange = state.pendingPass ? computePassRange(position) : null;
  const receiver = state.pieces.some(piece => piece.id !== carrier.id && piece.team === carrier.team
    && !piece.down && !piece.hasBall && (passRange ? passRange.has(key(piece.position)) : Math.max(Math.abs(piece.position.col - position.col), Math.abs(piece.position.row - position.row)) === 1));
  if (state.pendingPass) return receiver ? null : 'Move within passing range of a standing teammate before choosing a receiver.';
  return receiver ? null : 'Move beside a standing teammate first. Ending here would spend this activation without a hand-off.';
}
