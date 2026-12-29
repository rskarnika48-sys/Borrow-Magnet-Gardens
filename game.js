const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const GAME_TITLE = "Borrow Magnet Garden";
const LOGICAL_WIDTH = canvas.width;
const LOGICAL_HEIGHT = canvas.height;

let lastTime = 0;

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
  // Sky / upper garden backdrop
  ctx.fillStyle = "#87ceeb";
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT * 0.35);

  // Distant hills
  ctx.fillStyle = "#5f9e5f";
  ctx.fillRect(0, LOGICAL_HEIGHT * 0.28, LOGICAL_WIDTH, LOGICAL_HEIGHT * 0.12);

  // Main garden lawn
  ctx.fillStyle = "#3e7a3e";
  ctx.fillRect(0, LOGICAL_HEIGHT * 0.35, LOGICAL_WIDTH, LOGICAL_HEIGHT * 0.65);

  // Subtle garden plot border
  const pad = 48;
  const plotY = LOGICAL_HEIGHT * 0.4;
  const plotH = LOGICAL_HEIGHT - plotY - pad;
  ctx.fillStyle = "#5a3e28";
  ctx.fillRect(pad, plotY, LOGICAL_WIDTH - pad * 2, plotH);

  ctx.strokeStyle = "#7a5638";
  ctx.lineWidth = 4;
  ctx.strokeRect(pad, plotY, LOGICAL_WIDTH - pad * 2, plotH);

  // Game title banner
  ctx.fillStyle = "#1b261b";
  ctx.font = "bold 36px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(GAME_TITLE, LOGICAL_WIDTH / 2, 56);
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
