// אנימציות חגיגה מגוונות – כל פעם משהו אחר
const $ = s => document.querySelector(s);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const rand = (a, b) => a + Math.random() * (b - a);
const pickOne = arr => arr[Math.floor(Math.random() * arr.length)];

// ---------- קנבס ----------
function canvas() {
  const cv = $('#confetti');
  const ctx = cv.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}
let running = 0;
function animate(parts, step, frames = 180) {
  const ctx = canvas();
  const id = ++running;
  let f = 0;
  (function tick() {
    if (id !== running) return;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) step(ctx, p, f);
    if (++f < frames) requestAnimationFrame(tick);
    else ctx.clearRect(0, 0, innerWidth, innerHeight);
  })();
}
const COLORS = ['#c98a92', '#e8b4b8', '#c39a3e', '#f1dc9c', '#ffffff', '#a65d6a', '#f6c9d0', '#ffd36e'];

export function confetti(count = 140, withRings = false) {
  if (reduced()) return;
  const emojis = withRings ? ['💍', '💖', '✨', '🤍'] : ['✨', '💖'];
  const parts = Array.from({ length: count }, (_, i) => ({
    x: innerWidth / 2 + rand(-40, 40), y: innerHeight * .45,
    vx: rand(-7, 7), vy: rand(-20, -5), r: rand(0, 3), vr: rand(-.15, .15),
    w: rand(6, 12), h: rand(8, 18), c: COLORS[i % COLORS.length], e: i % 9 === 0 ? emojis[i % emojis.length] : null
  }));
  animate(parts, (ctx, p) => {
    p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
    if (p.e) { ctx.font = '20px serif'; ctx.fillText(p.e, -10, 8); }
    else { ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2))); }
    ctx.restore();
  });
}

function fireworks() {
  const parts = [];
  for (let k = 0; k < 5; k++) {
    const cx = rand(innerWidth * .15, innerWidth * .85), cy = rand(innerHeight * .15, innerHeight * .45);
    const c = pickOne(COLORS.slice(0, 7)), delay = k * 18;
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2, sp = rand(2, 6);
      parts.push({ cx, cy, x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c, delay, life: 0 });
    }
  }
  animate(parts, (ctx, p, f) => {
    if (f < p.delay) return;
    p.life++; p.vy += .06; p.vx *= .98; p.vy *= .98; p.x += p.vx; p.y += p.vy;
    ctx.globalAlpha = Math.max(0, 1 - p.life / 80);
    ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }, 200);
}

function emojiRain(set) {
  const parts = Array.from({ length: 40 }, () => ({ x: rand(0, innerWidth), y: rand(-innerHeight, -20), vy: rand(3, 7), s: rand(18, 34), e: pickOne(set), r: rand(-.5, .5) }));
  animate(parts, (ctx, p) => {
    p.y += p.vy; p.r += .02;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.font = `${p.s}px serif`; ctx.fillText(p.e, 0, 0); ctx.restore();
  }, 220);
}

function floatUp(set) {
  const parts = Array.from({ length: 34 }, () => ({ x: rand(0, innerWidth), y: innerHeight + rand(0, 300), vy: rand(-3, -6), s: rand(20, 38), e: pickOne(set), ph: rand(0, 6) }));
  animate(parts, (ctx, p, f) => {
    p.y += p.vy; const x = p.x + Math.sin(f / 15 + p.ph) * 18;
    ctx.font = `${p.s}px serif`; ctx.fillText(p.e, x, p.y);
  }, 230);
}

function sideCannons() {
  const parts = [];
  for (const side of [0, 1]) for (let i = 0; i < 70; i++) {
    parts.push({ x: side ? innerWidth : 0, y: innerHeight * .8, vx: (side ? -1 : 1) * rand(5, 13), vy: rand(-19, -9), r: rand(0, 3), c: pickOne(COLORS), w: rand(6, 11), h: rand(8, 16) });
  }
  animate(parts, (ctx, p) => {
    p.vy += .4; p.x += p.vx; p.y += p.vy; p.vx *= .985; p.r += .2;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
  }, 190);
}

function bombBlast() {
  // 💣 → 💥 ואז נצנצים לכל הכיוונים
  const parts = Array.from({ length: 70 }, () => {
    const a = rand(0, 7), sp = rand(4, 14);
    return { x: innerWidth / 2, y: innerHeight * .42, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, e: pickOne(['✨', '💖', '⭐', '💥', '🎉']), s: rand(16, 30) };
  });
  animate(parts, (ctx, p, f) => {
    if (f < 10) return;
    p.vy += .25; p.x += p.vx; p.y += p.vy; p.vx *= .97;
    ctx.font = `${p.s}px serif`; ctx.fillText(p.e, p.x, p.y);
  }, 170);
}

// ---------- אפקטים לפי סוג ----------
const SUCCESS_FX = [
  () => confetti(150),
  () => fireworks(),
  () => emojiRain(['💍', '👰', '💃', '✨', '💖', '🥂']),
  () => floatUp(['💖', '💗', '💕', '✨', '🎈']),
  () => sideCannons(),
  () => bombBlast()
];
export function celebrate(big = false) {
  if (reduced()) return;
  pickOne(SUCCESS_FX)();
  if (big) setTimeout(() => confetti(120, true), 900);
}
export function cheerFx(kind) {
  if (reduced()) return;
  if (kind === 'boo') emojiRain(['🙈', '👎', '😜', '🍅']);
  else if (kind === 'fire') bombBlast();
  else if (kind === 'dance') floatUp(['💃', '🪩', '🎶', '✨']);
  else sideCannons();
}
export function softFx() {
  if (reduced()) return;
  floatUp(['🤗', '💪', '🌈', '💗']);
}

// ---------- "הבמה": דמות מונפשת במרכז החלון ----------
export const SUCCESS_STAGE = [
  { html: '<div class="stage-emoji spin-pop">💣</div><div class="stage-emoji boom">💥</div>', cls: 'bomb' },
  { html: '<div class="stage-emoji dance">💃</div>', cls: '' },
  { html: '<div class="stage-emoji bounce">🏆</div>', cls: '' },
  { html: '<div class="stage-emoji crown">👑</div>', cls: '' },
  { html: '<div class="stage-emoji run">👟</div>', cls: '' },
  { html: '<div class="stage-emoji swing">👰</div>', cls: '' },
  { html: '<div class="stage-emoji rings">💍</div>', cls: '' },
  { html: '<div class="stage-emoji flex">💪</div>', cls: '' },
  { html: '<div class="stage-emoji zoom">🔥</div>', cls: '' },
  { html: '<div class="stage-emoji spin-pop">🌟</div>', cls: '' },
  { html: '<div class="stage-emoji bounce">🥂</div>', cls: '' },
  { html: 'DRESS', cls: '' }
];
export const FAIL_STAGE = [
  { html: 'WINK' },
  { html: '<div class="stage-emoji wiggle">🤗</div>' },
  { html: '<div class="stage-emoji bounce">🙃</div>' },
  { html: '<div class="stage-emoji run">👟</div>' },
  { html: '<div class="stage-emoji wiggle">🍩</div>' },
  { html: '<div class="stage-emoji swing">🫶</div>' }
];
export { pickOne };
