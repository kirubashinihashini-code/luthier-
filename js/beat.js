(function () {
  "use strict";

  /**
   * Continuous, frame-rate-independent master beat clock.
   * Supports configurable repeating cycles, visual canvas readout,
   * and staggered relay phase offsets for multi-rig synchronization.
   */
  class MasterBeat {
    constructor(options) {
      const opts = options || {};
      this.bpm = typeof opts.bpm === "number" ? opts.bpm : 96;
      this.beatsPerCycle = typeof opts.beatsPerCycle === "number" ? opts.beatsPerCycle : 4;
      this.elapsedBeats = 0;
      this.beatIndex = 0;
      this.beatPhase = 0;
      this.cyclePhase = 0;
      this.beatPulse = 0;
      this.lastWholeBeat = -1;
      this.onBeatCb = typeof opts.onBeat === "function" ? opts.onBeat : null;
    }

    setBpm(bpm) {
      if (typeof bpm === "number" && bpm > 0) {
        this.bpm = bpm;
      }
    }

    reset() {
      this.elapsedBeats = 0;
      this.beatIndex = 0;
      this.beatPhase = 0;
      this.cyclePhase = 0;
      this.beatPulse = 0;
      this.lastWholeBeat = -1;
    }

    update(dt) {
      const beatsPerSec = this.bpm / 60;
      this.elapsedBeats += dt * beatsPerSec;

      const wholeBeat = Math.floor(this.elapsedBeats);
      this.beatPhase = this.elapsedBeats - wholeBeat;
      this.beatIndex = ((wholeBeat % this.beatsPerCycle) + this.beatsPerCycle) % this.beatsPerCycle;
      this.cyclePhase = (this.elapsedBeats % this.beatsPerCycle) / this.beatsPerCycle;

      if (wholeBeat !== this.lastWholeBeat) {
        this.lastWholeBeat = wholeBeat;
        this.beatPulse = 1.0;
        if (this.onBeatCb) {
          this.onBeatCb(this.beatIndex, wholeBeat);
        }
      } else {
        this.beatPulse = Math.max(0, this.beatPulse - dt * 3.8);
      }
    }

    /**
     * Returns normalized phase [0, 1) offset by `offsetBeats` for staggered relays.
     */
    getRelayPhase(offsetBeats) {
      const offset = offsetBeats || 0;
      let p = (this.elapsedBeats - offset) % this.beatsPerCycle;
      if (p < 0) p += this.beatsPerCycle;
      return p / this.beatsPerCycle;
    }

    /**
     * Returns true when the staggered relay clock is within `windowFrac` of its beat.
     */
    isRelayWindow(offsetBeats, windowFrac) {
      const frac = windowFrac || 0.08;
      const phase = this.getRelayPhase(offsetBeats);
      return phase <= frac || phase >= 1 - frac;
    }

    draw(ctx, width) {
      const count = this.beatsPerCycle;
      const pipGap = 20;
      const startX = width / 2 - ((count - 1) * pipGap) / 2;
      const y = 54;

      ctx.save();

      // Subtle expanding master-beat pulse halo
      if (this.beatPulse > 0.02) {
        const pulseColor = this.beatIndex === 0
          ? `rgba(255, 240, 181, ${this.beatPulse * 0.35})`
          : `rgba(124, 236, 224, ${this.beatPulse * 0.28})`;
        ctx.strokeStyle = pulseColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(width / 2, y, 16 + (1 - this.beatPulse) * 28, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Cycle progress hairline bar beneath beat pips
      const barW = (count - 1) * pipGap + 24;
      const barX = width / 2 - barW / 2;
      ctx.fillStyle = "rgba(214, 173, 96, 0.16)";
      ctx.fillRect(barX, y + 10, barW, 2.5);

      ctx.fillStyle = this.beatIndex === 0 ? "#fff0b5" : "#7cece0";
      ctx.fillRect(barX, y + 10, barW * this.cyclePhase, 2.5);

      // Beat indicator pips
      for (let i = 0; i < count; i++) {
        const px = startX + i * pipGap;
        const active = i === this.beatIndex;
        const r = active ? 4.8 + this.beatPulse * 2.2 : 3.2;

        ctx.fillStyle = active
          ? i === 0
            ? "#fff0b5"
            : "#7cece0"
          : "rgba(200, 157, 84, 0.3)";
        ctx.beginPath();
        ctx.arc(px, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  window.LuthierMasterBeat = MasterBeat;
})();
