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

// A short filtered crowd swell for a completed Arena drive. Keep it
// gesture-gated and bounded, even if the tab loses focus during the cue.
function stands(context: AudioContext) {
  const duration = 1.25;
  const buffer = context.createBuffer(1, Math.floor(context.sampleRate*duration), context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i=0; i<samples.length; i++) samples[i] = Math.random()*2 - 1;
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  const gain = context.createGain(), start = context.currentTime;
  filter.Q.value = 1.7;
  filter.frequency.setValueAtTime(490,start);
  filter.frequency.linearRampToValueAtTime(950,start+.21);
  filter.frequency.linearRampToValueAtTime(630,start+duration);
  gain.gain.setValueAtTime(0,start);
  gain.gain.linearRampToValueAtTime(.21,start+.25);
  gain.gain.linearRampToValueAtTime(0,start+duration);
  source.connect(filter).connect(gain).connect(context.destination);
  source.start(start);
}

export function cue(kind: 'step' | 'impact' | 'complete', arena = false) {
  const context = audio;
  if (!context || context.state !== 'running') return;
  if (arena && kind === 'complete') stands(context);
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
