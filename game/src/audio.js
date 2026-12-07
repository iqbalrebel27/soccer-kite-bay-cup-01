// Kite Bay Cup — one clear job: every sound the match makes, synthesised live
// with WebAudio. No audio files, no network: a whistle, a kick and a crowd.
export function createAudio() {
  let ctx = null;
  let crowdGain = null;
  let crowdSource = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      // A looped, filtered noise bed for the crowd, quiet until a goal lifts it.
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      crowdSource = ctx.createBufferSource();
      crowdSource.buffer = buffer;
      crowdSource.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 700;
      filter.Q.value = 0.6;
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0.015;
      crowdSource.connect(filter);
      filter.connect(crowdGain);
      crowdGain.connect(ctx.destination);
      crowdSource.start();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gainValue, when) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(gainValue, ctx.currentTime + (when || 0));
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (when || 0) + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + (when || 0));
    osc.stop(ctx.currentTime + (when || 0) + dur);
  }

  return {
    /** Call on the first user gesture; browsers keep audio locked until then. */
    unlock() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    },
    kick(power) {
      if (!ensure()) return;
      tone(140 + power * 60, 0.09, 'sine', 0.25 + power * 0.2, 0);
      tone(900, 0.03, 'square', 0.08, 0);
    },
    pass() {
      if (!ensure()) return;
      tone(320, 0.06, 'sine', 0.14, 0);
    },
    whistle(times) {
      if (!ensure()) return;
      for (let i = 0; i < times; i += 1) {
        tone(2350, 0.28, 'square', 0.12, i * 0.36);
        tone(2480, 0.28, 'square', 0.08, i * 0.36);
      }
    },
    cheer() {
      if (!ensure() || !crowdGain) return;
      crowdGain.gain.setValueAtTime(0.22, ctx.currentTime);
      crowdGain.gain.exponentialRampToValueAtTime(0.02, ctx.currentTime + 3.5);
    },
    save() {
      if (!ensure()) return;
      tone(520, 0.12, 'triangle', 0.18, 0);
      tone(780, 0.14, 'triangle', 0.14, 0.08);
    },
  };
}
