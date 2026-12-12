import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { MenuAnchor } from './menuPosition';
import type { TutorialConcept } from './tutorialConcepts';
import './TutorialContextCaption.css';

interface Props {
  concept: TutorialConcept;
  menuAnchor?: MenuAnchor;
  onDismiss: () => void;
}

const GAP = 10;

export function TutorialContextCaption({ concept, menuAnchor, onDismiss }: Props) {
  const captionRef = useRef<HTMLElement>(null);
  const [attachedPosition, setAttachedPosition] = useState<CSSProperties>();

  useLayoutEffect(() => {
    const menu = document.querySelector<HTMLElement>('.piece-menu');
    if (concept.anchor !== 'action-menu' || !menu) {
      setAttachedPosition(undefined);
      return;
    }
    const placeCaption = () => {
      const tip = captionRef.current;
      if (!tip) return;
      const box = menu.getBoundingClientRect();
      const width = tip.offsetWidth;
      const right = box.right + GAP;
      const left = box.left - GAP - width;
      const side = right + width <= innerWidth - GAP ? right : left;
      const above = box.top - 2 * GAP;
      const below = innerHeight - box.bottom - 2 * GAP;
      const beside = side >= GAP;
      const room = beside ? innerHeight - 2 * GAP : Math.max(above, below);
      const height = Math.min(tip.scrollHeight + 2, room);
      const top = beside ? Math.max(GAP, Math.min(box.top, innerHeight - height - GAP))
        : above > below ? box.top - GAP - height : box.bottom + GAP;
      setAttachedPosition({
        left: beside ? side : Math.max(GAP, (innerWidth - width) / 2),
        top, maxHeight: Math.max(0, room), overflowY: 'auto',
        visibility: room < 60 ? 'hidden' : 'visible',
        right: 'auto', bottom: 'auto',
      });
    };
    placeCaption();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(placeCaption);
    observer?.observe(menu);
    window.addEventListener('resize', placeCaption);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', placeCaption);
    };
  }, [concept.anchor, menuAnchor]);

  return (
    <aside
      ref={captionRef}
      className={`tutorial-context-caption tutorial-context-caption--${concept.anchor}`}
      data-piece-menu-companion="true"
      style={attachedPosition}
      aria-label={`${concept.title} guidance`}
    >
      <span className="tutorial-context-caption__label">New concept</span>
      <strong>{concept.title}</strong>
      <p>{concept.explanation}</p>
      <p className="tutorial-context-caption__suggestion">Next: {concept.suggestion}</p>
      <button type="button" onClick={onDismiss}>Dismiss</button>
    </aside>
  );
}
