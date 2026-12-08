// Dusk Cup — tiny synthesised sounds (Web Audio, no audio files).
// One job: whistle, kick thump and crowd cheer, all generated in code.

export function createSoundBank() {
  let ctx = null;
  let enabled = true;

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  // A short filtered-noise burst: the thump of a boot on the ball.
  function kick(power) {
    if (!enabled) return;
    const ac = ensureCtx();
    if (!ac) return;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150 + power * 60, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.12);
    gain.gain.setValueAtTime(0.25 + power * 0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  // Two-tone pea whistle: one blast for a goal, three for full time.
  function whistle(blasts) {
    if (!enabled) return;
    const ac = ensureCtx();
    if (!ac) return;
    for (let b = 0; b < blasts; b++) {
      const t = ac.currentTime + b * 0.35;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      const lfo = ac.createOscillator();
      const lfoGain = ac.createGain();
      osc.type = 'square';
      osc.frequency.value = 2350;
      lfo.type = 'sine';
      lfo.frequency.value = 32;
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain).connect(osc.frequency);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.08, t + 0.02);
      gain.gain.setValueAtTime(0.08, t + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(gain).connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.3);
      lfo.start(t);
      lfo.stop(t + 0.3);
    }
  }

  // A swell of filtered noise: the crowd rising after a goal.
  function cheer() {
    if (!enabled) return;
    const ac = ensureCtx();
    if (!ac) return;
    const dur = 1.6;
    const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const env = Math.min(1, i / (ac.sampleRate * 0.25)) * (1 - i / data.length);
      data[i] = (Math.random() * 2 - 1) * env * 0.5;
    }
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const gain = ac.createGain();
    gain.gain.value = 0.5;
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start();
  }

  return {
    unlock() {
      ensureCtx();
    },
    kick,
    whistle,
    cheer,
    toggle() {
      enabled = !enabled;
      return enabled;
    },
  };
}
