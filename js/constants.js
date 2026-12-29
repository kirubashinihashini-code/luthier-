(function () {
  "use strict";

  const PALETTE = {
    bgTop: "#1a130d",
    bgMid: "#0d0a07",
    bgOuter: "#050403",
    brassBright: "#f6d88e",
    brass: "#c89d54",
    brassMid: "#9c7435",
    brassDark: "#5d421d",
    copper: "#d9824c",
    ivory: "#f5ebd8",
    muted: "#9b8b74",
    tealBright: "#7cece0",
    teal: "#45bfb1",
    tealDark: "#195c55",
    crimson: "#e06055",
    emerald: "#79cf91"
  };

  // Hit windows in seconds (converted to radians dynamically per BPM)
  const TIMING = {
    perfectSec: 0.088,
    fineSec: 0.175,
    missLateSec: 0.215,
    sustainGraceSec: 0.2
  };

  const MAX_TENSION = 5;
  const OVERDRIVE_DURATION = 7.5;
  const STORAGE_KEY = "luthier_chronograph_best_v1";

  const INSTRUMENTS = [
    {
      id: "violin",
      name: "Spruce Violin",
      numeral: "I",
      bpm: 72,
      targetPins: 22,
      strings: 4,
      harmonicChance: 0.18,
      arcChance: 0.22,
      doubleChance: 0.12,
      beatsPerLap: 4,
      woodInner: "#6e4320",
      woodOuter: "#2d1a0d",
      inlay: "#f1ca78",
      // Warm D-major pentatonic / open violin voicing (Hz)
      scale: [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99]
    },
    {
      id: "lute",
      name: "Aged Lute",
      numeral: "II",
      bpm: 92,
      targetPins: 32,
      strings: 5,
      harmonicChance: 0.3,
      arcChance: 0.28,
      doubleChance: 0.2,
      beatsPerLap: 4,
      woodInner: "#5b321c",
      woodOuter: "#24130a",
      inlay: "#e6b972",
      // A-dorian medieval lute palette (Hz)
      scale: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25]
    },
    {
      id: "harp",
      name: "Gilded Harp",
      numeral: "III",
      bpm: 110,
      targetPins: 42,
      strings: 6,
      harmonicChance: 0.38,
      arcChance: 0.34,
      doubleChance: 0.28,
      beatsPerLap: 4,
      woodInner: "#3b2c1e",
      woodOuter: "#17110c",
      inlay: "#f8dc96",
      // G-lydian luminous concert harp palette (Hz)
      scale: [246.94, 293.66, 329.63, 369.99, 392.0, 493.88, 587.33, 659.25, 739.99, 783.99]
    }
  ];

  const ROMAN_HOURS = [
    "XII", "I", "II", "III", "IV", "V",
    "VI", "VII", "VIII", "IX", "X", "XI"
  ];

  window.LuthierConstants = {
    PALETTE,
    TIMING,
    MAX_TENSION,
    OVERDRIVE_DURATION,
    STORAGE_KEY,
    INSTRUMENTS,
    ROMAN_HOURS
  };
})();
