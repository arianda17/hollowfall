// Hollowfall's sounds, all synthesized from oscillators and noise: a dig thud, a place tap, a shard
// chime, the gravity flip's sweep, a landing thump and the ember's fall. Later additions are a
// quest-complete arpeggio and a two-part sting for the timed world events. No files and no network:
// every sound is a few samples built at the moment it plays, and the audio context starts on the
// first key or click, as browsers require.
export function createAudio() {
  let ctx = null;
  let noise = null;

  function ready() {
    if (!ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      ctx = new Ctx();
      const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.3), ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      noise = buffer;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(type, from, to, seconds, gain) {
    const c = ready();
    if (!c) return;
    const osc = c.createOscillator();
    const amp = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, c.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), c.currentTime + seconds);
    amp.gain.setValueAtTime(gain, c.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, c.currentTime + seconds);
    osc.connect(amp).connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + seconds);
  }

  function thump(seconds, lowpass, gain) {
    const c = ready();
    if (!c) return;
    const src = c.createBufferSource();
    const amp = c.createGain();
    const filter = c.createBiquadFilter();
    src.buffer = noise;
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    amp.gain.setValueAtTime(gain, c.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, c.currentTime + seconds);
    src.connect(filter).connect(amp).connect(c.destination);
    src.start();
    src.stop(c.currentTime + seconds);
  }

  return {
    dig: () => thump(0.12, 900, 0.22),
    place: () => tone('square', 320, 180, 0.08, 0.08),
    shard: () => {
      tone('triangle', 880, 1320, 0.18, 0.16);
      tone('sine', 1320, 1760, 0.22, 0.1);
    },
    flip: () => tone('sawtooth', 120, 640, 0.45, 0.12),
    land: () => thump(0.1, 500, 0.2),
    lost: () => tone('sawtooth', 220, 55, 0.9, 0.18),
    won: () => [660, 880, 1100].forEach((f, i) => setTimeout(() => tone('triangle', f, f * 1.5, 0.3, 0.14), i * 120)),
    // A side quest paid out: a bright four-note climb, a little higher and faster than the win fanfare.
    quest: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => {
      tone('triangle', f, f * 1.25, 0.2, 0.12);
    }, i * 90)),
    // A world event lands: a soft low swell, then a short shimmer on top that says "look up".
    event: () => {
      tone('sine', 180, 320, 0.5, 0.14);
      thump(0.35, 420, 0.12);
      setTimeout(() => {
        tone('triangle', 740, 1180, 0.28, 0.09);
        tone('sine', 1180, 1560, 0.3, 0.06);
      }, 140);
    },
  };
}
