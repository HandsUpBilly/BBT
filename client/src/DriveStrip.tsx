import type { ActionLogEntry, GameState, Position } from './types';
import { applyHandoffTarget, applyPassTarget, pathPreviewProb } from './useGameState';
import './DriveStrip.css';

interface Props {
  state: GameState;
  tutorial: boolean;
  transfer?: { kind: 'pass' | 'handoff'; position: Position } | null;
  motion?: boolean;
}

function action(e: ActionLogEntry) {
  switch (e.kind) {
    case 'block': return e.pushes?.length ? 'Push' : e.isBlitz ? 'Blitz' : 'Block';
    case 'pass': return 'Pass';
    case 'pass-catch': return 'Catch';
    case 'handoff': return 'Hand-off';
    case 'foul': return 'Foul';
    case 'move': return e.pickupTarget ? 'Pick-up' : e.dodgeTarget ? 'Dodge' : e.isGfi ? 'Rush' : 'Move';
  }
}

function currentAction(s: GameState) {
  if (s.phase !== 'playing') return s.phase === 'touchdown' ? 'Touchdown' : 'Complete';
  if (s.pendingBlockResolution) return 'Push ' + ((s.pendingBlockResolution.pushes?.length ?? 0) + 1);
  if (s.blockChoice || s.isBlockTargeting || s.pendingBlock) return s.blockChoice?.isBlitz || s.pendingBlockIsBlitz ? 'Blitz' : 'Block';
  if (s.isPassTargeting) return 'Pass';
  if (s.isHandoffTargeting) return 'Hand-off';
  if (s.pendingFoul || s.isFoulTargeting) return 'Foul';
  const step = s.pathPreview.find(p => p.requiresDodge || p.isGfi || p.pickupTarget);
  if (step) return step.requiresDodge ? 'Dodge' : step.isGfi ? 'Rush' : 'Pick-up';
  if (s.selectedPieceId && s.actionLog.length === s.activationLogStart) return 'Move';
  const last = s.actionLog.at(-1);
  return last ? action(last) : 'Ready';
}

// Only a proposed leg or transfer can turn over here. A weighted block
// branch, the preceding line and a foul's injury odds are different measures.
function riskPreview(s: GameState, transfer: Props['transfer']) {
  if (s.pendingBlockResolution || s.blockChoice || s.phase !== 'playing') return null;
  if (transfer) {
    const after = transfer.kind === 'pass' ? applyPassTarget(s, transfer.position) : applyHandoffTarget(s, transfer.position);
    const steps = after.actionLog.slice(s.actionLog.length);
    if (steps.length) return 1 - steps.reduce((p, e) => p * e.actionProb, 1);
  }
  if (s.pathPreview.length) return 1 - pathPreviewProb(s.pathPreview, s.dodgeRerollAvailability);
  if (s.selectedPieceId && s.committedPath.length) {
    const moves = s.actionLog.slice(s.activationLogStart).filter(e => e.kind === 'move');
    if (moves.length) return 1 - moves.reduce((p, e) => p * e.actionProb, 1);
  }
  return null;
}

export function DriveStrip({ state, transfer, tutorial, motion }: Props) {
  const log = state.actionLog;
  const risk = riskPreview(state, transfer);
  const value = Math.min(100, Math.max(0, (risk ?? 0) * 100));
  const text = value > 0 && value < .05 ? '<0.1' : value < 100 && value >= 99.95 ? '>99.9' : Number(value.toFixed(1));
  const label = currentAction(state);
  return <div className="drive-strip" data-motion={motion === false ? 'off' : undefined}>
    {tutorial && <strong className="drive-lesson">Tutorial</strong>}
    <span className="drive-action" role="status">{label} · {log.length}</span>
    <span className="drive-track" aria-label="Recent actions" role="list">
      {log.slice(-18).map((e, i) => <span role="listitem" key={log.length - Math.min(log.length, 18) + i}
        title={e.pieceName + ' · ' + action(e)} aria-label={action(e)} data-kind={e.kind}
        data-risk={e.actionProb < 1} />)}
    </span>
    <span className="drive-gauge" data-level={risk === null ? 'idle' : value >= 30 ? 'high' : value >= 10 ? 'medium' : 'low'}
      title="Chance of turnover on the proposed move or transfer">
      <svg viewBox="0 0 40 24" aria-hidden="true">
        <path d="M3 21a17 17 0 0 1 34 0" fill="none" stroke="#465955" strokeWidth="5"/>
        <path d="M3 21a17 17 0 0 1 34 0" pathLength="100" fill="none" stroke="currentColor" strokeWidth="5" strokeDasharray="100" strokeDashoffset={100-value}/>
        <path d="M20 21H6" stroke="white" strokeWidth="2.5" style={{ transformOrigin: '20px 21px', transform: 'rotate(' + value * 1.8 + 'deg)' }}/>
      </svg>
      <span>Turnover {risk === null ? '·' : text + '%'}</span>
    </span>
  </div>;
}
