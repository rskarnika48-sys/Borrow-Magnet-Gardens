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
};

const PLOT_BOUNDS = {
  x: 72,
  y: 222,
  w: LOGICAL_WIDTH - 144,
  h: LOGICAL_HEIGHT - 222 - 36,
};

const SEED_CONFIGS = [
  { id: "sunflower", label: "Sunflower", color: "#ffd166" },
  { id: "rose", label: "Rose", color: "#ff7eb6" },
  { id: "lavender", label: "Lavender", color: "#b388eb" },
  { id: "mint", label: "Mint", color: "#80ed99" },
];

const seedStartPositions = SEED_CONFIGS.map((cfg, index) => ({
  ...cfg,
  x: PLOT_BOUNDS.x + 74,
  y: PLOT_BOUNDS.y + 42 + index * 64,
  radius: 18,
}));

const destinationPlots = SEED_CONFIGS.map((cfg, index) => ({
  ...cfg,
  x: PLOT_BOUNDS.x + PLOT_BOUNDS.w - 94,
  y: PLOT_BOUNDS.y + 22 + index * 64,
  w: 56,
  h: 44,
}));

let lastTime = 0;

function updateSoundUI() {
  soundIcon.textContent = gameState.soundEnabled ? "🔊" : "🔇";
  soundLabel.textContent = gameState.soundEnabled ? "ON" : "OFF";
  soundBtn.setAttribute("aria-pressed", String(gameState.soundEnabled));
}

function startLevel(level) {
  if (!gameState.unlockedLevels[level]) return;
  gameState.currentLevel = level;
  gameState.screen = "playing";
  startScreen.classList.add("hidden");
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

/**
 * Update game state.
 * @param {number} dt - Delta time in seconds.
 */
function update(dt) {
  // Phase 1: Environment setup only
  void dt;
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

  // Seed starting positions
  for (const pos of seedStartPositions) {
    // Starting pad
    ctx.fillStyle = "#3d2616";
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, pos.radius + 4, 0, Math.PI * 2);
    ctx.fill();

    // Seed
    ctx.fillStyle = pos.color;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, pos.radius - 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#2b1a0e";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Matching destination plots
  for (const dest of destinationPlots) {
    ctx.fillStyle = "#3d2616";
    ctx.fillRect(dest.x, dest.y, dest.w, dest.h);

    ctx.strokeStyle = dest.color;
    ctx.lineWidth = 3;
    ctx.strokeRect(dest.x, dest.y, dest.w, dest.h);

    // Inner matching indicator dot
    ctx.fillStyle = dest.color;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc(dest.x + dest.w / 2, dest.y + dest.h / 2, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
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
  const dt = (timestamp - lastTime) / 1000;
  lastTime = timestamp;

  update(dt);
  render();

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
