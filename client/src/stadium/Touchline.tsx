import type { Presentation } from './usePresentation';
import type { GameState } from '../types';
import { teamPluralLabel } from '../teamPresentation';

interface Props {
  display: Presentation;
  following?: boolean;
  onFollow?: () => void;
  name?: string;
  state: GameState;
  committed: number;
  projected: number;
  onReplan?: () => void;
}

export function Touchline({ display, following, onFollow, name, state, committed, projected, onReplan }: Props) {
  const available = state.pieces.filter(p => p.team === state.activeTeam && !p.activated && !p.down);
  const active = state.pieces.find(p => p.id === state.selectedPieceId);
  return (
    <section className="touchline" aria-label="Pitch overview">
      <div className="stadium-lens" role="group" aria-label="Pitch view">
        {([1, 1.5, 2] as const).map(zoom => (
          <button key={zoom} type="button" aria-pressed={!following && (display.zoom ?? 1) === zoom}
            onClick={() => display.change({ zoom })}>{zoom === 1 ? 'Fit' : zoom + '×'}</button>
        ))}
        {onFollow && <button type="button" aria-pressed={following} onClick={onFollow}>Follow</button>}
        <button type="button" aria-pressed={Boolean(display.reverse)}
          onClick={() => display.change({ reverse: !display.reverse })}>Swap ends</button>
      </div>
      <div className="touchline__summary">
        <p>{teamPluralLabel(state.activeTeam)} · {available.length} available</p>
        <h2>{name}</h2>
        <dl>
          <div><dt>Current line</dt><dd>{(committed * 100).toFixed(1)}%</dd></div>
          {state.pathPreview.length > 0 && (
            <div><dt>With route</dt><dd>{projected.toFixed(1)}%</dd></div>
          )}
        </dl>
        <div className="touchline__bar" aria-hidden="true">
          <span style={{ width: committed * 100 + '%' }} />
          <span style={{ width: projected + '%' }} />
        </div>
      </div>
      {active && (
        <div className="stadium-route">
          <span>{state.remainingMa} MA · {state.remainingGfi} rushes left</span>
          <button className="stadium-replan" type="button" disabled={!onReplan} onClick={onReplan}>Clear route</button>
        </div>
      )}
    </section>
  );
}
