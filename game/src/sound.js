// Engine sound, synthesised in the browser: no audio files, no network.
// An oscillator hums with the speed; a filtered noise burst scrapes when the
// car slides. Everything is guarded: without audio, the game plays silent.

/** Create the sound engine; call start() from the first user gesture. */
export function createSound() {
  let ctx = null;
  let osc = null;
  let gain = null;
  let noise = null;
  let noiseGain = null;
  let muted = false;
  let started = false;

  function start() {
    if (started) return;
    started = true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      ctx = new AudioContext();
      osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 55;
      gain = ctx.createGain();
      gain.gain.value = 0.0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = 900;
      noiseGain = ctx.createGain();
      noiseGain.gain.value = 0;
      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start();
    } catch {
      ctx = null; // Audio unavailable: the race stays silent.
    }
  }

  return {
    start,
    /** Mute or unmute; returns the new muted state. */
    toggleMute() {
      muted = !muted;
      if (gain) gain.gain.value = 0;
      if (noiseGain) noiseGain.gain.value = 0;
      return muted;
    },
    /** Follow the car: hum rises with speed, scrape noise with sliding. */
    update(speed, topSpeed, sliding, racing) {
      if (!ctx || muted) return;
      if (ctx.state === 'suspended') void ctx.resume();
      const ratio = Math.max(0, Math.min(1, speed / topSpeed));
      const target = racing ? 0.045 + ratio * 0.05 : 0;
      gain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      osc.frequency.setTargetAtTime(55 + ratio * 165, ctx.currentTime, 0.08);
      noiseGain.gain.setTargetAtTime(sliding ? 0.05 : 0, ctx.currentTime, 0.05);
    },
  };
}
