(function () {
  "use strict";

  const DEFAULT_BENCH_DEFS = [
    { id: "bench_tl", side: "left", ny: 0.24, wRatio: 0.16, h: 64, woodA: "#613a1c", woodB: "#2b170b", frets: 5 },
    { id: "bench_bl", side: "left", ny: 0.64, wRatio: 0.16, h: 64, woodA: "#58341a", woodB: "#26140a", frets: 5 },
    { id: "bench_tr", side: "right", ny: 0.24, wRatio: 0.16, h: 64, woodA: "#5b361c", woodB: "#27150a", frets: 5 },
    { id: "bench_br", side: "right", ny: 0.64, wRatio: 0.16, h: 64, woodA: "#4d2f18", woodB: "#221208", frets: 5 }
  ];

  /**
   * Reusable acoustic workshop bench manager & renderer.
   * Positions and dimensions are configurable and scale cleanly
   * to keep the entire workshop inside a single screen.
   */
  class WorkshopBenches {
    constructor(defs) {
      this.defs = Array.isArray(defs) ? defs : DEFAULT_BENCH_DEFS;
      this.margin = 18;
    }

    getRects(width, height) {
      const rects = [];
      for (let i = 0; i < this.defs.length; i++) {
        const d = this.defs[i];
        const w = Math.max(100, Math.min(200, width * (d.wRatio || 0.16)));
        const h = Math.max(44, Math.min(d.h || 64, height * 0.12));
        const x = d.x !== undefined
          ? d.x
          : d.side === "right"
          ? width - this.margin - w
          : this.margin;
        const y = d.y !== undefined ? d.y : height * (d.ny || 0.5) - h / 2;

        rects.push({
          id: d.id,
          x,
          y,
          w,
          h,
          woodA: d.woodA || "#5c361c",
          woodB: d.woodB || "#26140a",
          frets: d.frets || 5
        });
      }
      return rects;
    }

    draw(ctx, width, height) {
      const pad = 12;

      // Single-screen workshop boundary frame
      ctx.save();
      ctx.strokeStyle = "rgba(200, 157, 84, 0.22)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(pad, pad, width - pad * 2, height - pad * 2, 14);
      ctx.stroke();

      // Subtle walkable lane guides between left/right bench rows
      ctx.strokeStyle = "rgba(214, 173, 96, 0.08)";
      ctx.setLineDash([8, 12]);
      ctx.lineWidth = 1.2;
      const laneY = height * 0.44;
      ctx.beginPath();
      ctx.moveTo(pad + 14, laneY);
      ctx.lineTo(width - pad - 14, laneY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      const rects = this.getRects(width, height);
      for (let i = 0; i < rects.length; i++) {
        this._drawBench(ctx, rects[i]);
      }
    }

    _drawBench(ctx, b) {
      ctx.save();

      // Soft bench drop shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
      ctx.beginPath();
      ctx.roundRect(b.x + 3, b.y + 6, b.w, b.h, 8);
      ctx.fill();

      // Soundboard wood gradient
      const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
      grad.addColorStop(0, b.woodA);
      grad.addColorStop(1, b.woodB);
      ctx.fillStyle = grad;
      ctx.strokeStyle = "rgba(214, 173, 96, 0.48)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 8);
      ctx.fill();
      ctx.stroke();

      // Clip interior for wood grain & fret wires
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4, 6);
      ctx.clip();

      // Soundboard horizontal grain lines
      ctx.strokeStyle = "rgba(0, 0, 0, 0.22)";
      ctx.lineWidth = 1;
      for (let g = 1; g < 6; g++) {
        const gy = b.y + (g / 6) * b.h;
        ctx.beginPath();
        ctx.moveTo(b.x, gy);
        ctx.quadraticCurveTo(b.x + b.w * 0.5, gy + (g % 2 === 0 ? 3 : -3), b.x + b.w, gy);
        ctx.stroke();
      }

      // Fret-inspired vertical brass wires
      ctx.strokeStyle = "rgba(242, 207, 132, 0.34)";
      ctx.lineWidth = 1.4;
      for (let f = 1; f <= b.frets; f++) {
        const fx = b.x + (f / (b.frets + 1)) * b.w;
        ctx.beginPath();
        ctx.moveTo(fx, b.y + 4);
        ctx.lineTo(fx, b.y + b.h - 4);
        ctx.stroke();

        // Mother-of-pearl inlay dot on alternate frets
        if (f % 2 === 1) {
          ctx.fillStyle = "rgba(245, 235, 216, 0.42)";
          ctx.beginPath();
          ctx.arc(fx + (b.w / (b.frets + 1)) * 0.5, b.y + b.h * 0.5, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();

      // Corner brass rivets
      ctx.fillStyle = "#f2cf84";
      const inset = 7;
      ctx.beginPath();
      ctx.arc(b.x + inset, b.y + inset, 1.7, 0, Math.PI * 2);
      ctx.arc(b.x + b.w - inset, b.y + inset, 1.7, 0, Math.PI * 2);
      ctx.arc(b.x + inset, b.y + b.h - inset, 1.7, 0, Math.PI * 2);
      ctx.arc(b.x + b.w - inset, b.y + b.h - inset, 1.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  window.LuthierWorkshopBenches = WorkshopBenches;
})();
