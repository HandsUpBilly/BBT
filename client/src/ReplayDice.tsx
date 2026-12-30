import type { ActionLogEntry } from './types';
import { BlockFaceGraphic } from './BlockDiceGraphic';

const patterns = ['', '5', '19', '159', '1379', '13579', '134679'];

function Target({ name, value }: { name: string; value: number }) {
  return <span className="replay-target">
    <span aria-hidden="true" className="replay-die">
      {Array.from(patterns[value] ?? '', pip =>
        <i key={pip} style={{ gridRow: Math.ceil(Number(pip)/3), gridColumn: (Number(pip)-1)%3+1 }} />)}
    </span>
    {name} {value}+
  </span>;
}

// The log contains targets, never sampled d6 results. A block records
// only its selected face, even when the player had several dice.
export function ReplayDice({ entry: e }: { entry: ActionLogEntry }) {
  if (e.kind === 'move' && !e.dodgeTarget && !e.pickupTarget && !e.isGfi) return null;
  return <div role="group" className="replay-dice" aria-label="Replay dice">
    {e.kind === 'block' ? <>
      <BlockFaceGraphic face={e.resolvedFace} size={26} favor={e.picker} />
      <span>{e.isBlitz ? 'Blitz' : 'Block'} · {e.resolvedFace.replaceAll('-', ' ')}</span>
      {!!e.pushes?.length && <strong>Push × {e.pushes.length}</strong>}
    </> : e.kind === 'foul' ? <>
      <span>Armour {e.av}+ · Break {(e.armourBreakProbability*100).toFixed(1)}%</span>
      {e.dirtyPlayer && <strong>Dirty Player</strong>}
      {e.sneakyGit && <strong>Sneaky Git</strong>}
      {e.stunty && <strong>Stunty</strong>}
    </> : <>
      <span>Needs</span>
      {e.kind === 'move' && <>
        {e.dodgeTarget && <Target name="Dodge" value={e.dodgeTarget} />}
        {e.isGfi && <Target name="Rush" value={2} />}
        {e.pickupTarget && <Target name="Pick-up" value={e.pickupTarget} />}
        {e.dodgeSkillReroll && <strong>Dodge reroll included</strong>}
      </>}
      {e.kind === 'pass' && <Target name="Pass" value={e.passTarget} />}
      {(e.kind === 'handoff' || e.kind === 'pass-catch') && <Target name="Catch" value={e.catchTarget} />}
    </>}
  </div>;
}
