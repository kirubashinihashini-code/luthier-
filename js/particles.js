(function () {
  "use strict";

  class ParticleSystem {
    constructor() {
      this.dust = [];
      this.sparks = [];
      this.rings = [];
      this.texts = [];
      this.initDust(54);
    }

    initDust(count) {
      this.dust = [];
      for (let i = 0; i < count; i++) {
        this.dust.push({
          nx: Math.random(),
          ny: Math.random(),
          r: 0.9 + Math.random() * 2.1,
          vx: (Math.random() - 0.5) * 0.012,
          vy: -0.004 - Math.random() * 0.014,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.16 + Math.random() * 0.34
        });
      }
    }

    clearDynamic() {
      this.sparks.length = 0;
      this.rings.length = 0;
      this.texts.length = 0;
    }

    emitBurst(x, y, color, count, speedScale) {
      const scale = speedScale || 1;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const speed = (60 + Math.random() * 190) * scale;
        this.sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.4 + Math.random() * 0.4,
          maxLife: 0.4 + Math.random() * 0.4,
          size: 1.8 + Math.random() * 2.8,
          color
        });
      }
    }

    emitRing(x, y, startR, endR, color, lineWidth) {
      this.rings.push({
        x,
        y,
        r: startR,
        endR,
        color,
        lineWidth: lineWidth || 3,
        life: 0.48,
        maxLife: 0.48
      });
    }

    emitText(x, y, text, color, size) {
      this.texts.push({
        x,
        y,
        vy: -56,
        text,
        color,
        size: size || 20,
        life: 0.72,
        maxLife: 0.72
      });
    }

    update(dt) {
      for (let i = 0; i < this.dust.length; i++) {
        const d = this.dust[i];
        d.nx += d.vx * dt;
        d.ny += d.vy * dt;
        d.phase += dt * 1.4;
        if (d.ny < -0.04) {
          d.ny = 1.04;
          d.nx = Math.random();
        }
        if (d.nx < -0.04) d.nx = 1.04;
        if (d.nx > 1.04) d.nx = -0.04;
      }

      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= Math.pow(0.2, dt);
        s.vy *= Math.pow(0.2, dt);
        s.vy += 45 * dt;
        s.life -= dt;
        if (s.life <= 0) this.sparks.splice(i, 1);
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const ring = this.rings[i];
        ring.life -= dt;
        const t = 1 - Math.max(0, ring.life) / ring.maxLife;
        const ease = 1 - Math.pow(1 - t, 3);
        ring.r = ring.r + (ring.endR - ring.r) * ease * 0.25;
        if (ring.life <= 0) this.rings.splice(i, 1);
      }

      for (let i = this.texts.length - 1; i >= 0; i--) {
        const txt = this.texts[i];
        txt.y += txt.vy * dt;
        txt.vy *= Math.pow(0.25, dt);
        txt.life -= dt;
        if (txt.life <= 0) this.texts.splice(i, 1);
      }
    }

    drawDust(ctx, width, height, time, overdrive) {
      ctx.save();
      for (let i = 0; i < this.dust.length; i++) {
        const d = this.dust[i];
        const flicker = 0.6 + 0.4 * Math.sin(d.phase + time * 0.7);
        const alpha = d.alpha * flicker * (overdrive ? 1.5 : 1);
        ctx.fillStyle = overdrive
          ? `rgba(255, 228, 148, ${Math.min(0.85, alpha)})`
          : `rgba(224, 188, 118, ${Math.min(0.65, alpha)})`;
        ctx.beginPath();
        ctx.arc(d.nx * width, d.ny * height, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawEffects(ctx) {
      ctx.save();

      // Expanding harmonic rings
      for (let i = 0; i < this.rings.length; i++) {
        const ring = this.rings[i];
        const ratio = Math.max(0, ring.life / ring.maxLife);
        ctx.globalAlpha = ratio * 0.85;
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = Math.max(1, ring.lineWidth * ratio);
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Sparks
      for (let i = 0; i < this.sparks.length; i++) {
        const s = this.sparks[i];
        const ratio = Math.max(0, s.life / s.maxLife);
        ctx.globalAlpha = ratio;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * (0.5 + 0.5 * ratio), 0, Math.PI * 2);
        ctx.fill();
      }

      // Floating judgment text
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < this.texts.length; i++) {
        const txt = this.texts[i];
        const ratio = Math.max(0, txt.life / txt.maxLife);
        ctx.globalAlpha = Math.min(1, ratio * 1.4);
        ctx.font = `700 ${txt.size}px Georgia, "Times New Roman", serif`;
        ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
        ctx.shadowBlur = 10;
        ctx.fillStyle = txt.color;
        ctx.fillText(txt.text, txt.x, txt.y);
      }

      ctx.restore();
    }
  }

  window.LuthierParticles = ParticleSystem;
})();
