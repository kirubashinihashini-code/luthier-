(function () {
  "use strict";

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.muted = false;
      this.sustainNodes = null;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.72;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.02);
      }
      if (this.muted) {
        this.stopSustain();
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    playTick(isDownbeat) {
      if (this.muted || !this.ctx || this.ctx.state !== "running") return;
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      const base = isDownbeat ? 1180 : 860;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.032);

      gain.gain.setValueAtTime(isDownbeat ? 0.1 : 0.052, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.05);
    }

    playPluck(freq, quality, isHarmonic) {
      if (this.muted || !this.ctx || this.ctx.state !== "running") return;
      const now = this.ctx.currentTime;
      const volume = quality === "perfect" ? 0.28 : 0.2;
      const decay = isHarmonic ? 1.25 : 0.95;

      // Primary warm string oscillator
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = isHarmonic ? "sine" : "triangle";
      osc.frequency.setValueAtTime(isHarmonic ? freq * 2 : freq, now);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(isHarmonic ? 4200 : 2800, now);
      filter.frequency.exponentialRampToValueAtTime(isHarmonic ? 1400 : 480, now + decay);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + decay);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + decay + 0.03);

      // Woody overtone / sawtooth pluck transient
      const bodyOsc = this.ctx.createOscillator();
      const bodyGain = this.ctx.createGain();
      bodyOsc.type = "sawtooth";
      bodyOsc.frequency.setValueAtTime(isHarmonic ? freq * 1.5 : freq, now);
      bodyGain.gain.setValueAtTime(volume * 0.28, now);
      bodyGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.22);

      bodyOsc.connect(filter);
      bodyGain.connect(gain);
      bodyOsc.start(now);
      bodyOsc.stop(now + 0.24);

      // Subtle brass chime sparkle on PERFECT hits
      if (quality === "perfect") {
        const bell = this.ctx.createOscillator();
        const bellGain = this.ctx.createGain();
        bell.type = "sine";
        bell.frequency.setValueAtTime(freq * (isHarmonic ? 3 : 2), now);
        bellGain.gain.setValueAtTime(0.09, now);
        bellGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.55);
        bell.connect(bellGain);
        bellGain.connect(this.master);
        bell.start(now);
        bell.stop(now + 0.58);
      }
    }

    startSustain(freq, isHarmonic) {
      if (this.muted || !this.ctx || this.ctx.state !== "running") return;
      this.stopSustain();

      const now = this.ctx.currentTime;
      const targetFreq = isHarmonic ? freq * 2 : freq;

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc1.type = "triangle";
      osc2.type = "sine";
      osc1.frequency.setValueAtTime(targetFreq, now);
      osc2.frequency.setValueAtTime(targetFreq * 1.004, now); // gentle chorus detune

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1600, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.08);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);

      osc1.start(now);
      osc2.start(now);

      this.sustainNodes = { osc1, osc2, gain };
    }

    stopSustain() {
      if (!this.sustainNodes || !this.ctx) return;
      const now = this.ctx.currentTime;
      const { osc1, osc2, gain } = this.sustainNodes;
      this.sustainNodes = null;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0.0001, now, 0.06);
        osc1.stop(now + 0.25);
        osc2.stop(now + 0.25);
      } catch (_err) {
        // Ignore already-stopped oscillators
      }
    }

    playMiss() {
      if (this.muted || !this.ctx || this.ctx.state !== "running") return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(155, now);
      osc.frequency.exponentialRampToValueAtTime(78, now + 0.19);

      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(420, now);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.24);
    }

    playOverdrive() {
      if (this.muted || !this.ctx || this.ctx.state !== "running") return;
      const chord = [293.66, 440.0, 587.33, 739.99];
      const now = this.ctx.currentTime;
      chord.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f, now + idx * 0.04);
        gain.gain.setValueAtTime(0.001, now + idx * 0.04);
        gain.gain.linearRampToValueAtTime(0.12, now + idx * 0.04 + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.04 + 1.15);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(now + idx * 0.04);
        osc.stop(now + idx * 0.04 + 1.2);
      });
    }

    playStageClear() {
      if (this.muted || !this.ctx || this.ctx.state !== "running") return;
      const notes = [293.66, 369.99, 440.0, 587.33, 739.99, 880.0];
      const now = this.ctx.currentTime;
      notes.forEach((f, i) => {
        const t = now + i * 0.085;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.16, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + 1.1);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(t);
        osc.stop(t + 1.15);
      });
    }

    playUiSelect() {
      if (this.muted || !this.ctx || this.ctx.state !== "running") return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(740, now + 0.06);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.1);
    }
  }

  window.LuthierAudio = AudioEngine;
})();
