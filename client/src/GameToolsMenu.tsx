import { useCallback, useEffect, useRef, useState } from 'react';
import type { Presentation } from './stadium/usePresentation';
import './GameToolsMenu.css';

interface Props {
  display?: Presentation;
  onTutorialGuide?: () => void;
  onRestart: () => void;
}

export function GameToolsMenu({
  display,
  onTutorialGuide,
  onRestart,
}: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const items = Array.from(rootRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
    items[0]?.focus({ preventScroll: true });
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        close();
        trigger.current?.focus({ preventScroll: true });
      } else if (items.length && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        const current = items.findIndex(item => item === document.activeElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
          : (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items[next].focus();
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, close]);

  const run = (action: () => void) => {
    close();
    trigger.current?.focus({ preventScroll: true });
    action();
  };

  return (
    <div className="game-tools-menu" ref={rootRef} onBlur={event => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close();
    }}>
      <button
        type="button"
        className={`game-tools-menu__trigger${open ? ' game-tools-menu__trigger--active' : ''}`}
        ref={trigger}
        aria-label="Game tools"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
      >
        <span aria-hidden="true">•••</span>
      </button>
      {open && (
        <div className="game-tools-menu__dropdown" role="menu" aria-label="Game tools">
          {display?.stadium && (
            <>
              <button type="button" role="menuitem" onClick={() => run(() =>
                display.change({ zoom: display.zoom === 2 ? 1 : 2 }))}>
                {display.zoom === 2 ? 'Fit pitch' : 'Zoom in 2×'}
              </button>
              <button type="button" role="menuitem" onClick={() => run(() =>
                display.change({ reverse: !display.reverse }))}>Swap ends</button>
            </>
          )}
          {onTutorialGuide && (
            <button type="button" role="menuitem" onClick={() => run(onTutorialGuide)}>
              Tutorial guide
            </button>
          )}
          <button type="button" role="menuitem" onClick={() => run(onRestart)}>
            Restart turn
          </button>
        </div>
      )}
    </div>
  );
}
