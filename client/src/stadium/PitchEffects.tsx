import { pitchCalls } from '../pitchCalls';
import { useLayoutEffect, useRef } from 'react';
import type { ActionLogEntry, GameState, PlayerPiece, Position } from '../types';
import { cue } from './sound';

interface Props {
  state: GameState;
  portrait: boolean;
  motion: boolean;
  sound: boolean;
  stadium?: boolean;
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
  return null;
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
export function PitchEffects({ state, portrait, motion, sound, stadium = true, reverse = false }: Props) {
  const ball = useRef<HTMLSpanElement>(null);
  const { pieces, actionLog: log, phase } = state;
  const pending = state.pendingBlockResolution;
  const previous = useRef({ pieces, log, phase, pending });
  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = { pieces, log, phase, pending };
    const grid = ball.current?.parentElement;
    if (!grid || !log.length || log.length < old.log.length) return;
    const fresh = log.slice(old.log.length);
    const impact = fresh.some(a => a.kind === 'block' || a.kind === 'foul');
    const scored = phase !== 'playing' && old.phase === 'playing';
    if (sound && (fresh.length || scored)) cue(scored ? 'complete' : impact ? 'impact' : 'step');
    if (!motion || !grid.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const animations: Animation[] = [];
    const square = (p: Position) =>
      grid.querySelector<HTMLElement>('[data-col="' + p.col + '"][data-row="' + p.row + '"]');
    // The grid owns the labels, so they follow zoom, reversal and pan
    // without intercepting input. Never play old events on a branch switch.
    const calls = pitchCalls(fresh);
    if (old.pending && !pending && log.length >= old.log.length) {
      const pushes = log.findLast(e => e.kind === 'block')?.pushes;
      if (pushes?.length) calls.push({
        label: pushes.length === 1 ? 'Push' : 'Push × ' + pushes.length,
        at: pushes.at(-1)!.from,
      });
    }
    const bounds = calls.length ? grid.getBoundingClientRect() : null;
    const labels: HTMLElement[] = [];
    calls.forEach(({ label, at }, index) => {
      const cell = square(at);
      if (!cell || !bounds || !bounds.width || !bounds.height) return;
      const rect = cell.getBoundingClientRect();
      const call = document.createElement('span');
      call.className = 'pitch-call';
      call.setAttribute('aria-hidden', 'true');
      call.textContent = label;
      const x = (rect.left + rect.width / 2 - bounds.left) / bounds.width;
      const y = (rect.top + rect.height / 2 - bounds.top) / bounds.height;
      call.style.left = 'clamp(44px, ' + x*100 + '%, 100% - 44px)';
      call.style.top = (y < .18 ? y + .11 : y - .08) * 100 + '%';
      grid.append(call);
      labels.push(call);
      const animation = call.animate([
        { opacity: 0, transform: 'translate(-50%,0) scale(.7)' },
        { opacity: 1, transform: 'translate(-50%,-50%) scale(1.1) rotate(-5deg)', offset: .19 },
        { opacity: 1, offset: .68 },
        { opacity: 0, transform: 'translate(-50%,-105%) rotate(-3deg)' },
      ], { delay: index * Math.min(370, 1350/calls.length), duration: 620, fill: 'both' });
      animation.onfinish = () => call.remove();
      animations.push(animation);
    });
    // Keep each reveal on the same clock as the corresponding token keyframe.
    // A plotted waypoint appends rolls without relocating the piece yet.
    const reveal = (steps: Position[], duration: number) => {
      steps.forEach((pos, index) => {
        const dot = square(pos)?.querySelector<HTMLElement>('.route-dot--walked, .route-dot--history');
        if (!dot) return;
        animations.push(dot.animate([
          { opacity: 0, scale: '.45' }, { opacity: 1, scale: '1.2' }, { scale: '1' },
        ], { delay: duration * (index + 1) / steps.length, duration: 110, fill: 'backwards' }));
      });
    };
    if (pieces === old.pieces && fresh.length && fresh.every(a => a.kind === 'move')) {
      reveal(fresh.map(a => a.to), Math.min(360, fresh.length * 52));
    }
    // Pushes update an existing block entry. The last displaced player
    // clears space first, followed by the other links and the attacker.
    const pushes = old.pending && !pending
      ? log.findLast(entry => entry.kind === 'block')?.pushes ?? [] : [];
    const stagger = Math.min(90, 360 / Math.max(1, pushes.length));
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
      const route = moved ? pathFor(before, piece, log) : null;
      const link = pushes.findIndex(push => push.pieceId === piece.id);
      const delay = link >= 0 ? (pushes.length - link - 1) * stagger
        : old.pending?.attackerId === piece.id ? pushes.length * stagger : 0;
      if (!stadium && !route && link < 0) continue;
      const path = route ?? [before.position, end];
      const duration = Math.min(680, 105 + 76 * (path.length - 1));
      // Squares clip their children. Lift just the arriving square for the
      // duration of the run. Pointer events stay on the real board cells.
      if (route || link >= 0) {
        if (route) reveal(route.slice(1), duration);
        const lifted = { overflow: 'visible', zIndex: '18' };
        animations.push(cell.animate([lifted, lifted], duration + delay));
      }
      const frames = path.map((p, index) => {
        const step = square(p) ?? cell;
        const t = index / (path.length - 1);
        const dx = step.offsetLeft - cell.offsetLeft;
        const dy = step.offsetTop - cell.offsetTop;
        return {
          translate: dx + 'px ' + dy + 'px',
          rotate: fell ? (t - 1) * 90 + 'deg' : '0deg',
          scale: String(1 + Math.sin(Math.PI * t) * .11),
          zIndex: '18',
          pointerEvents: 'none',
        };
      });
      animations.push(token.animate(frames, {
        delay, fill: 'backwards', easing: route ? 'linear' : 'cubic-bezier(.22,.55,.3,1)', duration,
      }));
    }
    for (const entry of stadium ? fresh : []) {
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
    return () => {
      animations.forEach(animation => animation.cancel());
      labels.forEach(label => label.remove());
    };
  }, [pieces, log, phase, pending, motion, sound, portrait, reverse, stadium]);

  return <span ref={ball} hidden={!stadium} className={stadium ? 'stadium-flight' : undefined} aria-hidden="true" />;
}
