import type { GameState, Position, ActionLogEntry } from './types';
import { pathPreviewProb, applyHandoffTarget, applyPassTarget } from './useGameState';
import './RouteReadout.css';

function percent(value: number) {
  if (value > 0 && value < .0005) return '<0.1%';
  if (value < 1 && value >= .9995) return '>99.9%';
  return Number((100 * value).toFixed(1)) + '%';
}

interface Props {
  state: GameState;
  transfer?: { kind: 'handoff' | 'pass'; position: Position } | null;
}

function outcome(entry: ActionLogEntry) {
  switch (entry.kind) {
    case 'pass-catch': return entry.pieceName + ' · Catch ' + entry.catchTarget + '+';
    case 'pass': return entry.pieceName + ' · Pass ' + entry.passTarget + '+';
    case 'handoff': return entry.receiverName + ' · Hand-off catch ' + entry.catchTarget + '+';
    case 'block': return entry.receiverName + ' · ' + entry.resolvedFace.replaceAll('-', ' ');
    case 'foul': return entry.receiverName + ' · Injury ' + percent(entry.actionProb) + ' · Sent off ' + percent(entry.sendOffProbability);
    case 'move': return entry.pieceName + ' · Movement complete';
  }
}

// The active branch owns its own action log. A plotted waypoint is already
// included in that log, so only the outstanding preview can lower it further.
export function RouteReadout({ state, transfer }: Props) {
  const current = state.actionLog.at(-1)?.cumulativeProb ?? 1;
  const pending = state.pendingBlockResolution;
  const actor = state.pieces.find(p => p.id === (pending?.chainPieceId ?? pending?.defenderId ?? state.selectedPieceId));
  if (pending) {
    return <div className="route-key route-readout">
      <strong>Push {(pending.pushes?.length ?? 0) + 1} · {actor?.name}</strong>
      <span>Choose a highlighted destination</span>
    </div>;
  }
  if (!actor) {
    const last = state.actionLog.at(-1);
    if (!last || state.phase !== 'playing') return null;
    return <div className="route-readout" role="status">
      <strong>{outcome(last)}</strong>
      <span>Line {percent(current)} · Choose the next player</span>
    </div>;
  }
  // Use the same pure reducers as confirmation, including range and marking.
  const result = transfer?.kind === 'pass' ? applyPassTarget(state, transfer.position)
    : transfer ? applyHandoffTarget(state, transfer.position) : state;
  const transferSteps = result.actionLog.slice(state.actionLog.length);
  if (transferSteps.length) {
    const combined = transferSteps.reduce((chance, step) => chance * step.actionProb, 1);
    const label = transfer?.kind === 'pass' ? 'Pass' : 'Hand-off';
    return <div className="route-key route-readout" role="group" aria-label={label + ' on this line'}>
      <div className="route-readout__odds">
        <span>So far <b>{percent(current)}</b></span>
        <span>{label} <b>{percent(combined)}</b></span>
        <span>After <b>{percent(result.actionLog.at(-1)!.cumulativeProb)}</b></span>
      </div>
      <div className="route-readout__rolls" tabIndex={0}>{transferSteps.map(outcome).join(' · ')}</div>
    </div>;
  }
  const steps = state.pathPreview;
  const chance = pathPreviewProb(steps, state.dodgeRerollAvailability);
  const rolls = steps.flatMap(step => [
    step.dodgeTarget !== null && 'Dodge ' + step.dodgeTarget + '+',
    step.isGfi && 'Rush 2+',
    step.pickupTarget !== null && 'Pickup ' + step.pickupTarget + '+',
  ]).filter(Boolean);
  const reroll = steps.some(step => step.requiresDodge) && state.dodgeRerollAvailability > 0;
  const prompt = state.isPassTargeting || state.isHandoffTargeting ? 'Choose a receiver'
    : state.isBlockTargeting || state.isFoulTargeting ? 'Choose a target'
    : state.committedPath.length ? 'Extend or tap the last square'
    : 'Hollow dots planned · Filled dots walked';
  return (
    <div className="route-key route-readout" role="group" aria-label="Movement on this line">
      {steps.length ? <>
        <div className="route-readout__odds">
          <span>So far <b>{percent(current)}</b></span>
          <span>Next leg <b>{percent(chance)}</b></span>
          <span>With leg <b>{percent(current * chance)}</b></span>
        </div>
        <div className="route-readout__rolls" tabIndex={rolls.length ? 0 : undefined}>
          {reroll && <strong>Dodge reroll included · </strong>}
          {rolls.join(' · ') || 'No roll required'}
        </div>
      </> : <>
        <strong>{actor.name} · {state.remainingMa} MA · {state.remainingGfi} {state.remainingGfi === 1 ? 'rush' : 'rushes'} left</strong>
        <span>{prompt}</span>
      </>}
    </div>
  );
}
