import { useLayoutEffect, useRef } from 'react';
import type { ActionLogEntry, GameState, PlayerPiece, Position } from '../types';
import { cue } from './sound';

interface Props {
  state: GameState;
  portrait: boolean;
  motion: boolean;
  sound: boolean;
  arena?: boolean;
  reverse?: boolean;
}

// An activation can record several waypoints before the engine relocates
// the player. Walk back along matching steps so a curved run stays curved.
function pathFor(old: PlayerPiece, next: PlayerPiece, log: ActionLogEntry[]) {
  const path = [next.position];
  for (let i = log.length - 1; i >= 0; i--) {
    const entry = log[i];
    if (entry.kind !== 'move' || entry.pieceName !== next.name
      || entry.to.row !== path[0].row || entry.to.col !== path[0].col) break;
    path.unshift(entry.from);
    if (entry.from.row === old.position.row && entry.from.col === old.position.col) return path;
  }
  return [old.position, next.position];
}

function flight(from: Position, to: Position, portrait: boolean, reverse: boolean): Keyframe[] {
  const cols = portrait ? 15 : 26;
  const rows = portrait ? 26 : 15;
  return Array.from({ length: 17 }, (_, i) => {
    const t = i / 16;
    const col = from.col + (to.col - from.col) * t;
    const row = from.row + (to.row - from.row) * t;
    const arc = 4 * t * (1 - t);
    const a = (portrait ? col : row) + .5;
    const b = (portrait ? row : col) + .5;
    const x = reverse ? cols-a : a;
    const y = reverse ? rows-b : b;
    return {
      left: (100 * x / cols) + '%',
      top: (100 * Math.max(.38, y - arc * 1.4) / rows) + '%',
      transform: 'translate(-50%, -50%) rotate(' + t * 500 + 'deg) scale(' + (1 + arc * .6) + ')',
      opacity: 1,
    };
  });
}

// The DOM shows the committed position throughout. Animations have no game
// callbacks, timers or hit targets. A reset, switch or new action cancels them.
export function PitchEffects({ state, portrait, motion, sound, arena = false, reverse = false }: Props) {
  const ball = useRef<HTMLSpanElement>(null);
  const { pieces, actionLog: log, phase } = state;
  const previous = useRef({ pieces, log, phase });
  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = { pieces, log, phase };
    const grid = ball.current?.parentElement;
    if (!grid || !log.length || log.length < old.log.length) return;
    const fresh = log.slice(old.log.length);
    const impact = fresh.some(a => a.kind === 'block' || a.kind === 'foul');
    const scored = phase !== 'playing' && old.phase === 'playing';
    if (sound && (fresh.length || scored)) cue(scored ? 'complete' : impact ? 'impact' : 'step', arena);
    if (!motion || !grid.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const animations: Animation[] = [];
    const cues = new Map<Element, {action: string; duration: number}>();
    const square = (p: Position) =>
      grid.querySelector<HTMLElement>('[data-col="' + p.col + '"][data-row="' + p.row + '"]');
    for (const piece of pieces) {
      const before = old.pieces.find(candidate => candidate.id === piece.id);
      if (!before) continue;
      const end = piece.position;
      const moved = end.col !== before.position.col || end.row !== before.position.row;
      const fell = !before.down && piece.down;
      if (!moved && !fell) continue;
      const cell = square(end);
      const token = cell?.querySelector<HTMLElement>('.piece:not(.piece--ghost):not(.piece--branch-ghost)');
      if (!cell || !token) continue;
      const path = pathFor(before, piece, log);
      const duration = arena ? Math.min(850, 275 + 86*path.length) : Math.min(580, 120 + 64 * path.length);
      const model = token.querySelector('canvas.arena-model');
      if (model) cues.set(model, {action: fell ? 'fall' : 'run', duration});
      const frames = path.map((p, index) => {
        const step = square(p) ?? cell;
        const t = index / (path.length - 1);
        const dx = step.offsetLeft - cell.offsetLeft;
        const dy = step.offsetTop - cell.offsetTop;
        return {
          translate: dx + 'px ' + dy + 'px',
          rotate: fell && !model ? (t - 1) * 90 + 'deg' : '0deg',
          scale: String(1 + Math.sin(Math.PI * t) * .11),
          zIndex: '18',
        };
      });
      animations.push(token.animate(frames, {
        easing: 'cubic-bezier(.22,.55,.3,1)', duration,
      }));
    }
    for (const entry of fresh) {
      if (arena && (entry.kind === 'pass' || entry.kind === 'handoff' ||
        entry.kind === 'block' || entry.kind === 'foul')) {
        const actor = square(entry.from)?.querySelector('.piece:not(.piece--ghost,.piece--branch-ghost) canvas.arena-model');
        if (actor) cues.set(actor, {
          action: entry.kind === 'pass' || entry.kind === 'handoff' ? 'throw' : 'hit', duration: 390,
        });
      }
      if (entry.kind === 'pass' || entry.kind === 'handoff') {
        animations.push(ball.current!.animate(flight(entry.from, entry.to, portrait, reverse), {
          duration: entry.kind === 'pass' ? 470 : 230, easing: 'ease-in-out',
        }));
      } else if (entry.kind === 'block' || entry.kind === 'foul') {
        const target = square(entry.to);
        if (target) animations.push(target.animate([
          { filter: 'brightness(1)' }, { filter: 'brightness(2)' }, { filter: 'brightness(1)' },
        ], 235));
      }
    }
    if (scored) {
      animations.push(grid.animate([
        { filter: 'brightness(1)' }, { filter: 'brightness(1.3) saturate(1.4)' }, { filter: 'brightness(1)' },
      ], 550));
    }
    // The keyed destination canvas mounts with the committed position.
    // Let its layout effect finish before starting an articulated pose.
    const start = cues.size ? requestAnimationFrame(() => {
      cues.forEach((detail, node) => node.dispatchEvent(new CustomEvent('arena-pose', { detail })));
    }) : 0;
    return () => {
      cancelAnimationFrame(start);
      animations.forEach(animation => animation.cancel());
      cues.forEach((_, node) => node.dispatchEvent(new CustomEvent('arena-pose', { detail: { duration: 0 } })));
    };
  }, [pieces, log, phase, motion, sound, portrait, arena, reverse]);

  return <span ref={ball} className="stadium-flight" aria-hidden="true" />;
}
