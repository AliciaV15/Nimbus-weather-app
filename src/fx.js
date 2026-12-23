// Animated weather background drawn on <canvas id="fx">
const canvas = document.getElementById("fx");
const ctx = canvas.getContext("2d");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let w = 0;
let h = 0;
let kind = "clear"; // clear | clouds | rain | storm | snow | fog
let night = false;
let drops = [];
let flakes = [];
let stars = [];
let clouds = [];
let flash = 0;
let nextFlash = 0;
let t = 0;
let running = false;

const rand = (min, max) => min + Math.random() * (max - min);
const CLOUD_COUNT = { clear: 3, clouds: 8, rain: 7, storm: 7, snow: 5, fog: 6 };
const CLOUD_ALPHA = {
  clear: 0.1,
  clouds: 0.2,
  rain: 0.14,
  storm: 0.2,
  snow: 0.14,
  fog: 0.16,
};

function cloudColor() {
  if (kind === "storm") return "120,95,165";
  if (kind === "fog") return "235,238,240";
  return night ? "150,165,195" : "255,255,255";
}

function build() {
  drops = [];
  flakes = [];
  stars = [];
  clouds = [];

  if (kind === "rain" || kind === "storm") {
    const count = Math.round((w * h) / (kind === "storm" ? 5500 : 9000));
    for (let i = 0; i < count; i++) {
      drops.push({
        x: rand(0, w + 120),
        y: rand(0, h),
        len: rand(10, 24),
        speed: rand(14, 24),
      });
    }
  }

  if (kind === "snow") {
    const count = Math.round((w * h) / 11000);
    for (let i = 0; i < count; i++) {
      flakes.push({
        x: rand(0, w),
        y: rand(0, h),
        r: rand(1, 3.2),
        speed: rand(0.5, 1.5),
        phase: rand(0, 6.28),
      });
    }
  }

  if (kind === "clear" && night) {
    const count = Math.round((w * h) / 6000);
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rand(0, w),
        y: rand(0, h * 0.8),
        r: rand(0.4, 1.4),
        phase: rand(0, 6.28),
      });
    }
  }

  for (let i = 0; i < CLOUD_COUNT[kind]; i++) {
    clouds.push({
      x: rand(-200, w),
      y: rand(h * 0.02, h * (kind === "fog" ? 0.95 : 0.65)),
      r: rand(90, 220),
      speed: rand(0.08, 0.3),
    });
  }
}

function puff(x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${color},${alpha})`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function glow(x, y, r, rgb, alpha) {
  puff(x, y, r, rgb, alpha);
}

function drawSunOrMoon() {
  if (kind !== "clear") return;
  const x = w * 0.82;
  const y = h * 0.18;
  const pulse = 1 + Math.sin(t / 90) * 0.04;

  if (night) {
    glow(x, y, 240 * pulse, "190,200,255", 0.2);
    ctx.fillStyle = "rgba(240,244,255,0.92)";
    ctx.beginPath();
    ctx.arc(x, y, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(180,190,215,0.5)";
    for (const [dx, dy, r] of [
      [-10, -6, 7],
      [9, 8, 5],
      [4, -14, 3.5],
    ]) {
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    glow(x, y, 480 * pulse, "255,214,120", 0.42);
    glow(x, y, 200 * pulse, "255,240,190", 0.7);
    ctx.fillStyle = "rgba(255,244,210,0.95)";
    ctx.beginPath();
    ctx.arc(x, y, 46, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawClouds() {
  const color = cloudColor();
  const alpha = CLOUD_ALPHA[kind] * (night ? 0.55 : 1);
  const puffs = [
    [-0.9, 0.15, 0.7],
    [-0.3, -0.2, 0.95],
    [0.4, -0.05, 0.85],
    [1, 0.2, 0.6],
  ];

  for (const c of clouds) {
    ctx.save();
    ctx.translate(c.x, c.y);
    if (kind === "fog") ctx.scale(3, 0.55);
    for (const [dx, dy, s] of puffs)
      puff(dx * c.r, dy * c.r, c.r * s, color, alpha);
    ctx.restore();

    c.x += c.speed;
    if (c.x - c.r * 3 > w) c.x = -c.r * 3;
  }
}

function drawStars() {
  for (const s of stars) {
    ctx.fillStyle = `rgba(255,255,255,${0.45 + 0.55 * Math.sin(t / 40 + s.phase)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRain() {
  ctx.strokeStyle = night ? "rgba(170,190,220,0.45)" : "rgba(200,220,240,0.5)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (const d of drops) {
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - d.len * 0.25, d.y + d.len);
    d.y += d.speed;
    d.x -= d.speed * 0.25;
    if (d.y > h) {
      d.y = -d.len;
      d.x = rand(0, w + 120);
    }
  }
  ctx.stroke();
}

function drawSnow() {
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  for (const f of flakes) {
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
    f.y += f.speed;
    f.x += Math.sin(t / 60 + f.phase) * 0.6;
    if (f.y > h + 5) {
      f.y = -5;
      f.x = rand(0, w);
    }
  }
}

function drawLightning() {
  if (kind !== "storm") return;
  if (t >= nextFlash) {
    flash = 1;
    // sometimes a quick double flash
    nextFlash = t + (Math.random() < 0.35 ? rand(8, 14) : rand(260, 620));
  }
  if (flash > 0.02) {
    ctx.fillStyle = `rgba(210,200,255,${flash * 0.28})`;
    ctx.fillRect(0, 0, w, h);
    flash *= 0.86;
  }
}

function draw() {
  ctx.clearRect(0, 0, w, h);
  drawSunOrMoon();
  drawClouds();
  drawStars();
  drawRain();
  drawSnow();
  drawLightning();
}

function loop() {
  if (!running) return;
  t++;
  draw();
  requestAnimationFrame(loop);
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  w = window.innerWidth;
  h = window.innerHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  build();
  if (reduceMotion.matches) draw();
}

export function setFx(newKind, isNight) {
  if (running && newKind === kind && isNight === night) return; // nothing changed
  kind = newKind;
  night = isNight;
  build();

  if (reduceMotion.matches) {
    draw(); // one static frame, no animation
    return;
  }
  if (!running) {
    running = true;
    requestAnimationFrame(loop);
  }
}

window.addEventListener("resize", resize);
resize();
