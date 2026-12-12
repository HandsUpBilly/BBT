import { useEffect, useRef } from 'react';
import type { PlayerPiece } from '../types';
import { Model } from './Model';

export function Finish({ player, motion }: { player: PlayerPiece; motion: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!motion || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setTimeout(() => {
      ref.current?.querySelector('canvas')?.dispatchEvent(new CustomEvent('arena-pose',
        { detail: { action: 'cheer', duration: 960 } }));
    }, 175);
    return () => window.clearTimeout(id);
  }, [motion]);
  return (
    <div className="arena-finish" ref={ref} aria-hidden="true">
      <div className="arena-finish__lights" />
      <Model team={player.team} role={player.role} size={168} carrier yaw={.32} elevation={.13} />
      <div><strong>Touchdown</strong><span>{player.name}</span></div>
    </div>
  );
}
