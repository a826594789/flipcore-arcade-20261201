// FLIPCORE — all sound is synthesised with WebAudio. No audio files.
// Each effect is a short oscillator/noise burst with an envelope, so the
// game stays a handful of static files and plays offline.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (ctx === null) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, lowFreq) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq || 1200;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  return {
    /** Must be called from a user gesture at least once (start / click). */
    unlock() {
      ensure();
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    shoot() {
      tone(880, 0.07, 'square', 0.08, 320);
    },
    flip() {
      tone(180, 0.22, 'sine', 0.22, 720);
      noise(0.12, 0.1, 2400);
    },
    explosion() {
      noise(0.28, 0.28, 900);
      tone(120, 0.2, 'sawtooth', 0.14, 40);
    },
    hit() {
      noise(0.35, 0.3, 600);
      tone(90, 0.3, 'sawtooth', 0.2, 35);
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.16, 990);
      tone(990, 0.12, 'sine', 0.12, 1320);
    },
    overdrive() {
      tone(440, 0.1, 'square', 0.14, 440);
      tone(554, 0.1, 'square', 0.14, 554);
      tone(659, 0.14, 'square', 0.14, 659);
      tone(880, 0.22, 'square', 0.16, 880);
    },
    wave() {
      tone(392, 0.12, 'triangle', 0.18, 392);
      tone(523, 0.16, 'triangle', 0.18, 523);
    },
    gameOver() {
      tone(330, 0.25, 'sawtooth', 0.16, 220);
      tone(220, 0.3, 'sawtooth', 0.16, 147);
      tone(147, 0.5, 'sawtooth', 0.16, 73);
    },
  };
}
