import { useState } from 'react';
import type { GameState } from './types';
import { transferGuidance } from './transferGuidance';

interface Props {
  state: GameState;
  choosingAction: boolean;
  previewReady: boolean;
  routeArmed: boolean;
  transferReady: boolean;
  handoffLesson?: boolean;
  onRestart: () => void;
  onSkip: () => void;
}

/** Teaching follows actual game state, so legal alternative routes remain valid. */
export function CoachingPanel({ state, choosingAction, previewReady, routeArmed, transferReady, handoffLesson, onRestart, onSkip }: Props) {
  const [demo, setDemo] = useState(false);
  const [replay, setReplay] = useState(0);
  const step = transferReady ? 'Confirm the receiver below.'
    : choosingAction ? 'Choose an action below, then press Start.'
    : state.isHandoffTargeting ? 'Tap a highlighted teammate, then confirm the hand-off. Other players cannot receive here.'
    : state.isPassTargeting ? 'Tap a highlighted receiver, then confirm the pass.'
    : state.isBlockTargeting ? 'Tap a highlighted opponent to preview the block.'
    : state.pendingBlockResolution ? 'Choose a highlighted push square.'
    : previewReady ? 'Review the route and its rolls. Confirm move commits it; Edit route lets you change it.'
    : routeArmed ? 'Preview only. Tap the same destination again to add this segment to your route.'
    : state.pendingHandoff ? (transferGuidance(state) ? 'Move with the ball beside a standing teammate, then choose receiver below. Pan the pitch to find them.' : 'You are beside a receiver. Choose receiver below, then tap the highlighted teammate.')
    : state.pendingPass ? (transferGuidance(state) ?? 'Move if needed, or choose receiver below to pass from here.')
    : state.committedPath.length ? 'Tap another destination to extend the route, or tap its end to review and confirm.'
    : state.selectedPieceId ? 'Tap a destination to preview the route. Tap the route end to finish, then confirm below.'
    : 'Tap an available player on your team to choose an action. Player details only inspect their stats.';
  const handoff = handoffLesson || state.pendingHandoff || state.isHandoffTargeting;
  return <section className="coaching-panel" aria-label="Interactive coach" data-piece-menu-companion="true">
    <p role="status">{step}</p>
    <div className="coaching-panel__tools">
      <button onClick={() => { setDemo(!demo); setReplay(value => value + 1); }}>{demo ? 'Hide example' : 'Show example'}</button>
      {demo && <button onClick={() => setReplay(value => value + 1)}>Replay demonstration</button>}
      <button onClick={onRestart}>Restart drill</button>
      <button onClick={onSkip}>Skip coaching</button>
    </div>
    {demo && <figure className="coach-demo" key={replay}>
      <svg viewBox={handoff ? "0 0 400 85" : "0 0 320 85"} role="img" aria-label={handoff ? "Example: select the carrier, choose Hand-off, move beside a teammate, select that receiver, then confirm. This demonstration does not change your game." : "Example: tap a player, choose Move, tap a destination, then confirm. This demonstration does not change your game."}>
        <path d="M30 35 H165" stroke="#ffcf78" strokeWidth="3" strokeDasharray="6 4" />
        <circle cx="30" cy="35" r="16" fill="#58aee8" /><text x="30" y="40" textAnchor="middle">1</text>
        <rect x="80" y="20" width="48" height="30" rx="4" fill="#39554e" /><text x="104" y="40" textAnchor="middle" fill="white">{handoff ? 'Hand-off' : 'Move'}</text>
        <rect x="150" y="20" width="30" height="30" fill="none" stroke="#ffcf78" strokeWidth="2" />
        <rect x={handoff ? 300 : 220} y="20" width="90" height="30" rx="4" fill="#39554e" /><text x={handoff ? 345 : 265} y="40" textAnchor="middle" fill="white">Confirm</text>
        {handoff && <><circle cx="240" cy="35" r="16" fill="#58aee8" /><text x="210" y="77" fill="white">Receiver</text></>}
        <circle className={handoff ? 'coach-demo__tap coach-demo__tap--handoff' : 'coach-demo__tap'} cx="30" cy="35" r="21" fill="none" stroke="white" strokeWidth="3" />
        <text x="8" y="77" fill="white">Player</text><text x="135" y="77" fill="white">{handoff ? 'Move beside' : 'Destination'}</text>
      </svg>
      <figcaption>{handoff ? 'For a hand-off, choose Hand-off instead of Move. Move beside a teammate, choose receiver, tap their highlighted square, then confirm.' : 'Example only: choose your own destination. Tap it to preview, again to add the route, then tap its end and confirm. The white ring shows tap locations.'}</figcaption>
    </figure>}
  </section>;
}
