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
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        close();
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
    action();
  };

  return (
    <div className="game-tools-menu" ref={rootRef}>
      <button
        type="button"
        className={`game-tools-menu__trigger${open ? ' game-tools-menu__trigger--active' : ''}`}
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
            <button type="button" role="menuitem" onClick={() => run(() => display.change({
              camera: display.camera === 'table' ? 'overhead' : 'table',
            }))}>
              {display.camera === 'table' ? 'Use overhead view' : 'Use 3D table'}
            </button>
          )}
          {display?.view === 'arena' && (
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
