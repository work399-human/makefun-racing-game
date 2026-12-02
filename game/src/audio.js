// Ember Ridge Rush — sound, synthesized with WebAudio only: no audio
// files. An engine hum whose pitch follows speed, a skid noise when the
// car slides, a beep at each checkpoint and a little fanfare at the
// finish. Starts on the first key or click (browsers block audio before
// a gesture), and M toggles mute.

export function makeAudio() {
  const audio = {
    ctx: null,
    engine: null,
    engineGain: null,
    skid: null,
    skidGain: null,
    muted: false,
    ready: false,
  };

  audio.unlock = function () {
    if (audio.ready) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      audio.ctx = ctx;
      // Engine: two detuned sawtooths through a low-pass filter.
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc2.detune.value = 12;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      const gain = ctx.createGain();
      gain.gain.value = 0.0;
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc1.start();
      osc2.start();
      audio.engine = [osc1, osc2];
      audio.engineGain = gain;
      // Skid: looped filtered noise.
      const len = ctx.sampleRate;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 800;
      const skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      noise.connect(band);
      band.connect(skidGain);
      skidGain.connect(ctx.destination);
      noise.start();
      audio.skidGain = skidGain;
      audio.ready = true;
    } catch {
      audio.ready = false;
    }
  };

  // Called every frame while racing: pitch and volume follow the car.
  audio.update = function (speed, sliding) {
    if (!audio.ready || audio.muted) {
      if (audio.engineGain) audio.engineGain.gain.value = 0;
      if (audio.skidGain) audio.skidGain.gain.value = 0;
      return;
    }
    const norm = Math.min(1, Math.abs(speed) / 640);
    const freq = 55 + norm * 165;
    audio.engine[0].frequency.value = freq;
    audio.engine[1].frequency.value = freq * 1.5;
    audio.engineGain.gain.value = 0.05 + norm * 0.05;
    audio.skidGain.gain.value = sliding ? 0.09 : 0;
  };

  audio.beep = function (freq) {
    if (!audio.ready || audio.muted) return;
    const ctx = audio.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.16, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
  };

  // Finish fanfare: four rising notes.
  audio.fanfare = function () {
    if (!audio.ready || audio.muted) return;
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => audio.beep(f), i * 130);
    });
  };

  audio.toggleMute = function () {
    audio.muted = !audio.muted;
    return audio.muted;
  };

  return audio;
}
