// A short wood-on-felt click or a two-note completion cue. Only a user
// gesture can create/resume a context. No streaming audio or background loop.
let audio: AudioContext | undefined;

export function unlockSound() {
  if (typeof AudioContext === 'undefined') return;
  try {
    audio ??= new AudioContext();
    void audio.resume().then(() => cue('step')).catch(() => undefined);
  } catch { /* Sound is optional, including in embedded browsers. */ }
}

export function cue(kind: 'step' | 'impact' | 'complete') {
  const context = audio;
  if (!context || context.state !== 'running') return;
  const notes = kind === 'complete' ? [392, 587] : [kind === 'impact' ? 118 : 310];
  notes.forEach((hz, index) => {
    const start = context.currentTime + index * .105;
    const length = kind === 'complete' ? .28 : .085;
    const tone = context.createOscillator();
    const gain = context.createGain();
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(hz, start);
    if (kind !== 'complete') tone.frequency.exponentialRampToValueAtTime(hz / 3, start + length);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(.075, start + .005);
    gain.gain.exponentialRampToValueAtTime(.0001, start + length);
    tone.connect(gain).connect(context.destination);
    tone.start(start);
    tone.stop(start + length);
  });
}
