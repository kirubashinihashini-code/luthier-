(function () {
  "use strict";

  const TWO_PI = Math.PI * 2;

  function normalizeAngle(a) {
    let r = a % TWO_PI;
    if (r < 0) r += TWO_PI;
    return r;
  }

  /**
   * Pure game logic & state machine for Luthier Chronograph.
   * Has zero direct dependency on Canvas, DOM, or renderer layout.
   * Visual effects are emitted via `onEffect` as polar coordinates.
   */
  class LuthierGame {
    constructor(options) {
      const opts = options || {};
      this.config = opts.config || window.LuthierConfig;
      this.audio = opts.audio;
      this.onEffect = typeof opts.onEffect === "function" ? opts.onEffect : () => {};
      this.onUiEvent = typeof opts.onUiEvent === "function" ? opts.onUiEvent : () => {};

      const { INSTRUMENTS, RULES } = this.config;

      this.state = "title"; // title | playing | paused | stageClear | gameOver
      this.stateBeforeStart = null;
      this.selectedInstrumentIndex = 0;
      this.currentInstrument = INSTRUMENTS[0];
      this.bestScore = this.loadBestScore();

      this.elapsed = 0;
      this.handAngle = -Math.PI / 2;
      this.angularSpeed = 1.8;
      this.lastBeatIndex = -1;

      this.score = 0;
      this.combo = 0;
      this.maxCombo = 0;
      this.tension = RULES.maxTension;
      this.resonance = 0;
      this.overdriveTimer = 0;
      this.overdriveMax = RULES.overdriveDurationSec;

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
        const raw = localStorage.getItem(this.config.RULES.storageKey);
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
          localStorage.setItem(this.config.RULES.storageKey, String(score));
        } catch (_err) {
          // Ignore storage quota errors
        }
        return true;
      }
      return false;
    }

    selectInstrument(index) {
      const { INSTRUMENTS } = this.config;
      const clamped = Math.max(0, Math.min(INSTRUMENTS.length - 1, index));
      this.selectedInstrumentIndex = clamped;
      this.currentInstrument = INSTRUMENTS[clamped];
      if (this.audio) {
        this.audio.unlock();
        this.audio.playUiSelect();
      }
      this.notifyUi();
    }

    startStage(index) {
      const { INSTRUMENTS, RULES } = this.config;
      if (typeof index === "number") {
        this.selectedInstrumentIndex = Math.max(0, Math.min(INSTRUMENTS.length - 1, index));
      }
      this.currentInstrument = INSTRUMENTS[this.selectedInstrumentIndex];
      const inst = this.currentInstrument;

      if (this.audio) {
        this.audio.unlock();
        this.audio.stopSustain();
      }
      this.onEffect({ type: "clear" });

      this.state = "playing";
      this.handAngle = -Math.PI / 2;
      const lapSeconds = (inst.beatsPerLap * 60) / inst.bpm;
      this.angularSpeed = TWO_PI / lapSeconds;
      this.lastBeatIndex = -1;

      if (this.selectedInstrumentIndex === 0 || this.stateBeforeStart !== "stageClear") {
        this.score = 0;
      }
      this.stateBeforeStart = null;
      this.combo = 0;
      this.maxCombo = 0;
      this.tension = RULES.maxTension;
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

      this.nextSpawnAngle = this.handAngle + 1.45;
      this.ensureUpcomingTargets();
      this.notifyUi();
    }

    startNextInstrument() {
      if (this.selectedInstrumentIndex < this.config.INSTRUMENTS.length - 1) {
        this.stateBeforeStart = "stageClear";
        this.startStage(this.selectedInstrumentIndex + 1);
      } else {
        this.startStage(0);
      }
    }

    returnToTitle() {
      if (this.audio) this.audio.stopSustain();
      this.holdingPluck = false;
      this.holdingHarmonic = false;
      this.activeArc = null;
      this.state = "title";
      this.targets = [];
      this.onEffect({ type: "clear" });
      this.notifyUi();
    }

    togglePause() {
      if (this.state === "playing") {
        this.state = "paused";
        if (this.audio) this.audio.stopSustain();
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
      const { SCORING } = this.config;
      const base = Math.min(
        SCORING.maxBaseComboMultiplier,
        1 + Math.floor(this.combo / SCORING.comboPerMultiplierTier)
      );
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

    // Signed shortest angular distance (target - ref) in [-PI, PI]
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

        const minGapFromHand = 1.15;
        const ahead = this.nextSpawnAngle - this.handAngle;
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
        this.targets.push({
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
          prevDelta: this.signedAngleDelta(angle, this.handAngle)
        });
        this.spawnedPins += 1;

        const baseSpacing = inst.id === "violin" ? 1.55 : inst.id === "lute" ? 1.32 : 1.18;
        const jitter = Math.floor(Math.random() * 3) * 0.24;
        this.nextSpawnAngle += Math.max(baseSpacing, arcSpan + 1.05) + jitter;
        safety += 1;
      }
    }

    handleActionDown(actionType) {
      if (this.audio) this.audio.unlock();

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

      const { TIMING, SCORING, PALETTE, RULES } = this.config;
      const perfectRad = TIMING.perfectSec * this.angularSpeed;
      const fineRad = TIMING.fineSec * this.angularSpeed;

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

      if (!best || bestAbs > fineRad * 1.45) {
        if (this.elapsed - this.lastValidHitTime > TIMING.doubleTapLockoutSec) {
          this.onEffect({
            type: "text",
            angle: this.handAngle,
            offsetY: -16,
            text: "OFF BEAT",
            color: PALETTE.muted,
            size: 13
          });
          this.shake = Math.max(this.shake, 0.22);
          if (this.audio) this.audio.playTick(false);
        }
        return;
      }

      const expected = best.kind === "harmonic" ? "harmonic" : "pluck";
      if (actionType !== expected) {
        this.registerMiss(
          best,
          expected === "harmonic" ? "USE HARMONIC (F)" : "USE PLUCK (SPACE)"
        );
        return;
      }

      const isPerfect = bestAbs <= perfectRad;
      this.lastValidHitTime = this.elapsed;
      this.stringVib[best.stringIdx] = isPerfect ? 1.0 : 0.72;

      if (best.kind === "arc") {
        best.holding = true;
        best.holdProgress = 0.05;
        this.activeArc = best;
        if (this.audio) this.audio.startSustain(best.freq, false);
        this.onEffect({
          type: "burst",
          angle: best.angle,
          color: PALETTE.brassBright,
          count: 8,
          speedScale: 0.8
        });
        this.onEffect({
          type: "text",
          angle: best.angle,
          offsetY: -18,
          text: "HOLD…",
          color: PALETTE.brassBright,
          size: 15
        });
        return;
      }

      best.resolved = true;
      this.tunedPins += 1;
      this.combo += 1;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;

      const mult = this.getMultiplier();
      const basePts = isPerfect ? SCORING.perfectBase : SCORING.fineBase;
      const kindBonus = best.kind === "double"
        ? SCORING.doubleMultiplier
        : best.kind === "harmonic"
        ? SCORING.harmonicMultiplier
        : 1;
      const gained = Math.round(basePts * mult * kindBonus);
      this.score += gained;

      if (isPerfect) {
        this.perfectCount += 1;
        this.resonance = Math.min(RULES.overdriveThreshold, this.resonance + SCORING.resonancePerfectGain);
      } else {
        this.fineCount += 1;
        this.resonance = Math.min(RULES.overdriveThreshold, this.resonance + SCORING.resonanceFineGain);
      }

      const color = best.kind === "harmonic"
        ? PALETTE.tealBright
        : best.kind === "double"
        ? "#fff2b8"
        : PALETTE.brassBright;

      if (this.audio) {
        this.audio.playPluck(best.freq, isPerfect ? "perfect" : "fine", best.kind === "harmonic");
      }
      this.onEffect({
        type: "burst",
        angle: best.angle,
        color,
        count: isPerfect ? 16 : 9,
        speedScale: isPerfect ? 1.15 : 0.8
      });
      this.onEffect({
        type: "ring",
        angle: best.angle,
        startR: 10,
        endR: isPerfect ? 64 : 44,
        color,
        lineWidth: isPerfect ? 3.2 : 2
      });
      const label = isPerfect ? (best.kind === "double" ? "PERFECT 2×" : "PERFECT") : "FINE";
      this.onEffect({
        type: "text",
        angle: best.angle,
        offsetY: -20,
        text: `${label} +${gained}`,
        color,
        size: isPerfect ? 19 : 16
      });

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
      const { SCORING, PALETTE, RULES } = this.config;

      arc.resolved = true;
      arc.holding = false;
      this.activeArc = null;
      if (this.audio) this.audio.stopSustain();

      this.tunedPins += 1;

      if (completed) {
        this.combo += 1;
        if (this.combo > this.maxCombo) this.maxCombo = this.combo;
        this.perfectCount += 1;
        const gained = Math.round(SCORING.arcCompleteBase * this.getMultiplier());
        this.score += gained;
        this.resonance = Math.min(RULES.overdriveThreshold, this.resonance + SCORING.resonanceArcCompleteGain);
        this.stringVib[arc.stringIdx] = 1.0;

        this.onEffect({
          type: "burst",
          angle: arc.endAngle,
          color: "#fff0b5",
          count: 18,
          speedScale: 1.2
        });
        this.onEffect({
          type: "ring",
          angle: arc.endAngle,
          startR: 12,
          endR: 72,
          color: "#fff0b5",
          lineWidth: 3.5
        });
        this.onEffect({
          type: "text",
          angle: arc.endAngle,
          offsetY: -22,
          text: `RESONANT +${gained}`,
          color: "#fff0b5",
          size: 18
        });
      } else {
        this.fineCount += 1;
        const gained = Math.round(SCORING.arcEarlyBase * this.getMultiplier());
        this.score += gained;
        this.resonance = Math.min(RULES.overdriveThreshold, this.resonance + SCORING.resonanceArcEarlyGain);
        this.onEffect({
          type: "text",
          angle: arc.endAngle,
          offsetY: -18,
          text: `EARLY RELEASE +${gained}`,
          color: PALETTE.brass,
          size: 14
        });
      }

      this.checkProgression();
      this.notifyUi();
    }

    registerMiss(target, reasonText) {
      const { PALETTE } = this.config;
      if (target) target.resolved = true;
      if (this.activeArc === target) {
        this.activeArc = null;
        if (this.audio) this.audio.stopSustain();
      }
      this.combo = 0;
      this.missCount += 1;
      this.tension = Math.max(0, this.tension - 1);
      this.shake = Math.max(this.shake, 0.65);

      if (this.audio) this.audio.playMiss();
      const angle = target ? target.angle : this.handAngle;
      this.onEffect({
        type: "burst",
        angle,
        color: PALETTE.crimson,
        count: 10,
        speedScale: 0.75
      });
      this.onEffect({
        type: "text",
        angle,
        offsetY: -20,
        text: reasonText || "MISS",
        color: PALETTE.crimson,
        size: 16
      });

      if (this.tension <= 0) {
        this.triggerGameOver();
        return;
      }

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
      const { RULES } = this.config;
      if (this.state !== "playing") return;
      if (this.resonance < RULES.overdriveThreshold || this.overdriveTimer > 0) return;

      this.resonance = 0;
      this.overdriveTimer = this.overdriveMax;
      if (this.tension < RULES.maxTension) {
        this.tension += 1;
      }
      if (this.audio) this.audio.playOverdrive();

      this.onEffect({
        type: "centerRing",
        startScale: 0.35,
        endScale: 1.32,
        color: "#fff0b5",
        lineWidth: 4.5
      });
      this.onEffect({
        type: "centerBurst",
        color: "#fff0b5",
        count: 24,
        speedScale: 1.45
      });
      this.onEffect({
        type: "centerText",
        offsetYScale: -0.25,
        text: "MASTER RESONANCE!",
        color: "#fff0b5",
        size: 22
      });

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
      if (this.audio) {
        this.audio.stopSustain();
        this.audio.playStageClear();
      }
      this.holdingPluck = false;
      this.holdingHarmonic = false;
      this.activeArc = null;
      this.saveBestScore(this.score);

      this.onEffect({
        type: "centerBurst",
        color: "#fff0b5",
        count: 34,
        speedScale: 1.6
      });
      this.onEffect({
        type: "centerRing",
        startScale: 0.3,
        endScale: 1.4,
        color: "#f9d678",
        lineWidth: 4
      });
      this.notifyUi();
    }

    triggerGameOver() {
      this.state = "gameOver";
      if (this.audio) this.audio.stopSustain();
      this.holdingPluck = false;
      this.holdingHarmonic = false;
      this.activeArc = null;
      this.saveBestScore(this.score);
      this.notifyUi();
    }

    update(rawDt) {
      const { TIMING } = this.config;
      const dt = Math.min(TIMING.maxDtSec, Math.max(0, rawDt));
      this.elapsed += dt;

      if (this.state !== "playing") {
        this.shake = Math.max(0, this.shake - dt * 2.5);
        return dt;
      }

      const inst = this.currentInstrument;

      this.shake = Math.max(0, this.shake - dt * 2.8);
      for (let i = 0; i < this.stringVib.length; i++) {
        this.stringVib[i] = Math.max(0, this.stringVib[i] - dt * 1.9);
      }

      if (this.overdriveTimer > 0) {
        this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
        if (this.overdriveTimer === 0) {
          this.notifyUi();
        }
      }

      const prevAngle = this.handAngle;
      this.handAngle += this.angularSpeed * dt;

      const beatLen = TWO_PI / inst.beatsPerLap;
      const beatIdx = Math.floor((this.handAngle + Math.PI / 2) / beatLen);
      if (beatIdx !== this.lastBeatIndex) {
        this.lastBeatIndex = beatIdx;
        if (this.audio) this.audio.playTick(beatIdx % inst.beatsPerLap === 0);
      }

      if (this.activeArc && this.activeArc.holding) {
        const progressed = this.handAngle - prevAngle;
        this.activeArc.holdProgress += progressed / this.activeArc.arcSpan;
        this.stringVib[this.activeArc.stringIdx] = Math.max(this.stringVib[this.activeArc.stringIdx], 0.55);

        if (this.activeArc.holdProgress >= 1.0) {
          this.finishArc(this.activeArc, true);
        }
      }

      const missLateRad = TIMING.missLateSec * this.angularSpeed;
      for (let i = 0; i < this.targets.length; i++) {
        const t = this.targets[i];
        if (t.resolved || t.holding) continue;

        const delta = this.signedAngleDelta(t.angle, this.handAngle);
        if (delta < -missLateRad && t.prevDelta >= -missLateRad && t.prevDelta < 1.2) {
          this.registerMiss(t, "LATE");
          if (this.state !== "playing") return dt;
        }
        t.prevDelta = delta;
      }

      if (this.targets.length > 16) {
        this.targets = this.targets.filter((t) => !t.resolved);
      }

      this.ensureUpcomingTargets();
      return dt;
    }

    notifyUi() {
      const { INSTRUMENTS, RULES } = this.config;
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
        overdriveReady: this.resonance >= RULES.overdriveThreshold && this.overdriveTimer <= 0,
        overdriveActive: this.overdriveTimer > 0
      });
    }
  }

  window.LuthierGameEngine = LuthierGame;
})();
