const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const startScreen = document.getElementById("startScreen");
const soundBtn = document.getElementById("soundBtn");
const soundIcon = document.getElementById("soundIcon");
const soundLabel = document.getElementById("soundLabel");
const instructionsBtn = document.getElementById("instructionsBtn");
const instructionsModal = document.getElementById("instructionsModal");
const closeInstructionsBtn = document.getElementById("closeInstructionsBtn");
const level1Btn = document.getElementById("level1Btn");
const level2Btn = document.getElementById("level2Btn");
const levelCompleteScreen = document.getElementById("levelCompleteScreen");
const completeTitle = document.getElementById("completeTitle");
const finalScoreEl = document.getElementById("finalScore");
const nextLevelBtn = document.getElementById("nextLevelBtn");
const replayLevelBtn = document.getElementById("replayLevelBtn");
const backToMenuBtn = document.getElementById("backToMenuBtn");
const gameHud = document.getElementById("gameHud");
const hudLevelEl = document.getElementById("hudLevel");
const hudSeedsLeftEl = document.getElementById("hudSeedsLeft");
const hudBorrowPointsEl = document.getElementById("hudBorrowPoints");
const hudSelectedEl = document.getElementById("hudSelected");
const hudBorrowedEl = document.getElementById("hudBorrowed");
const pauseBtn = document.getElementById("pauseBtn");
const restartBtn = document.getElementById("restartBtn");
const gameOverScreen = document.getElementById("gameOverScreen");
const retryLevelBtn = document.getElementById("retryLevelBtn");
const loseMenuBtn = document.getElementById("loseMenuBtn");

const GAME_TITLE = "Borrow Magnet Garden";
const LOGICAL_WIDTH = canvas.width;
const LOGICAL_HEIGHT = canvas.height;

const gameState = {
  screen: "start", // "start" | "playing"
  currentLevel: 1,
  soundEnabled: true,
  unlockedLevels: {
    1: true,
    2: false,
  },
  borrowState: {
    sourceMagnet: null,
    borrowedMode: null,
    targetMagnet: null,
    originalTargetMode: null,
  },
  borrowPoints: 5,
  maxBorrowPoints: 5,
  selectedObject: null,
  hoveredObject: null,
  draggingMagnet: null,
  dragMoved: false,
  paused: false,
  levelComplete: false,
  levelFailed: false,
  feedbackEffects: [],
  placementParticles: [],
};

/**
 * Web Audio API sound & ambient garden music manager.
 */
const SoundManager = {
  ctx: null,
  musicTimer: null,
  noteIndex: 0,
  melody: [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66],

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  },

  playTone(freq, duration = 0.12, type = "sine", volume = 0.12) {
    if (!gameState.soundEnabled) return;
    this.init();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    gain.gain.setValueAtTime(volume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  },

  playBorrow() {
    this.playTone(440, 0.12, "triangle", 0.14);
    setTimeout(() => this.playTone(587.33, 0.14, "triangle", 0.12), 60);
  },

  playTransfer() {
    this.playTone(523.25, 0.12, "sine", 0.14);
    setTimeout(() => this.playTone(659.25, 0.16, "sine", 0.14), 70);
  },

  playReturn() {
    this.playTone(493.88, 0.1, "sine", 0.1);
    setTimeout(() => this.playTone(392.0, 0.14, "sine", 0.1), 60);
  },

  playSeedMove() {
    this.playTone(220, 0.06, "sine", 0.05);
  },

  playPlantSuccess() {
    this.playTone(523.25, 0.12, "triangle", 0.15);
    setTimeout(() => this.playTone(659.25, 0.12, "triangle", 0.15), 70);
    setTimeout(() => this.playTone(783.99, 0.22, "triangle", 0.16), 140);
  },

  startMusic() {
    if (!gameState.soundEnabled || this.musicTimer) return;
    this.init();
    this.musicTimer = setInterval(() => {
      if (!gameState.soundEnabled || gameState.paused) return;
      const freq = this.melody[this.noteIndex % this.melody.length];
      this.playTone(freq, 0.45, "sine", 0.035);
      this.noteIndex++;
    }, 650);
  },

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  },
};

const PLOT_BOUNDS = {
  x: 72,
  y: 222,
  w: LOGICAL_WIDTH - 144,
  h: LOGICAL_HEIGHT - 222 - 36,
};

const LEVEL_CONFIGS = {
  1: {
    name: "Sunny Lawn",
    borrowPoints: 5,
    seeds: [
      { id: "sunflower", label: "Sunflower", color: "#ffd166" },
      { id: "rose", label: "Rose", color: "#ff7eb6" },
      { id: "mint", label: "Mint", color: "#80ed99" },
    ],
    magnets: [
      { id: "mag-attract", name: "Pull Magnet", mode: "attract", x: 420, y: 310, strength: 400, range: 175 },
      { id: "mag-repel", name: "Push Magnet", mode: "repel", x: 560, y: 400, strength: 400, range: 165 },
    ],
    obstacles: [],
  },
  2: {
    name: "Magnetic Maze",
    borrowPoints: 3,
    seeds: [
      { id: "sunflower", label: "Sunflower", color: "#ffd166" },
      { id: "rose", label: "Rose", color: "#ff7eb6" },
      { id: "lavender", label: "Lavender", color: "#b388eb" },
      { id: "mint", label: "Mint", color: "#80ed99" },
    ],
    magnets: [
      { id: "mag-1", name: "North Push", mode: "repel", x: 355, y: 285, strength: 440, range: 160 },
      { id: "mag-2", name: "Center Pull", mode: "attract", x: 485, y: 365, strength: 460, range: 165 },
      { id: "mag-3", name: "South Push", mode: "repel", x: 615, y: 435, strength: 440, range: 160 },
    ],
    obstacles: [
      { x: 410, y: 245, w: 22, h: 80, vy: 55, minY: 232, maxY: 392 },
      { x: 540, y: 380, w: 22, h: 80, vy: -55, minY: 232, maxY: 392 },
    ],
  },
};

const SEED_CONFIGS = LEVEL_CONFIGS[1].seeds;

let seedStartPositions = SEED_CONFIGS.map((cfg, index) => ({
  ...cfg,
  x: PLOT_BOUNDS.x + 74,
  y: PLOT_BOUNDS.y + 58 + index * 78,
  radius: 18,
}));

let destinationPlots = SEED_CONFIGS.map((cfg, index) => ({
  ...cfg,
  x: PLOT_BOUNDS.x + PLOT_BOUNDS.w - 94,
  y: PLOT_BOUNDS.y + 38 + index * 78,
  w: 56,
  h: 44,
  occupied: false,
}));

class Seed {
  /**
   * @param {object} config
   * @param {number} x
   * @param {number} y
   */
  constructor(config, x, y) {
    this.id = config.id;
    this.label = config.label;
    this.color = config.color;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.radius = 16;
    this.friction = 0.92;
    this.maxSpeed = 260;
    this.placed = false;
  }

  /**
   * Apply simple movement physics and keep the seed inside the garden bed.
   * @param {number} dt
   */
  update(dt) {
    if (this.placed) return;

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Frame-rate independent damping
    const damping = Math.pow(this.friction, dt * 60);
    this.vx *= damping;
    this.vy *= damping;

    if (Math.abs(this.vx) < 0.5) this.vx = 0;
    if (Math.abs(this.vy) < 0.5) this.vy = 0;

    // Prevent uncontrollable movement by capping maximum speed
    const speed = Math.hypot(this.vx, this.vy);
    if (speed > this.maxSpeed) {
      const scale = this.maxSpeed / speed;
      this.vx *= scale;
      this.vy *= scale;
    }

    // Clamp within playing area
    const minX = PLOT_BOUNDS.x + this.radius;
    const maxX = PLOT_BOUNDS.x + PLOT_BOUNDS.w - this.radius;
    const minY = PLOT_BOUNDS.y + this.radius;
    const maxY = PLOT_BOUNDS.y + PLOT_BOUNDS.h - this.radius;

    if (this.x < minX) {
      this.x = minX;
      this.vx *= -0.4;
    } else if (this.x > maxX) {
      this.x = maxX;
      this.vx *= -0.4;
    }

    if (this.y < minY) {
      this.y = minY;
      this.vy *= -0.4;
    } else if (this.y > maxY) {
      this.y = maxY;
      this.vy *= -0.4;
    }

    // Collide with static garden obstacles
    for (const obs of obstacles) {
      const closestX = Math.max(obs.x, Math.min(this.x, obs.x + obs.w));
      const closestY = Math.max(obs.y, Math.min(this.y, obs.y + obs.h));
      const dx = this.x - closestX;
      const dy = this.y - closestY;
      const dist = Math.hypot(dx, dy);
      if (dist < this.radius) {
        const nx = dist === 0 ? -1 : dx / dist;
        const ny = dist === 0 ? 0 : dy / dist;
        const overlap = this.radius - dist;
        this.x += nx * overlap;
        this.y += ny * overlap;
        const dot = this.vx * nx + this.vy * ny;
        if (dot < 0) {
          this.vx -= 1.4 * dot * nx;
          this.vy -= 1.4 * dot * ny;
        }
      }
    }
  }

  /**
   * Draw the seed with a distinct color, outline, highlight, and identity letter.
   * @param {CanvasRenderingContext2D} context
   */
  draw(context) {
    // Drop shadow
    context.fillStyle = "rgba(0, 0, 0, 0.35)";
    context.beginPath();
    context.arc(this.x + 2, this.y + 3, this.radius, 0, Math.PI * 2);
    context.fill();

    // Main seed body
    context.fillStyle = this.color;
    context.beginPath();
    context.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    context.fill();

    // Crisp outer border
    context.strokeStyle = "#1f140c";
    context.lineWidth = 2.5;
    context.stroke();

    // Top-left highlight
    context.fillStyle = "rgba(255, 255, 255, 0.4)";
    context.beginPath();
    context.arc(this.x - 5, this.y - 5, this.radius * 0.3, 0, Math.PI * 2);
    context.fill();

    // Identity initial
    context.fillStyle = "#1b261b";
    context.font = "bold 13px system-ui, -apple-system, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(this.label[0], this.x, this.y + 1);

    // Selection / hover indicator
    if (gameState.selectedObject === this) {
      context.strokeStyle = "#ffe066";
      context.lineWidth = 3;
      context.beginPath();
      context.arc(this.x, this.y, this.radius + 5, 0, Math.PI * 2);
      context.stroke();
    } else if (gameState.hoveredObject === this) {
      context.strokeStyle = "rgba(255, 255, 255, 0.7)";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(this.x, this.y, this.radius + 4, 0, Math.PI * 2);
      context.stroke();
    }
  }
}

let seeds = seedStartPositions.map((pos) => new Seed(pos, pos.x, pos.y));

class Magnet {
  /**
   * @param {object} opts
   * @param {string} opts.id
   * @param {string} opts.name
   * @param {"attract"|"repel"} opts.mode
   * @param {number} opts.x
   * @param {number} opts.y
   * @param {number} [opts.strength]
   * @param {number} [opts.range]
   */
  constructor({ id, name, mode, x, y, strength = 420, range = 170 }) {
    this.id = id;
    this.name = name;
    this.mode = mode;
    this.x = x;
    this.y = y;
    this.strength = strength;
    this.range = range;
    this.radius = 20;
    this.borrowed = false;
    this.hasTransferredProperty = false;
  }

  get color() {
    if (this.borrowed) return "#6c757d";
    return this.mode === "attract" ? "#e63946" : "#3a86ff";
  }

  /**
   * Apply attraction or repulsion force to an unplaced seed within range.
   * @param {Seed} seed
   * @param {number} dt
   */
  applyForce(seed, dt) {
    if (seed.placed || this.borrowed || !this.mode) return;

    const dx = this.x - seed.x;
    const dy = this.y - seed.y;
    const dist = Math.hypot(dx, dy);

    if (dist > this.range) return;

    // Prevent a seed from getting stuck at the exact center of a repel magnet
    if (this.mode === "repel" && dist < 12) {
      const nx = dist === 0 ? 1 : -dx / dist;
      const ny = dist === 0 ? 0 : -dy / dist;
      seed.vx += nx * this.strength * dt;
      seed.vy += ny * this.strength * dt;
      return;
    }

    // Prevent slingshotting when a seed reaches the center of an attract magnet
    if (this.mode === "attract" && dist < 18) {
      seed.vx *= 0.85;
      seed.vy *= 0.85;
      return;
    }

    const falloff = 1 - dist / this.range;
    const direction = this.mode === "attract" ? 1 : -1;
    const accel = this.strength * falloff * direction;

    seed.vx += (dx / dist) * accel * dt;
    seed.vy += (dy / dist) * accel * dt;
  }

  /**
   * Draw the magnet, its field range ring, and its polarity indicator.
   * @param {CanvasRenderingContext2D} context
   */
  draw(context) {
    // Magnetic field range ring (hidden while property is borrowed)
    if (!this.borrowed) {
      context.save();
      context.strokeStyle = this.color;
      context.globalAlpha = 0.25;
      context.lineWidth = 2;
      context.setLineDash([5, 5]);
      context.beginPath();
      context.arc(this.x, this.y, this.range, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      context.restore();
    }

    // Outer glow
    context.fillStyle = this.color;
    context.globalAlpha = this.borrowed ? 0.08 : 0.18;
    context.beginPath();
    context.arc(this.x, this.y, this.radius + 7, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;

    // Magnet body
    context.fillStyle = this.color;
    context.beginPath();
    context.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = this.hasTransferredProperty ? "#ffe066" : "#ffffff";
    context.lineWidth = this.hasTransferredProperty ? 3.5 : 2.5;
    context.stroke();

    // Polarity symbol (+ for attract, - for repel, ? when borrowed)
    context.fillStyle = "#ffffff";
    context.font = "bold 20px system-ui, -apple-system, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    const symbol = this.borrowed ? "?" : this.mode === "attract" ? "+" : "−";
    context.fillText(symbol, this.x, this.y + 1);

    // Selection / hover indicator
    if (gameState.selectedObject === this) {
      context.strokeStyle = "#ffe066";
      context.lineWidth = 3;
      context.setLineDash([4, 3]);
      context.beginPath();
      context.arc(this.x, this.y, this.radius + 9, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
    } else if (gameState.hoveredObject === this) {
      context.strokeStyle = "rgba(255, 255, 255, 0.75)";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(this.x, this.y, this.radius + 7, 0, Math.PI * 2);
      context.stroke();
    }
  }
}

let magnets = LEVEL_CONFIGS[1].magnets.map((cfg) => new Magnet(cfg));
let obstacles = LEVEL_CONFIGS[1].obstacles || [];

let lastTime = 0;

function updateSoundUI() {
  soundIcon.textContent = gameState.soundEnabled ? "🔊" : "🔇";
  soundLabel.textContent = gameState.soundEnabled ? "ON" : "OFF";
  soundBtn.setAttribute("aria-pressed", String(gameState.soundEnabled));
  if (gameState.soundEnabled) {
    SoundManager.startMusic();
  } else {
    SoundManager.stopMusic();
  }
}

function resetLevel() {
  const cfg = LEVEL_CONFIGS[gameState.currentLevel] || LEVEL_CONFIGS[1];
  returnBorrowedProperty();
  gameState.maxBorrowPoints = cfg.borrowPoints;
  gameState.borrowPoints = cfg.borrowPoints;
  gameState.selectedObject = null;
  gameState.hoveredObject = null;
  gameState.levelComplete = false;
  gameState.levelFailed = false;
  gameState.feedbackEffects = [];
  gameState.placementParticles = [];
  gameOverScreen.classList.add("hidden");

  const spacing = cfg.seeds.length <= 3 ? 78 : 64;
  const startOffsetY = cfg.seeds.length <= 3 ? 58 : 42;

  seedStartPositions = cfg.seeds.map((s, index) => ({
    ...s,
    x: PLOT_BOUNDS.x + 74,
    y: PLOT_BOUNDS.y + startOffsetY + index * spacing,
    radius: 18,
  }));

  destinationPlots = cfg.seeds.map((s, index) => ({
    ...s,
    x: PLOT_BOUNDS.x + PLOT_BOUNDS.w - 94,
    y: PLOT_BOUNDS.y + (startOffsetY - 20) + index * spacing,
    w: 56,
    h: 44,
    occupied: false,
  }));

  seeds = seedStartPositions.map((pos) => new Seed(pos, pos.x, pos.y));
  magnets = cfg.magnets.map((m) => new Magnet(m));
  obstacles = (cfg.obstacles || []).map((obs) => ({ ...obs }));
}

function unlockLevel2() {
  gameState.unlockedLevels[2] = true;
  level2Btn.disabled = false;
  level2Btn.removeAttribute("aria-disabled");
  level2Btn.classList.remove("locked");
  level2Btn.classList.add("unlocked");
  level2Btn.querySelector(".level-num").textContent = "Level 2";
  level2Btn.querySelector(".level-name").textContent = "Magnetic Maze";
}

function showLevelCompleteScreen() {
  const score = seeds.length * 100 + gameState.borrowPoints * 50;
  const isFinalLevel = gameState.currentLevel >= Object.keys(LEVEL_CONFIGS).length;

  completeTitle.textContent = isFinalLevel
    ? "Garden Mastered!"
    : `Level ${gameState.currentLevel} Complete!`;
  document.getElementById("completeSubtitle").textContent = isFinalLevel
    ? "Congratulations! You completed all levels of Borrow Magnet Garden!"
    : "All seeds planted in their matching plots!";
  finalScoreEl.textContent = String(score);

  if (gameState.currentLevel === 1) {
    unlockLevel2();
  }

  nextLevelBtn.style.display = gameState.unlockedLevels[gameState.currentLevel + 1]
    ? "inline-block"
    : "none";
  levelCompleteScreen.classList.remove("hidden");
}

function updateHUDPanel() {
  hudLevelEl.textContent = String(gameState.currentLevel);
  const remainingSeeds = seeds.filter((s) => !s.placed).length;
  hudSeedsLeftEl.textContent = `${remainingSeeds} / ${seeds.length}`;
  hudBorrowPointsEl.textContent = `${gameState.borrowPoints} / ${gameState.maxBorrowPoints}`;

  if (gameState.selectedObject instanceof Magnet) {
    hudSelectedEl.textContent = gameState.selectedObject.name;
  } else if (gameState.selectedObject instanceof Seed) {
    hudSelectedEl.textContent = gameState.selectedObject.label;
  } else {
    hudSelectedEl.textContent = "None";
  }

  const bs = gameState.borrowState;
  hudBorrowedEl.textContent = bs.borrowedMode
    ? bs.borrowedMode === "attract"
      ? "ATTRACT (+)"
      : "REPEL (−)"
    : "None";

  pauseBtn.textContent = gameState.paused ? "▶ Resume" : "⏸ Pause";
}

function startLevel(level) {
  if (!gameState.unlockedLevels[level]) return;
  gameState.currentLevel = level;
  gameState.paused = false;
  resetLevel();
  gameState.screen = "playing";
  startScreen.classList.add("hidden");
  levelCompleteScreen.classList.add("hidden");
  gameHud.classList.remove("hidden");
  updateHUDPanel();
  if (gameState.soundEnabled) {
    SoundManager.startMusic();
  }
}

soundBtn.addEventListener("click", () => {
  gameState.soundEnabled = !gameState.soundEnabled;
  updateSoundUI();
});

instructionsBtn.addEventListener("click", () => {
  instructionsModal.classList.remove("hidden");
});

closeInstructionsBtn.addEventListener("click", () => {
  instructionsModal.classList.add("hidden");
});

level1Btn.addEventListener("click", () => startLevel(1));
level2Btn.addEventListener("click", () => startLevel(2));

nextLevelBtn.addEventListener("click", () => {
  startLevel(gameState.currentLevel + 1);
});

replayLevelBtn.addEventListener("click", () => {
  levelCompleteScreen.classList.add("hidden");
  resetLevel();
});

backToMenuBtn.addEventListener("click", () => {
  levelCompleteScreen.classList.add("hidden");
  gameHud.classList.add("hidden");
  gameState.screen = "start";
  startScreen.classList.remove("hidden");
});

pauseBtn.addEventListener("click", () => {
  gameState.paused = !gameState.paused;
  updateHUDPanel();
});

restartBtn.addEventListener("click", () => {
  gameState.paused = false;
  resetLevel();
  updateHUDPanel();
});

retryLevelBtn.addEventListener("click", () => {
  gameState.paused = false;
  resetLevel();
  updateHUDPanel();
});

loseMenuBtn.addEventListener("click", () => {
  gameOverScreen.classList.add("hidden");
  gameHud.classList.add("hidden");
  gameState.screen = "start";
  startScreen.classList.remove("hidden");
});

/**
 * Reverse any active borrow/transfer and restore original magnet properties.
 */
function returnBorrowedProperty() {
  const { sourceMagnet, targetMagnet, originalTargetMode } = gameState.borrowState;
  if (targetMagnet) {
    targetMagnet.mode = originalTargetMode;
    targetMagnet.hasTransferredProperty = false;
  }
  if (sourceMagnet) {
    sourceMagnet.borrowed = false;
  }
  gameState.borrowState = {
    sourceMagnet: null,
    borrowedMode: null,
    targetMagnet: null,
    originalTargetMode: null,
  };
}

function getCanvasCoords(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (LOGICAL_WIDTH / rect.width),
    y: (e.clientY - rect.top) * (LOGICAL_HEIGHT / rect.height),
  };
}

function findObjectAt(x, y) {
  const mag = magnets.find((m) => Math.hypot(x - m.x, y - m.y) <= m.radius + 8);
  if (mag) return mag;
  return seeds.find((s) => Math.hypot(x - s.x, y - s.y) <= s.radius + 4) || null;
}

canvas.addEventListener("mousedown", (e) => {
  if (gameState.screen !== "playing" || gameState.paused) return;
  e.preventDefault();
  const { x, y } = getCanvasCoords(e);
  const mag = magnets.find((m) => Math.hypot(x - m.x, y - m.y) <= m.radius + 14);
  if (mag) {
    gameState.draggingMagnet = mag;
    gameState.selectedObject = mag;
    gameState.dragMoved = false;
  }
});

canvas.addEventListener("mousemove", (e) => {
  if (gameState.screen !== "playing") return;
  const { x, y } = getCanvasCoords(e);

  if (gameState.draggingMagnet) {
    const mag = gameState.draggingMagnet;
    mag.x = Math.max(PLOT_BOUNDS.x + mag.radius, Math.min(PLOT_BOUNDS.x + PLOT_BOUNDS.w - mag.radius, x));
    mag.y = Math.max(PLOT_BOUNDS.y + mag.radius, Math.min(PLOT_BOUNDS.y + PLOT_BOUNDS.h - mag.radius, y));
    gameState.dragMoved = true;
    canvas.style.cursor = "grabbing";
    return;
  }

  gameState.hoveredObject = findObjectAt(x, y);
  canvas.style.cursor = gameState.hoveredObject ? "pointer" : "default";
});

window.addEventListener("mouseup", () => {
  gameState.draggingMagnet = null;
});

function handleMagnetAction(clickedMagnet) {
  const bs = gameState.borrowState;

  if (!bs.sourceMagnet) {
    // Prevent exceeding the borrowing resource limit
    if (gameState.borrowPoints <= 0) return;

    // Borrow property from clicked magnet and spend 1 borrow point
    gameState.borrowPoints -= 1;
    bs.sourceMagnet = clickedMagnet;
    bs.borrowedMode = clickedMagnet.mode;
    clickedMagnet.borrowed = true;
    SoundManager.playBorrow();
  } else if (!bs.targetMagnet) {
    if (clickedMagnet === bs.sourceMagnet) {
      // Cancel/return to origin
      returnBorrowedProperty();
      SoundManager.playReturn();
    } else {
      // Transfer borrowed property to target magnet
      bs.targetMagnet = clickedMagnet;
      bs.originalTargetMode = clickedMagnet.mode;
      clickedMagnet.mode = bs.borrowedMode;
      clickedMagnet.hasTransferredProperty = true;
      SoundManager.playTransfer();
    }
  } else if (clickedMagnet === bs.targetMagnet || clickedMagnet === bs.sourceMagnet) {
    // Reverse the transfer
    returnBorrowedProperty();
    SoundManager.playReturn();
  }
}

canvas.addEventListener("click", (e) => {
  if (gameState.screen !== "playing") return;
  if (gameState.dragMoved) {
    gameState.dragMoved = false;
    return;
  }

  const { x: mx, y: my } = getCanvasCoords(e);
  const clickedObject = findObjectAt(mx, my);
  gameState.selectedObject = clickedObject;

  if (clickedObject instanceof Magnet) {
    handleMagnetAction(clickedObject);
  } else if (clickedObject instanceof Seed && gameState.borrowState.sourceMagnet && !gameState.borrowState.targetMagnet) {
    // Prevent invalid transfer to a Seed
    gameState.selectedObject = gameState.borrowState.sourceMagnet;
  }
});

window.addEventListener("keydown", (e) => {
  if (gameState.screen !== "playing") return;

  // Number shortcuts 1, 2, 3 to select magnets
  if (e.key === "1" || e.key === "2" || e.key === "3") {
    const idx = Number(e.key) - 1;
    if (magnets[idx]) {
      gameState.selectedObject = magnets[idx];
    }
    return;
  }

  // Tab to cycle through magnets and seeds
  if (e.key === "Tab") {
    e.preventDefault();
    const allObjects = [...magnets, ...seeds];
    const currentIdx = allObjects.indexOf(gameState.selectedObject);
    const nextIdx = (currentIdx + 1) % allObjects.length;
    gameState.selectedObject = allObjects[nextIdx];
    return;
  }

  // Arrow keys to move the selected magnet (seeds move only via magnetic attraction/repulsion)
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
    e.preventDefault();
    if (!(gameState.selectedObject instanceof Magnet)) {
      gameState.selectedObject = magnets[0] || null;
    }
    const mag = gameState.selectedObject;
    if (mag instanceof Magnet) {
      const step = 18;
      if (e.key === "ArrowUp") mag.y -= step;
      if (e.key === "ArrowDown") mag.y += step;
      if (e.key === "ArrowLeft") mag.x -= step;
      if (e.key === "ArrowRight") mag.x += step;
      mag.x = Math.max(PLOT_BOUNDS.x + mag.radius, Math.min(PLOT_BOUNDS.x + PLOT_BOUNDS.w - mag.radius, mag.x));
      mag.y = Math.max(PLOT_BOUNDS.y + mag.radius, Math.min(PLOT_BOUNDS.y + PLOT_BOUNDS.h - mag.radius, mag.y));
    }
    return;
  }

  // Enter to confirm borrow/transfer on selected magnet
  if (e.key === "Enter") {
    if (gameState.selectedObject instanceof Magnet) {
      handleMagnetAction(gameState.selectedObject);
    }
    return;
  }

  // Escape to cancel active borrowing operation and clear selection
  if (e.key === "Escape") {
    returnBorrowedProperty();
    gameState.selectedObject = null;
    return;
  }

  // R to restart the current level and reset resources
  if (e.key === "r" || e.key === "R") {
    resetLevel();
  }
});

/**
 * Check if a seed has landed in its matching destination plot.
 * @param {Seed} seed
 * @returns {boolean} True if placement succeeded.
 */
function checkSeedPlacement(seed) {
  if (seed.placed) return false;

  for (const plot of destinationPlots) {
    const insideX = seed.x >= plot.x && seed.x <= plot.x + plot.w;
    const insideY = seed.y >= plot.y && seed.y <= plot.y + plot.h;

    if (insideX && insideY) {
      if (plot.id === seed.id && !plot.occupied) {
        seed.x = plot.x + plot.w / 2;
        seed.y = plot.y + plot.h / 2;
        seed.vx = 0;
        seed.vy = 0;
        seed.placed = true;
        plot.occupied = true;
        gameState.feedbackEffects.push({
          x: seed.x,
          y: seed.y - 16,
          text: "✓ Planted!",
          color: "#80ed99",
          life: 1.2,
          maxLife: 1.2,
        });
        SoundManager.playPlantSuccess();
        for (let i = 0; i < 10; i++) {
          const angle = (Math.PI * 2 * i) / 10;
          gameState.placementParticles.push({
            x: seed.x,
            y: seed.y,
            vx: Math.cos(angle) * 70,
            vy: Math.sin(angle) * 70,
            color: seed.color,
            life: 0.65,
            maxLife: 0.65,
          });
        }
        return true;
      } else if (plot.id !== seed.id) {
        // Reject incorrect seed and push it out of the plot
        seed.x = plot.x - seed.radius - 4;
        seed.vx = -Math.max(Math.abs(seed.vx), 90);
        gameState.feedbackEffects.push({
          x: plot.x + plot.w / 2,
          y: plot.y - 8,
          text: "✗ Wrong Plot",
          color: "#ff8fa3",
          life: 0.9,
          maxLife: 0.9,
        });
        return false;
      }
    }
  }
  return false;
}

/**
 * @returns {boolean} True when all destination plots have their matching seed.
 */
function allSeedsPlaced() {
  return destinationPlots.every((plot) => plot.occupied);
}

/**
 * Resolve circle-circle collisions between unplaced seeds so they don't overlap.
 */
function resolveSeedCollisions() {
  for (let i = 0; i < seeds.length; i++) {
    const a = seeds[i];
    if (a.placed) continue;

    for (let j = i + 1; j < seeds.length; j++) {
      const b = seeds[j];
      if (b.placed) continue;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = a.radius + b.radius;

      if (dist < minDist) {
        const nx = dist === 0 ? 1 : dx / dist;
        const ny = dist === 0 ? 0 : dy / dist;
        const overlap = (minDist - dist) / 2;

        // Separate overlapping seeds
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;

        // Gentle elastic velocity exchange along collision normal
        const relVx = a.vx - b.vx;
        const relVy = a.vy - b.vy;
        const sepVel = relVx * nx + relVy * ny;
        if (sepVel > 0) {
          const impulse = sepVel * 0.6;
          a.vx -= impulse * nx;
          a.vy -= impulse * ny;
          b.vx += impulse * nx;
          b.vy += impulse * ny;
        }
      }
    }
  }
}

/**
 * Update game state.
 * @param {number} dt - Delta time in seconds.
 */
function update(dt) {
  if (gameState.screen !== "playing") return;
  updateHUDPanel();
  if (gameState.paused) return;

  // Move continuous blockers within safe bounds
  for (const obs of obstacles) {
    if (obs.vy) {
      obs.y += obs.vy * dt;
      if (obs.y <= obs.minY) {
        obs.y = obs.minY;
        obs.vy = Math.abs(obs.vy);
      } else if (obs.y >= obs.maxY) {
        obs.y = obs.maxY;
        obs.vy = -Math.abs(obs.vy);
      }
    }
  }

  for (const seed of seeds) {
    for (const magnet of magnets) {
      magnet.applyForce(seed, dt);
    }
    seed.update(dt);
  }

  resolveSeedCollisions();

  for (const seed of seeds) {
    checkSeedPlacement(seed);
  }

  // Update visual feedback effects
  for (let i = gameState.feedbackEffects.length - 1; i >= 0; i--) {
    const fx = gameState.feedbackEffects[i];
    fx.life -= dt;
    fx.y -= 24 * dt;
    if (fx.life <= 0) {
      gameState.feedbackEffects.splice(i, 1);
    }
  }

  for (let i = gameState.placementParticles.length - 1; i >= 0; i--) {
    const p = gameState.placementParticles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) {
      gameState.placementParticles.splice(i, 1);
    }
  }

  if (!gameState.levelComplete && allSeedsPlaced()) {
    gameState.levelComplete = true;
    showLevelCompleteScreen();
  } else if (
    !gameState.levelComplete &&
    !gameState.levelFailed &&
    gameState.borrowPoints <= 0 &&
    !gameState.borrowState.sourceMagnet &&
    seeds.every((s) => s.placed || (Math.abs(s.vx) < 1 && Math.abs(s.vy) < 1))
  ) {
    gameState.levelFailed = true;
    gameOverScreen.classList.remove("hidden");
  }
}

/**
 * Render the single-screen 2D garden environment.
 */
function render() {
  // 1. Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT * 0.34);
  skyGrad.addColorStop(0, "#7ec8e3");
  skyGrad.addColorStop(1, "#bde6f5");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT * 0.34);

  // Sun
  ctx.fillStyle = "#ffe066";
  ctx.beginPath();
  ctx.arc(840, 68, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 224, 102, 0.28)";
  ctx.beginPath();
  ctx.arc(840, 68, 48, 0, Math.PI * 2);
  ctx.fill();

  // Soft clouds
  drawCloud(160, 58, 1);
  drawCloud(480, 44, 0.85);
  drawCloud(700, 74, 0.7);

  // 2. Distant rolling hills
  ctx.fillStyle = "#68a863";
  ctx.beginPath();
  ctx.moveTo(0, 175);
  ctx.quadraticCurveTo(220, 120, 480, 165);
  ctx.quadraticCurveTo(740, 205, LOGICAL_WIDTH, 145);
  ctx.lineTo(LOGICAL_WIDTH, 200);
  ctx.lineTo(0, 200);
  ctx.closePath();
  ctx.fill();

  // 3. Background wooden garden fence
  const fenceY = 148;
  ctx.fillStyle = "#8d6342";
  ctx.fillRect(0, fenceY + 14, LOGICAL_WIDTH, 6);
  ctx.fillRect(0, fenceY + 32, LOGICAL_WIDTH, 6);
  for (let x = 18; x < LOGICAL_WIDTH; x += 44) {
    ctx.fillStyle = "#a3744e";
    ctx.fillRect(x, fenceY, 16, 46);
    ctx.beginPath();
    ctx.moveTo(x, fenceY);
    ctx.lineTo(x + 8, fenceY - 8);
    ctx.lineTo(x + 16, fenceY);
    ctx.closePath();
    ctx.fill();
  }

  // 4. Lush grass lawn
  const grassGrad = ctx.createLinearGradient(0, 185, 0, LOGICAL_HEIGHT);
  grassGrad.addColorStop(0, "#4e9444");
  grassGrad.addColorStop(1, "#356e2f");
  ctx.fillStyle = grassGrad;
  ctx.fillRect(0, 185, LOGICAL_WIDTH, LOGICAL_HEIGHT - 185);

  // Background bushes & flowers along the upper lawn
  drawBush(65, 192, 26);
  drawBush(105, 196, 20);
  drawBush(855, 194, 24);
  drawBush(895, 190, 28);
  drawFlower(148, 202, "#ff7eb6");
  drawFlower(280, 198, "#ffd166");
  drawFlower(660, 200, "#ff7eb6");
  drawFlower(790, 196, "#a8e6cf");

  // 5. Clear central playing area (soil garden bed + wooden border)
  const { x: plotX, y: plotY, w: plotW, h: plotH } = PLOT_BOUNDS;

  // Outer wooden border
  ctx.fillStyle = "#6e472b";
  ctx.fillRect(plotX - 10, plotY - 10, plotW + 20, plotH + 20);

  // Inner soil bed
  ctx.fillStyle = "#563822";
  ctx.fillRect(plotX, plotY, plotW, plotH);

  // Subtle soil rows
  ctx.fillStyle = "rgba(38, 22, 12, 0.25)";
  for (let y = plotY + 28; y < plotY + plotH - 16; y += 36) {
    ctx.fillRect(plotX + 18, y, plotW - 36, 10);
  }

  // Garden sections: Left (Seed Start), Center (Movement Space), Right (Destination Plots)
  const startZoneW = 148;
  const destZoneW = 148;

  // Left section: Seed Starting Zone
  ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
  ctx.fillRect(plotX + 8, plotY + 8, startZoneW, plotH - 16);

  // Right section: Destination Plots Zone
  ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
  ctx.fillRect(plotX + plotW - destZoneW - 8, plotY + 8, destZoneW, plotH - 16);

  // Section dividers
  ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(plotX + startZoneW + 14, plotY + 12);
  ctx.lineTo(plotX + startZoneW + 14, plotY + plotH - 12);
  ctx.moveTo(plotX + plotW - destZoneW - 14, plotY + 12);
  ctx.lineTo(plotX + plotW - destZoneW - 14, plotY + plotH - 12);
  ctx.stroke();
  ctx.setLineDash([]);

  // Seed starting pads
  for (const pos of seedStartPositions) {
    ctx.fillStyle = "#3d2616";
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, pos.radius + 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Matching destination plots
  for (const dest of destinationPlots) {
    ctx.fillStyle = dest.occupied ? "rgba(70, 134, 57, 0.35)" : "#3d2616";
    ctx.fillRect(dest.x, dest.y, dest.w, dest.h);

    ctx.strokeStyle = dest.color;
    ctx.lineWidth = dest.occupied ? 4 : 3;
    ctx.strokeRect(dest.x, dest.y, dest.w, dest.h);

    const cx = dest.x + dest.w / 2;
    const cy = dest.y + dest.h / 2;

    if (!dest.occupied) {
      // Inner matching indicator dot + initial
      ctx.fillStyle = dest.color;
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.arc(cx, cy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.85;
      ctx.font = "bold 12px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(dest.label[0], cx, cy + 1);
      ctx.globalAlpha = 1;
    } else {
      // Completed plot indicator
      ctx.fillStyle = "#d9f2b4";
      ctx.font = "bold 14px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.fillText("✓", dest.x + dest.w - 4, dest.y + 3);
    }
  }

  // Draw garden obstacles (Level 2+)
  for (const obs of obstacles) {
    ctx.fillStyle = obs.vy ? "#8d5b3c" : "#7a5638";
    ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
    ctx.strokeStyle = "#3d2616";
    ctx.lineWidth = 2;
    ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

    if (obs.vy) {
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.arc(obs.x + obs.w / 2, obs.y + obs.h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Draw magnets
  for (const magnet of magnets) {
    magnet.draw(ctx);
  }

  // Draw active seeds
  for (const seed of seeds) {
    seed.draw(ctx);
  }

  // Border highlight & corner posts
  ctx.strokeStyle = "#8f603c";
  ctx.lineWidth = 3;
  ctx.strokeRect(plotX - 10, plotY - 10, plotW + 20, plotH + 20);

  const corners = [
    [plotX - 12, plotY - 12],
    [plotX + plotW - 4, plotY - 12],
    [plotX - 12, plotY + plotH - 4],
    [plotX + plotW - 4, plotY + plotH - 4],
  ];
  ctx.fillStyle = "#a3744e";
  for (const [cx, cy] of corners) {
    ctx.fillRect(cx, cy, 16, 16);
  }

  // Display current magnet properties HUD when playing
  if (gameState.screen === "playing") {
    drawMagnetPropertiesHUD();
    if (gameState.currentLevel === 1) {
      drawLevel1Tutorial();
    }
    drawFeedbackEffects();
    if (gameState.levelComplete) {
      drawLevelCompleteBanner();
    }
  }
}

function drawFeedbackEffects() {
  for (const p of gameState.placementParticles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const fx of gameState.feedbackEffects) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, fx.life / fx.maxLife);
    ctx.fillStyle = fx.color;
    ctx.font = "bold 13px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fx.text, fx.x, fx.y);
    ctx.restore();
  }
}

function drawLevelCompleteBanner() {
  const w = 360;
  const h = 74;
  const x = (LOGICAL_WIDTH - w) / 2;
  const y = 132;

  ctx.fillStyle = "rgba(27, 38, 27, 0.92)";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#80ed99";
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);

  ctx.fillStyle = "#d9f2b4";
  ctx.font = "bold 20px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`Level ${gameState.currentLevel} Complete!`, LOGICAL_WIDTH / 2, y + 26);

  ctx.fillStyle = "#eef5ea";
  ctx.font = "13px system-ui, -apple-system, sans-serif";
  ctx.fillText("All seeds planted! Press R to replay.", LOGICAL_WIDTH / 2, y + 52);
}

function drawLevel1Tutorial() {
  const x = 688;
  const y = 12;
  const w = 258;
  const h = 122;

  ctx.fillStyle = "rgba(27, 38, 27, 0.88)";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#80ed99";
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);

  ctx.fillStyle = "#d9f2b4";
  ctx.font = "bold 12px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("Level 1 Tutorial", x + 10, y + 8);

  const lines = [
    "1. Select: Click a magnet/seed (or 1, 2, Tab)",
    "2. Borrow: Click a magnet (or Enter) to take",
    "3. Transfer: Click another magnet (Esc cancels)",
    "4. Attract (+): Pulls | Repel (−): Pushes",
    "   Use Arrow keys to nudge selected seed",
  ];

  ctx.fillStyle = "#eef5ea";
  ctx.font = "10.5px system-ui, -apple-system, sans-serif";
  lines.forEach((line, idx) => {
    ctx.fillText(line, x + 10, y + 28 + idx * 17);
  });
}

function drawMagnetPropertiesHUD() {
  const hudX = 16;
  const hudY = 14;
  const totalW = 492;
  const gap = 8;
  const cardW = Math.floor((totalW - gap * (magnets.length - 1)) / magnets.length);
  const cardH = 44;

  magnets.forEach((mag, idx) => {
    const x = hudX + idx * (cardW + gap);
    ctx.fillStyle = "rgba(27, 38, 27, 0.85)";
    ctx.fillRect(x, hudY, cardW, cardH);

    ctx.strokeStyle = mag.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, hudY, cardW, cardH);

    // Color badge
    ctx.fillStyle = mag.color;
    ctx.beginPath();
    ctx.arc(x + 18, hudY + cardH / 2, 8, 0, Math.PI * 2);
    ctx.fill();

    // Text properties & current owner
    ctx.fillStyle = "#f2f7ef";
    ctx.font = "bold 12px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    const bs = gameState.borrowState;
    let modeLabel = mag.mode === "attract" ? "ATTRACT (+)" : "REPEL (−)";
    let ownerText = `Owner: ${mag.name}`;

    if (mag.borrowed) {
      modeLabel = "EMPTY (Borrowed)";
      ownerText = bs.targetMagnet
        ? `Property held by: ${bs.targetMagnet.name}`
        : "Property held in hand";
    } else if (mag.hasTransferredProperty && bs.sourceMagnet) {
      ownerText = `Owner: ${mag.name} (from ${bs.sourceMagnet.name})`;
    }

    ctx.fillText(`${mag.name}: ${modeLabel}`, x + 34, hudY + 7);

    ctx.fillStyle = "#c5d9be";
    ctx.font = "11px system-ui, -apple-system, sans-serif";
    ctx.fillText(ownerText, x + 34, hudY + 24);
  });

  // Borrow status banner + remaining borrow points
  const bs = gameState.borrowState;
  let statusText =
    gameState.borrowPoints > 0
      ? "Click a magnet to BORROW its property (Press R to restart)"
      : "No Borrow Points left! Press R to restart level";
  if (bs.sourceMagnet && !bs.targetMagnet) {
    statusText = `Holding ${bs.borrowedMode.toUpperCase()} — click another magnet to TRANSFER (or same to return)`;
  } else if (bs.targetMagnet) {
    statusText = `Transferred ${bs.borrowedMode.toUpperCase()} to ${bs.targetMagnet.name} — click either magnet to REVERSE`;
  }

  ctx.fillStyle = "rgba(27, 38, 27, 0.85)";
  ctx.fillRect(hudX, hudY + cardH + 6, 492, 22);
  ctx.fillStyle = gameState.borrowPoints > 0 ? "#d9f2b4" : "#ff8fa3";
  ctx.font = "600 11px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(statusText, hudX + 10, hudY + cardH + 17);

  // Remaining Borrow Points badge
  const ptsX = hudX + 504;
  ctx.fillStyle = "rgba(27, 38, 27, 0.85)";
  ctx.fillRect(ptsX, hudY, 160, cardH);
  ctx.strokeStyle = gameState.borrowPoints > 0 ? "#80ed99" : "#e63946";
  ctx.lineWidth = 2;
  ctx.strokeRect(ptsX, hudY, 160, cardH);

  ctx.fillStyle = "#c5d9be";
  ctx.font = "bold 11px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("BORROW POINTS", ptsX + 80, hudY + 7);

  ctx.fillStyle = gameState.borrowPoints > 0 ? "#80ed99" : "#ff8fa3";
  ctx.font = "bold 15px system-ui, -apple-system, sans-serif";
  ctx.fillText(`${gameState.borrowPoints} / ${gameState.maxBorrowPoints}`, ptsX + 80, hudY + 23);
}

function drawCloud(x, y, scale) {
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.beginPath();
  ctx.arc(x, y, 18 * scale, 0, Math.PI * 2);
  ctx.arc(x + 18 * scale, y - 6 * scale, 22 * scale, 0, Math.PI * 2);
  ctx.arc(x + 38 * scale, y, 16 * scale, 0, Math.PI * 2);
  ctx.fill();
}

function drawBush(x, y, r) {
  ctx.fillStyle = "#2d5e29";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#3f7d38";
  ctx.beginPath();
  ctx.arc(x - r * 0.25, y - r * 0.2, r * 0.72, 0, Math.PI * 2);
  ctx.fill();
}

function drawFlower(x, y, color) {
  ctx.fillStyle = "#2d5e29";
  ctx.fillRect(x - 1, y, 2, 10);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffe066";
  ctx.beginPath();
  ctx.arc(x, y, 2, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Main game loop.
 * @param {number} timestamp
 */
function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
  lastTime = timestamp;

  update(dt);
  render();

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
