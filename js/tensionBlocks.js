(function () {
  "use strict";

  const DEFAULT_BLOCK_DEFS = [
    { id: "block_w", relayId: "relay_1", nx: 0.23, ny: 0.44, w: 68, h: 18, label: "R1" },
    { id: "block_e", relayId: "relay_2", nx: 0.77, ny: 0.44, w: 68, h: 18, label: "R2" }
  ];

  /**
   * Dissonant string tension barrier blocks.
   * Block player movement while locked and relax into harmonic open strings
   * once their linked timing relay is synchronized.
   */
  class TensionBlocks {
    constructor(defs) {
      const source = Array.isArray(defs) ? defs : DEFAULT_BLOCK_DEFS;
      this.blocks = source.map((d) => ({
        id: d.id,
        relayId: d.relayId || null,
        nx: d.nx,
        ny: d.ny,
        w: d.w || 68,
        h: d.h || 18,
        label: d.label || "",
        unlocked: false,
        phase: Math.random() * Math.PI * 2
      }));
    }

    reset() {
      for (let i = 0; i < this.blocks.length; i++) {
        this.blocks[i].unlocked = false;
      }
    }

    update(dt, relays) {
      for (let i = 0; i < this.blocks.length; i++) {
        const b = this.blocks[i];
        b.phase += dt * (b.unlocked ? 2.5 : 22);

        if (relays && Array.isArray(relays.relays)) {
          if (b.relayId) {
            const match = relays.relays.find((r) => r.id === b.relayId);
            b.unlocked = Boolean(match && match.active);
          } else {
            b.unlocked = relays.getProgress().allSynced;
          }
        }
      }
    }

    getObstacles(width, height) {
      const rects = [];
      for (let i = 0; i < this.blocks.length; i++) {
        const b = this.blocks[i];
        rects.push({
          id: b.id,
          x: b.nx * width - b.w / 2,
          y: b.ny * height - b.h / 2,
          w: b.w,
          h: b.h,
          solid: !b.unlocked,
          interactive: false
        });
      }
      return rects;
    }

    draw(ctx, width, height) {
      for (let i = 0; i < this.blocks.length; i++) {
        const b = this.blocks[i];
        const x = b.nx * width - b.w / 2;
        const y = b.ny * height - b.h / 2;
        this._drawBlock(ctx, b, x, y);
      }
    }

    _drawBlock(ctx, b, x, y) {
      const color = b.unlocked ? "#79cf91" : "#e06055";
      const glow = b.unlocked ? "rgba(121, 207, 145, 0.35)" : "rgba(224, 96, 85, 0.55)";

      ctx.save();

      // Backing frame
      ctx.fillStyle = b.unlocked ? "rgba(18, 36, 22, 0.42)" : "rgba(44, 16, 14, 0.72)";
      ctx.strokeStyle = color;
      ctx.lineWidth = b.unlocked ? 1.2 : 1.8;
      ctx.setLineDash(b.unlocked ? [4, 4] : []);
      ctx.beginPath();
      ctx.roundRect(x, y, b.w, b.h, 5);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // Three glowing vibrating tension strings
      ctx.shadowColor = glow;
      ctx.shadowBlur = b.unlocked ? 5 : 12;
      ctx.strokeStyle = color;
      ctx.lineWidth = b.unlocked ? 1.1 : 1.8;

      for (let s = 0; s < 3; s++) {
        const sy = y + 4 + s * ((b.h - 8) / 2);
        const amp = b.unlocked ? 0.8 : 2.8;
        const wave = Math.sin(b.phase + s * 1.4) * amp;
        ctx.beginPath();
        ctx.moveTo(x + 6, sy);
        ctx.quadraticCurveTo(x + b.w / 2, sy + wave, x + b.w - 6, sy);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;

      // Brass bridge end-caps
      ctx.fillStyle = "#f2cf84";
      ctx.fillRect(x + 2, y + 3, 4, b.h - 6);
      ctx.fillRect(x + b.w - 6, y + 3, 4, b.h - 6);

      // Clear LOCKED / OPEN badge
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.font = '700 9px "Segoe UI", sans-serif';
      ctx.fillStyle = color;
      ctx.fillText(
        b.unlocked ? `${b.label} OPEN` : `${b.label} LOCKED`,
        x + b.w / 2,
        y - 3
      );

      ctx.restore();
    }
  }

  window.LuthierTensionBlocks = TensionBlocks;
})();
