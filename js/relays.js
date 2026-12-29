(function () {
  "use strict";

  const DEFAULT_RELAY_DEFS = [
    { id: "relay_1", rigId: "rig_nw", label: "R1", offsetBeats: 0.0, windowFrac: 0.1 },
    { id: "relay_2", rigId: "rig_ne", label: "R2", offsetBeats: 1.0, windowFrac: 0.1 },
    { id: "relay_3", rigId: "rig_sw", label: "R3", offsetBeats: 2.0, windowFrac: 0.1 },
    { id: "relay_4", rigId: "rig_se", label: "R4", offsetBeats: 3.0, windowFrac: 0.1 }
  ];

  /**
   * Reusable staggered timing relay targets linked to the master beat cycle.
   * Activates relays when accurate timing splits are captured on their rig
   * and tracks overall synchronization progress.
   */
  class TimingRelays {
    constructor(defs) {
      const source = Array.isArray(defs) ? defs : DEFAULT_RELAY_DEFS;
      this.relays = source.map((d) => ({
        id: d.id,
        rigId: d.rigId || null,
        label: d.label || d.id,
        offsetBeats: typeof d.offsetBeats === "number" ? d.offsetBeats : 0,
        windowFrac: typeof d.windowFrac === "number" ? d.windowFrac : 0.1,
        active: false,
        inWindow: false,
        phase: 0
      }));
    }

    reset() {
      for (let i = 0; i < this.relays.length; i++) {
        this.relays[i].active = false;
        this.relays[i].inWindow = false;
        this.relays[i].phase = 0;
      }
    }

    update(masterBeat) {
      if (!masterBeat) return;
      for (let i = 0; i < this.relays.length; i++) {
        const r = this.relays[i];
        r.phase = masterBeat.getRelayPhase(r.offsetBeats);
        r.inWindow = masterBeat.isRelayWindow(r.offsetBeats, r.windowFrac);
      }
    }

    /**
     * Activate any relay matching a captured rig whose split timing was ACCURATE.
     */
    onSplitCaptured(capturedRigs) {
      if (!Array.isArray(capturedRigs)) return 0;
      let activated = 0;
      for (let i = 0; i < capturedRigs.length; i++) {
        const rig = capturedRigs[i];
        if (rig.splitResult !== "ACCURATE") continue;
        for (let j = 0; j < this.relays.length; j++) {
          const relay = this.relays[j];
          if (!relay.active && (relay.rigId === rig.id || relay.rigId === null)) {
            relay.active = true;
            activated += 1;
            break;
          }
        }
      }
      return activated;
    }

    getProgress() {
      const total = this.relays.length;
      let activated = 0;
      for (let i = 0; i < total; i++) {
        if (this.relays[i].active) activated += 1;
      }
      return {
        activated,
        total,
        ratio: total > 0 ? activated / total : 0,
        allSynced: total > 0 && activated === total
      };
    }

    draw(ctx, width, height) {
      const prog = this.getProgress();
      const count = this.relays.length;
      const gap = 42;
      const startX = width / 2 - ((count - 1) * gap) / 2;
      const y = height - 88;

      ctx.save();

      // Sync progress label
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = '600 10px "Segoe UI", sans-serif';
      ctx.fillStyle = prog.allSynced ? "#79cf91" : "rgba(214, 173, 96, 0.78)";
      ctx.fillText(
        prog.allSynced
          ? "RELAYS SYNCHRONIZED"
          : `RELAYS SYNCED: ${prog.activated} / ${prog.total}`,
        width / 2,
        y - 22
      );

      for (let i = 0; i < count; i++) {
        const r = this.relays[i];
        const rx = startX + i * gap;
        const radius = r.active ? 11 : r.inWindow ? 12 : 9.5;

        // Outer window ring
        if (r.inWindow && !r.active) {
          ctx.strokeStyle = "rgba(124, 236, 224, 0.85)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(rx, y, radius + 4, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = r.active
          ? "#79cf91"
          : r.inWindow
          ? "rgba(124, 236, 224, 0.35)"
          : "rgba(28, 20, 13, 0.85)";
        ctx.strokeStyle = r.active
          ? "#e6ffe9"
          : r.inWindow
          ? "#7cece0"
          : "rgba(200, 157, 84, 0.45)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(rx, y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = r.active ? "#0d1a11" : "#f5ebd8";
        ctx.font = '700 9px "Segoe UI", sans-serif';
        ctx.fillText(r.label, rx, y);
      }

      ctx.restore();
    }
  }

  window.LuthierRelays = TimingRelays;
})();
