const canvas = document.getElementById('heartCanvas');
const ctx = canvas.getContext('2d');
const replayBtn = document.getElementById('replayBtn');

let width, height;
let particles = [];
let sparkles = [];
let floatingHearts = [];
let animationId;
let currentIndex = 0;
let pulseTime = 0;

const mouse = { x: -1000, y: -1000 };
const colors = ['#ff4d6d', '#ff758f', '#ff8fa3', '#ffb3c1', '#c9184a'];
const word = 'I love you';

function createAmbientElements() {
  sparkles = [];
  floatingHearts = [];

  // 1. نجيمات / نقط مضيئة واضحة فالبلايص الخاويين
  const sparkleCount = 90;
  for (let i = 0; i < sparkleCount; i++) {
    sparkles.push({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 1.2 + Math.random() * 2.2,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      twinkleSpeed: 0.03 + Math.random() * 0.05,
      phase: Math.random() * Math.PI * 2,
      color: colors[Math.floor(Math.random() * colors.length)]
    });
  }

  // 2. قلوب صغار طالعين بشوية (بعضهم عامر وبعضهم غير إطار رفيع)
  const heartCount = 24;
  for (let i = 0; i < heartCount; i++) {
    floatingHearts.push({
      x: Math.random() * width,
      y: Math.random() * height,
      size: 0.45 + Math.random() * 0.55,
      speedY: 0.45 + Math.random() * 0.7,
      swayAmp: 15 + Math.random() * 20,
      swaySpeed: 0.015 + Math.random() * 0.02,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.35,
      filled: Math.random() > 0.5,
      color: colors[Math.floor(Math.random() * colors.length)]
    });
  }
}

function drawMiniHeartShape(x, y, scale, color, alpha, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  ctx.beginPath();
  for (let t = 0; t <= Math.PI * 2; t += 0.12) {
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    if (t === 0) ctx.moveTo(hx, hy);
    else ctx.lineTo(hx, hy);
  }
  ctx.closePath();

  ctx.shadowColor = color;
  ctx.shadowBlur = 10;

  if (filled) {
    ctx.fillStyle = color;
    ctx.fill();
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  ctx.restore();
}

function drawAmbientElements() {
  // رسم النجيمات
  sparkles.forEach((sp) => {
    sp.x += sp.vx;
    sp.y += sp.vy;
    sp.phase += sp.twinkleSpeed;

    if (sp.x < 0) sp.x = width;
    if (sp.x > width) sp.x = 0;
    if (sp.y < 0) sp.y = height;
    if (sp.y > height) sp.y = 0;

    const alpha = 0.35 + ((Math.sin(sp.phase) + 1) / 2) * 0.65;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = sp.color;
    ctx.shadowColor = '#ffb3c1';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // رسم القلوب الصغيرة الطالعة
  floatingHearts.forEach((fh) => {
    fh.y -= fh.speedY;
    fh.phase += fh.swaySpeed;
    const currentX = fh.x + Math.sin(fh.phase) * fh.swayAmp;

    if (fh.y < -30) {
      fh.y = height + 30;
      fh.x = Math.random() * width;
    }

    drawMiniHeartShape(currentX, fh.y, fh.size, fh.color, fh.alpha, fh.filled);
  });
}

function init() {
  width = canvas.width = window.innerWidth;
  height = canvas.height = window.innerHeight;
  particles = [];
  currentIndex = 0;
  pulseTime = 0;

  createAmbientElements();

  const offCanvas = document.createElement('canvas');
  const offCtx = offCanvas.getContext('2d');
  offCanvas.width = width;
  offCanvas.height = height;

  const scale = Math.min(width, height) / 38;
  const centerX = width / 2;
  const centerY = height / 2 - scale * 1.5;

  offCtx.beginPath();
  for (let t = 0; t <= Math.PI * 2; t += 0.01) {
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    const px = centerX + x * scale;
    const py = centerY + y * scale;
    if (t === 0) offCtx.moveTo(px, py);
    else offCtx.lineTo(px, py);
  }
  offCtx.closePath();
  offCtx.fillStyle = '#ffffff';
  offCtx.fill();

  const imageData = offCtx.getImageData(0, 0, width, height).data;
  const stepX = 52;
  const stepY = 18;

  for (let y = 0; y < height; y += stepY) {
    const rowOffset = ((y / stepY) % 2) * (stepX / 2);

    for (let x = 0; x < width; x += stepX) {
      const checkX = Math.floor(x + rowOffset);
      if (checkX >= width) continue;

      const pixelIndex = (y * width + checkX) * 4;
      if (imageData[pixelIndex + 3] > 128) {
        particles.push({
          baseX: checkX,
          baseY: y,
          x: checkX,
          y: y,
          color: colors[Math.floor(Math.random() * colors.length)],
          alpha: 0,
          visible: false
        });
      }
    }
  }
}

function animate() {
  // مسح صافي للخلفية باش النجيمات والقلوب يبانو بوضوح
  ctx.fillStyle = '#0d060a';
  ctx.fillRect(0, 0, width, height);

  // 1. العناصر الصغيرة فالبلايص الخاويين
  drawAmbientElements();

  // 2. القلب الكبير ديال "I love you"
  const speed = 3;
  for (let i = 0; i < speed; i++) {
    if (currentIndex < particles.length) {
      particles[currentIndex].visible = true;
      currentIndex++;
    }
  }

  let beatScale = 1;
  if (currentIndex >= particles.length) {
    pulseTime += 0.05;
    beatScale = 1 + Math.sin(pulseTime) * 0.025;
  }

  const centerX = width / 2;
  const centerY = height / 2;

  ctx.font = '600 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  particles.forEach((p) => {
    if (!p.visible) return;

    if (p.alpha < 1) p.alpha += 0.05;

    let targetX = centerX + (p.baseX - centerX) * beatScale;
    let targetY = centerY + (p.baseY - centerY) * beatScale;

    const dx = mouse.x - targetX;
    const dy = mouse.y - targetY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const maxDist = 90;

    if (distance < maxDist) {
      const force = (maxDist - distance) / maxDist;
      targetX -= (dx / distance) * force * 18;
      targetY -= (dy / distance) * force * 18;
    }

    p.x += (targetX - p.x) * 0.15;
    p.y += (targetY - p.y) * 0.15;

    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 8;
    ctx.fillText(word, p.x, p.y);
    ctx.restore();
  });

  animationId = requestAnimationFrame(animate);
}

window.addEventListener('resize', () => {
  cancelAnimationFrame(animationId);
  init();
  animate();
});

window.addEventListener('mousemove', (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
});

window.addEventListener('mouseout', () => {
  mouse.x = -1000;
  mouse.y = -1000;
});

replayBtn.addEventListener('click', () => {
  cancelAnimationFrame(animationId);
  init();
  animate();
});

init();
animate();