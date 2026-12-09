const canvas = document.getElementById('heartCanvas');
const ctx = canvas.getContext('2d');
const replayBtn = document.getElementById('replayBtn');

let width, height;
let outlineWords = [];
let fillWords = [];
let shockwaves = [];
let ambientDust = [];
let animationId;

let phase = 'outline'; // 'outline' -> 'filling' -> 'alive'
let outlineIndex = 0;
let fillIndex = 0;
let animTime = 0;
let lastBeatCycle = 0;

const mouse = { x: -1000, y: -1000 };

// باليت ألوان غنية بلمعة وردية وذهبية خفيفة
const colors = ['#ff4d6d', '#ff758f', '#ff9ebb', '#ffd166', '#ff5c8a', '#f4a261'];

// "كانبغيك" بلغات متعددة من العالم
const lovePhrases = [
  'I love you',
  'Je t’aime',
  'Te quiero',
  'Ti amo',
  'Ich liebe dich',
  'Kanbghik',
  'أحبك',
  '사랑해',
  '愛してる',
  'Eu te amo',
  'Ik hou van jou',
  'Я тебя люблю',
  'Seni seviyorum',
  'Main tumse pyar karta hoon',
  'S’agapo',
  'Kocham cię',
  'Miluji tě',
  'Aloha au ia ʻoe',
  'Naku penda',
  'Mahal kita'
];

function getHeartPoint(t, scale, centerX, centerY) {
  const x = 16 * Math.pow(Math.sin(t), 3);
  const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
  return {
    x: centerX + x * scale,
    y: centerY + y * scale
  };
}

function createDust() {
  ambientDust = [];
  const count = 65;
  for (let i = 0; i < count; i++) {
    ambientDust.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.7 + Math.random() * 1.6,
      vx: (Math.random() - 0.5) * 0.2,
      vy: -0.15 - Math.random() * 0.35,
      phase: Math.random() * Math.PI * 2,
      color: colors[Math.floor(Math.random() * colors.length)]
    });
  }
}

function spawnShockwave(x, y, maxRadius = 240, color = '#ff758f') {
  shockwaves.push({
    x,
    y,
    radius: 15,
    maxRadius,
    alpha: 0.65,
    color
  });
}

function init() {
  width = canvas.width = window.innerWidth;
  height = canvas.height = window.innerHeight;

  outlineWords = [];
  fillWords = [];
  shockwaves = [];
  phase = 'outline';
  outlineIndex = 0;
  fillIndex = 0;
  animTime = 0;
  lastBeatCycle = 0;

  createDust();

  const scale = Math.min(width, height) / 35;
  const centerX = width / 2;
  const centerY = height / 2 - scale * 1.4;

  // 1. محيط القلب من برا (Outline) بمسافات مضبوطة
  let lastPoint = null;
  const minOutlineGap = 48;
  let counter = 0;

  for (let t = 0; t <= Math.PI * 2 + 0.02; t += 0.01) {
    const pt = getHeartPoint(t, scale, centerX, centerY);
    if (!lastPoint) {
      outlineWords.push({
        baseX: pt.x,
        baseY: pt.y,
        x: pt.x,
        y: pt.y,
        text: lovePhrases[counter % lovePhrases.length],
        color: colors[counter % colors.length],
        alpha: 0,
        bornTime: 0
      });
      counter++;
      lastPoint = pt;
    } else {
      const dist = Math.hypot(pt.x - lastPoint.x, pt.y - lastPoint.y);
      if (dist >= minOutlineGap) {
        outlineWords.push({
          baseX: pt.x,
          baseY: pt.y,
          x: pt.x,
          y: pt.y,
          text: lovePhrases[counter % lovePhrases.length],
          color: colors[counter % colors.length],
          alpha: 0,
          bornTime: 0
        });
        counter++;
        lastPoint = pt;
      }
    }
  }

  // 2. رسم القلب فـ Canvas مخفي لتعمير الداخل من بعد
  const offCanvas = document.createElement('canvas');
  const offCtx = offCanvas.getContext('2d');
  offCanvas.width = width;
  offCanvas.height = height;

  offCtx.beginPath();
  for (let t = 0; t <= Math.PI * 2 + 0.01; t += 0.01) {
    const pt = getHeartPoint(t, scale, centerX, centerY);
    if (t === 0) offCtx.moveTo(pt.x, pt.y);
    else offCtx.lineTo(pt.x, pt.y);
  }
  offCtx.closePath();
  offCtx.fillStyle = '#ffffff';
  offCtx.fill();

  const imageData = offCtx.getImageData(0, 0, width, height).data;
  const stepX = 58;
  const stepY = 21;

  for (let y = 0; y < height; y += stepY) {
    const rowOffset = ((y / stepY) % 2) * (stepX / 2);

    for (let x = 0; x < width; x += stepX) {
      const checkX = Math.floor(x + rowOffset);
      if (checkX >= width) continue;

      const idxC = (y * width + checkX) * 4;
      const idxL = (y * width + Math.max(0, checkX - 20)) * 4;
      const idxR = (y * width + Math.min(width - 1, checkX + 20)) * 4;
      const idxT = (Math.max(0, y - 9) * width + checkX) * 4;
      const idxB = (Math.min(height - 1, y + 9) * width + checkX) * 4;

      const insideWell =
        imageData[idxC + 3] > 128 &&
        imageData[idxL + 3] > 128 &&
        imageData[idxR + 3] > 128 &&
        imageData[idxT + 3] > 128 &&
        imageData[idxB + 3] > 128;

      if (insideWell) {
        const phrase = lovePhrases[Math.floor(Math.random() * lovePhrases.length)];
        fillWords.push({
          baseX: checkX,
          baseY: y,
          x: checkX,
          y: y,
          text: phrase,
          color: colors[Math.floor(Math.random() * colors.length)],
          alpha: 0,
          waveSeed: (checkX * 0.012 + y * 0.015)
        });
      }
    }
  }
}

function drawDust() {
  ambientDust.forEach((d) => {
    d.x += d.vx;
    d.y += d.vy;
    d.phase += 0.03;

    if (d.y < -10) {
      d.y = height + 10;
      d.x = Math.random() * width;
    }
    if (d.x < 0) d.x = width;
    if (d.x > width) d.x = 0;

    const alpha = 0.15 + ((Math.sin(d.phase) + 1) / 2) * 0.45;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = d.color;
    ctx.shadowColor = d.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

function drawShockwaves() {
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i];
    sw.radius += 2.2;
    sw.alpha -= 0.012;

    if (sw.alpha <= 0 || sw.radius >= sw.maxRadius) {
      shockwaves.splice(i, 1);
      continue;
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0, sw.alpha);
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 2;
    ctx.shadowColor = sw.color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawWord(item, beatScale, swayX, swayY, centerX, centerY, isOutline) {
  if (item.alpha < 1) {
    item.alpha = Math.min(1, item.alpha + 0.045);
  }

  // تموج خفيف داخل القلب ملي كيكون حي
  const shimmer =
    phase === 'alive'
      ? Math.sin(animTime * 2.4 - (item.waveSeed || item.baseX * 0.01)) * 2.2
      : 0;

  let targetX = centerX + (item.baseX - centerX) * beatScale + swayX + shimmer;
  let targetY = centerY + (item.baseY - centerY) * beatScale + swayY;

  // تفاعل مع الماوس (كيتباعدو الكلمات بلطف)
  const dx = mouse.x - targetX;
  const dy = mouse.y - targetY;
  const dist = Math.hypot(dx, dy);
  const maxDist = 95;

  if (dist < maxDist && dist > 0) {
    const force = (maxDist - dist) / maxDist;
    targetX -= (dx / dist) * force * 22;
    targetY -= (dy / dist) * force * 22;
  }

  item.x += (targetX - item.x) * 0.12;
  item.y += (targetY - item.y) * 0.12;

  ctx.save();
  ctx.globalAlpha = item.alpha;
  ctx.font = isOutline
    ? '700 12px "Segoe UI", sans-serif'
    : '600 10.5px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = item.color;
  ctx.shadowColor = item.color;
  ctx.shadowBlur = isOutline ? 14 : 8;
  ctx.fillText(item.text, item.x, item.y);
  ctx.restore();
}

function animate() {
  // مسح ناعم كيعطي أثر ضوئي خفيف
  ctx.fillStyle = 'rgba(13, 6, 10, 0.42)';
  ctx.fillRect(0, 0, width, height);

  animTime += 0.035;

  // غبار ضوئي وحلقات نبضية
  drawDust();
  drawShockwaves();

  // سرعة أبطأ وأنعم فالرسم والتعمير باش تحسي بالبناء خطوة بخطوة
  if (phase === 'outline') {
    if (outlineIndex < outlineWords.length) {
      outlineIndex += 0.22; // سرعة هادئة ومضبوطة لرسم المحيط
    } else {
      outlineIndex = outlineWords.length;
      phase = 'filling';
    }
  } else if (phase === 'filling') {
    if (fillIndex < fillWords.length) {
      fillIndex += 1.15; // تعمير تدريجي ومريح للعين
    } else {
      fillIndex = fillWords.length;
      phase = 'alive';
      spawnShockwave(width / 2, height / 2, 260, '#ff758f');
    }
  }

  const centerX = width / 2;
  const centerY = height / 2;

  let beatScale = 1;
  let swayX = 0;
  let swayY = 0;

  if (phase === 'alive') {
    // نبض متناغم + تمايل خفيف
    const beatWave = Math.sin(animTime * 2.1);
    beatScale = 1 + beatWave * 0.032;
    swayX = Math.sin(animTime * 0.9) * 8;
    swayY = Math.cos(animTime * 1.2) * 5;

    // حلقة نبضية خفيفة كتخرج مع كل نبضة قوية
    const currentCycle = Math.floor((animTime * 2.1) / (Math.PI * 2));
    if (currentCycle > lastBeatCycle && beatWave > 0.7) {
      lastBeatCycle = currentCycle;
      spawnShockwave(centerX + swayX, centerY + swayY, 220, '#ff4d6d');
    }
  }

  // رسم المحيط الخارجي (Outline)
  const visibleOutline = Math.floor(outlineIndex);
  for (let i = 0; i < visibleOutline; i++) {
    drawWord(outlineWords[i], beatScale, swayX, swayY, centerX, centerY, true);
  }

  // رسم نقطة ضوئية هادية فـ راس آخر كلمة كتترسم فالمحيط
  if (phase === 'outline' && visibleOutline > 0 && visibleOutline < outlineWords.length) {
    const head = outlineWords[visibleOutline - 1];
    ctx.save();
    ctx.beginPath();
    ctx.arc(head.x, head.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#fff0f3';
    ctx.shadowColor = '#ff758f';
    ctx.shadowBlur = 16;
    ctx.fill();
    ctx.restore();
  }

  // رسم التعمير الداخلي (Fill)
  const visibleFill = Math.floor(fillIndex);
  for (let i = 0; i < visibleFill; i++) {
    drawWord(fillWords[i], beatScale, swayX, swayY, centerX, centerY, false);
  }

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

// كليك فـ أي بلاصة كيطلق موجة ضوئية
canvas.addEventListener('click', (e) => {
  spawnShockwave(e.clientX, e.clientY, 190, '#ffd166');
});

replayBtn.addEventListener('click', () => {
  cancelAnimationFrame(animationId);
  init();
  animate();
});

init();
animate();