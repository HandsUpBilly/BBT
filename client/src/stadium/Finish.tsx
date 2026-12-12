import { playerPortraitFor } from '../playerPortraits';
import type { PlayerPiece } from '../types';

export function Finish({ player }: { player: PlayerPiece }) {
  return (
    <div className="stadium-finish">
      <div className="stadium-finish__lights" aria-hidden="true" />
      <img src={playerPortraitFor(player.team, player.role)} alt="" draggable={false} />
      <div><strong aria-hidden="true">Touchdown</strong><span>{player.name}</span></div>
    </div>
  );
}
