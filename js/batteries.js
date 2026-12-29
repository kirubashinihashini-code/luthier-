(function () {
  "use strict";

  /**
   * Dual independent rechargeable battery gauges for high-speed dashing.
   * Each cell holds 0..maxLevel charge, drains on dash, and recharges
   * gradually when not dashing.
   */
  class DualBatteries {
    constructor(options) {
      const opts = options || {};
      this.maxLevel = typeof opts.maxLevel === "number" ? opts.maxLevel : 100;
      this.rechargeRate = typeof opts.rechargeRate === "number" ? opts.rechargeRate : 34; // units/sec
      this.dashCost = typeof opts.dashCost === "number" ? opts.dashCost : 100;
      this.activeIndex = 0;
      this.cells = [
        { id: "CELL I", level: this.maxLevel },
        { id: "CELL II", level: this.maxLevel }
      ];
    }

    reset() {
      this.activeIndex = 0;
      for (let i = 0; i < this.cells.length; i++) {
        this.cells[i].level = this.maxLevel;
      }
    }

    switchActive() {
      this.activeIndex = (this.activeIndex + 1) % this.cells.length;
      return this.activeIndex;
    }

    canConsume(cost) {
      const required = typeof cost === "number" ? cost : this.dashCost;
      return this.cells[this.activeIndex].level >= required;
    }

    consume(cost) {
      const required = typeof cost === "number" ? cost : this.dashCost;
      const cell = this.cells[this.activeIndex];
      if (cell.level < required) return false;
      cell.level = Math.max(0, cell.level - required);
      return true;
    }

    update(dt, isDashing) {
      if (isDashing) return;
      for (let i = 0; i < this.cells.length; i++) {
        if (this.cells[i].level < this.maxLevel) {
          this.cells[i].level = Math.min(this.maxLevel, this.cells[i].level + this.rechargeRate * dt);
        }
      }
    }

    draw(ctx, width) {
      const barW = 76;
      const barH = 12;
      const gap = 8;
      const rightPad = Math.max(16, width * 0.03);
      const x = width - rightPad - barW;
      const startY = 72;

      ctx.save();
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.font = '600 9px "Segoe UI", sans-serif';
      ctx.fillStyle = "rgba(214, 173, 96, 0.78)";
      ctx.fillText("DASH CELLS [Q]", x + barW, startY - 4);

      for (let i = 0; i < this.cells.length; i++) {
        const cell = this.cells[i];
        const y = startY + i * (barH + gap);
        const ratio = Math.max(0, Math.min(1, cell.level / this.maxLevel));
        const ready = cell.level >= this.dashCost;
        const isActive = i === this.activeIndex;

        // Active battery marker arrow
        if (isActive) {
          ctx.fillStyle = ready ? "#7cece0" : "#e06055";
          ctx.beginPath();
          ctx.moveTo(x - 12, y + 3);
          ctx.lineTo(x - 6, y + barH * 0.5);
          ctx.lineTo(x - 12, y + barH - 3);
          ctx.closePath();
          ctx.fill();
        }

        // Casing
        ctx.fillStyle = "rgba(18, 13, 9, 0.85)";
        ctx.strokeStyle = isActive
          ? ready
            ? "#7cece0"
            : "#e06055"
          : "rgba(200, 157, 84, 0.34)";
        ctx.lineWidth = isActive ? 2 : 1.2;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, 4);
        ctx.fill();
        ctx.stroke();

        // Charge fill
        if (ratio > 0) {
          ctx.fillStyle = ready ? "#7cece0" : "#d9a24e";
          ctx.beginPath();
          ctx.roundRect(x + 2, y + 2, (barW - 4) * ratio, barH - 4, 2.5);
          ctx.fill();
        }
      }

      // Low-power warning when active cell lacks dash energy
      if (!this.canConsume(this.dashCost)) {
        ctx.fillStyle = "#e06055";
        ctx.font = '700 9px "Segoe UI", sans-serif';
        ctx.fillText("LOW POWER", x + barW, startY + this.cells.length * (barH + gap) + 10);
      }

      ctx.restore();
    }
  }

  window.LuthierDualBatteries = DualBatteries;
})();
