(function () {
  "use strict";

  const { PALETTE, ROMAN_HOURS, RULES } = window.LuthierConfig;
  const MAX_TENSION = RULES.maxTension;

  class GameRenderer {
    constructor(config) {
      this.config = config || window.LuthierConfig;
      this.layout = {
        width: 1280,
        height: 720,
        cx: 640,
        cy: 340,
        radius: 195
      };
    }

    renderFrame(ctx, width, height, game, particles, player, benches, rigs, masterBeat, relays, batteries, tensionBlocks) {
      const overdrive = game.state === "playing" && game.overdriveTimer > 0;
      this.computeLayout(width, height, game.state);
      this.drawBackground(ctx, width, height, game.elapsed, overdrive);

      if (game.state === "title") {
        this.drawTitleScreen(ctx, width, height, game.elapsed, game.currentInstrument, particles);
      } else {
        if (benches) {
          benches.draw(ctx, width, height);
        } else {
          this.drawWorkshopBenches(ctx, width, height);
        }
        if (tensionBlocks) {
          tensionBlocks.draw(ctx, width, height);
        }
        if (rigs) {
          rigs.draw(ctx, width, height);
        }
        this.drawActiveGame(ctx, game, particles);
        if (masterBeat) {
          masterBeat.draw(ctx, width);
        }
        if (relays) {
          relays.draw(ctx, width, height);
        }
        if (batteries) {
          batteries.draw(ctx, width);
        }
        if (player) {
          player.draw(ctx);
        }
      }
    }

    drawWorkshopBenches(ctx, width, height) {
      const benchW = Math.min(180, width * 0.16);
      const benchH = 54;
      const benches = [
        { x: 24, y: height * 0.56 },
        { x: width - benchW - 24, y: height * 0.56 }
      ];

      ctx.save();
      for (let i = 0; i < benches.length; i++) {
        const b = benches[i];
        ctx.fillStyle = "rgba(44, 28, 16, 0.72)";
        ctx.strokeStyle = "rgba(200, 157, 84, 0.3)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, benchW, benchH, 8);
        ctx.fill();
        ctx.stroke();

        // Subtle plank line
        ctx.strokeStyle = "rgba(0, 0, 0, 0.28)";
        ctx.beginPath();
        ctx.moveTo(b.x + 8, b.y + benchH * 0.5);
        ctx.lineTo(b.x + benchW - 8, b.y + benchH * 0.5);
        ctx.stroke();
      }
      ctx.restore();
    }

    computeLayout(width, height, state) {
      const compact = height < 660 || width < 600;
      const topPad = state === "title" ? 0 : compact ? 66 : 78;
      const bottomPad = state === "title" ? 0 : compact ? 92 : 108;
      const availH = Math.max(180, height - topPad - bottomPad);
      const availW = Math.max(200, width - 48);
      const radius = Math.max(92, Math.min(availW, availH) * (compact ? 0.41 : 0.42));

      this.layout = {
        width,
        height,
        cx: width / 2,
        cy: state === "title" ? height * 0.34 : topPad + availH * 0.5,
        radius
      };
      return this.layout;
    }

    getPinPosition(angle, radiusScale) {
      const { cx, cy, radius } = this.layout;
      const r = radius * (radiusScale === undefined ? 0.84 : radiusScale);
      return {
        x: cx + Math.cos(angle) * r,
        y: cy + Math.sin(angle) * r
      };
    }

    drawGear(ctx, x, y, outerR, teeth, angle, fill, stroke, lineWidth, spokeCount) {
      const innerR = outerR * 0.87;
      const rootR = outerR * 0.72;
      const step = (Math.PI * 2) / teeth;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      ctx.beginPath();
      for (let i = 0; i < teeth; i++) {
        const a0 = i * step;
        const a1 = a0 + step * 0.22;
        const a2 = a0 + step * 0.34;
        const a3 = a0 + step * 0.64;
        const a4 = a0 + step * 0.76;

        if (i === 0) {
          ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
        } else {
          ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
        }
        ctx.lineTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR);
        ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
        ctx.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
        ctx.lineTo(Math.cos(a4) * innerR, Math.sin(a4) * innerR);
      }
      ctx.closePath();

      // Carve spokes with even-odd rule for ornate horological look
      const spokes = spokeCount || 5;
      const arcSpan = (Math.PI * 2) / spokes;
      for (let s = 0; s < spokes; s++) {
        const start = s * arcSpan + 0.2;
        const end = (s + 1) * arcSpan - 0.2;
        ctx.moveTo(Math.cos(start) * rootR, Math.sin(start) * rootR);
        ctx.arc(0, 0, rootR, start, end, false);
        ctx.arc(0, 0, rootR * 0.34, end, start, true);
        ctx.closePath();
      }

      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill("evenodd");
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth || 1.2;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(0, 0, outerR * 0.14, 0, Math.PI * 2);
      ctx.strokeStyle = stroke || "rgba(214, 173, 96, 0.35)";
      ctx.lineWidth = lineWidth || 1.2;
      ctx.stroke();

      ctx.restore();
    }

    drawBackground(ctx, width, height, time, overdrive) {
      const cx = width / 2;
      const cy = height * 0.42;
      const maxDim = Math.max(width, height);

      // Deep dark obsidian-warm radial backdrop
      const bgGrad = ctx.createRadialGradient(cx, cy, maxDim * 0.04, cx, cy, maxDim * 0.78);
      if (overdrive) {
        bgGrad.addColorStop(0, "#2f2110");
        bgGrad.addColorStop(0.45, "#15100a");
        bgGrad.addColorStop(1, "#050403");
      } else {
        bgGrad.addColorStop(0, PALETTE.bgTop);
        bgGrad.addColorStop(0.5, PALETTE.bgMid);
        bgGrad.addColorStop(1, PALETTE.bgOuter);
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle drafted blueprint grid lines
      ctx.save();
      const gridStep = Math.max(46, Math.min(84, Math.floor(Math.min(width, height) / 10)));
      ctx.strokeStyle = overdrive ? "rgba(246, 216, 142, 0.055)" : "rgba(200, 157, 84, 0.032)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = cx % gridStep; x < width; x += gridStep) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = cy % gridStep; y < height; y += gridStep) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // Background ambient rotating chronograph gears
      const gearColor = overdrive ? "rgba(232, 185, 92, 0.065)" : "rgba(200, 157, 84, 0.042)";
      const gearEdge = overdrive ? "rgba(246, 216, 142, 0.16)" : "rgba(200, 157, 84, 0.095)";
      const bigR = Math.min(width, height) * 0.34;
      this.drawGear(ctx, width * 0.14, height * 0.24, bigR * 0.72, 22, time * 0.06, gearColor, gearEdge, 1.2, 6);
      this.drawGear(ctx, width * 0.86, height * 0.76, bigR * 0.85, 26, -time * 0.045, gearColor, gearEdge, 1.2, 6);
      this.drawGear(ctx, width * 0.88, height * 0.18, bigR * 0.42, 14, -time * 0.11, gearColor, gearEdge, 1, 5);
      this.drawGear(ctx, width * 0.11, height * 0.82, bigR * 0.46, 16, time * 0.095, gearColor, gearEdge, 1, 5);

      // Subtle vignette corners
      const vig = ctx.createRadialGradient(width / 2, height / 2, maxDim * 0.22, width / 2, height / 2, maxDim * 0.75);
      vig.addColorStop(0, "rgba(0, 0, 0, 0)");
      vig.addColorStop(1, "rgba(0, 0, 0, 0.62)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);

      ctx.restore();
    }

    drawTitleScreen(ctx, width, height, time, instrument, particles) {
      const cx = width / 2;
      const compact = height < 640 || width < 560;
      const emblemY = height * (compact ? 0.18 : 0.22);
      const emblemR = Math.max(44, Math.min(width, height) * (compact ? 0.095 : 0.11));

      // Ambient large dial silhouette behind the title
      ctx.save();
      ctx.translate(cx, emblemY + emblemR * 0.4);
      ctx.strokeStyle = "rgba(214, 173, 96, 0.12)";
      ctx.lineWidth = 1.4;
      const haloR = Math.min(width, height) * 0.36;
      ctx.beginPath();
      ctx.arc(0, 0, haloR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.setLineDash([4, 10]);
      ctx.strokeStyle = "rgba(214, 173, 96, 0.16)";
      ctx.beginPath();
      ctx.arc(0, 0, haloR * 0.86, time * 0.05, time * 0.05 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Rotating horological emblem
      this.drawGear(
        ctx,
        cx,
        emblemY,
        emblemR * 1.18,
        18,
        time * 0.18,
        "rgba(200, 157, 84, 0.11)",
        "rgba(242, 207, 132, 0.42)",
        1.5,
        6
      );

      // Outer emblem brass bezel
      ctx.save();
      ctx.translate(cx, emblemY);
      const bezelGrad = ctx.createLinearGradient(-emblemR, -emblemR, emblemR, emblemR);
      bezelGrad.addColorStop(0, "#f7dc98");
      bezelGrad.addColorStop(0.5, "#b7863a");
      bezelGrad.addColorStop(1, "#6b4a1e");
      ctx.strokeStyle = bezelGrad;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, emblemR * 0.82, 0, Math.PI * 2);
      ctx.stroke();

      // Tick ring inside emblem
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.strokeStyle = i % 3 === 0 ? "rgba(246, 216, 142, 0.85)" : "rgba(200, 157, 84, 0.42)";
        ctx.lineWidth = i % 3 === 0 ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * emblemR * 0.66, Math.sin(a) * emblemR * 0.66);
        ctx.lineTo(Math.cos(a) * emblemR * 0.78, Math.sin(a) * emblemR * 0.78);
        ctx.stroke();
      }

      // Stylized luthier rosette soundhole + strings inside emblem
      ctx.fillStyle = "rgba(18, 12, 7, 0.86)";
      ctx.beginPath();
      ctx.arc(0, 0, emblemR * 0.52, 0, Math.PI * 2);
      ctx.fill();

      for (let s = -1.5; s <= 1.5; s++) {
        const sx = s * emblemR * 0.14;
        ctx.strokeStyle = "rgba(242, 207, 132, 0.55)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sx, -emblemR * 0.5);
        ctx.lineTo(sx, emblemR * 0.5);
        ctx.stroke();
      }

      // Sweeping miniature chronograph hand
      const handA = -Math.PI / 2 + time * 0.85;
      ctx.strokeStyle = "#f9dfa0";
      ctx.lineWidth = 2.2;
      ctx.shadowColor = "rgba(246, 216, 142, 0.7)";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(-Math.cos(handA) * emblemR * 0.18, -Math.sin(handA) * emblemR * 0.18);
      ctx.lineTo(Math.cos(handA) * emblemR * 0.72, Math.sin(handA) * emblemR * 0.72);
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.fillStyle = "#d96a4e";
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Engraved Game Title rendered directly on the dark canvas
      const titleY = emblemY + emblemR * 1.62;
      const mainSize = Math.round(Math.max(28, Math.min(width * 0.088, compact ? 42 : 66)));
      const subSize = Math.round(mainSize * 0.56);

      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // Subtle brass shimmer sweep across the title
      const sweepOffset = Math.sin(time * 0.65) * width * 0.18;
      const titleGrad = ctx.createLinearGradient(cx - 260 + sweepOffset, titleY - mainSize, cx + 260 + sweepOffset, titleY + mainSize);
      titleGrad.addColorStop(0, "#b8873c");
      titleGrad.addColorStop(0.38, "#f7dc98");
      titleGrad.addColorStop(0.5, "#fff3cf");
      titleGrad.addColorStop(0.66, "#dfb15d");
      titleGrad.addColorStop(1, "#8d6328");

      ctx.shadowColor = "rgba(0, 0, 0, 0.9)";
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = titleGrad;
      ctx.font = `700 ${mainSize}px Georgia, "Times New Roman", serif`;
      this.drawTrackedText(ctx, "LUTHIER", cx, titleY, mainSize * 0.18);

      ctx.font = `600 ${subSize}px Georgia, "Times New Roman", serif`;
      ctx.fillStyle = titleGrad;
      this.drawTrackedText(ctx, "CHRONOGRAPH", cx, titleY + mainSize * 0.82, subSize * 0.28);

      // Decorative horizontal brass rule + diamond
      const ruleY = titleY + mainSize * 1.38;
      const ruleHalfW = Math.min(width * 0.32, 210);
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = "rgba(214, 173, 96, 0.45)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - ruleHalfW, ruleY);
      ctx.lineTo(cx - 14, ruleY);
      ctx.moveTo(cx + 14, ruleY);
      ctx.lineTo(cx + ruleHalfW, ruleY);
      ctx.stroke();

      ctx.fillStyle = PALETTE.brassBright;
      ctx.beginPath();
      ctx.moveTo(cx, ruleY - 5);
      ctx.lineTo(cx + 6, ruleY);
      ctx.lineTo(cx, ruleY + 5);
      ctx.lineTo(cx - 6, ruleY);
      ctx.closePath();
      ctx.fill();

      // Tagline & selected instrument hint
      const tagSize = Math.max(12, Math.min(16, width * 0.02));
      ctx.font = `italic ${tagSize}px Georgia, "Times New Roman", serif`;
      ctx.fillStyle = "rgba(229, 211, 180, 0.78)";
      ctx.fillText(
        `Master of Resonance & Time  ·  ${instrument.name}`,
        cx,
        ruleY + Math.max(22, tagSize * 1.9)
      );
      ctx.restore();

      particles.drawDust(ctx, width, height, time, false);
    }

    drawTrackedText(ctx, text, cx, y, tracking) {
      let totalWidth = 0;
      for (let i = 0; i < text.length; i++) {
        totalWidth += ctx.measureText(text[i]).width + (i < text.length - 1 ? tracking : 0);
      }
      let cursor = cx - totalWidth / 2;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        const w = ctx.measureText(ch).width;
        ctx.fillText(ch, cursor + w / 2, y);
        cursor += w + tracking;
      }
    }

    drawActiveGame(ctx, game, particles) {
      const { width, height, cx, cy, radius } = this.layout;
      const inst = game.currentInstrument;
      const overdrive = game.overdriveTimer > 0;
      const time = game.elapsed;

      // Apply subtle impact camera shake
      ctx.save();
      if (game.shake > 0.001) {
        const sx = (Math.random() - 0.5) * game.shake * 14;
        const sy = (Math.random() - 0.5) * game.shake * 14;
        ctx.translate(sx, sy);
      }

      // Draw ambient dust first
      particles.drawDust(ctx, width, height, time, overdrive);

      // Large behind-dial counter-rotating escapement gear
      this.drawGear(
        ctx,
        cx,
        cy,
        radius * 1.14,
        28,
        time * (overdrive ? 0.35 : 0.14),
        "rgba(200, 157, 84, 0.06)",
        overdrive ? "rgba(255, 224, 140, 0.36)" : "rgba(200, 157, 84, 0.2)",
        1.5,
        8
      );

      // Overdrive outer radiant halo
      if (overdrive) {
        const halo = ctx.createRadialGradient(cx, cy, radius * 0.72, cx, cy, radius * 1.28);
        halo.addColorStop(0, "rgba(255, 221, 130, 0.24)");
        halo.addColorStop(0.55, "rgba(218, 155, 58, 0.12)");
        halo.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, radius * 1.28, 0, Math.PI * 2);
        ctx.fill();
      }

      // Deep dial shadow
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.78)";
      ctx.shadowBlur = 42;
      ctx.fillStyle = "#120d09";
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.03, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Outer brushed brass bezel
      const bezelGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
      bezelGrad.addColorStop(0, "#f5d78c");
      bezelGrad.addColorStop(0.32, "#a77733");
      bezelGrad.addColorStop(0.68, "#f0ca78");
      bezelGrad.addColorStop(1, "#5c3f18");
      ctx.strokeStyle = bezelGrad;
      ctx.lineWidth = Math.max(5, radius * 0.036);
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Inner dark bezel groove
      ctx.strokeStyle = "rgba(0, 0, 0, 0.65)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.96, 0, Math.PI * 2);
      ctx.stroke();

      // Track bed where pins sit
      const trackR = radius * 0.84;
      ctx.strokeStyle = "rgba(28, 20, 13, 0.94)";
      ctx.lineWidth = radius * 0.16;
      ctx.beginPath();
      ctx.arc(cx, cy, trackR, 0, Math.PI * 2);
      ctx.stroke();

      // Fine golden track guide rails
      ctx.strokeStyle = overdrive ? "rgba(255, 224, 140, 0.42)" : "rgba(200, 157, 84, 0.22)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.76, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.92, 0, Math.PI * 2);
      ctx.stroke();

      // Craft Progress Arc along the outer bezel
      const progress = Math.min(1, game.tunedPins / inst.targetPins);
      if (progress > 0) {
        ctx.save();
        ctx.strokeStyle = overdrive ? "#fff0b5" : inst.inlay;
        ctx.lineWidth = Math.max(3, radius * 0.022);
        ctx.shadowColor = overdrive ? "#ffe296" : "rgba(242, 207, 132, 0.65)";
        ctx.shadowBlur = 12;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(cx, cy, radius * 1.0, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 60 Precision chronograph tick marks & Roman numerals
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const romanSize = Math.max(9, Math.round(radius * 0.072));
      ctx.font = `600 ${romanSize}px Georgia, "Times New Roman", serif`;

      for (let i = 0; i < 60; i++) {
        const a = -Math.PI / 2 + (i / 60) * Math.PI * 2;
        const isHour = i % 5 === 0;
        const isQuarter = i % 15 === 0;
        const rIn = isHour ? radius * 0.915 : radius * 0.935;
        const rOut = radius * 0.96;

        ctx.strokeStyle = isQuarter
          ? "rgba(246, 216, 142, 0.95)"
          : isHour
          ? "rgba(214, 173, 96, 0.65)"
          : "rgba(200, 157, 84, 0.28)";
        ctx.lineWidth = isQuarter ? 2.4 : isHour ? 1.5 : 0.9;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
        ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
        ctx.stroke();

        if (isQuarter) {
          ctx.fillStyle = "rgba(246, 216, 142, 0.72)";
          const label = ROMAN_HOURS[i / 5];
          ctx.fillText(label, cx + Math.cos(a) * radius * 0.71, cy + Math.sin(a) * radius * 0.71);
        }
      }
      ctx.restore();

      // Inner wooden soundboard
      const boardR = radius * 0.64;
      const woodGrad = ctx.createRadialGradient(
        cx - boardR * 0.25,
        cy - boardR * 0.25,
        boardR * 0.08,
        cx,
        cy,
        boardR
      );
      woodGrad.addColorStop(0, inst.woodInner);
      woodGrad.addColorStop(0.75, inst.woodOuter);
      woodGrad.addColorStop(1, "#0f0a06");
      ctx.fillStyle = woodGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, boardR, 0, Math.PI * 2);
      ctx.fill();

      // Clip subtle curved wood grain lines inside soundboard
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, boardR, 0, Math.PI * 2);
      ctx.clip();

      ctx.strokeStyle = "rgba(0, 0, 0, 0.22)";
      ctx.lineWidth = 1.4;
      for (let g = -7; g <= 7; g++) {
        const offset = g * (boardR * 0.14);
        ctx.beginPath();
        ctx.moveTo(cx + offset - 8, cy - boardR);
        ctx.quadraticCurveTo(cx + offset + 12, cy, cx + offset - 8, cy + boardR);
        ctx.stroke();
      }

      // Instrument strings running vertically across the soundboard
      const strCount = inst.strings;
      for (let s = 0; s < strCount; s++) {
        const t = strCount === 1 ? 0 : s / (strCount - 1) - 0.5;
        const sx = cx + t * boardR * 1.15;
        const vib = game.stringVib[s] || 0;
        const wave = vib > 0.002 ? Math.sin(time * 78 + s * 1.7) * vib * 9 : 0;

        ctx.strokeStyle = vib > 0.08 ? "#fff0be" : "rgba(232, 200, 134, 0.42)";
        ctx.lineWidth = 1 + (strCount - s) * 0.22 + vib * 1.1;
        ctx.beginPath();
        ctx.moveTo(sx, cy - boardR);
        ctx.quadraticCurveTo(sx + wave, cy, sx, cy + boardR);
        ctx.stroke();
      }
      ctx.restore();

      // Brass purfling inlay border around wood soundboard
      ctx.strokeStyle = "rgba(214, 173, 96, 0.45)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, boardR, 0, Math.PI * 2);
      ctx.stroke();

      // Inner Resonance Gauge Ring (fills to 100% for Overdrive!)
      const gaugeR = radius * 0.45;
      ctx.strokeStyle = "rgba(10, 8, 6, 0.55)";
      ctx.lineWidth = Math.max(5, radius * 0.032);
      ctx.beginPath();
      ctx.arc(cx, cy, gaugeR, 0, Math.PI * 2);
      ctx.stroke();

      const resRatio = overdrive ? game.overdriveTimer / game.overdriveMax : game.resonance / 100;
      if (resRatio > 0.005) {
        ctx.save();
        ctx.strokeStyle = overdrive
          ? "#fff2be"
          : game.resonance >= 100
          ? "#f9d678"
          : PALETTE.teal;
        ctx.lineWidth = Math.max(5, radius * 0.032);
        ctx.lineCap = "round";
        ctx.shadowColor = overdrive || game.resonance >= 100 ? "#f9d678" : PALETTE.tealBright;
        ctx.shadowBlur = game.resonance >= 100 || overdrive ? 16 : 8;
        ctx.beginPath();
        ctx.arc(cx, cy, gaugeR, -Math.PI / 2, -Math.PI / 2 + resRatio * Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Inner soundhole rosette
      ctx.fillStyle = "rgba(8, 6, 4, 0.72)";
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.36, 0, Math.PI * 2);
      ctx.fill();

      // Faint inner rosette compass text: Combo or Resonance status
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (game.combo >= 2) {
        ctx.fillStyle = overdrive ? "#fff0b5" : PALETTE.brassBright;
        ctx.font = `700 ${Math.round(radius * 0.21)}px Georgia, "Times New Roman", serif`;
        ctx.fillText(`${game.combo}`, cx, cy - radius * 0.03);
        ctx.fillStyle = PALETTE.muted;
        ctx.font = `600 ${Math.max(9, Math.round(radius * 0.062))}px "Segoe UI", sans-serif`;
        ctx.fillText("COMBO", cx, cy + radius * 0.13);
      } else if (game.resonance >= 100 && !overdrive) {
        const pulse = 0.75 + 0.25 * Math.sin(time * 7);
        ctx.fillStyle = `rgba(249, 214, 120, ${pulse})`;
        ctx.font = `700 ${Math.max(10, Math.round(radius * 0.075))}px Georgia, "Times New Roman", serif`;
        ctx.fillText("PRESS E", cx, cy - radius * 0.04);
        ctx.font = `600 ${Math.max(9, Math.round(radius * 0.056))}px "Segoe UI", sans-serif`;
        ctx.fillText("RESONANCE", cx, cy + radius * 0.1);
      } else {
        ctx.fillStyle = "rgba(214, 173, 96, 0.52)";
        ctx.font = `600 ${Math.max(9, Math.round(radius * 0.06))}px Georgia, "Times New Roman", serif`;
        ctx.fillText(overdrive ? "2× TEMPO" : `${inst.bpm} BPM`, cx, cy + radius * 0.12);
      }
      ctx.restore();

      // Active target arcs and pins
      this.drawTargets(ctx, game, trackR, time);

      // Sweeping golden chronograph hand & glowing motion trail
      this.drawChronographHand(ctx, cx, cy, radius, game.handAngle, overdrive, game.isHoldingAny());

      // Sparks, expanding shockwaves & floating judgment text
      particles.drawEffects(ctx);

      // Subtle canvas-drawn minimal HUD
      this.drawCanvasHud(ctx, game, width, height, radius, overdrive);

      ctx.restore();
    }

    drawTargets(ctx, game, trackR, time) {
      const { cx, cy, radius } = this.layout;
      const pinBaseR = Math.max(10, radius * 0.068);

      for (let i = 0; i < game.targets.length; i++) {
        const t = game.targets[i];
        if (t.resolved) continue;

        const isHarmonic = t.kind === "harmonic";
        const isDouble = t.kind === "double";
        const colorMain = isHarmonic ? PALETTE.tealBright : isDouble ? "#fff0b0" : PALETTE.brassBright;
        const colorGlow = isHarmonic ? "rgba(95, 209, 195, 0.72)" : "rgba(246, 216, 142, 0.72)";
        const dist = game.signedAngleDelta(t.angle, game.handAngle);
        const approach = Math.max(0, 1 - Math.abs(dist) / 1.1);
        const pulse = 1 + Math.sin(time * 8 + i) * 0.07 + approach * 0.16;

        // Resonance Hold Arc
        if (t.kind === "arc") {
          const arcColor = t.holding ? "#fff0b0" : isHarmonic ? PALETTE.teal : PALETTE.brassBright;
          ctx.save();
          ctx.lineCap = "round";
          // Outer soft glow ribbon
          ctx.strokeStyle = t.holding ? "rgba(255, 232, 148, 0.52)" : "rgba(200, 157, 84, 0.28)";
          ctx.lineWidth = pinBaseR * 1.45;
          ctx.beginPath();
          ctx.arc(cx, cy, trackR, t.angle, t.endAngle, false);
          ctx.stroke();

          // Core bright ribbon
          ctx.strokeStyle = arcColor;
          ctx.lineWidth = pinBaseR * 0.62;
          ctx.beginPath();
          ctx.arc(cx, cy, trackR, t.angle, t.endAngle, false);
          ctx.stroke();

          // Progress highlight inside held arc
          if (t.holding && t.holdProgress > 0) {
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = pinBaseR * 0.3;
            ctx.beginPath();
            ctx.arc(
              cx,
              cy,
              trackR,
              t.angle,
              t.angle + (t.endAngle - t.angle) * Math.min(1, t.holdProgress),
              false
            );
            ctx.stroke();
          }
          ctx.restore();
        }

        // Pin head position
        const px = cx + Math.cos(t.angle) * trackR;
        const py = cy + Math.sin(t.angle) * trackR;
        const r = pinBaseR * (isDouble ? 1.15 : 1) * pulse;

        ctx.save();
        // Approach halo ring
        if (approach > 0.12) {
          ctx.strokeStyle = isHarmonic
            ? `rgba(124, 236, 224, ${approach * 0.65})`
            : `rgba(246, 216, 142, ${approach * 0.65})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, py, r * (1.28 + (1 - approach) * 0.5), 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.shadowColor = colorGlow;
        ctx.shadowBlur = 14 + approach * 10;

        if (isHarmonic) {
          // Diamond teal crystal for harmonic pins
          ctx.translate(px, py);
          ctx.rotate(t.angle + Math.PI / 4);
          ctx.fillStyle = PALETTE.tealDark;
          ctx.strokeStyle = colorMain;
          ctx.lineWidth = 2.4;
          const s = r * 1.32;
          ctx.beginPath();
          ctx.rect(-s / 2, -s / 2, s, s);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = PALETTE.tealBright;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Inlaid brass/pearl circular jewel for pluck & double pins
          const jewelGrad = ctx.createRadialGradient(px - r * 0.25, py - r * 0.25, 1, px, py, r);
          jewelGrad.addColorStop(0, "#fff8e1");
          jewelGrad.addColorStop(0.55, colorMain);
          jewelGrad.addColorStop(1, isDouble ? "#b57d24" : "#6f4a19");

          ctx.fillStyle = jewelGrad;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = isDouble ? "#fff6cf" : "rgba(42, 26, 10, 0.8)";
          ctx.lineWidth = isDouble ? 2.4 : 1.6;
          ctx.stroke();

          if (isDouble) {
            ctx.strokeStyle = "#f9d678";
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(px, py, r * 1.4, 0, Math.PI * 2);
            ctx.stroke();
          } else if (t.kind === "arc") {
            // Arrow dot indicating hold start
            ctx.fillStyle = "#1b1209";
            ctx.beginPath();
            ctx.arc(px, py, r * 0.32, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    drawChronographHand(ctx, cx, cy, radius, angle, overdrive, holding) {
      // Sweeping luminous trail wedge
      ctx.save();
      const trailSpan = overdrive ? 0.56 : 0.38;
      const steps = 10;
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps;
        const a0 = angle - trailSpan * (1 - t0);
        const a1 = angle - trailSpan * (1 - (i + 1) / steps);
        const alpha = (overdrive ? 0.22 : 0.12) * t0 * t0;
        ctx.fillStyle = overdrive
          ? `rgba(255, 226, 140, ${alpha})`
          : `rgba(214, 173, 96, ${alpha})`;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius * 0.92, a0, a1, false);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Main sculpted brass chronograph needle
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      ctx.shadowColor = overdrive || holding ? "rgba(255, 232, 152, 0.9)" : "rgba(242, 207, 132, 0.65)";
      ctx.shadowBlur = holding ? 20 : 12;

      const needleGrad = ctx.createLinearGradient(-radius * 0.2, 0, radius * 0.94, 0);
      needleGrad.addColorStop(0, "#9e7231");
      needleGrad.addColorStop(0.55, "#f7dc98");
      needleGrad.addColorStop(1, "#fff6d8");

      ctx.fillStyle = needleGrad;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.19, -3.5);
      ctx.lineTo(radius * 0.93, -1.2);
      ctx.lineTo(radius * 0.96, 0);
      ctx.lineTo(radius * 0.93, 1.2);
      ctx.lineTo(-radius * 0.19, 3.5);
      ctx.closePath();
      ctx.fill();

      // Counterweight ring
      ctx.strokeStyle = "#f2cf84";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-radius * 0.19, 0, Math.max(5, radius * 0.032), 0, Math.PI * 2);
      ctx.stroke();

      // Central ruby jewel pivot cap
      ctx.shadowBlur = 0;
      const capR = Math.max(7, radius * 0.044);
      const capGrad = ctx.createRadialGradient(-2, -2, 1, 0, 0, capR);
      capGrad.addColorStop(0, "#ff9d8a");
      capGrad.addColorStop(0.6, "#c24436");
      capGrad.addColorStop(1, "#4c1712");
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.arc(0, 0, capR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#f2cf84";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.restore();
    }

    drawCanvasHud(ctx, game, width, height, radius, overdrive) {
      const compact = width < 560;
      const padX = Math.max(16, width * 0.03);
      const padY = Math.max(16, height * 0.03);

      ctx.save();
      // Top-left score & instrument
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = "rgba(214, 173, 96, 0.78)";
      ctx.font = `600 ${compact ? 10 : 12}px "Segoe UI", sans-serif`;
      ctx.fillText(
        `${game.currentInstrument.numeral}  ·  ${game.currentInstrument.name.toUpperCase()}`,
        padX,
        padY
      );

      ctx.fillStyle = overdrive ? "#fff0b5" : PALETTE.ivory;
      ctx.font = `700 ${compact ? 24 : 32}px Georgia, "Times New Roman", serif`;
      ctx.fillText(game.score.toLocaleString(), padX, padY + (compact ? 14 : 18));

      const mult = game.getMultiplier();
      ctx.fillStyle = overdrive ? "#fff0b5" : mult > 1 ? PALETTE.brassBright : PALETTE.muted;
      ctx.font = `600 ${compact ? 11 : 13}px "Segoe UI", sans-serif`;
      ctx.fillText(
        overdrive ? `×${mult}  MASTER RESONANCE` : `×${mult} MULTIPLIER`,
        padX,
        padY + (compact ? 42 : 54)
      );

      // Top-center Tension Springs (lives)
      const springGap = compact ? 18 : 24;
      const startX = width / 2 - ((MAX_TENSION - 1) * springGap) / 2;
      const springY = compact ? padY + 14 : padY + 18;
      for (let i = 0; i < MAX_TENSION; i++) {
        const active = i < game.tension;
        const sx = startX + i * springGap;
        ctx.fillStyle = active ? (overdrive ? "#fff0b5" : PALETTE.brassBright) : "rgba(155, 139, 116, 0.22)";
        ctx.strokeStyle = active ? "rgba(255, 236, 176, 0.9)" : "rgba(155, 139, 116, 0.35)";
        ctx.lineWidth = 1.2;
        if (active) {
          ctx.shadowColor = "rgba(242, 207, 132, 0.55)";
          ctx.shadowBlur = 8;
        } else {
          ctx.shadowBlur = 0;
        }
        ctx.beginPath();
        ctx.moveTo(sx, springY - 7);
        ctx.lineTo(sx + 6, springY);
        ctx.lineTo(sx, springY + 7);
        ctx.lineTo(sx - 6, springY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.shadowBlur = 0;

      // Tension progress label directly beneath dial
      const tunedY = Math.min(height - (compact ? 86 : 102), this.layout.cy + radius + (compact ? 22 : 28));
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(229, 211, 180, 0.72)";
      ctx.font = `600 ${compact ? 11 : 12}px "Segoe UI", sans-serif`;
      ctx.fillText(
        `${game.tunedPins} / ${game.currentInstrument.targetPins} PINS TUNED`,
        width / 2,
        tunedY
      );

      ctx.restore();
    }
  }

  window.LuthierRenderer = GameRenderer;
})();
