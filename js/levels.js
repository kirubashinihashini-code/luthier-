(function () {
  "use strict";

  const LEVELS = [
    {
      id: "level_1",
      index: 0,
      name: "Apprentice Bench",
      bpm: 76,
      playerSpawn: { nx: 0.08, ny: 0.44 },
      destination: { nx: 0.92, ny: 0.44, radius: 24, label: "GOAL" },
      // Calm single-lane acoustic workshop layout
      benches: [
        { id: "l1_top_l", side: "left", ny: 0.24, wRatio: 0.16, h: 60, woodA: "#613a1c", woodB: "#2b170b", frets: 5 },
        { id: "l1_bot_l", side: "left", ny: 0.64, wRatio: 0.16, h: 60, woodA: "#58341a", woodB: "#26140a", frets: 5 },
        { id: "l1_top_r", side: "right", ny: 0.24, wRatio: 0.16, h: 60, woodA: "#5b361c", woodB: "#27150a", frets: 5 },
        { id: "l1_bot_r", side: "right", ny: 0.64, wRatio: 0.16, h: 60, woodA: "#4d2f18", woodB: "#221208", frets: 5 }
      ],
      // Two gentle introductory rigs showcasing master beat & split lap-hands
      rigs: [
        { id: "rig_nw", nx: 0.22, ny: 0.34, radius: 28, speed: 1.5, phase: 0.0, accent: "#7cece0" },
        { id: "rig_ne", nx: 0.78, ny: 0.34, radius: 28, speed: -1.7, phase: 1.6, accent: "#f6d88e" }
      ],
      // Staggered relay targets along the lane
      relays: [
        { id: "relay_1", rigId: "rig_nw", label: "R1", offsetBeats: 0.0, windowFrac: 0.15 },
        { id: "relay_2", rigId: "rig_ne", label: "R2", offsetBeats: 2.0, windowFrac: 0.15 }
      ],
      // Single string tension block guarding the destination
      obstacles: [
        { id: "l1_block_goal", relayId: "relay_1", nx: 0.84, ny: 0.44, w: 64, h: 18, label: "R1" }
      ]
    },
    {
      id: "level_2",
      index: 1,
      name: "Master Workshop",
      bpm: 108,
      playerSpawn: { nx: 0.1, ny: 0.5 },
      destination: { nx: 0.92, ny: 0.5, radius: 24, label: "GOAL" },
      benches: [
        { id: "l2_tl", side: "left", ny: 0.22, wRatio: 0.15, h: 58, woodA: "#4d2f18", woodB: "#201107", frets: 6 },
        { id: "l2_bl", side: "left", ny: 0.76, wRatio: 0.15, h: 58, woodA: "#58341a", woodB: "#241309", frets: 6 },
        { id: "l2_tr", side: "right", ny: 0.22, wRatio: 0.15, h: 58, woodA: "#3b2c1e", woodB: "#17110c", frets: 6 },
        { id: "l2_br", side: "right", ny: 0.76, wRatio: 0.15, h: 58, woodA: "#4d2f18", woodB: "#201107", frets: 6 }
      ],
      rigs: [
        { id: "rig_nw", nx: 0.24, ny: 0.34, radius: 26, speed: 2.6, phase: 0.4, accent: "#f6d88e" },
        { id: "rig_ne", nx: 0.76, ny: 0.34, radius: 26, speed: -2.8, phase: 1.9, accent: "#7cece0" },
        { id: "rig_sw", nx: 0.24, ny: 0.66, radius: 26, speed: -2.5, phase: 3.3, accent: "#7cece0" },
        { id: "rig_se", nx: 0.76, ny: 0.66, radius: 26, speed: 2.9, phase: 4.8, accent: "#f6d88e" }
      ],
      relays: [
        { id: "relay_1", rigId: "rig_nw", label: "R1", offsetBeats: 0.0, windowFrac: 0.1 },
        { id: "relay_2", rigId: "rig_ne", label: "R2", offsetBeats: 1.5, windowFrac: 0.1 },
        { id: "relay_3", rigId: "rig_sw", label: "R3", offsetBeats: 2.5, windowFrac: 0.1 },
        { id: "relay_4", rigId: "rig_se", label: "R4", offsetBeats: 3.5, windowFrac: 0.1 }
      ],
      obstacles: [
        { id: "l2_block_w", relayId: "relay_1", nx: 0.24, ny: 0.5, w: 68, h: 18, label: "R1" },
        { id: "l2_block_e", relayId: "relay_2", nx: 0.76, ny: 0.5, w: 68, h: 18, label: "R2" },
        { id: "l2_block_s", relayId: "relay_3", nx: 0.5, ny: 0.86, w: 86, h: 18, label: "R3" }
      ]
    }
  ];

  /**
   * Reusable level manager holding exactly two handcrafted workshop levels.
   * Coordinates benches, rigs, relays, tension blocks, player, timing, and batteries.
   */
  class LevelManager {
    constructor(levels) {
      this.levels = Array.isArray(levels) && levels.length === 2 ? levels : LEVELS;
      this.currentIndex = 0;
    }

    getCurrentLevel() {
      return this.levels[this.currentIndex];
    }

    getLevelCount() {
      return this.levels.length;
    }

    loadLevel(index, systems, viewport) {
      const clamped = Math.max(0, Math.min(this.levels.length - 1, index));
      this.currentIndex = clamped;
      const level = this.levels[clamped];

      const w = (viewport && viewport.width) || 1280;
      const h = (viewport && viewport.height) || 720;

      if (systems.benches) {
        systems.benches.defs = level.benches;
      }
      if (systems.rigs) {
        const freshRigs = new window.LuthierChronoRigs(level.rigs);
        systems.rigs.rigs = freshRigs.rigs;
      }
      if (systems.relays) {
        const freshRelays = new window.LuthierRelays(level.relays);
        systems.relays.relays = freshRelays.relays;
      }
      if (systems.tensionBlocks) {
        const freshBlocks = new window.LuthierTensionBlocks(level.obstacles);
        systems.tensionBlocks.blocks = freshBlocks.blocks;
      }
      if (systems.masterBeat) {
        systems.masterBeat.setBpm(level.bpm);
        systems.masterBeat.reset();
      }
      if (systems.batteries) {
        systems.batteries.reset();
      }
      if (systems.player) {
        systems.player.reset(level.playerSpawn.nx * w, level.playerSpawn.ny * h);
      }
      if (systems.particles) {
        systems.particles.clearDynamic();
      }

      return level;
    }

    restartLevel(systems, viewport) {
      return this.loadLevel(this.currentIndex, systems, viewport);
    }

    hasNextLevel() {
      return this.currentIndex < this.levels.length - 1;
    }

    nextLevel(systems, viewport) {
      const nextIdx = (this.currentIndex + 1) % this.levels.length;
      return this.loadLevel(nextIdx, systems, viewport);
    }
  }

  window.LuthierLevelManager = LevelManager;
  window.LUTHIER_LEVELS = LEVELS;
})();
