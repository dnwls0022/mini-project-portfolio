type DropKind = "gem" | "bomb";
type DropStatus = "ready" | "playing" | "over";

interface FallingItem {
  x: number;
  y: number;
  radius: number;
  speed: number;
  kind: DropKind;
}

interface Basket {
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
}

const canvas = byId<HTMLCanvasElement>("dropCanvas");
const ctx = canvas.getContext("2d");
if (!ctx) throw new Error("Canvas context is not available.");

const scoreLabel = byId<HTMLElement>("scoreLabel");
const lifeLabel = byId<HTMLElement>("lifeLabel");
const bestLabel = byId<HTMLElement>("bestLabel");
const startButton = byId<HTMLButtonElement>("startButton");
const overlay = byId<HTMLDivElement>("overlay");
const leftButton = byId<HTMLButtonElement>("leftButton");
const rightButton = byId<HTMLButtonElement>("rightButton");

const keys = new Set<string>();
const touchControls = {
  left: false,
  right: false,
  dragging: false,
};

const basket: Basket = {
  x: canvas.width / 2 - 55,
  y: canvas.height - 54,
  width: 110,
  height: 24,
  speed: 7.5,
};

let status: DropStatus = "ready";
let score = 0;
let lives = 3;
let bestScore = Number(localStorage.getItem("drop-game-best") || 0);
let items: FallingItem[] = [];
let lastFrame = 0;
let spawnClock = 0;

bestLabel.textContent = String(bestScore);
draw();

startButton.addEventListener("click", startGame);

window.addEventListener("keydown", (event) => {
  if (["ArrowLeft", "ArrowRight", "a", "d", "A", "D", " "].includes(event.key)) {
    event.preventDefault();
  }
  keys.add(event.key.toLowerCase());
  if (event.key === " " && status !== "playing") startGame();
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

canvas.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  touchControls.dragging = true;
  canvas.setPointerCapture(event.pointerId);
  moveBasketToPointer(event);
  if (status !== "playing") startGame();
});

canvas.addEventListener("pointermove", (event) => {
  if (!touchControls.dragging) return;
  event.preventDefault();
  moveBasketToPointer(event);
});

canvas.addEventListener("pointerup", (event) => {
  event.preventDefault();
  touchControls.dragging = false;
  if (canvas.hasPointerCapture(event.pointerId)) {
    canvas.releasePointerCapture(event.pointerId);
  }
});

canvas.addEventListener("pointercancel", () => {
  touchControls.dragging = false;
});

bindHoldButton(leftButton, "left");
bindHoldButton(rightButton, "right");

function startGame(): void {
  status = "playing";
  score = 0;
  lives = 3;
  items = [];
  spawnClock = 0;
  basket.x = canvas.width / 2 - basket.width / 2;
  overlay.classList.add("hidden");
  startButton.textContent = "재시작";
  lastFrame = performance.now();
  renderHud();
  requestAnimationFrame(loop);
}

function loop(now: number): void {
  if (status !== "playing") return;

  const delta = Math.min(34, now - lastFrame);
  lastFrame = now;
  update(delta);
  draw();
  renderHud();
  requestAnimationFrame(loop);
}

function update(delta: number): void {
  const speedScale = delta / 16.67;
  if (keys.has("arrowleft") || keys.has("a") || touchControls.left) basket.x -= basket.speed * speedScale;
  if (keys.has("arrowright") || keys.has("d") || touchControls.right) basket.x += basket.speed * speedScale;
  keepBasketInside();

  spawnClock += delta;
  const spawnDelay = Math.max(340, 760 - score * 4);
  if (spawnClock > spawnDelay) {
    items.push(spawnItem());
    spawnClock = 0;
  }

  items.forEach((item) => {
    item.y += item.speed * speedScale;
  });

  items = items.filter((item) => {
    if (caught(item)) {
      if (item.kind === "gem") {
        score += 10;
      } else {
        lives -= 1;
        if (lives <= 0) endGame();
      }
      return false;
    }

    if (item.y - item.radius > canvas.height) {
      if (item.kind === "gem") {
        lives -= 1;
        if (lives <= 0) endGame();
      }
      return false;
    }

    return true;
  });
}

function draw(): void {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawBackground();
  items.forEach(drawItem);
  drawBasket();
}

function drawBackground(): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#101322");
  gradient.addColorStop(1, "#0a0b12");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 1;
  for (let y = 40; y < canvas.height; y += 42) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }
}

function drawBasket(): void {
  ctx.fillStyle = "#7cf7c4";
  roundRect(basket.x, basket.y, basket.width, basket.height, 10);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  roundRect(basket.x + 10, basket.y + 5, basket.width - 20, 5, 4);
  ctx.fill();
}

function drawItem(item: FallingItem): void {
  ctx.save();
  ctx.translate(item.x, item.y);
  if (item.kind === "gem") {
    ctx.fillStyle = "#ffd36a";
    ctx.beginPath();
    ctx.moveTo(0, -item.radius);
    ctx.lineTo(item.radius, 0);
    ctx.lineTo(0, item.radius);
    ctx.lineTo(-item.radius, 0);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = "#ff5a5f";
    ctx.beginPath();
    ctx.arc(0, 0, item.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,0.24)";
    ctx.fillRect(-item.radius * 0.45, -item.radius * 0.2, item.radius * 0.9, item.radius * 0.4);
  }
  ctx.restore();
}

function spawnItem(): FallingItem {
  const kind: DropKind = Math.random() < 0.78 ? "gem" : "bomb";
  return {
    x: randomBetween(28, canvas.width - 28),
    y: -30,
    radius: kind === "gem" ? 17 : 19,
    speed: randomBetween(2.6, 5.2) + score * 0.01,
    kind,
  };
}

function caught(item: FallingItem): boolean {
  const insideX = item.x > basket.x - item.radius && item.x < basket.x + basket.width + item.radius;
  const insideY = item.y + item.radius > basket.y && item.y - item.radius < basket.y + basket.height;
  return insideX && insideY;
}

function endGame(): void {
  status = "over";
  bestScore = Math.max(bestScore, score);
  localStorage.setItem("drop-game-best", String(bestScore));
  overlay.classList.remove("hidden");
  overlay.querySelector("h2")!.textContent = "게임 종료";
  overlay.querySelector("p")!.textContent = `${score}점입니다. 보석을 더 많이 받아보세요.`;
  renderHud();
}

function renderHud(): void {
  scoreLabel.textContent = String(score);
  lifeLabel.textContent = String(Math.max(0, lives));
  bestLabel.textContent = String(bestScore);
}

function moveBasketToPointer(event: PointerEvent): void {
  const rect = canvas.getBoundingClientRect();
  basket.x = ((event.clientX - rect.left) / rect.width) * canvas.width - basket.width / 2;
  keepBasketInside();
}

function bindHoldButton(button: HTMLButtonElement, direction: "left" | "right"): void {
  const setPressed = (pressed: boolean) => {
    touchControls[direction] = pressed;
    if (pressed && status !== "playing") startGame();
  };

  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    setPressed(true);
  });

  button.addEventListener("pointerup", (event) => {
    event.preventDefault();
    setPressed(false);
    if (button.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId);
  });

  button.addEventListener("pointercancel", () => setPressed(false));
  button.addEventListener("pointerleave", () => setPressed(false));
}

function keepBasketInside(): void {
  basket.x = clamp(basket.x, 0, canvas.width - basket.width);
}

function roundRect(x: number, y: number, width: number, height: number, radius: number): void {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function randomBetween(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element: #${id}`);
  return element as T;
}
