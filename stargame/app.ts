type GameStatus = "ready" | "playing" | "gameover";

interface Vector {
  x: number;
  y: number;
}

interface Player extends Vector {
  radius: number;
  speed: number;
}

interface Star extends Vector {
  radius: number;
  pulse: number;
}

interface Meteor extends Vector {
  radius: number;
  vx: number;
  vy: number;
}

const canvas = byId<HTMLCanvasElement>("gameCanvas");
const context = canvas.getContext("2d");
if (!context) {
  throw new Error("Canvas context is not available.");
}

const scoreLabel = byId<HTMLElement>("scoreLabel");
const timeLabel = byId<HTMLElement>("timeLabel");
const bestLabel = byId<HTMLElement>("bestLabel");
const statusLabel = byId<HTMLElement>("statusLabel");
const startButton = byId<HTMLButtonElement>("startButton");
const overlay = byId<HTMLDivElement>("overlay");
const lifeDots = [byId<HTMLSpanElement>("lifeOne"), byId<HTMLSpanElement>("lifeTwo"), byId<HTMLSpanElement>("lifeThree")];

const keys = new Set<string>();
const pointer: Vector = { x: canvas.width / 2, y: canvas.height / 2 };
const player: Player = { x: canvas.width / 2, y: canvas.height / 2, radius: 18, speed: 5.2 };

let status: GameStatus = "ready";
let score = 0;
let bestScore = Number(localStorage.getItem("star-dash-best") || 0);
let lives = 3;
let timeLeft = 45;
let lastFrame = 0;
let lastSecond = 0;
let star: Star = spawnStar();
let meteors: Meteor[] = [];
let pointerActive = false;

bestLabel.textContent = String(bestScore);
draw();

startButton.addEventListener("click", startGame);

window.addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d", "W", "A", "S", "D"].includes(event.key)) {
    event.preventDefault();
    keys.add(event.key.toLowerCase());
  }
  if (event.key === " " && status !== "playing") {
    event.preventDefault();
    startGame();
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

canvas.addEventListener("pointerdown", (event) => {
  pointerActive = true;
  updatePointer(event);
});

canvas.addEventListener("pointermove", (event) => {
  if (pointerActive) updatePointer(event);
});

canvas.addEventListener("pointerup", () => {
  pointerActive = false;
});

function startGame(): void {
  score = 0;
  lives = 3;
  timeLeft = 45;
  status = "playing";
  player.x = canvas.width / 2;
  player.y = canvas.height / 2;
  pointer.x = player.x;
  pointer.y = player.y;
  star = spawnStar();
  meteors = Array.from({ length: 4 }, spawnMeteor);
  lastFrame = performance.now();
  lastSecond = lastFrame;
  overlay.classList.add("hidden");
  startButton.textContent = "재시작";
  requestAnimationFrame(loop);
  renderHud();
}

function loop(now: number): void {
  if (status !== "playing") return;

  const delta = Math.min(32, now - lastFrame);
  lastFrame = now;

  update(delta);
  draw();

  if (now - lastSecond >= 1000) {
    timeLeft -= 1;
    lastSecond = now;
    if (timeLeft <= 0) endGame();
  }

  renderHud();
  if (status === "playing") requestAnimationFrame(loop);
}

function update(delta: number): void {
  movePlayer();
  moveMeteors(delta);

  if (distance(player, star) < player.radius + star.radius) {
    score += 10;
    star = spawnStar();
    if (score > 0 && score % 40 === 0) meteors.push(spawnMeteor());
  }

  meteors.forEach((meteor) => {
    if (distance(player, meteor) < player.radius + meteor.radius) {
      lives -= 1;
      meteor.x = -80;
      meteor.y = randomBetween(40, canvas.height - 40);
      if (lives <= 0) endGame();
    }
  });
}

function movePlayer(): void {
  let dx = 0;
  let dy = 0;

  if (keys.has("arrowleft") || keys.has("a")) dx -= 1;
  if (keys.has("arrowright") || keys.has("d")) dx += 1;
  if (keys.has("arrowup") || keys.has("w")) dy -= 1;
  if (keys.has("arrowdown") || keys.has("s")) dy += 1;

  if (pointerActive) {
    dx = pointer.x - player.x;
    dy = pointer.y - player.y;
    const length = Math.hypot(dx, dy);
    if (length > player.speed) {
      dx /= length;
      dy /= length;
    } else {
      dx = 0;
      dy = 0;
    }
  }

  if (dx || dy) {
    const length = Math.hypot(dx, dy) || 1;
    player.x += (dx / length) * player.speed;
    player.y += (dy / length) * player.speed;
  }

  player.x = clamp(player.x, player.radius, canvas.width - player.radius);
  player.y = clamp(player.y, player.radius, canvas.height - player.radius);
}

function moveMeteors(delta: number): void {
  const speedScale = delta / 16.67;
  meteors.forEach((meteor) => {
    meteor.x += meteor.vx * speedScale;
    meteor.y += meteor.vy * speedScale;

    if (meteor.x > canvas.width + 80) {
      meteor.x = -80;
      meteor.y = randomBetween(40, canvas.height - 40);
      meteor.vx = randomBetween(2.2, 4.6);
      meteor.vy = randomBetween(-1.2, 1.2);
    }

    if (meteor.y < meteor.radius || meteor.y > canvas.height - meteor.radius) {
      meteor.vy *= -1;
    }
  });
}

function draw(): void {
  context.clearRect(0, 0, canvas.width, canvas.height);
  drawSpace();
  drawStar(star);
  meteors.forEach(drawMeteor);
  drawPlayer();
}

function drawSpace(): void {
  const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, "#081021");
  gradient.addColorStop(1, "#12182d");
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = "rgba(255, 255, 255, 0.55)";
  for (let index = 0; index < 70; index += 1) {
    const x = (index * 137) % canvas.width;
    const y = (index * 83) % canvas.height;
    context.fillRect(x, y, 2, 2);
  }
}

function drawPlayer(): void {
  context.save();
  context.translate(player.x, player.y);
  context.fillStyle = "#5ee18a";
  context.beginPath();
  context.moveTo(0, -player.radius - 10);
  context.lineTo(player.radius + 12, player.radius + 8);
  context.lineTo(0, player.radius);
  context.lineTo(-player.radius - 12, player.radius + 8);
  context.closePath();
  context.fill();
  context.fillStyle = "#0b1020";
  context.beginPath();
  context.arc(0, 4, 7, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawStar(target: Star): void {
  const radius = target.radius + Math.sin(performance.now() / 180 + target.pulse) * 3;
  context.save();
  context.translate(target.x, target.y);
  context.fillStyle = "#ffd166";
  context.beginPath();
  for (let point = 0; point < 10; point += 1) {
    const angle = -Math.PI / 2 + (point * Math.PI) / 5;
    const length = point % 2 === 0 ? radius : radius * 0.48;
    context.lineTo(Math.cos(angle) * length, Math.sin(angle) * length);
  }
  context.closePath();
  context.fill();
  context.restore();
}

function drawMeteor(meteor: Meteor): void {
  context.save();
  context.translate(meteor.x, meteor.y);
  context.fillStyle = "#ff5d73";
  context.beginPath();
  context.arc(0, 0, meteor.radius, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "rgba(255, 255, 255, 0.22)";
  context.beginPath();
  context.arc(-meteor.radius * 0.35, -meteor.radius * 0.3, meteor.radius * 0.28, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function endGame(): void {
  status = "gameover";
  bestScore = Math.max(bestScore, score);
  localStorage.setItem("star-dash-best", String(bestScore));
  overlay.classList.remove("hidden");
  overlay.querySelector("h2")!.textContent = "게임 종료";
  overlay.querySelector("p")!.textContent = `${score}점입니다. 다시 시작해서 최고 점수를 갱신해보세요.`;
  renderHud();
}

function renderHud(): void {
  scoreLabel.textContent = String(score);
  timeLabel.textContent = String(Math.max(0, timeLeft));
  bestLabel.textContent = String(bestScore);
  statusLabel.textContent = status === "playing" ? "진행" : status === "gameover" ? "종료" : "대기";
  lifeDots.forEach((dot, index) => {
    dot.classList.toggle("lost", index >= lives);
  });
}

function spawnStar(): Star {
  return {
    x: randomBetween(50, canvas.width - 50),
    y: randomBetween(50, canvas.height - 50),
    radius: 16,
    pulse: Math.random() * Math.PI * 2,
  };
}

function spawnMeteor(): Meteor {
  return {
    x: randomBetween(-320, -40),
    y: randomBetween(40, canvas.height - 40),
    radius: randomBetween(14, 24),
    vx: randomBetween(2.2, 4.6),
    vy: randomBetween(-1.2, 1.2),
  };
}

function updatePointer(event: PointerEvent): void {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
  pointer.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
}

function distance(a: Vector, b: Vector): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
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
