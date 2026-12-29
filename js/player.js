(function () {
  "use strict";

  /**
   * Playable Luthier workshop operator rendered with Canvas2D shapes.
   * Supports smooth, frame-rate independent WASD / Arrow movement with
   * acceleration, max speed, friction, boundaries, and reset().
   */
  class WorkshopPlayer {
    constructor(options) {
      const opts = options || {};
      this.x = typeof opts.x === "number" ? opts.x : 0;
      this.y = typeof opts.y === "number" ? opts.y : 0;
      this.vx = 0;
      this.vy = 0;
      this.radius = typeof opts.radius === "number" ? opts.radius : 18;
      this.width = this.radius * 2;
      this.height = this.radius * 2;

      // Movement tuning (pixels/sec & pixels/sec^2)
      this.acceleration = typeof opts.acceleration === "number" ? opts.acceleration : 1750;
      this.maxSpeed = typeof opts.maxSpeed === "number" ? opts.maxSpeed : 280;
      this.friction = typeof opts.friction === "number" ? opts.friction : 9.5;
      this.boundaryPad = typeof opts.boundaryPad === "number" ? opts.boundaryPad : 12;

      // Visual & state properties
      this.state = "idle"; // "idle" | "moving"
      this.facingAngle = -Math.PI / 2;
      this.walkPhase = 0;
      this.speed = 0;
    }

    reset(x, y) {
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.speed = 0;
      this.state = "idle";
      this.facingAngle = -Math.PI / 2;
      this.walkPhase = 0;
    }

    update(dt, inputVec, bounds) {
      const ix = inputVec ? inputVec.x : 0;
      const iy = inputVec ? inputVec.y : 0;
      const hasInput = Math.abs(ix) > 0.001 || Math.abs(iy) > 0.001;

      if (hasInput) {
        this.vx += ix * this.acceleration * dt;
        this.vy += iy * this.acceleration * dt;
      } else {
        // Frame-rate independent exponential friction
        const damp = Math.exp(-this.friction * dt);
        this.vx *= damp;
        this.vy *= damp;
        if (Math.hypot(this.vx, this.vy) < 4) {
          this.vx = 0;
          this.vy = 0;
        }
      }

      // Clamp to maximum speed
      const curSpeed = Math.hypot(this.vx, this.vy);
      if (curSpeed > this.maxSpeed) {
        const scale = this.maxSpeed / curSpeed;
        this.vx *= scale;
        this.vy *= scale;
        this.speed = this.maxSpeed;
      } else {
        this.speed = curSpeed;
      }

      // Integrate position
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      // Enforce screen boundaries
      if (bounds) {
        const minX = this.boundaryPad + this.radius;
        const maxX = Math.max(minX, bounds.width - this.boundaryPad - this.radius);
        const minY = this.boundaryPad + this.radius;
        const maxY = Math.max(minY, bounds.height - this.boundaryPad - this.radius);

        if (this.x < minX) {
          this.x = minX;
          if (this.vx < 0) this.vx = 0;
        } else if (this.x > maxX) {
          this.x = maxX;
          if (this.vx > 0) this.vx = 0;
        }

        if (this.y < minY) {
          this.y = minY;
          if (this.vy < 0) this.vy = 0;
        } else if (this.y > maxY) {
          this.y = maxY;
          if (this.vy > 0) this.vy = 0;
        }
      }

      // Update movement state & walk animation
      if (this.speed > 10) {
        this.state = "moving";
        this.facingAngle = Math.atan2(this.vy, this.vx);
        this.walkPhase += dt * (4 + (this.speed / this.maxSpeed) * 9);
      } else {
        this.state = "idle";
      }
    }

    draw(ctx) {
      const r = this.radius;
      const bob = this.state === "moving" ? Math.sin(this.walkPhase) * 2.2 : 0;

      ctx.save();
      ctx.translate(this.x, this.y + bob);

      // Soft ground shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
      ctx.beginPath();
      ctx.ellipse(0, r * 0.85 - bob, r * 0.92, r * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rotate character toward facing direction
      ctx.rotate(this.facingAngle);

      // Subtle brass tuning tool held in right hand
      ctx.strokeStyle = "#f2cf84";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(r * 0.35, r * 0.62);
      ctx.lineTo(r * 1.15, r * 0.56);
      ctx.stroke();

      // Shoulders / leather apron body
      ctx.fillStyle = "#5c361d";
      ctx.strokeStyle = "#c89d54";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.72, r * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hands
      const armSwing = this.state === "moving" ? Math.sin(this.walkPhase) * 3.5 : 0;
      ctx.fillStyle = "#e6c39c";
      ctx.beginPath();
      ctx.arc(r * 0.35 + armSwing, r * 0.68, r * 0.24, 0, Math.PI * 2);
      ctx.arc(r * 0.35 - armSwing, -r * 0.68, r * 0.24, 0, Math.PI * 2);
      ctx.fill();

      // Head & warm artisan cap
      ctx.fillStyle = "#2d1d12";
      ctx.strokeStyle = "#f2cf84";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Brass workshop goggles visor
      ctx.fillStyle = "#7cece0";
      ctx.beginPath();
      ctx.arc(r * 0.34, -r * 0.2, r * 0.14, 0, Math.PI * 2);
      ctx.arc(r * 0.34, r * 0.2, r * 0.14, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  window.LuthierPlayer = WorkshopPlayer;
})();
