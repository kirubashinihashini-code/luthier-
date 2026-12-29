(function () {
  "use strict";

  const DEFAULT_RIG_DEFS = [
    { id: "rig_nw", nx: 0.23, ny: 0.28, radius: 28, speed: 1.9, phase: 0.0, accent: "#7cece0" },
    { id: "rig_ne", nx: 0.77, ny: 0.28, radius: 28, speed: -2.2, phase: 1.5, accent: "#f6d88e" },
    { id: "rig_sw", nx: 0.23, ny: 0.74, radius: 28, speed: 2.5, phase: 3.1, accent: "#f6d88e" },
    { id: "rig_se", nx: 0.77, ny: 0.74, radius: 28, speed: -1.7, phase: 4.4, accent: "#7cece0" }
  ];

  /**
   * Reusable soundboard-fret chronograph rigs with circular timing dials,
   * rotating hands, configurable positions, and interactive proximity zones.
   */
  class ChronographRigs {
    constructor(defs) {
      const source = Array.isArray(defs) ? defs : DEFAULT_RIG_DEFS;
      this.rigs = source.map((d) => ({
        id: d.id,
        nx: d.nx,
        ny: d.ny,
        x: d.x,
        y: d.y,
        radius: d.radius || 28,
        interactRadius: d.interactRadius || (d.radius || 28) * 2.15,
        speed: typeof d.speed === "number" ? d.speed : 2.0,
        angle: typeof d.phase === "number" ? d.phase : 0,
        accent: d.accent || "#7cece0",
        playerInside: false,
        pulse: 0,
        // Split lap-hand capture state
        hasSplit: false,
        splitAngle: 0,
        splitResult: "",
        splitDelta: 0
      }));
    }

    /**
     * Captures a timing split on every rig the player is currently near,
     * comparing the capture against the continuous master beat phase.
     */
    captureSplit(masterBeat) {
      const captured = [];
      for (let i = 0; i < this.rigs.length; i++) {
        const rig = this.rigs[i];
        if (!rig.playerInside) continue;

        rig.hasSplit = true;
        rig.splitAngle = rig.angle;

        if (masterBeat) {
          // Signed beat error in [-0.5, 0.5] beats
          let delta = masterBeat.beatPhase;
          if (delta > 0.5) delta -= 1;
          rig.splitDelta = delta;

          if (Math.abs(delta) <= 0.14) {
            rig.splitResult = "ACCURATE";
          } else if (delta < 0) {
            rig.splitResult = "EARLY";
          } else {
            rig.splitResult = "LATE";
          }
        } else {
          rig.splitDelta = 0;
          rig.splitResult = "ACCURATE";
        }
        captured.push(rig);
      }
      return captured;
    }

    getWorldPos(rig, width, height) {
      return {
        x: rig.x !== undefined ? rig.x : rig.nx * width,
        y: rig.y !== undefined ? rig.y : rig.ny * height
      };
    }

    update(dt, player, width, height) {
      for (let i = 0; i < this.rigs.length; i++) {
        const rig = this.rigs[i];
        rig.angle += rig.speed * dt;
        rig.pulse += dt * 4;

        if (player && width && height) {
          const pos = this.getWorldPos(rig, width, height);
          const dist = Math.hypot(player.x - pos.x, player.y - pos.y);
          rig.playerInside = dist <= rig.interactRadius + player.radius;
        } else {
          rig.playerInside = false;
        }
      }
    }

    getActiveRigs() {
      return this.rigs.filter((r) => r.playerInside);
    }

    draw(ctx, width, height) {
      for (let i = 0; i < this.rigs.length; i++) {
        const rig = this.rigs[i];
        const pos = this.getWorldPos(rig, width, height);
        this._drawRig(ctx, rig, pos.x, pos.y);
      }
    }

    _drawRig(ctx, rig, x, y) {
      const r = rig.radius;

      ctx.save();
      ctx.translate(x, y);

      // Interactive proximity zone ring (visually distinct from rectangular benches)
      const zoneAlpha = rig.playerInside ? 0.34 + 0.14 * Math.sin(rig.pulse) : 0.12;
      ctx.strokeStyle = rig.playerInside
        ? `rgba(124, 236, 224, ${zoneAlpha})`
        : `rgba(214, 173, 96, ${zoneAlpha})`;
      ctx.lineWidth = rig.playerInside ? 2.2 : 1.2;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, rig.interactRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Active rig highlight halo (lightweight, no heavy shadowBlur)
      if (rig.playerInside) {
        ctx.fillStyle = `rgba(124, 236, 224, ${0.11 + 0.05 * Math.sin(rig.pulse)})`;
        ctx.beginPath();
        ctx.arc(0, 0, r + 10, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft dial shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.48)";
      ctx.beginPath();
      ctx.arc(2, 4, r + 3, 0, Math.PI * 2);
      ctx.fill();

      // Soundboard dark-spruce inner face
      const faceGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 2, 0, 0, r);
      faceGrad.addColorStop(0, "#4a2c16");
      faceGrad.addColorStop(1, "#180f08");
      ctx.fillStyle = faceGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Outer brushed brass bezel
      ctx.strokeStyle = rig.playerInside ? rig.accent : "#d6ad60";
      ctx.lineWidth = rig.playerInside ? 3 : 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      // 8 fret-inspired radial tick marks
      for (let t = 0; t < 8; t++) {
        const a = (t / 8) * Math.PI * 2;
        ctx.strokeStyle = t % 2 === 0 ? "rgba(246, 216, 142, 0.85)" : "rgba(200, 157, 84, 0.4)";
        ctx.lineWidth = t % 2 === 0 ? 1.8 : 1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r * 0.68), Math.sin(a) * (r * 0.68));
        ctx.lineTo(Math.cos(a) * (r * 0.9), Math.sin(a) * (r * 0.9));
        ctx.stroke();
      }

      // Captured split lap-hand & rim marker
      if (rig.hasSplit) {
        const splitColor = rig.splitResult === "ACCURATE"
          ? "#79cf91"
          : rig.splitResult === "EARLY"
          ? "#7cece0"
          : "#e06055";

        ctx.strokeStyle = splitColor;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(rig.splitAngle) * r * 0.86, Math.sin(rig.splitAngle) * r * 0.86);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = splitColor;
        ctx.beginPath();
        ctx.arc(
          Math.cos(rig.splitAngle) * r,
          Math.sin(rig.splitAngle) * r,
          3.4,
          0,
          Math.PI * 2
        );
        ctx.fill();

        // Compact timing judgment badge under the rig
        ctx.font = '700 9px "Segoe UI", sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillStyle = splitColor;
        ctx.fillText(rig.splitResult, 0, r + 6);
      }

      // Rotating chronograph hand
      ctx.strokeStyle = rig.accent;
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-Math.cos(rig.angle) * r * 0.22, -Math.sin(rig.angle) * r * 0.22);
      ctx.lineTo(Math.cos(rig.angle) * r * 0.78, Math.sin(rig.angle) * r * 0.78);
      ctx.stroke();

      // Center ruby pivot
      ctx.fillStyle = rig.playerInside ? "#fff2be" : "#d15847";
      ctx.beginPath();
      ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  window.LuthierChronoRigs = ChronographRigs;
})();
