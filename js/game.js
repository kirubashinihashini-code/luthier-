(function () {
  "use strict";

  const {
    PALETTE,
    TIMING,
    MAX_TENSION,
    OVERDRIVE_DURATION,
    STORAGE_KEY,
    INSTRUMENTS
  } = window.LuthierConstants;

  const TWO_PI = Math.PI * 2;

  function normalizeAngle(a) {
    let r = a % TWO_PI;
    if (r < 0) r += TWO_PI;
    return r;
  }

  class LuthierGame {
    constructor(audio, particles, renderer, onUiEvent) {
      this.audio = audio;
      this.particles = particles;
      this.renderer = renderer;
      this.onUiEvent = onUiEvent || (() => {});

      this.state = "title"; // title | playing | paused | stageClear | gameOver
      this.selectedInstrumentIndex = 0;
      this.currentInstrument = INSTRUMENTS[0];
      this.bestScore = this.loadBestScore();

      this.elapsed = 0;
      this.handAngle = -Math.PI / 2;
      this.angularSpeed = 1.8;
      this.lastBeatIndex = -1;
      this.beatAccum = 0;

      this.score = 0;
      this.combo = 0;
      this.maxCombo = 0;
      this.tension = MAX_TENSION;
      this.resonance = 0;
      this.overdriveTimer = 0;
      this.overdriveMax = OVERDRIVE_DURATION;

      this.tunedPins = 0;
      this.perfectCount = 0;
      this.fineCount = 0;
      this.missCount = 0;
      this.scaleCursor = 0;
      this.spawnedPins = 0;
      this.nextSpawnAngle = 0;

      this.targets = [];
      this.stringVib = [];
      this.shake = 0;
      this.lastValidHitTime = -10;
      this.holdingPluck = false;
      this.holdingHarmonic = false;
      this.activeArc = null;
      this.wasNewBest = false;
    }

    loadBestScore() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const num = parseInt(raw || "0", 10);
        return Number.isFinite(num) && num > 0 ? num : 0;
      } catch (_err) {
        return 0;
      }
    }

    saveBestScore(score) {
      if (score > this.bestScore) {
        this.bestScore = score;
        this.wasNewBest = true;
        try {
          localStorage.setItem(STORAGE_KEY, String(score));
        } catch (_err) {
          // Ignore storage quota errors
        }
        return true;
      }
      return false;
    }

    selectInstrument(index) {
      const clamped = Math.max(0, Math.min(INSTRUMENTS.length - 1, index));
      this.selectedInstrumentIndex = clamped;
      this.currentInstrument = INSTRUMENTS[clamped];
      this.audio.unlock();
      this.audio.playUiSelect();
      this.notifyUi();
    }

    startStage(index) {
      if (typeof index === "number") {
        this.selectedInstrumentIndex = Math.max(0, Math.min(INSTRUMENTS.length - 1, index));
      }
      this.currentInstrument = INSTRUMENTS[this.selectedInstrumentIndex];
      const inst = this.currentInstrument;

      this.audio.unlock();
      this.audio.stopSustain();
      this.particles.clearDynamic();

      this.state = "playing";
      this.handAngle = -Math.PI / 2;
      // One full lap = beatsPerLap beats (4 beats at instrument BPM)
      const lapSeconds = (inst.beatsPerLap * 60) / inst.bpm;
      this.angularSpeed = TWO_PI / lapSeconds;
      this.lastBeatIndex = -1;
      this.beatAccum = 0;

      // Carry score when advancing to next instrument, reset when replaying from title/gameover/first
      if (this.selectedInstrumentIndex === 0 || this.stateBeforeStart !== "stageClear") {
        this.score = 0;
      }
      this.stateBeforeStart = null;
      this.combo = 0;
      this.maxCombo = 0;
      this.tension = MAX_TENSION;
      this.resonance = 0;
      this.overdriveTimer = 0;
      this.tunedPins = 0;
      this.perfectCount = 0;
      this.fineCount = 0;
      this.missCount = 0;
      this.spawnedPins = 0;
      this.scaleCursor = 0;
      this.shake = 0;
      this.holdingPluck = false;
      this.holdingHarmonic = false;
      this.activeArc = null;
      this.wasNewBest = false;
      this.lastValidHitTime = -10;

      this.stringVib = new Array(inst.strings).fill(0);
      this.targets = [];

      // Seed initial well-spaced targets ahead of the needle
      this.nextSpawnAngle = this.handAngle + 1.45;
      this.ensureUpcomingTargets();

      this.notifyUi();
    }

    startNextInstrument() {
      if (this.selectedInstrumentIndex < INSTRUMENTS.length - 1) {
        this.stateBeforeStart = "stageClear";
        this.startStage(this.selectedInstrumentIndex + 1);
      } else {
        this.startStage(0);
      }
    }

    returnToTitle() {
      this.audio.stopSustain();
      this.holdingPluck = false;
      this.holdingHarmonic = false;
      this.activeArc = null;
      this.state = "title";
      this.targets = [];
      this.particles.clearDynamic();
      this.notifyUi();
    }

    togglePause() {
      if (this.state === "playing") {
        this.state = "paused";
        this.audio.stopSustain();
        this.holdingPluck = false;
        this.holdingHarmonic = false;
        this.notifyUi();
      } else if (this.state === "paused") {
        this.state = "playing";
        this.notifyUi();
      }
    }

    isHoldingAny() {
      return this.holdingPluck || this.holdingHarmonic;
    }

    getMultiplier() {
      const base = Math.min(4, 1 + Math.floor(this.combo / 5));
      return this.overdriveTimer > 0 ? base * 2 : base;
    }

    getAccuracy() {
      const total = this.perfectCount + this.fineCount + this.missCount;
      if (total === 0) return 100;
      return Math.round(((this.perfectCount + this.fineCount * 0.65) / total) * 100);
    }

    getGrade() {
      const acc = this.getAccuracy();
      if (acc >= 94 && this.missCount <= 1) return "S";
      if (acc >= 85) return "A";
      if (acc >= 72) return "B";
      return "C";
    }

    // Signed shortest angular distance (target - hand) in [-PI, PI]
    signedAngleDelta(targetAngle, refAngle) {
      let diff = (targetAngle - refAngle) % TWO_PI;
      if (diff > Math.PI) diff -= TWO_PI;
      if (diff < -Math.PI) diff += TWO_PI;
      return diff;
    }

    ensureUpcomingTargets() {
      const inst = this.currentInstrument;
      const activeCount = this.targets.filter((t) => !t.resolved).length;
      const remainingToSpawn = inst.targetPins - this.spawnedPins;
      const maxVisible = inst.id === "violin" ? 2 : 3;

      let safety = 0;
      while (activeCount + safety < maxVisible && this.spawnedPins < inst.targetPins && safety < 4) {
        if (remainingToSpawn <= 0) break;

        // Guarantee minimum spacing ahead of hand
        const minGapFromHand = 1.15;
        let ahead = this.nextSpawnAngle - this.handAngle;
        if (ahead < minGapFromHand) {
          this.nextSpawnAngle = this.handAngle + minGapFromHand + 0.35;
        }

        const angle = normalizeAngle(this.nextSpawnAngle);
        const freq = inst.scale[this.scaleCursor % inst.scale.length];
        this.scaleCursor += Math.random() < 0.72 ? 1 : 2;
        if (this.scaleCursor > 40) this.scaleCursor = this.scaleCursor % inst.scale.length;

        const stringIdx = this.spawnedPins % inst.strings;
        let kind = "pluck";
        const roll = Math.random();

        if (this.spawnedPins >= 2) {
          if (roll < inst.harmonicChance) {
            kind = "harmonic";
          } else if (roll < inst.harmonicChance + inst.arcChance && this.spawnedPins < inst.targetPins - 1) {
            kind = "arc";
          } else if (roll < inst.harmonicChance + inst.arcChance + inst.doubleChance) {
            kind = "double";
          }
        }

        const arcSpan = kind === "arc" ? 0.62 + Math.random() * 0.28 : 0;
        const target = {
          id: this.spawnedPins + 1,
          kind,
          angle,
          endAngle: kind === "arc" ? angle + arcSpan : angle,
          arcSpan,
          freq,
          stringIdx,
          resolved: false,
          holding: false,
          holdProgress: 0,
          passedAngle: 0,
          prevDelta: this.signedAngleDelta(angle, this.handAngle)
        };

        this.targets.push(target);
        this.spawnedPins += 1;

        // Advance next spawn angle along a musical rhythmic grid (quarter/half beat feel)
        const baseSpacing = inst.id === "violin" ? 1.55 : inst.id === "lute" ? 1.32 : 1.18;
        const jitter = (Math.floor(Math.random() * 3) * 0.24);
        this.nextSpawnAngle += Math.max(baseSpacing, arcSpan + 1.05) + jitter;
        safety += 1;
      }
    }

    handleActionDown(actionType) {
      this.audio.unlock();

      if (this.state === "title") {
        this.startStage(this.selectedInstrumentIndex);
        return;
      }
      if (this.state !== "playing") return;

      if (actionType === "overdrive") {
        this.triggerOverdrive();
        return;
      }

      if (actionType === "pluck") this.holdingPluck = true;
      if (actionType === "harmonic") this.holdingHarmonic = true;

      const perfectRad = TIMING.perfectSec * this.angularSpeed;
      const fineRad = TIMING.fineSec * this.angularSpeed;

      // Find closest unresolved target near the chronograph hand
      let best = null;
      let bestAbs = Infinity;
      for (let i = 0; i < this.targets.length; i++) {
        const t = this.targets[i];
        if (t.resolved || t.holding) continue;
        const dist = Math.abs(this.signedAngleDelta(t.angle, this.handAngle));
        if (dist < bestAbs) {
          bestAbs = dist;
          best = t;
        }
      }

      // If pressed far from any target
      if (!best || bestAbs > fineRad * 1.45) {
        if (this.elapsed - this.lastValidHitTime > 0.22) {
          const tip = this.renderer.getPinPosition(this.handAngle, 0.84);
          this.particles.emitText(tip.x, tip.y - 16, "OFF BEAT", PALETTE.muted, 13);
          this.shake = Math.max(this.shake, 0.22);
          this.audio.playTick(false);
        }
        return;
      }

      // Check matching action type (harmonic diamonds require harmonic action)
      const expected = best.kind === "harmonic" ? "harmonic" : "pluck";
      if (actionType !== expected) {
        const pos = this.renderer.getPinPosition(best.angle, 0.84);
        this.registerMiss(best, pos, expected === "harmonic" ? "USE HARMONIC (F)" : "USE PLUCK (SPACE)");
        return;
      }

      const isPerfect = bestAbs <= perfectRad;
      const pos = this.renderer.getPinPosition(best.angle, 0.84);
      this.lastValidHitTime = this.elapsed;

      // Animate string vibration
      this.stringVib[best.stringIdx] = isPerfect ? 1.0 : 0.72;

      if (best.kind === "arc") {
        // Begin holding the resonance bow arc
        best.holding = true;
        best.holdProgress = 0.05;
        this.activeArc = best;
        this.audio.startSustain(best.freq, false);
        this.particles.emitBurst(pos.x, pos.y, PALETTE.brassBright, 8, 0.8);
        this.particles.emitText(pos.x, pos.y - 18, "HOLD…", PALETTE.brassBright, 15);
        return;
      }

      // Standard / Double / Harmonic hit
      best.resolved = true;
      this.tunedPins += 1;
      this.combo += 1;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;

      const mult = this.getMultiplier();
      const basePts = isPerfect ? 100 : 60;
      const kindBonus = best.kind === "double" ? 2 : best.kind === "harmonic" ? 1.25 : 1;
      const gained = Math.round(basePts * mult * kindBonus);
      this.score += gained;

      if (isPerfect) {
        this.perfectCount += 1;
        this.resonance = Math.min(100, this.resonance + 12);
      } else {
        this.fineCount += 1;
        this.resonance = Math.min(100, this.resonance + 7);
      }

      const color = best.kind === "harmonic"
        ? PALETTE.tealBright
        : best.kind === "double"
        ? "#fff2b8"
        : PALETTE.brassBright;

      this.audio.playPluck(best.freq, isPerfect ? "perfect" : "fine", best.kind === "harmonic");
      this.particles.emitBurst(pos.x, pos.y, color, isPerfect ? 16 : 9, isPerfect ? 1.15 : 0.8);
      this.particles.emitRing(
        pos.x,
        pos.y,
        10,
        isPerfect ? 64 : 44,
        color,
        isPerfect ? 3.2 : 2
      );
      const label = isPerfect ? (best.kind === "double" ? `PERFECT 2×` : `PERFECT`) : `FINE`;
      this.particles.emitText(pos.x, pos.y - 20, `${label} +${gained}`, color, isPerfect ? 19 : 16);

      if (isPerfect) {
        this.shake = Math.max(this.shake, 0.2);
      }

      this.checkProgression();
      this.notifyUi();
    }

    handleActionUp(actionType) {
      if (actionType === "pluck") this.holdingPluck = false;
      if (actionType === "harmonic") this.holdingHarmonic = false;

      if (this.activeArc && actionType === "pluck") {
        this.finishArc(this.activeArc, this.activeArc.holdProgress >= 0.72);
      }
    }

    finishArc(arc, completed) {
      if (!arc || arc.resolved) return;
      arc.resolved = true;
      arc.holding = false;
      this.activeArc = null;
      this.audio.stopSustain();

      const endPos = this.renderer.getPinPosition(arc.endAngle, 0.84);
      this.tunedPins += 1;

      if (completed) {
        this.combo += 1;
        if (this.combo > this.maxCombo) this.maxCombo = this.combo;
        this.perfectCount += 1;
        const gained = Math.round(140 * this.getMultiplier());
        this.score += gained;
        this.resonance = Math.min(100, this.resonance + 15);
        this.stringVib[arc.stringIdx] = 1.0;

        this.particles.emitBurst(endPos.x, endPos.y, "#fff0b5", 18, 1.2);
        this.particles.emitRing(endPos.x, endPos.y, 12, 72, "#fff0b5", 3.5);
        this.particles.emitText(endPos.x, endPos.y - 22, `RESONANT +${gained}`, "#fff0b5", 18);
      } else {
        this.fineCount += 1;
        const gained = Math.round(55 * this.getMultiplier());
        this.score += gained;
        this.resonance = Math.min(100, this.resonance + 5);
        this.particles.emitText(endPos.x, endPos.y - 18, `EARLY RELEASE +${gained}`, PALETTE.brass, 14);
      }

      this.checkProgression();
      this.notifyUi();
    }

    registerMiss(target, pos, reasonText) {
      if (target) target.resolved = true;
      if (this.activeArc === target) {
        this.activeArc = null;
        this.audio.stopSustain();
      }
      this.combo = 0;
      this.missCount += 1;
      this.tension = Math.max(0, this.tension - 1);
      this.shake = Math.max(this.shake, 0.65);

      this.audio.playMiss();
      this.particles.emitBurst(pos.x, pos.y, PALETTE.crimson, 10, 0.75);
      this.particles.emitText(pos.x, pos.y - 20, reasonText || "MISS", PALETTE.crimson, 16);

      if (this.tension <= 0) {
        this.triggerGameOver();
        return;
      }

      // If missing the last pin keeps the player stuck, still allow advancing when no targets remain
      this.ensureUpcomingTargets();
      if (this.tunedPins + this.missCount >= this.currentInstrument.targetPins) {
        const remaining = this.targets.filter((t) => !t.resolved).length;
        if (remaining === 0) {
          this.triggerStageClear();
        }
      }
      this.notifyUi();
    }

    triggerOverdrive() {
      if (this.state !== "playing") return;
      if (this.resonance < 100 || this.overdriveTimer > 0) return;

      this.resonance = 0;
      this.overdriveTimer = this.overdriveMax;
      if (this.tension < MAX_TENSION) {
        this.tension += 1;
      }
      this.audio.playOverdrive();
      const { cx, cy, radius } = this.renderer.layout;
      this.particles.emitRing(cx, cy, radius * 0.35, radius * 1.32, "#fff0b5", 4.5);
      this.particles.emitBurst(cx, cy, "#fff0b5", 24, 1.45);
      this.particles.emitText(cx, cy - radius * 0.25, "MASTER RESONANCE!", "#fff0b5", 22);
      this.shake = Math.max(this.shake, 0.45);
      this.notifyUi();
    }

    checkProgression() {
      const inst = this.currentInstrument;
      if (this.tunedPins >= inst.targetPins) {
        this.triggerStageClear();
        return;
      }
      this.ensureUpcomingTargets();
      const remaining = this.targets.filter((t) => !t.resolved).length;
      if (this.spawnedPins >= inst.targetPins && remaining === 0) {
        this.triggerStageClear();
      }
    }

    triggerStageClear() {
      this.state = "stageClear";
      this.audio.stopSustain();
      this.holdingPluck = false;
      this.holdingHarmonic = false;
      this.activeArc = null;
      this.saveBestScore(this.score);
      this.audio.playStageClear();
      const { cx, cy, radius } = this.renderer.layout;
      this.particles.emitBurst(cx, cy, "#fff0b5", 34, 1.6);
      this.particles.emitRing(cx, cy, radius * 0.3, radius * 1.4, "#f9d678", 4);
      this.notifyUi();
    }

    triggerGameOver() {
      this.state = "gameOver";
      this.audio.stopSustain();
      this.holdingPluck = false;
      this.holdingHarmonic = false;
      this.activeArc = null;
      this.saveBestScore(this.score);
      this.notifyUi();
    }

    update(rawDt) {
      const dt = Math.min(0.05, Math.max(0, rawDt));
      this.elapsed += dt;
      this.particles.update(dt);

      if (this.state !== "playing") {
        // Gentle idle decay of shake
        this.shake = Math.max(0, this.shake - dt * 2.5);
        return;
      }

      const inst = this.currentInstrument;

      // Decay screen shake and string vibrations
      this.shake = Math.max(0, this.shake - dt * 2.8);
      for (let i = 0; i < this.stringVib.length; i++) {
        this.stringVib[i] = Math.max(0, this.stringVib[i] - dt * 1.9);
      }

      // Overdrive timer
      if (this.overdriveTimer > 0) {
        this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
        if (this.overdriveTimer === 0) {
          this.notifyUi();
        }
      }

      // Advance chronograph hand
      const prevAngle = this.handAngle;
      this.handAngle += this.angularSpeed * dt;

      // Quarter-beat metronome / escapement tick
      const beatLen = TWO_PI / inst.beatsPerLap;
      const beatIdx = Math.floor((this.handAngle + Math.PI / 2) / beatLen);
      if (beatIdx !== this.lastBeatIndex) {
        this.lastBeatIndex = beatIdx;
        this.audio.playTick(beatIdx % inst.beatsPerLap === 0);
      }

      // Update active held resonance arc
      if (this.activeArc && this.activeArc.holding) {
        const progressed = this.handAngle - prevAngle;
        this.activeArc.holdProgress += progressed / this.activeArc.arcSpan;
        this.stringVib[this.activeArc.stringIdx] = Math.max(this.stringVib[this.activeArc.stringIdx], 0.55);

        if (this.activeArc.holdProgress >= 1.0) {
          this.finishArc(this.activeArc, true);
        }
      }

      // Check for pins that have passed well beyond the miss window
      const missLateRad = TIMING.missLateSec * this.angularSpeed;
      for (let i = 0; i < this.targets.length; i++) {
        const t = this.targets[i];
        if (t.resolved || t.holding) continue;

        const delta = this.signedAngleDelta(t.angle, this.handAngle);
        // Detect passing over the target from positive (ahead) to negative (behind)
        if (delta < -missLateRad && t.prevDelta >= -missLateRad && t.prevDelta < 1.2) {
          const pos = this.renderer.getPinPosition(t.angle, 0.84);
          this.registerMiss(t, pos, "LATE");
          if (this.state !== "playing") return;
        }
        t.prevDelta = delta;
      }

      // Clean resolved targets occasionally
      if (this.targets.length > 16) {
        this.targets = this.targets.filter((t) => !t.resolved);
      }

      this.ensureUpcomingTargets();
    }

    render(ctx, width, height) {
      const overdrive = this.state === "playing" && this.overdriveTimer > 0;
      this.renderer.computeLayout(width, height, this.state);
      this.renderer.drawBackground(ctx, width, height, this.elapsed, overdrive);

      if (this.state === "title") {
        this.renderer.drawTitleScreen(ctx, width, height, this.elapsed, this.currentInstrument, this.particles);
      } else {
        this.renderer.drawActiveGame(ctx, this, this.particles);
      }
    }

    notifyUi() {
      this.onUiEvent({
        state: this.state,
        bestScore: this.bestScore,
        wasNewBest: this.wasNewBest,
        score: this.score,
        maxCombo: this.maxCombo,
        perfectCount: this.perfectCount,
        fineCount: this.fineCount,
        missCount: this.missCount,
        accuracy: this.getAccuracy(),
        grade: this.getGrade(),
        tunedPins: this.tunedPins,
        targetPins: this.currentInstrument.targetPins,
        instrumentIndex: this.selectedInstrumentIndex,
        instrumentName: this.currentInstrument.name,
        hasNextStage: this.selectedInstrumentIndex < INSTRUMENTS.length - 1,
        overdriveReady: this.resonance >= 100 && this.overdriveTimer <= 0,
        overdriveActive: this.overdriveTimer > 0
      });
    }
  }

  window.LuthierGameEngine = LuthierGame;
})();
