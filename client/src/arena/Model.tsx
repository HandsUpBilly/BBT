import { memo, useLayoutEffect, useRef } from 'react';
import { DEFAULT_PLAYER_ROLE } from '../playerPortraits';
import type { Team } from '../types';
import type { Pose } from './sculpt';

interface ModelProps {
  team: Team;
  role?: string;
  down?: boolean;
  carrier?: boolean;
  reverse?: boolean;
  yaw?: number;
  elevation?: number;
  size?: number;
  label?: string;
  pose?: Pose;
  phase?: number;
}

// Only the visible poses are memoized. Never allocate one WebGL context per
// player. A phone also needs to be able to show the entire squad and replay.
const frames = new Map<string, ImageData>();
export const Model = memo(function Model({
  team, role, down, carrier, reverse, yaw, elevation = .41, size = 100, label,
  pose, phase = 0,
}: ModelProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const node = canvas.current;
    const ctx = node?.getContext('2d');
    if (!node || !ctx) return;
    const angle = yaw ?? (team === 'human' || team === 'imperial-nobility' ? -.49 : .49) * (reverse ? -1 : 1);
    const job = role ?? DEFAULT_PLAYER_ROLE[team];
    let disposed = false, frame = 0;
    let listener: EventListener | undefined;
    // Dynamic import keeps the mesh software out of the first paint. The
    // portrait beneath it remains usable if canvas or the chunk is unavailable.
    void import('./sculpt').then(({ sculpt }) => {
      if (disposed) return;
      function paint(action: Pose, t: number) {
        const key = [team,job,size,angle,elevation,action,t,!!carrier].join('/');
        let pixels = frames.get(key);
        if (!pixels) {
          pixels = ctx!.createImageData(size, size);
          pixels.data.set(sculpt(team,job,size,angle,elevation,action,t,carrier));
          if (size <= 140) {
            if (frames.size >= 72) frames.delete(frames.keys().next().value!);
            frames.set(key,pixels);
          }
        }
        ctx!.putImageData(pixels,0,0);
      }
      const idle = () => paint(pose ?? (down ? 'down' : 'ready'), phase);
      idle();
      node.dataset.painted = 'true';
      listener = event => {
        cancelAnimationFrame(frame);
        const { action, duration } = (event as CustomEvent<{action: Pose; duration: number}>).detail;
        if (!duration) { idle(); return; }
        const start = performance.now();
        let prior = -1;
        function tick(now: number) {
          if (disposed) return;
          const progress = (now-start)/duration;
          if (progress >= 1) { idle(); return; }
          const step = Math.floor(Math.max(0,progress) * (action === 'run' ? 16 : 8));
          if (step !== prior) paint(action, (step % 8) / 8);
          prior = step;
          frame = requestAnimationFrame(tick);
        }
        frame = requestAnimationFrame(tick);
      };
      node.addEventListener('arena-pose', listener);
    }).catch(() => { if (!disposed) delete node.dataset.painted; });
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      if (listener) node.removeEventListener('arena-pose',listener);
    };
  }, [team, role, down, carrier, reverse, yaw, elevation, size, pose, phase]);
  return <canvas className="arena-model" ref={canvas} width={size} height={size}
    aria-hidden={!label} aria-label={label} role={label ? 'img' : undefined} />;
});
