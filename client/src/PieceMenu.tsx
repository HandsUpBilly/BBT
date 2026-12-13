import { createPortal } from 'react-dom';
import { teamLabel } from './teamPresentation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PlayerPiece } from './types';
import { placeMenuBesideAnchor } from './menuPosition';
import type { MenuAnchor } from './menuPosition';
import { agilityTarget, armourTarget, targetLabel } from './playerStats';
import './PieceMenu.css';

export interface PieceMenuAction {
  label: string;
  key: string;
  disabled?: boolean;
  /** Disabled by this puzzle's action configuration, rather than board state. */
  locked?: boolean;
  emphasized?: boolean;
}

interface Props {
  piece: PlayerPiece;
  anchor: MenuAnchor;
  actions: PieceMenuAction[];
  // Transfer actions include movement without a second selection.
  // Blitz keeps its target-first movement sequence.
  onAction: (key: string, moveFirst: boolean) => void;
  onDismiss: () => void;
  dock?: HTMLElement | null;
}

const ACTIONS: PieceMenuAction[] = [
  { label: 'Move', key: 'move' },
  { label: 'Hand-off', key: 'handoff' },
  { label: 'Pass', key: 'pass' },
  { label: 'Block', key: 'block' },
  { label: 'Blitz', key: 'blitz' },
  { label: 'Foul', key: 'foul' },
];

export { ACTIONS as DEFAULT_ACTIONS };

export function PieceMenu({ piece, anchor, actions, onAction, onDismiss, dock }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [position, setPosition] = useState({ left: anchor.right + 8, top: anchor.top });

  useLayoutEffect(() => {
    if (dock) {
      // A full-width Classic board can extend a short phone's page. Bring
      // its separate chooser into view without scaling or moving the pitch.
      ref.current?.scrollIntoView?.({ block: 'nearest' });
      return;
    }
    const placeMenu = () => {
      if (!ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      setPosition(placeMenuBesideAnchor(
        anchor,
        rect.width,
        rect.height,
        window.innerWidth,
        window.innerHeight,
      ));
    };
    placeMenu();
    window.addEventListener('resize', placeMenu);
    return () => window.removeEventListener('resize', placeMenu);
  }, [anchor, dock]);

  // Dismiss on outside press. pointerdown rather than mousedown so touch is
  // handled first-hand rather than via the synthesised mouse event, matching
  // UserMenu. Capture, so it runs before any other press handler.
  useEffect(() => {
    const handler = (e: PointerEvent) => {
      // A higher-priority modal may explain the action menu while it remains
      // open underneath. Interacting with that dialog must not count as an
      // outside press on the menu; closing the coach should reveal the same
      // choices the player was just shown.
      if (e.target instanceof Element
        && e.target.closest('[role="dialog"], [data-piece-menu-companion]')) return;
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onDismiss();
      }
    };
    document.addEventListener('pointerdown', handler, true);
    return () => document.removeEventListener('pointerdown', handler, true);
  }, [onDismiss]);

  // Dismiss on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onDismiss(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onDismiss]);

  const chosenAction = selected;
  const toggle = (actionKey: string) => setSelected(previous => previous === actionKey ? null : actionKey);

  const menu = (
    <div
      ref={ref}
      className="piece-menu"
      style={dock ? undefined : position}
    >
      <div className="piece-menu__header">
        <span className="piece-menu__identity">
          <strong>{teamLabel(piece.team)} · {piece.role ?? 'Lineman'}</strong>
          <small>{piece.name}</small>
        </span>
        <span className="piece-menu__stats" aria-label={`${piece.name} stats`}>
          <span><b>MA</b> {piece.ma}</span>
          <span><b>ST</b> {piece.st}</span>
          <span><b>AG</b> {targetLabel(agilityTarget(piece.ag))}</span>
          <span><b>PA</b> {targetLabel(piece.pa)}</span>
          <span><b>AV</b> {targetLabel(armourTarget(piece.av))}</span>
        </span>
      </div>
      <div className="piece-menu__actions">
        {actions.filter(action => !dock || !action.locked).map(action => {
          const isDisabled = action.disabled;
          return (
            <button
              type="button"
              disabled={isDisabled}
              aria-pressed={selected === action.key}
              onClick={() => toggle(action.key)}
              key={action.key}
              className={[
                'piece-menu__item',
                selected === action.key ? 'piece-menu__item--selected' : '',
                action.emphasized ? 'piece-menu__item--emphasized' : '',
                isDisabled ? 'piece-menu__item--disabled' : '',
              ].filter(Boolean).join(' ')}
            >
              <span>{action.label}</span>
              {action.locked && (
                <span className="piece-menu__lock" aria-hidden="true" title="Not enabled for this puzzle">🔒</span>
              )}
            </button>
          );
        })}
      </div>
      {chosenAction === 'handoff' && <p className="piece-menu__hint">Move beside a standing teammate, finish your route, then select the highlighted receiver.</p>}
      <button
        className="piece-menu__confirm"
        disabled={!chosenAction}
        onClick={() => { if (chosenAction) onAction(chosenAction, chosenAction === 'handoff' || chosenAction === 'pass' || chosenAction === 'move'); }}
      >
        {chosenAction ? `Start ${actions.find(action => action.key === chosenAction)?.label}` : 'Choose an action'}
      </button>
    </div>
  );
  return dock ? createPortal(menu, dock) : menu;
}
