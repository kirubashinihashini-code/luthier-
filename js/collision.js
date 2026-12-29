(function () {
  "use strict";

  /**
   * Accurate 2D collision detection & resolution helpers for
   * circle-vs-AABB (player vs benches/obstacles) and circle-vs-circle.
   * Supports both solid blocking obstacles and non-solid interactive zones.
   */
  const Collision = {
    /**
     * Test circle against axis-aligned rectangle.
     * Returns overlap info or null if no collision.
     */
    circleVsRect(cx, cy, radius, rect) {
      const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
      const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
      const dx = cx - closestX;
      const dy = cy - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq >= radius * radius) return null;

      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const overlap = radius - dist;
        return {
          nx: dx / dist,
          ny: dy / dist,
          overlap
        };
      }

      // Circle center is inside the rectangle — push out along shallowest axis
      const leftPen = cx - rect.x;
      const rightPen = rect.x + rect.w - cx;
      const topPen = cy - rect.y;
      const bottomPen = rect.y + rect.h - cy;
      const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);

      if (minPen === leftPen) return { nx: -1, ny: 0, overlap: leftPen + radius };
      if (minPen === rightPen) return { nx: 1, ny: 0, overlap: rightPen + radius };
      if (minPen === topPen) return { nx: 0, ny: -1, overlap: topPen + radius };
      return { nx: 0, ny: 1, overlap: bottomPen + radius };
    },

    /**
     * Test circle against circle (e.g. player vs round sprite or trigger zone).
     */
    circleVsCircle(ax, ay, ar, bx, by, br) {
      const dx = ax - bx;
      const dy = ay - by;
      const rSum = ar + br;
      const distSq = dx * dx + dy * dy;
      if (distSq >= rSum * rSum) return null;

      const dist = Math.sqrt(distSq);
      const nx = dist > 0.0001 ? dx / dist : 1;
      const ny = dist > 0.0001 ? dy / dist : 0;
      return { nx, ny, overlap: rSum - dist };
    },

    /**
     * Resolve player circle against a list of rect obstacles.
     * - Solid obstacles (`solid !== false`) push the player out and cancel inward velocity.
     * - Interactive/trigger zones (`interactive === true`) are collected and returned without blocking.
     */
    resolvePlayerRects(player, rects) {
      const activeZones = [];
      if (!player || !Array.isArray(rects)) return activeZones;

      for (let i = 0; i < rects.length; i++) {
        const rect = rects[i];
        const hit = Collision.circleVsRect(player.x, player.y, player.radius, rect);
        if (!hit) continue;

        if (rect.interactive) {
          activeZones.push(rect);
        }

        if (rect.solid !== false) {
          player.x += hit.nx * hit.overlap;
          player.y += hit.ny * hit.overlap;

          // Cancel only the velocity component heading into the obstacle (smooth sliding)
          const vn = player.vx * hit.nx + player.vy * hit.ny;
          if (vn < 0) {
            player.vx -= vn * hit.nx;
            player.vy -= vn * hit.ny;
          }
        }
      }

      return activeZones;
    }
  };

  window.LuthierCollision = Collision;
})();
