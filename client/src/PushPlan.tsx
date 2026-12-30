import { playerPortraitFor } from './playerPortraits';
import { fromKey, key } from './bfs';
import type { GameState, Position } from './types';

interface Props {
  state: GameState;
  portrait: boolean;
  reverse: boolean;
  chosen?: Position | null;
}

// The rules engine holds the pieces still until the last link is decided.
// Render the partial chain separately from the permanent action log.
export function PushPlan({ state, portrait, reverse, chosen }: Props) {
  const plan = state.pendingBlockResolution;
  if (!plan) return null;
  const width = portrait ? 15 : 26;
  const height = portrait ? 26 : 15;
  function point(p: Position) {
    const x = (portrait ? p.col : p.row) + .5;
    const y = (portrait ? p.row : p.col) + .5;
    return reverse ? { x: width - x, y: height - y } : { x, y };
  }
  const origin = plan.chainFrom ?? plan.defenderFrom;
  const active = point(origin);
  const selected = chosen && state.pushTargetKeys.has(key(chosen)) ? chosen : null;
  const destinations = selected
    ? [selected] : Array.from(state.pushTargetKeys, fromKey);
  const links = [
    ...(plan.pushes ?? []).map(push => ({ from: push.from, to: push.to, fixed: true, id: push.pieceId })),
    ...destinations.map(to => ({ from: origin, to, fixed: !!selected, id: plan.chainPieceId ?? plan.defenderId })),
  ];
  return (
    <svg className="push-plan" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <circle className="push-plan__active" cx={active.x} cy={active.y} r=".45" />
      {links.map(({ from, to, fixed, id }) => {
        const piece = fixed && state.pieces.find(p => p.id === id);
        const start = point(from);
        const end = point(to);
        const dx = end.x - start.x, dy = end.y - start.y;
        const length = Math.hypot(dx, dy);
        const angle = Math.atan2(dy, dx) * 180 / Math.PI;
        const inBounds = end.x > 0 && end.y > 0 && end.x < width && end.y < height;
        // Off-field choices point to the touchline without drawing an extra square.
        const tip = length * (inBounds ? 1 : .5) - (inBounds ? .25 : .02);
        return (
          <g key={key(from) + '/' + key(to)} className={fixed ? 'push-plan__link' : 'push-plan__option'}>
            {inBounds && <circle cx={end.x} cy={end.y} r=".34" />}
            {piece && inBounds && (
              <g className={piece.team === state.activeTeam
                ? 'push-plan__projection'
                : 'push-plan__projection push-plan__projection--opponent'} opacity=".85" stroke="none">
                <title>{piece.name}</title>
                {piece.team === state.activeTeam
                  ? <circle cx={end.x} cy={end.y} r=".39" />
                  : <rect x={end.x - .39} y={end.y - .39} width=".78" height=".78" rx=".16" />}
                <image href={playerPortraitFor(piece.team, piece.role)} x={end.x - .35} y={end.y - .35}
                  width=".7" height=".7" preserveAspectRatio="xMidYMid meet" />
              </g>
            )}
            <g transform={`translate(${start.x} ${start.y}) rotate(${angle})`}>
              <path d={`M .19 0 H ${tip} m -.16 -.15 L ${tip} 0 l -.16 .15`} />
            </g>
          </g>
        );
      })}
    </svg>
  );
}
