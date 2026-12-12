import { useRef, useState } from 'react';
import type { PlayerPiece } from '../types';
import { Model } from './Model';
import { playerPortraitFor } from '../playerPortraits';

export function Studio({ piece }: { piece: PlayerPiece }) {
  const [angle, setAngle] = useState(-24);
  const drag = useRef<{ x: number; start: number } | null>(null);
  const turn = (n: number) => setAngle(((Math.round(n) + 180) % 360 + 360) % 360 - 180);
  return (
    <div className="arena-studio" role="group" aria-label={piece.name + ' miniature'}>
      <div className="arena-studio__stage"
        onPointerDown={event => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { x: event.clientX, start: angle };
        }}
        onPointerMove={event => {
          if (drag.current) turn(drag.current.start + (event.clientX - drag.current.x) * 1.8);
        }}
        onLostPointerCapture={() => { drag.current = null; }}>
        <img src={playerPortraitFor(piece.team, piece.role)} alt="" draggable={false} />
        <Model team={piece.team} role={piece.role} carrier={piece.hasBall} down={piece.down}
          size={256} yaw={angle * Math.PI/180} elevation={.21} label={piece.name} />
      </div>
      <button type="button" aria-label="Turn miniature left" onClick={() => turn(angle - 45)}>‹</button>
      <button type="button" aria-label="Turn miniature right" onClick={() => turn(angle + 45)}>›</button>
      {piece.activated && <small>Activated</small>}
    </div>
  );
}
