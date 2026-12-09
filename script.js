const canvas = document.getElementById("heartCanvas");
const ctx = canvas.getContext("2d", { alpha: true });
const replayButton = document.getElementById("replayBtn");

const palette = ["#ff829c", "#ff9eb2", "#f7b7c3", "#f3c88a", "#e889aa", "#d99ac7"];
const lovePhrases = [
  "I love you",
  "Je t’aime",
  "Te quiero",
  "Ti amo",
  "Ich liebe dich",
  "Kanbghik",
  "أحبك",
  "사랑해",
  "愛してる",
  "Eu te amo",
  "Ik hou van jou",
  "Я тебя люблю",
  "Seni seviyorum",
  "Main tumse pyar karta hoon",
  "S’agapo",
  "Kocham cię",
  "Miluji tě",
  "Aloha au ia ʻoe",
  "Naku penda",
  "Mahal kita"
];

const pointer = { x: -1000, y: -1000, active: false, strength: 0 };
const settings = {
  outlineWordsPerSecond: 4.5,
  fillWordsPerSecond: 12,
  repulsionRadius: 112,
  repulsionDistance: 24
};

let width = 0;
let height = 0;
let pixelRatio = 1;
let centerX = 0;
let centerY = 0;
let scale = 1;
let fontSize = 12;
let outlineWords = [];
let fillWords = [];
let particles = [];
let ripples = [];
let sparks = [];
let phase = "outline";
let outlineProgress = 0;
let fillProgress = 0;
let animationTime = 0;
let previousFrameTime = 0;
let resizeId = 0;

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function getHeartPoint(t) {
  return {
    x: centerX + 16 * Math.pow(Math.sin(t), 3) * scale,
    y: centerY - (
      13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t)
    ) * scale
  };
}

function makeWord(x, y, index, isOutline) {
  const text = isOutline ? lovePhrases[index % lovePhrases.length] : lovePhrases[Math.floor(Math.random() * lovePhrases.length)];
  const size = isOutline ? fontSize : fontSize * 0.82;
  const weight = isOutline ? 650 : 560;
  const maxWidth = fontSize * (isOutline ? 5.2 : 7.1);
  ctx.font = `${weight} ${size}px "Segoe UI", "Helvetica Neue", sans-serif`;
  const renderSize = size * Math.min(1, maxWidth / ctx.measureText(text).width);

  return {
    baseX: x,
    baseY: y,
    x,
    y,
    text,
    renderSize,
    color: palette[index % palette.length],
    seed: x * 0.013 + y * 0.017 + index,
    isOutline
  };
}

function buildHeartPath() {
  const path = new Path2D();
  const samples = 720;

  for (let i = 0; i <= samples; i++) {
    const point = getHeartPoint((i / samples) * Math.PI * 2);
    if (i === 0) path.moveTo(point.x, point.y);
    else path.lineTo(point.x, point.y);
  }

  path.closePath();
  return path;
}

function buildWords() {
  outlineWords = [];
  fillWords = [];

  const path = buildHeartPath();
  const outlineGap = Math.max(fontSize * 5.1, scale * 2.3);
  const samples = 900;
  let lastPoint = null;

  for (let i = 0; i <= samples; i++) {
    const point = getHeartPoint((i / samples) * Math.PI * 2);
    if (!lastPoint || Math.hypot(point.x - lastPoint.x, point.y - lastPoint.y) >= outlineGap) {
      outlineWords.push(makeWord(point.x, point.y, outlineWords.length, true));
      lastPoint = point;
    }
  }

  const stepX = fontSize * 8;
  const stepY = fontSize * 2.8;
  const left = centerX - scale * 15.5;
  const right = centerX + scale * 15.5;
  const top = centerY - scale * 16;
  const bottom = centerY + scale * 17;

  for (let row = 0, y = top; y <= bottom; row++, y += stepY) {
    const offset = row % 2 ? stepX / 2 : 0;
    for (let x = left + offset; x <= right; x += stepX) {
      if (ctx.isPointInPath(path, x, y)) {
        fillWords.push(makeWord(x, y, fillWords.length, false));
      }
    }
  }
}

function makeParticles() {
  const count = Math.min(58, Math.max(28, Math.round((width * height) / 26000)));
  particles = Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    radius: 0.6 + Math.random() * 1.2,
    speed: 5 + Math.random() * 12,
    drift: (Math.random() - 0.5) * 9,
    phase: Math.random() * Math.PI * 2,
    color: palette[Math.floor(Math.random() * palette.length)]
  }));
}

function resizeCanvas() {
  width = window.innerWidth;
  height = window.innerHeight;
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  scale = Math.min(width / 40, height / 32);
  centerX = width / 2;
  centerY = height / 2 - scale * 1.3;
  fontSize = Math.max(9.5, Math.min(13, scale * 0.46));

  buildWords();
  makeParticles();
  resetAnimation();
}

function resetAnimation() {
  phase = "outline";
  outlineProgress = 0;
  fillProgress = 0;
  animationTime = 0;
  ripples = [];
  sparks = [];
  for (const word of outlineWords) {
    word.x = word.baseX;
    word.y = word.baseY;
  }
  for (const word of fillWords) {
    word.x = word.baseX;
    word.y = word.baseY;
  }
}

function addRipple(x, y, color = "#ff9eb2", maxRadius = 150) {
  ripples.push({ x, y, radius: 8, alpha: 0.48, maxRadius, color });
}

function addSparkBurst(x, y) {
  for (let i = 0; i < 12; i++) {
    const angle = (Math.PI * 2 * i) / 12 + Math.random() * 0.22;
    const speed = 26 + Math.random() * 54;
    sparks.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.72 + Math.random() * 0.32,
      age: 0,
      color: palette[i % palette.length]
    });
  }
}

function drawParticles(delta) {
  for (const particle of particles) {
    particle.y -= particle.speed * delta;
    particle.x += particle.drift * delta;
    particle.phase += delta * 1.4;

    if (particle.y < -8) {
      particle.y = height + 8;
      particle.x = Math.random() * width;
    }
    if (particle.x < -8) particle.x = width + 8;
    if (particle.x > width + 8) particle.x = -8;

    const alpha = 0.16 + (Math.sin(particle.phase) + 1) * 0.16;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRipples(delta) {
  for (let i = ripples.length - 1; i >= 0; i--) {
    const ripple = ripples[i];
    ripple.radius += 105 * delta;
    ripple.alpha -= 0.42 * delta;

    if (ripple.alpha <= 0 || ripple.radius >= ripple.maxRadius) {
      ripples.splice(i, 1);
      continue;
    }

    ctx.globalAlpha = ripple.alpha;
    ctx.strokeStyle = ripple.color;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(ripple.x, ripple.y, ripple.radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawSparks(delta) {
  for (let i = sparks.length - 1; i >= 0; i--) {
    const spark = sparks[i];
    spark.age += delta;
    spark.x += spark.vx * delta;
    spark.y += spark.vy * delta;
    spark.vx *= 0.97;
    spark.vy *= 0.97;

    const alpha = Math.max(0, 1 - spark.age / spark.life);
    if (!alpha) {
      sparks.splice(i, 1);
      continue;
    }

    ctx.globalAlpha = alpha;
    ctx.fillStyle = spark.color;
    ctx.beginPath();
    ctx.arc(spark.x, spark.y, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawWord(word, index, reveal, beatScale, swayX, swayY, delta) {
  const visibility = Math.min(1, reveal - index);
  if (visibility <= 0) return;

  let targetX = centerX + (word.baseX - centerX) * beatScale + swayX;
  let targetY = centerY + (word.baseY - centerY) * beatScale + swayY;
  const dx = targetX - pointer.x;
  const dy = targetY - pointer.y;
  const distance = Math.hypot(dx, dy);
  const influence = Math.max(0, 1 - distance / settings.repulsionRadius) * pointer.strength;

  if (distance > 0 && influence > 0) {
    targetX += (dx / distance) * influence * settings.repulsionDistance;
    targetY += (dy / distance) * influence * settings.repulsionDistance;
  }

  const easing = 1 - Math.exp(-13 * delta);
  word.x += (targetX - word.x) * easing;
  word.y += (targetY - word.y) * easing;

  const shimmer = 0.84 + (Math.sin(animationTime * 1.65 - word.seed) + 1) * 0.08;
  ctx.globalAlpha = visibility * shimmer;
  ctx.font = `${word.isOutline ? 650 : 560} ${word.renderSize}px "Segoe UI", "Helvetica Neue", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = word.color;
  ctx.shadowColor = word.color;
  ctx.shadowBlur = word.isOutline ? 4 : 2;
  ctx.fillText(word.text, word.x, word.y);
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}

function drawTracer() {
  const index = Math.min(outlineWords.length - 1, Math.floor(outlineProgress));
  const head = outlineWords[index];
  if (!head || phase !== "outline") return;

  const glow = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 12);
  glow.addColorStop(0, "rgba(255, 247, 248, 0.98)");
  glow.addColorStop(0.28, "rgba(255, 153, 177, 0.78)");
  glow.addColorStop(1, "rgba(255, 130, 156, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(head.x, head.y, 12, 0, Math.PI * 2);
  ctx.fill();
}

function advancePhase(delta) {
  if (phase === "outline") {
    outlineProgress = Math.min(outlineWords.length, outlineProgress + settings.outlineWordsPerSecond * delta);
    if (outlineProgress >= outlineWords.length) phase = "filling";
  } else if (phase === "filling") {
    fillProgress = Math.min(fillWords.length, fillProgress + settings.fillWordsPerSecond * delta);
    if (fillProgress >= fillWords.length) {
      phase = "alive";
      addRipple(centerX, centerY, "#ff9eb2", Math.min(width, height) * 0.32);
    }
  }
}

function animate(timestamp) {
  const delta = previousFrameTime ? Math.min((timestamp - previousFrameTime) / 1000, 0.05) : 0;
  previousFrameTime = timestamp;
  animationTime += delta;
  pointer.strength += ((pointer.active ? 1 : 0) - pointer.strength) * Math.min(1, delta * 7);

  advancePhase(delta);
  ctx.clearRect(0, 0, width, height);
  drawParticles(delta);
  drawRipples(delta);
  drawSparks(delta);

  const breathing = phase === "alive" && !reducedMotion ? Math.sin(animationTime * 0.72) * 0.006 : 0;
  const beatTime = animationTime % 2.8;
  const firstBeat = Math.exp(-Math.pow((beatTime - 0.18) / 0.12, 2));
  const secondBeat = Math.exp(-Math.pow((beatTime - 0.48) / 0.1, 2)) * 0.52;
  const heartbeat = phase === "alive" && !reducedMotion ? firstBeat + secondBeat : 0;
  const beatScale = 1 + breathing + heartbeat * 0.027;
  const swayX = phase === "alive" && !reducedMotion ? Math.sin(animationTime * 0.48) * 3.5 : 0;
  const swayY = phase === "alive" && !reducedMotion ? Math.cos(animationTime * 0.62) * 2 : 0;

  const visibleOutline = Math.ceil(outlineProgress);
  for (let i = 0; i < visibleOutline; i++) {
    drawWord(outlineWords[i], i, outlineProgress, beatScale, swayX, swayY, delta);
  }
  drawTracer();

  const visibleFill = Math.ceil(fillProgress);
  for (let i = 0; i < visibleFill; i++) {
    drawWord(fillWords[i], i, fillProgress, beatScale, swayX, swayY, delta);
  }

  window.requestAnimationFrame(animate);
}

canvas.addEventListener("pointermove", (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.active = true;
});

canvas.addEventListener("pointerleave", () => {
  pointer.active = false;
});

canvas.addEventListener("pointerdown", (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.active = true;
  addRipple(event.clientX, event.clientY, "#f3c88a", 190);
  addSparkBurst(event.clientX, event.clientY);
});

replayButton.addEventListener("click", () => {
  resetAnimation();
  previousFrameTime = 0;
});

window.addEventListener("resize", () => {
  window.cancelAnimationFrame(resizeId);
  resizeId = window.requestAnimationFrame(resizeCanvas);
});

resizeCanvas();
window.requestAnimationFrame(animate);
