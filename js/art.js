// איורים מצוירים (SVG) – שמלה, עוגיות עם פרצופים, טבעות ועוד

// 30 נקודות לנצנצים על חצאית השמלה
const SPARKLE_POINTS = [
  [100, 120], [86, 140], [114, 140], [100, 158], [76, 165], [124, 165], [92, 178], [108, 178], [66, 190], [134, 190],
  [84, 196], [116, 196], [100, 200], [58, 212], [142, 212], [76, 214], [124, 214], [92, 220], [108, 222], [50, 232],
  [150, 232], [68, 234], [132, 234], [86, 238], [114, 238], [100, 242], [60, 248], [140, 248], [80, 250], [120, 250]
];

function star(x, y, r, i) {
  const d = `M${x},${y - r} Q${x},${y} ${x + r},${y} Q${x},${y} ${x},${y + r} Q${x},${y} ${x - r},${y} Q${x},${y} ${x},${y - r}Z`;
  return `<path class="sparkle" style="animation-delay:${(i * 0.37) % 2.4}s" d="${d}" fill="url(#gold)"/>`;
}

export function dressSVG(streak, { veil = false, color = '#e8a5ad' } = {}) {
  const n = Math.min(streak, SPARKLE_POINTS.length);
  const sparkles = SPARKLE_POINTS.slice(0, n).map(([x, y], i) => star(x, y, 5 + (i % 3), i)).join('');
  return `<svg viewBox="0 0 200 270" class="dress-svg" aria-label="שמלת כלה עם ${n} נצנצים">
  <defs>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7e3a1"/><stop offset=".5" stop-color="#d4a640"/><stop offset="1" stop-color="#f3d57c"/></linearGradient>
    <linearGradient id="silk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f6ece3"/><stop offset=".5" stop-color="#fffaf4"/><stop offset="1" stop-color="#efe0d4"/></linearGradient>
    <linearGradient id="tulle" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fbe9ea" stop-opacity=".35"/></linearGradient>
  </defs>
  <!-- קולב -->
  <path d="M100 6 q8 0 8 8 q0 6 -8 9 v6" stroke="#b89a6a" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M60 46 L100 29 L140 46" stroke="#b89a6a" stroke-width="3.5" fill="none" stroke-linecap="round"/>
  ${veil ? `<path class="veil" d="M100 30 C40 50 20 170 30 262 L170 262 C180 170 160 50 100 30Z" fill="url(#tulle)" stroke="#f1d6d8" stroke-width="1"/>` : ''}
  <!-- כתפיות וגוף -->
  <path d="M78 44 C80 60 82 70 80 92 L120 92 C118 70 120 60 122 44 C112 54 88 54 78 44Z" fill="url(#silk)" stroke="#e5cfc0" stroke-width="1.5"/>
  <path d="M82 58 Q100 70 118 58" stroke="#e9c9c4" stroke-width="1.5" fill="none"/>
  <!-- חגורה -->
  <rect x="78" y="90" width="44" height="9" rx="4" fill="url(#gold)"/>
  <path d="M100 94.5 l-11 -6 v12z M100 94.5 l11 -6 v12z" fill="${color}" stroke="#fff" stroke-width="1"/><circle cx="100" cy="94.5" r="4.5" fill="${color}" stroke="#fff" stroke-width="1.5"/>
  <!-- חצאית -->
  <path d="M79 99 C66 140 40 200 22 262 Q100 276 178 262 C160 200 134 140 121 99Z" fill="url(#silk)" stroke="#e5cfc0" stroke-width="1.5"/>
  <path d="M90 100 C84 150 70 210 62 266 M110 100 C116 150 130 210 138 266 M100 100 V270" stroke="#efdccf" stroke-width="1.5" fill="none"/>
  <path d="M22 262 q13 -8 26 0 q13 -8 26 0 q13 -8 26 0 q13 -8 26 0 q13 -8 26 0 q13 -8 26 0" stroke="#e9c9c4" stroke-width="2" fill="none"/>
  ${sparkles}
</svg>`;
}

const COOKIE_CHIPS = `<circle cx="-18" cy="-24" r="4.5" fill="#6b3f22"/><circle cx="22" cy="-18" r="4" fill="#6b3f22"/><circle cx="-28" cy="10" r="3.5" fill="#6b3f22"/><circle cx="26" cy="20" r="4.5" fill="#6b3f22"/><circle cx="2" cy="32" r="3.5" fill="#6b3f22"/>`;

export function sadSweetSVG(kind = 'cookie') {
  const face = `
    <path d="M-21 -3 l10 -5 M21 -3 l-10 -5" stroke="#4a2b18" stroke-width="3" stroke-linecap="round"/>
    <circle cx="-13" cy="4" r="3.5" fill="#4a2b18"/><circle cx="13" cy="4" r="3.5" fill="#4a2b18"/>
    <path d="M-10 22 q10 -9 20 0" stroke="#4a2b18" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path class="tear" d="M-15 10 q-3 6 0 8 q3 -2 0 -8z" fill="#8ec5ec"/>`;
  let body;
  if (kind === 'donut') {
    body = `<circle r="46" fill="#e8b67c"/><path d="M-44 -8 C-40 -40 40 -46 44 -6 C40 10 30 4 20 12 C8 6 -8 14 -20 6 C-30 12 -40 4 -44 -8Z" fill="#f2a7c3"/>
      <circle r="12" cy="-26" fill="#fdf6ee" opacity="0"/>
      ${[[-26, -22, '#fff'], [-6, -34, '#7fc8f8'], [18, -28, '#ffe066'], [30, -12, '#fff'], [-34, -6, '#9be29b']].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="9" height="3" rx="1.5" fill="${c}" transform="rotate(${x} ${x} ${y})"/>`).join('')}`;
  } else if (kind === 'candy') {
    body = `<path d="M-46 -14 L-66 -30 L-62 0 L-66 30 L-46 14Z M46 -14 L66 -30 L62 0 L66 30 L46 14Z" fill="#f6b8c9"/>
      <circle r="44" fill="#f48fb1"/><path d="M-30 -32 q30 20 6 64 M4 -44 q30 30 2 88" stroke="#fff" stroke-width="7" fill="none" opacity=".55"/>`;
  } else {
    body = `<circle r="46" fill="#dca66b"/><circle r="46" fill="none" stroke="#c48b4f" stroke-width="3"/>${COOKIE_CHIPS}`;
  }
  return `<svg viewBox="-70 -55 140 110" class="sweet-svg" aria-hidden="true"><g>${body}${face}</g></svg>`;
}

export function winkCookieSVG() {
  return `<svg viewBox="-70 -60 140 120" class="sweet-svg wink-cookie" aria-hidden="true">
    <g class="cookie-bounce">
    <circle r="46" fill="#dca66b"/><circle r="46" fill="none" stroke="#c48b4f" stroke-width="3"/>${COOKIE_CHIPS}
    <path d="M-20 2 q7 -7 14 0" stroke="#4a2b18" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <circle cx="13" cy="0" r="4.5" fill="#4a2b18"/><circle cx="14.5" cy="-1.5" r="1.5" fill="#fff"/>
    <path d="M-14 16 q14 16 28 0" stroke="#4a2b18" stroke-width="3.5" fill="#8a3d2a" stroke-linecap="round"/>
    <circle cx="-26" cy="14" r="6" fill="#f0a08a" opacity=".6"/><circle cx="28" cy="12" r="6" fill="#f0a08a" opacity=".6"/>
    <path d="M46 -10 l16 -20 M58 -34 l6 -6 m-4 10 l8 -2" stroke="#4a2b18" stroke-width="3" stroke-linecap="round"/>
    <path d="M-56 -40 l4 -8 l4 8 l8 4 l-8 4 l-4 8 l-4 -8 l-8 -4z" fill="#f3d57c"/>
    </g></svg>`;
}

export const RINGS_SVG = `<svg viewBox="0 0 120 80" class="rings-svg" aria-hidden="true">
  <defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe9b0"/><stop offset=".5" stop-color="#c99a35"/><stop offset="1" stop-color="#f0d27a"/></linearGradient></defs>
  <circle cx="46" cy="48" r="24" fill="none" stroke="url(#rg)" stroke-width="7"/>
  <circle cx="74" cy="48" r="24" fill="none" stroke="url(#rg)" stroke-width="7"/>
  <path d="M38 22 l8 -12 l8 12 l-8 6z" fill="#dff3ff" stroke="#9fd0ea" stroke-width="1.5"/>
</svg>`;

export const CAKE_SVG = `<svg viewBox="0 0 100 110" class="cake-svg" aria-hidden="true">
  <rect x="14" y="72" width="72" height="30" rx="5" fill="#fff8f0" stroke="#e9cdbd" stroke-width="2"/>
  <rect x="24" y="46" width="52" height="28" rx="5" fill="#fff8f0" stroke="#e9cdbd" stroke-width="2"/>
  <rect x="34" y="24" width="32" height="24" rx="5" fill="#fff8f0" stroke="#e9cdbd" stroke-width="2"/>
  <path d="M14 80 q6 6 12 0 q6 6 12 0 q6 6 12 0 q6 6 12 0 q6 6 12 0 q6 6 12 0 M24 54 q6.5 6 13 0 q6.5 6 13 0 q6.5 6 13 0 q6.5 6 13 0 M34 32 q8 6 16 0 q8 6 16 0" stroke="#e8a5ad" stroke-width="2" fill="none"/>
  <circle cx="44" cy="16" r="7" fill="none" stroke="#d4a640" stroke-width="3"/><circle cx="56" cy="16" r="7" fill="none" stroke="#d4a640" stroke-width="3"/>
  <circle cx="20" cy="70" r="5" fill="#e8a5ad"/><circle cx="80" cy="70" r="5" fill="#e8a5ad"/><circle cx="50" cy="44" r="4" fill="#e8a5ad"/>
</svg>`;

export const SNEAKER_SVG = `<svg viewBox="0 0 120 60" class="sneaker-svg" aria-hidden="true">
  <path d="M8 44 C8 30 14 18 26 16 C36 26 52 28 62 24 L86 34 C102 36 112 40 112 48 L112 50 L8 50Z" fill="#fff" stroke="#c98f99" stroke-width="2.5"/>
  <path d="M8 50 h104 v4 q0 4 -4 4 h-96 q-4 0 -4 -4z" fill="#e8a5ad"/>
  <path d="M34 24 l6 8 M44 26 l6 8 M54 26 l6 8" stroke="#d4a640" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M70 36 q14 0 22 6" stroke="#e8a5ad" stroke-width="3" fill="none" stroke-linecap="round"/>
</svg>`;

export const FLOWER = (c = '#e8a5ad', s = 36) => `<svg viewBox="-20 -20 40 40" width="${s}" height="${s}" aria-hidden="true">${[0, 72, 144, 216, 288].map(a => `<ellipse rx="7" ry="11" cy="-9" fill="${c}" transform="rotate(${a})" opacity=".9"/>`).join('')}<circle r="5" fill="#f3d57c"/></svg>`;

export function iconSVG() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="110" fill="#f4e6df"/><circle cx="256" cy="256" r="200" fill="#e8b4b8"/>
  <g transform="translate(256 280) scale(3.2)"><circle cx="-14" r="24" fill="none" stroke="#c99a35" stroke-width="7"/><circle cx="14" r="24" fill="none" stroke="#e9c46a" stroke-width="7"/><path d="M-22 -26 l8 -12 l8 12 l-8 6z" fill="#fff"/></g></svg>`;
}
