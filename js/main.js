(function () {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const titleOverlay = document.getElementById("titleOverlay");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const stageClearOverlay = document.getElementById("stageClearOverlay");
  const gameOverOverlay = document.getElementById("gameOverOverlay");
  const actionBar = document.getElementById("actionBar");

  const muteBtn = document.getElementById("muteBtn");
  const muteIcon = document.getElementById("muteIcon");
  const pauseBtn = document.getElementById("pauseBtn");
  const playBtn = document.getElementById("playBtn");
  const titleBestScore = document.getElementById("titleBestScore");
  const instrumentChips = Array.from(document.querySelectorAll(".instrument-chip"));

  const pluckBtn = document.getElementById("pluckBtn");
  const harmonicBtn = document.getElementById("harmonicBtn");
  const overdriveBtn = document.getElementById("overdriveBtn");

  const resumeBtn = document.getElementById("resumeBtn");
  const restartPauseBtn = document.getElementById("restartPauseBtn");
  const titlePauseBtn = document.getElementById("titlePauseBtn");

  const clearEyebrow = document.getElementById("clearEyebrow");
  const clearTitle = document.getElementById("clearTitle");
  const clearGrade = document.getElementById("clearGrade");
  const clearScore = document.getElementById("clearScore");
  const clearAccuracy = document.getElementById("clearAccuracy");
  const clearCombo = document.getElementById("clearCombo");
  const clearPerfect = document.getElementById("clearPerfect");
  const nextStageBtn = document.getElementById("nextStageBtn");
  const replayStageBtn = document.getElementById("replayStageBtn");
  const titleClearBtn = document.getElementById("titleClearBtn");

  const overInstrument = document.getElementById("overInstrument");
  const newBestBanner = document.getElementById("newBestBanner");
  const overScore = document.getElementById("overScore");
  const overProgress = document.getElementById("overProgress");
  const overAccuracy = document.getElementById("overAccuracy");
  const overCombo = document.getElementById("overCombo");
  const retryBtn = document.getElementById("retryBtn");
  const titleOverBtn = document.getElementById("titleOverBtn");

  const config = window.LuthierConfig;
  const audio = new window.LuthierAudio();
  const particles = new window.LuthierParticles();
  const batteries = new window.LuthierDualBatteries({ dashCost: 100, rechargeRate: 34 });
  const player = new window.LuthierPlayer({
    x: window.innerWidth * 0.12,
    y: window.innerHeight * 0.44,
    dashBatteryCost: 100,
    canConsumeBattery: (cost) => batteries.canConsume(cost),
    onConsumeBattery: (cost) => batteries.consume(cost)
  });
  const benches = new window.LuthierWorkshopBenches();
  const rigs = new window.LuthierChronoRigs();
  const masterBeat = new window.LuthierMasterBeat({ bpm: config.INSTRUMENTS[0].bpm, beatsPerCycle: 4 });
  const relays = new window.LuthierRelays();
  const tensionBlocks = new window.LuthierTensionBlocks();
  const levelManager = new window.LuthierLevelManager();
  const collision = window.LuthierCollision;

  function resetLevelSystems(levelIdx) {
    const idx = typeof levelIdx === "number" ? Math.min(1, Math.max(0, levelIdx)) : levelManager.currentIndex;
    levelManager.loadLevel(
      idx,
      { benches, rigs, relays, tensionBlocks, masterBeat, batteries, player, particles },
      { width: viewportW, height: viewportH }
    );
  }
  const renderer = new window.LuthierRenderer(config);

  // Temporary test obstacles + locked dissonant string tension blocks
  function getWorkshopObstacles() {
    const rects = benches.getRects(viewportW, viewportH).map((b) => ({
      ...b,
      solid: true,
      interactive: false
    }));

    const blockRects = tensionBlocks.getObstacles(viewportW, viewportH);
    for (let i = 0; i < blockRects.length; i++) {
      rects.push(blockRects[i]);
    }

    // Solid obstacle in left lane for collision testing
    rects.push({
      id: "test_solid_crate",
      x: Math.max(40, viewportW * 0.11),
      y: viewportH * 0.78,
      w: 52,
      h: 44,
      solid: true,
      interactive: false
    });

    // Non-solid interactive zone in right lane
    rects.push({
      id: "test_interactive_pad",
      x: Math.min(viewportW - 110, viewportW * 0.85),
      y: viewportH * 0.44 - 24,
      w: 56,
      h: 48,
      solid: false,
      interactive: true
    });

    return rects;
  }

  function dispatchEffect(ev) {
    if (!ev) return;
    if (ev.type === "clear") {
      particles.clearDynamic();
      return;
    }

    const { cx, cy, radius } = renderer.layout;
    if (ev.type === "burst") {
      const pos = renderer.getPinPosition(ev.angle, ev.radiusScale || 0.84);
      particles.emitBurst(pos.x, pos.y, ev.color, ev.count, ev.speedScale);
    } else if (ev.type === "ring") {
      const pos = renderer.getPinPosition(ev.angle, ev.radiusScale || 0.84);
      particles.emitRing(pos.x, pos.y, ev.startR, ev.endR, ev.color, ev.lineWidth);
    } else if (ev.type === "text") {
      const pos = renderer.getPinPosition(ev.angle, ev.radiusScale || 0.84);
      particles.emitText(pos.x, pos.y + (ev.offsetY || 0), ev.text, ev.color, ev.size);
    } else if (ev.type === "centerBurst") {
      particles.emitBurst(cx, cy, ev.color, ev.count, ev.speedScale);
    } else if (ev.type === "centerRing") {
      particles.emitRing(cx, cy, radius * ev.startScale, radius * ev.endScale, ev.color, ev.lineWidth);
    } else if (ev.type === "centerText") {
      particles.emitText(cx, cy + radius * (ev.offsetYScale || 0), ev.text, ev.color, ev.size);
    }
  }

  const game = new window.LuthierGameEngine({
    config,
    audio,
    onEffect: dispatchEffect,
    onUiEvent: syncUi
  });

  let viewportW = window.innerWidth;
  let viewportH = window.innerHeight;

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewportW = window.innerWidth;
    viewportH = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(viewportW * dpr));
    canvas.height = Math.max(1, Math.floor(viewportH * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function syncUi(snapshot) {
    titleOverlay.classList.toggle("hidden", snapshot.state !== "title");
    pauseOverlay.classList.toggle("hidden", snapshot.state !== "paused");
    stageClearOverlay.classList.toggle("hidden", snapshot.state !== "stageClear");
    gameOverOverlay.classList.toggle("hidden", snapshot.state !== "gameOver");
    actionBar.classList.toggle("hidden", snapshot.state !== "playing");
    pauseBtn.classList.toggle("hidden", snapshot.state !== "playing" && snapshot.state !== "paused");

    titleBestScore.textContent = `Best Score: ${snapshot.bestScore.toLocaleString()}`;

    instrumentChips.forEach((chip, idx) => {
      const active = idx === snapshot.instrumentIndex;
      chip.classList.toggle("active", active);
      chip.setAttribute("aria-checked", String(active));
    });

    overdriveBtn.disabled = !snapshot.overdriveReady;

    if (snapshot.state === "stageClear") {
      clearEyebrow.textContent = snapshot.hasNextStage ? "INSTRUMENT COMPLETE" : "MASTERWORK COMPLETE";
      clearTitle.textContent = snapshot.instrumentName;
      clearGrade.textContent = snapshot.grade;
      clearScore.textContent = snapshot.score.toLocaleString();
      clearAccuracy.textContent = `${snapshot.accuracy}%`;
      clearCombo.textContent = String(snapshot.maxCombo);
      clearPerfect.textContent = String(snapshot.perfectCount);
      nextStageBtn.textContent = snapshot.hasNextStage ? "NEXT INSTRUMENT" : "PLAY AGAIN";
    }

    if (snapshot.state === "gameOver") {
      overInstrument.textContent = snapshot.instrumentName;
      newBestBanner.classList.toggle("hidden", !snapshot.wasNewBest);
      overScore.textContent = snapshot.score.toLocaleString();
      const pct = Math.min(100, Math.round((snapshot.tunedPins / snapshot.targetPins) * 100));
      overProgress.textContent = `${pct}%`;
      overAccuracy.textContent = `${snapshot.accuracy}%`;
      overCombo.textContent = String(snapshot.maxCombo);
    }
  }

  // UI Button events
  instrumentChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      const idx = parseInt(chip.dataset.instrument || "0", 10);
      game.selectInstrument(idx);
    });
  });

  playBtn.addEventListener("click", () => {
    resetLevelSystems(0);
    game.startStage();
  });
  pauseBtn.addEventListener("click", () => game.togglePause());
  resumeBtn.addEventListener("click", () => game.togglePause());
  restartPauseBtn.addEventListener("click", () => {
    resetLevelSystems();
    game.startStage();
  });
  titlePauseBtn.addEventListener("click", () => game.returnToTitle());

  nextStageBtn.addEventListener("click", () => {
    resetLevelSystems(levelManager.hasNextLevel() ? 1 : 0);
    game.startNextInstrument();
  });
  replayStageBtn.addEventListener("click", () => {
    resetLevelSystems();
    game.startStage();
  });
  titleClearBtn.addEventListener("click", () => game.returnToTitle());

  retryBtn.addEventListener("click", () => {
    resetLevelSystems();
    game.startStage();
  });
  titleOverBtn.addEventListener("click", () => game.returnToTitle());

  muteBtn.addEventListener("click", () => {
    audio.unlock();
    const muted = audio.toggleMute();
    muteBtn.classList.toggle("muted", muted);
    muteIcon.textContent = muted ? "✕" : "♪";
  });

  // Action bar buttons (pointer events for snappy touch/mouse feedback)
  function bindHoldButton(btn, actionType) {
    btn.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      btn.classList.add("pressed");
      game.handleActionDown(actionType);
    });
    const release = () => {
      btn.classList.remove("pressed");
      game.handleActionUp(actionType);
    };
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointercancel", release);
    btn.addEventListener("pointerleave", release);
  }

  bindHoldButton(pluckBtn, "pluck");
  bindHoldButton(harmonicBtn, "harmonic");
  overdriveBtn.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    game.handleActionDown("overdrive");
  });

  // Shared rig interaction helper (supports E key and direct mouse click)
  function tryInteractWithNearbyRig(targetRigId) {
    const active = rigs.getActiveRigs();
    const candidates = targetRigId
      ? active.filter((r) => r.id === targetRigId)
      : active;

    if (candidates.length === 0) return false;

    const captured = rigs.captureSplit(masterBeat);
    const relevant = targetRigId
      ? captured.filter((r) => r.id === targetRigId)
      : captured;

    if (relevant.length === 0) return false;

    relays.onSplitCaptured(relevant);

    for (let i = 0; i < relevant.length; i++) {
      const rig = relevant[i];
      const pos = rigs.getWorldPos(rig, viewportW, viewportH);
      if (rig.splitResult === "ACCURATE") {
        audio.playPluck(587.33, "perfect", true);
        particles.emitBurst(pos.x, pos.y, "#79cf91", 14, 1.1);
        particles.emitRing(pos.x, pos.y, 12, 54, "#79cf91", 2.8);
        particles.emitText(pos.x, pos.y - rig.radius - 12, "RELAY SYNCED!", "#79cf91", 14);
      } else {
        audio.playMiss();
        const col = rig.splitResult === "EARLY" ? "#7cece0" : "#e06055";
        particles.emitBurst(pos.x, pos.y, col, 8, 0.7);
        particles.emitText(pos.x, pos.y - rig.radius - 12, `${rig.splitResult}!`, col, 13);
      }
    }
    return true;
  }

  // Centralized keyboard & pointer input manager
  let activeCanvasAction = null;
  const input = new window.LuthierInputManager(canvas, {
    onPointerDown(info, ev) {
      if (game.state !== "playing") return;
      ev.preventDefault();

      // Check direct mouse click on a chronograph rig within valid player range
      if (info.button === 0) {
        for (let i = 0; i < rigs.rigs.length; i++) {
          const rig = rigs.rigs[i];
          const pos = rigs.getWorldPos(rig, viewportW, viewportH);
          const clickDist = Math.hypot(info.x - pos.x, info.y - pos.y);
          if (clickDist <= rig.radius + 14) {
            if (rig.playerInside) {
              tryInteractWithNearbyRig(rig.id);
            } else {
              particles.emitText(pos.x, pos.y - rig.radius - 12, "OUT OF RANGE", "#9b8b74", 12);
            }
            return;
          }
        }
      }

      const { cx, cy, radius } = renderer.layout;
      const dist = Math.hypot(info.x - cx, info.y - cy);
      if (dist <= radius * 0.38 && game.resonance >= 100 && game.overdriveTimer <= 0) {
        game.handleActionDown("overdrive");
        return;
      }

      activeCanvasAction = info.button === 2 ? "harmonic" : "pluck";
      game.handleActionDown(activeCanvasAction);
    },
    onPointerUp() {
      if (activeCanvasAction) {
        game.handleActionUp(activeCanvasAction);
        activeCanvasAction = null;
      }
    },
    onKeyDown(code, ev) {
      if (code === "KeyM") {
        muteBtn.click();
        return;
      }
      if (code === "KeyP" || code === "Escape") {
        if (game.state === "playing" || game.state === "paused") {
          ev.preventDefault();
          game.togglePause();
        }
        return;
      }

      if (game.state === "title") {
        if (code === "Enter" || code === "Space") {
          ev.preventDefault();
          game.startStage();
        } else if (code === "ArrowLeft") {
          game.selectInstrument(game.selectedInstrumentIndex - 1);
        } else if (code === "ArrowRight") {
          game.selectInstrument(game.selectedInstrumentIndex + 1);
        }
        return;
      }

      if (game.state === "playing") {
        if (code === "KeyQ") {
          batteries.switchActive();
          audio.playUiSelect();
        } else if (code === "Space" || code === "KeyZ" || code === "KeyJ") {
          pluckBtn.classList.add("pressed");
          game.handleActionDown("pluck");
        } else if (code === "KeyF" || code === "KeyK" || code === "KeyX") {
          harmonicBtn.classList.add("pressed");
          game.handleActionDown("harmonic");
        } else if (code === "KeyE" || code === "ShiftLeft" || code === "ShiftRight") {
          game.handleActionDown("overdrive");
        }
      }
    },
    onKeyUp(code) {
      if (code === "Space" || code === "KeyZ" || code === "KeyJ") {
        pluckBtn.classList.remove("pressed");
        game.handleActionUp("pluck");
      } else if (code === "KeyF" || code === "KeyK" || code === "KeyX") {
        harmonicBtn.classList.remove("pressed");
        game.handleActionUp("harmonic");
      }
    }
  });
  input.attach();

  window.addEventListener("resize", resizeCanvas);

  // Separated update and render phases driven by requestAnimationFrame
  function update(dt) {
    const stepDt = game.update(dt);
    particles.update(stepDt);
    if (game.state === "playing") {
      const moveVec = input.getMovementVector();
      if (input.isActionPressed("dash")) {
        player.tryDash(moveVec);
      }
      player.update(stepDt, moveVec, {
        width: viewportW,
        height: viewportH
      });
      batteries.update(stepDt, player.state === "dashing");
      if (collision) {
        collision.resolvePlayerRects(player, getWorkshopObstacles());
      }
      rigs.update(stepDt, player, viewportW, viewportH);
      masterBeat.setBpm(game.currentInstrument.bpm);
      masterBeat.update(stepDt);
      relays.update(masterBeat);
      tensionBlocks.update(stepDt, relays);
      if (input.isActionPressed("interact")) {
        tryInteractWithNearbyRig(null);
      }
    }
    input.endFrame();
  }

  function render() {
    renderer.renderFrame(ctx, viewportW, viewportH, game, particles, player, benches, rigs, masterBeat, relays, batteries, tensionBlocks);
  }

  const gameLoop = new window.LuthierGameLoop({
    update,
    render,
    fixedStep: 1 / 60,
    maxFrameDt: config.TIMING.maxDtSec
  });

  // Boot
  resizeCanvas();
  game.notifyUi();
  gameLoop.start();
})();
