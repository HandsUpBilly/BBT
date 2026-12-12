import { useState } from 'react';

export type View = 'classic' | 'stadium' | 'arena';
type Camera = 'table' | 'overhead';

interface Preferences {
  view: View;
  camera: Camera;
  motion: boolean;
  sound: boolean;
  zoom?: 1 | 1.5 | 2;
  reverse?: boolean;
}

const KEY = 'bbt.presentation.v1';

function readView(value: unknown): View {
  return value === 'arena' || value === 'stadium' ? value : 'classic';
}

function readPreferences(): Preferences {
  const defaults: Preferences = { view: 'classic', camera: 'table', motion: true, sound: false };
  if (typeof window === 'undefined') return defaults;
  let saved = defaults;
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    saved = {
      view: readView(value?.view),
      camera: value?.camera === 'overhead' ? 'overhead' : 'table',
      motion: value?.motion !== false,
      // Re-enable per visit, as the browser needs an explicit user gesture.
      sound: false,
    };
  } catch { /* Storage may be disabled, corrupt or unavailable. */ }
  const link = new URLSearchParams(window.location.search).get('view');
  if (link === 'classic' || link === 'stadium' || link === 'arena') return { ...saved, view: link };
  return saved;
}

// Kept separate from identity prefs so the switch works before sign-in.
// A preview URL alone never writes a new default.
export function usePresentation() {
  const [prefs, setPrefs] = useState(readPreferences);
  function change(patch: Partial<Preferences>) {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    try {
      const url = new URL(window.location.href);
      const linked = url.searchParams.get('view');
      if (patch.view && (linked === 'classic' || linked === 'stadium' || linked === 'arena')) {
        url.searchParams.set('view', patch.view);
        history.replaceState(history.state, '', url);
      }
    } catch { /* Embedded or sandboxed history. */ }
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
      const view = patch.view ?? readView(saved?.view);
      localStorage.setItem(KEY, JSON.stringify({ view, motion: next.motion, camera: next.camera }));
    } catch {
      try { localStorage.setItem(KEY, JSON.stringify({ view: next.view, camera: next.camera, motion: next.motion })); } catch { /* Memory only. */ }
    }
  }
  return { ...prefs, stadium: prefs.view !== 'classic', change };
}

export type Presentation = ReturnType<typeof usePresentation>;
