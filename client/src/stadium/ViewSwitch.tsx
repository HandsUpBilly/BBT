import type { Presentation } from './usePresentation';

export function ViewSwitch({ display }: { display: Presentation }) {
  return (
    <div className="view-switch" role="group" aria-label="Interface">
      {(['classic', 'stadium', 'arena'] as const).map(view => (
        <button type="button" key={view} aria-pressed={display.view === view}
          onClick={() => display.change({ view })}>
          {view === 'classic' ? 'Classic' : view === 'stadium' ? 'Stadium' : 'Arena'}
        </button>
      ))}
    </div>
  );
}
