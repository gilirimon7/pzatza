// פצצה לחתונה – הלוגיקה הראשית
import { VAPID_KEY } from './config.js?v=mxye60uw';
import { createStore, isCloud } from './store.js?v=mxye60uw';
import * as D from './dates.js?v=mxye60uw';
import * as S from './stats.js?v=mxye60uw';
import * as J from './jokes.js?v=mxye60uw';
import * as A from './art.js?v=mxye60uw';
import * as C from './celebrate.js?v=mxye60uw';
const confetti = C.confetti;
const APP_VERSION = 'mxye60uw';

// ---------- מצב ----------
let store = null;
let state = null;
let tab = 'today';
let calMonth = null; // 'YYYY-MM'
let groupScope = 'all';
let pendingRender = false;
let engagedDismissed = false;
// מי אני: נשמר בטלפון, וגם בכתובת (?me=...) כדי שאייקון במסך הבית ייפתח ישר בשם שלי
const urlMe = new URLSearchParams(location.search).get('me');
let meId = urlMe || localStorage.getItem('pz-me');
if (urlMe) localStorage.setItem('pz-me', urlMe);

const $ = s => document.querySelector(s);
const view = $('#view');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const me = () => (state && meId ? state.members[meId] : null);

const COLORS = ['#d77a8f', '#b08cd6', '#5fa8a0', '#e3a03f', '#6c8fd6', '#8cbf6b', '#c9664a', '#c39a3e', '#e48ac0', '#4fb3c9'];
const EMOJIS = ['👰', '💃', '🌸', '🦋', '🌷', '👑', '✨', '🍓', '🐝', '🌙', '🦄', '💐', '🥂', '🎀', '🌺', '⭐'];
const SPECIAL_EMOJIS = ['🎉', '🎂', '💒', '🎈', '🕯️', '🍾', '🎁', '💐', '🥳', '✡️', '🪩', '👶'];
const KINDS = { wedding: 'חתונה', batmitzva: 'בת/בר מצווה', birthday: 'יום הולדת', holiday: 'חג', other: 'אחר' };

// ---------- הפעלה ----------
async function boot() {
  try {
    store = await createStore(s => { state = s; onState(); });
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="card center"><h2>אופס 🙈</h2><p>לא הצלחנו להתחבר לענן. בדקי את החיבור לאינטרנט ונסי שוב.</p><button class="btn" onclick="location.reload()">לנסות שוב</button></div>`;
  }
  setTimeout(() => {
    if (!state) view.innerHTML = `<div class="card center"><h2>טוען לאט… 🐢</h2><p class="muted">אם זה נמשך, בדקי את החיבור לאינטרנט או את הגדרות Firebase.</p><button class="btn" onclick="location.reload()">רענון</button></div>`;
  }, 12000);
}
window.addEventListener('store-error', e => toast('בעיה בשמירה בענן: ' + e.detail));

document.addEventListener('focusout', () => setTimeout(() => {
  if (pendingRender && !isEditing()) { pendingRender = false; render(); }
}, 50));
function isEditing() {
  const a = document.activeElement;
  return a && a.matches('input, textarea, select') && view.contains(a);
}

function onState() {
  if (meId && !state.members[meId]) {
    // המשתתפת עוד לא נטענה מהענן – או שנמחקה
    if (Object.keys(state.members).length) { /* נחכה עוד רגע */ }
  }
  applyTheme();
  checkEvents();
  if (isEditing()) { pendingRender = true; return; }
  render();
  maybeShowEngagedChoice();
}

// ---------- ניווט ----------
document.getElementById('tabs').addEventListener('click', e => {
  const b = e.target.closest('button[data-tab]');
  if (!b) return;
  tab = b.dataset.tab;
  window.scrollTo({ top: 0 });
  render();
});
$('#meChip').addEventListener('click', () => { tab = 'more'; render(); });

function render() {
  if (!state) return;
  const m = me();
  const loggedIn = Boolean(m && m.status !== 'removed');
  $('#topbar').hidden = !loggedIn;
  $('#tabs').hidden = !loggedIn;
  if (!loggedIn) { renderLogin(); return; }
  if (new URLSearchParams(location.search).get('me') !== meId) setUrlMe(meId);
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  $('#meChip').innerHTML = `<span class="avatar" style="--c:${m.color}">${esc(m.emoji)}</span>${esc(m.name)}`;
  $('#phaseLabel').textContent = phaseLabel();
  ({ today: renderToday, group: renderGroup, calendar: renderCalendar, specials: renderSpecials, more: renderMore })[tab]();
}

function phaseLabel() {
  const s = state.settings;
  if (s.phase === 'done') return 'האתגר הושלם 🏆';
  if (s.phase === 'p2') return 'שלב 2 · עד החתונה 👰';
  if (s.phase === 'engaged') return 'תיפי התארסה! 💍';
  return 'שלב 1 · עד האירוסין של תיפי';
}

// ---------- ערכות נושא ----------
let lastThemeKey = '';
function applyTheme() {
  const t = D.todayKey();
  const sp = S.specialsOn(state, t)[0];
  const phase2 = state.settings.phase === 'p2' || (state.settings.phase === 'done' && state.settings.continued);
  const key = `${phase2}-${sp ? sp.id : ''}`;
  if (key === lastThemeKey) return;
  lastThemeKey = key;
  document.body.className = '';
  if (phase2) document.body.classList.add('phase2');
  if (sp) document.body.classList.add('theme-' + (sp.kind || 'other'));
  const deco = $('#deco');
  deco.innerHTML = '';
  let items = [];
  if (sp) {
    const extra = { birthday: ['🎈', '🎁', '🎂'], batmitzva: ['🎉', '✨', '💖'], wedding: ['💍', '🤍', '🥂'], holiday: ['✨', '🌟'], other: ['🎊', '✨'] }[sp.kind || 'other'] || [];
    items = [sp.emoji, ...extra];
  } else if (phase2) items = ['🌸', '🤍', '✨', '🌷'];
  items.length && Array.from({ length: 14 }).forEach((_, i) => {
    const el = document.createElement('span');
    el.className = 'fl';
    el.textContent = items[i % items.length];
    el.style.left = (Math.random() * 100) + 'vw';
    el.style.fontSize = (14 + Math.random() * 16) + 'px';
    el.style.animationDuration = (9 + Math.random() * 10) + 's';
    el.style.animationDelay = (-Math.random() * 18) + 's';
    deco.appendChild(el);
  });
}

// ---------- כניסה / הצטרפות ----------
let joinColor = COLORS[0], joinEmoji = EMOJIS[0], joinRel = '';
function renderLogin() {
  const members = S.activeMembers(state);
  const used = new Set(members.map(m => m.color));
  if (used.has(joinColor)) joinColor = COLORS.find(c => !used.has(c)) || joinColor;
  view.innerHTML = `
    <div class="login-hero">
      <div class="login-art">${A.SNEAKER_SVG}${A.RINGS_SVG}${A.CAKE_SVG}</div>
      <h1>פצצה לחתונה</h1>
      <div class="tag">בלי עוגיות, עם הרבה אהבה 💕</div>
      <p class="muted small">אתגר משותף: בימי חול בלי מתוקים, בשבת בקטנה.<br>מ־${D.dualStr(state.settings.startDate)} ועד האירוסין של תיפי 💍</p>
    </div>
    ${members.length ? `<div class="card"><h3>כבר בפנים? לחצי על השם שלך 👀</h3>
      ${members.map(m => `<button class="pick-member" data-pick="${m.id}"><span class="avatar" style="--c:${m.color}">${esc(m.emoji)}</span>${esc(m.name)}</button>`).join('')}
    </div>` : ''}
    <div class="card lace">
      <h2>${members.length ? 'משתתפת חדשה? הצטרפי! ✨' : 'בואי נתחיל! ✨'}</h2>
      <label class="field"><span>איך קוראים לך?</span><input type="text" id="joinName" maxlength="20" placeholder="השם שלך" autocomplete="off"></label>
      <div class="field"><span class="muted small">הצבע שלך בלוח</span><div class="swatches" id="joinColors">
        ${COLORS.map(c => `<button style="background:${c}" data-c="${c}" class="${c === joinColor ? 'on' : ''}" aria-label="צבע"></button>`).join('')}</div></div>
      <div class="field"><span class="muted small">האימוג׳י שלך</span><div class="emojis" id="joinEmojis">
        ${EMOJIS.map(e => `<button data-e="${e}" class="${e === joinEmoji ? 'on' : ''}">${e}</button>`).join('')}</div></div>
      <div class="field"><span class="muted small">רווקה או נשואה? (בשביל הערות מותאמות 😉)</span>
        <div class="seg" id="joinRel"><button data-r="single" class="${joinRel === 'single' ? 'on' : ''}">רווקה 💃</button><button data-r="married" class="${joinRel === 'married' ? 'on' : ''}">נשואה 💍</button><button data-r="" class="${joinRel === '' ? 'on' : ''}">לא משנה</button></div></div>
      <button class="btn block big" id="joinBtn">אני בפנים! 💪</button>
    </div>
    ${modeBanner()}`;
  view.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => login(b.dataset.pick));
  $('#joinColors').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; joinColor = b.dataset.c; $('#joinColors').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
  $('#joinEmojis').onclick = e => { const b = e.target.closest('[data-e]'); if (!b) return; joinEmoji = b.dataset.e; $('#joinEmojis').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
  $('#joinRel').onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; joinRel = b.dataset.r; $('#joinRel').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
  $('#joinBtn').onclick = join;
}

function modeBanner() {
  return isCloud() ? '' : `<div class="banner">🧪 <b>מצב ניסיון:</b> הנתונים נשמרים רק במכשיר הזה. אחרי חיבור ל־Firebase כולן יראו את אותם נתונים.</div>`;
}

function setUrlMe(id) {
  const u = new URL(location.href);
  if (id) u.searchParams.set('me', id); else u.searchParams.delete('me');
  history.replaceState(null, '', u);
}

function login(id) {
  meId = id;
  localStorage.setItem('pz-me', id);
  setUrlMe(id);
  localStorage.setItem('pz-seen', String(Date.now()));
  tab = 'today';
  render();
}

async function join() {
  const name = $('#joinName').value.trim();
  if (!name) { toast('רגע, איך קוראים לך? 🙂'); $('#joinName').focus(); return; }
  const exists = S.activeMembers(state).find(m => m.name === name);
  if (exists && !confirm(`כבר יש משתתפת בשם ${name}. זו את?`)) return;
  if (exists) { login(exists.id); return; }
  const id = uid();
  const joined = D.maxKey(D.todayKey(), state.settings.startDate);
  const member = { id, name, color: joinColor, emoji: joinEmoji, joined, status: 'active', pauses: [], relationship: joinRel, ts: Date.now() };
  // לא מחכות לאישור מהשרת – הנתונים נשמרים ברקע, והמסך ממשיך מיד
  saveBg(store.set('members', id, member));
  saveBg(store.set('events', uid(), { type: 'join', memberId: id, name, emoji: joinEmoji, ts: Date.now() }));
  login(id);
  showWelcome(member);
}

function saveBg(promise) {
  Promise.resolve(promise).catch(e => { console.error(e); toast('אופס, השמירה לא הצליחה. בדקי את החיבור לאינטרנט 🙈'); });
}

// ---------- הודעות "ברוכה הבאה" ----------
function checkEvents() {
  if (!meId || !me()) return;
  // מכשיר שנפתח בפעם הראשונה לא מציג את כל ההודעות הישנות
  if (!localStorage.getItem('pz-seen')) { localStorage.setItem('pz-seen', String(Date.now())); return; }
  if (!$('#modal').hidden) return; // נציג אחרי שהחלון הנוכחי ייסגר
  const seen = Number(localStorage.getItem('pz-seen'));
  const fresh = Object.values(state.events).filter(e => e.ts > seen && (
    (e.type === 'join' && e.memberId !== meId) || (e.type === 'reaction' && e.to === meId && e.from !== meId)
  )).sort((a, b) => a.ts - b.ts);
  if (!fresh.length) return;
  localStorage.setItem('pz-seen', String(fresh[fresh.length - 1].ts));
  const joins = fresh.filter(e => e.type === 'join');
  const reacts = fresh.filter(e => e.type === 'reaction');
  if (joins.length) { const ev = joins[joins.length - 1]; showWelcome({ name: ev.name, emoji: ev.emoji, color: state.members[ev.memberId]?.color }); return; }
  if (reacts.length) showReactions(reacts);
}

function showReactions(list) {
  const lines = list.slice(-4).map(e => {
    const R = J.REACTIONS[e.kind]; if (!R) return '';
    const from = state.members[e.from];
    return `<p class="joke">${J.fill(C.pickOne(R.msg), { from: esc(from ? from.name : 'מישהי') })}</p>`;
  }).join('');
  const last = list[list.length - 1];
  const R = J.REACTIONS[last.kind] || J.REACTIONS.cheer;
  openModal(`<div class="react">
    <div class="stage"><div class="stage-emoji ${last.kind === 'boo' ? 'wiggle' : 'bounce'}">${R.emoji}</div></div>
    ${lines}
    <button class="btn block" data-close style="margin-top:10px">${last.kind === 'boo' ? 'עוד נראה מי צוחקת אחרונה 😤' : 'אוהבת אותך! 💖'}</button></div>`, { center: true });
  C.cheerFx(last.kind);
}

// ---------- תגובות אחת לשנייה ----------
const rxId = (to, date, from, kind) => `rx_${to}_${date}_${from}_${kind}`;
function reactionsFor(to, date) {
  return Object.values(state.events).filter(e => e.type === 'reaction' && e.to === to && e.date === date);
}
function reactBarHTML(x, date) {
  if (x.id === meId) return '';
  return `<div class="reacts">${Object.entries(J.REACTIONS).map(([k, R]) =>
    `<button data-react="${k}" data-to="${x.id}" data-date="${date}" class="${state.events[rxId(x.id, date, meId, k)] ? 'on' : ''}">${R.emoji} ${R.label}</button>`).join('')}</div>`;
}
function gotReactsHTML(x, date) {
  const got = reactionsFor(x.id, date);
  if (!got.length) return '';
  return `<div class="got-reacts">${got.map(e => `${J.REACTIONS[e.kind]?.emoji || ''} מ${esc(state.members[e.from]?.name || '')}`).join(' · ')}</div>`;
}
function bindReacts(root) {
  root.querySelectorAll('[data-react]').forEach(b => b.onclick = () => {
    const { react: kind, to, date } = b.dataset;
    const id = rxId(to, date, meId, kind);
    if (state.events[id]) { saveBg(store.remove('events', id)); return; }
    saveBg(store.set('events', id, { type: 'reaction', kind, to, from: meId, date, ts: Date.now() }));
    C.cheerFx(kind);
    toast(kind === 'boo' ? `שלחת בוז ל${state.members[to]?.name} 🙈` : `שלחת ל${state.members[to]?.name}: ${J.REACTIONS[kind].label}`);
  });
}

function showWelcome(m) {
  const text = J.pick('welcome', J.WELCOME, { name: esc(m.name), emoji: esc(m.emoji) });
  openModal(`<div class="react">
    <div class="pop" style="font-size:4rem">🎊</div>
    <span class="avatar lg pop" style="--c:${m.color || 'var(--rose)'}">${esc(m.emoji)}</span>
    <h2 style="margin-top:10px">ברוכה הבאה!</h2>
    <p class="joke">${text}</p>
    <button class="btn block" data-close>יאללה! 💃</button></div>`, { center: true });
  confetti(140);
}

// ---------- מסך היום ----------
function renderToday() {
  const s = state.settings;
  const m = me();
  const t = D.todayKey();
  const done = s.phase === 'done';
  const dayN = S.dayNumber(state, D.todayKey() < s.startDate ? s.startDate : S.lastDay(state));
  const streak = S.currentStreak(state, m);
  const total = S.rangeStats(state, m, S.phaseRanges(state).all);
  const phase2 = s.phase === 'p2' || (done && s.continued);

  let html = modeBanner();

  // כותרת
  html += `<section class="card lace hero">
    <span class="flowers r">${A.FLOWER('#e8b4b8', 34)}</span><span class="flowers l">${A.FLOWER('#f1d9a4', 30)}</span>
    ${t < s.startDate
      ? `<div class="daynum">${D.diffDays(t, s.startDate)}<small>ימים עד שמתחילות! 🏁</small></div>`
      : `<div class="daynum">יום ${dayN}<small>${done ? 'האתגר הושלם 🏆' : 'מתחילת האתגר'}</small></div>`}
    <div class="date-line">${D.dualLong(t)}</div>
    ${tapeHTML()}
  </section>`;

  // יום מיוחד / סימון
  const sp = S.specialsOn(state, t);
  if (done) {
    html += `<section class="card center"><h2>🏆 האתגר הושלם!</h2><p>${s.weddingArrived ? 'החתונה הגיעה 🥂' : 'תיפי התארסה 💍'} – ואתן הייתן מדהימות.</p>
      <button class="btn gold block" id="showSummary">לסיכום החגיגי ✨</button></section>`;
  } else if (t < s.startDate) {
    html += `<section class="card center"><h2>מתחממות… 👟</h2><p>האתגר מתחיל ב־${D.dualStr(s.startDate)}. בינתיים – תיהני מהעוגייה האחרונה בכבוד 🍪👋</p></section>`;
  } else if (sp.length) {
    html += specialTodayHTML(sp);
  } else if (S.isPaused(m, t)) {
    html += `<section class="card center"><h2>את בהפסקה ⏸️</h2><p class="muted">הימים בהפסקה לא נספרים ולא שוברים את הרצף.</p>
      <button class="btn block" id="resumeMe">חוזרת לאתגר! 💪</button></section>`;
  } else {
    html += markCardHTML(m, t);
  }

  // שמלה + רצף
  html += `<section class="card dress-card">
    <div>${A.dressSVG(streak, { veil: phase2, color: m.color })}</div>
    <div>
      <div class="streak-label">הרצף שלך</div>
      <div class="streak-num">${streak} 🔥</div>
      <div class="muted small">${streak ? `${Math.min(streak, 30)} נצנצים על השמלה` : 'כל יום הצלחה מוסיף נצנץ לשמלה ✨'}</div>
      <hr class="soft">
      <div class="small"><b>${total.ok}</b> ימי הצלחה · <b>${total.pct ?? '–'}${total.pct != null ? '%' : ''}</b> הצלחה</div>
      ${total.best > streak ? `<div class="small muted">שיא אישי: ${total.best} ימים</div>` : ''}
    </div>
  </section>`;

  // כרטיס "בדרך לפצצה" – סופר את ימי הרצף, חיובי, עם מתוקים מבואסים רק ברקע
  if (streak > 0) {
    const days = streak === 1 ? 'יום אחד' : streak === 2 ? 'יומיים' : `${streak} ימים`;
    const subs = [
      'והפצצה רק מתחממת 🔥',
      'הפתיל דולק, הזוהר עולה ✨',
      'כל יום מקרב אותך לרחבה 💃',
      `${esc(m.name)}, את בדרך להיות הפצצה של החתונה 👑`,
      'עוד קצת ואת מתפוצצת מרוב כוח 💥',
      'צעד ועוד צעד – בצעדי ענק 👟'
    ];
    const sub = subs[Math.abs(hash(t + m.id)) % subs.length];
    html += `<section class="card center bomb-card">
      <div class="bg-sweets" aria-hidden="true">${A.sadSweetSVG('cookie')}${A.sadSweetSVG('donut')}${A.sadSweetSVG('candy')}${A.sadSweetSVG('cookie')}</div>
      <div class="bomb-anim">💣<span class="spark">✨</span></div>
      <h3 class="bomb-line">כבר ${days} בדרך לפצצה!</h3>
      <div class="bomb-count">${sub}</div>
    </section>`;
  }

  // הצעה לתזכורת יומית
  if (!done && !m.reminderTime && !localStorage.getItem('pz-rem-skip')) {
    html += `<section class="card row between"><div><b>⏰ שלא תשכחי לסמן</b><div class="small muted">תזכורת יומית ביומן של הטלפון, בשעה שאת בוחרת</div></div>
      <div class="row"><button class="btn sm" id="goReminder">הגדרה</button><button class="del" id="skipReminder" aria-label="לא צריך">✕</button></div></section>`;
  }

  // ספירות לאחור
  html += countdownsHTML();

  // הקבוצה היום
  const ms = S.activeMembers(state).filter(x => x.status === 'active');
  if (ms.length > 1) {
    html += `<section class="card"><div class="row between"><h3>מי כבר סימנה היום?</h3><button class="link small" data-goto="group">לקבוצה ←</button></div>
      <div class="who-today">${ms.map(x => `<div class="w"><span class="avatar" style="--c:${x.color}">${esc(x.emoji)}</span>${esc(x.name)}<span class="st">${statusIcon(S.dayStatus(state, x, t), x, t)}</span></div>`).join('')}</div></section>`;
  }

  // כפתורי שלבים
  if (s.phase === 'p1') html += `<button class="engage-btn" id="engagedBtn">תיפי התארסה! 💍</button>`;
  if (s.phase === 'engaged') html += `<button class="engage-btn" id="openChoice">תיפי התארסה! מה עכשיו? 💍</button>`;
  if (s.phase === 'p2') html += `<button class="engage-btn" id="weddingBtn">החתונה הגיעה! 🥂</button>`;

  view.innerHTML = html;
  bindToday();
}

function statusIcon(st, m, d) {
  if (st === 'ok') return '✅';
  if (st === 'fail') return '🍪';
  if (st === 'special') return '🎉';
  if (st === 'paused' || m.status === 'paused') return '⏸️';
  return '⏳';
}

function tapeHTML() {
  const s = state.settings;
  const t = D.todayKey();
  let from = s.startDate, to = s.targetDate, label = 'ט״ו בשבט (יעד משוער)';
  if (s.phase === 'p2' || (s.phase === 'done' && s.continued)) {
    from = D.addDays(s.engagedDate, 1);
    to = s.weddingDate;
    label = 'החתונה';
  }
  if (!to) {
    return `<div class="tape-wrap"><div class="tape"><div class="ticks"></div><div class="fill" style="width:50%"></div><span class="shoe" style="right:50%">👟</span></div>
      <div class="tape-note">השלב פתוח – מחכות לתאריך החתונה 💌</div></div>`;
  }
  const cur = s.endedDate ? D.minKey(t, s.endedDate) : t;
  const totalDays = Math.max(1, D.diffDays(from, to));
  const passed = Math.max(0, D.diffDays(from, cur));
  const pct = Math.min(100, (passed / totalDays) * 100);
  const left = D.diffDays(cur, to);
  let note;
  if (s.phase === 'done') note = 'הגענו! 🏁';
  else if (left > 0) note = `עוד ${left} ימים עד ${label === 'החתונה' ? 'החתונה 👰' : 'ט״ו בשבט 🌳'}`;
  else if (left === 0) note = 'היום זה היעד! 🎯';
  else if (label === 'החתונה') note = 'תאריך החתונה הגיע – לחצו על "החתונה הגיעה!" 🥂';
  else note = `עברנו את היעד ב־${-left} ימים – ממשיכות עד שזה קורה! 💪`;
  return `<div class="tape-wrap">
    <div class="tape"><div class="ticks"></div><div class="fill" style="width:${pct}%"></div><span class="shoe" style="right:${Math.max(3, Math.min(97, pct))}%">👟</span></div>
    <div class="tape-labels"><span><b>🏁 ${label === 'החתונה' ? 'אירוסין' : 'התחלה'}</b><br>${D.dualStr(from)}</span><span class="end"><b>${label === 'החתונה' ? '👰 החתונה' : '🌳 ט״ו בשבט (יעד משוער)'}</b><br>${D.dualStr(to)}</span></div>
    <div class="tape-note">${note}</div></div>`;
}

function markCardHTML(m, d, { inModal = false } = {}) {
  const c = state.checkins[S.ckId(m.id, d)];
  const shabbat = D.isShabbat(d);
  const q = shabbat ? 'נשארת במסגרת של בערך 2 חתיכות? 🍰🍰' : 'עברת את היום בלי מתוקים וחטיפים? 🍪🚫';
  const sub = shabbat ? 'שבת שלום! היום מותר בקטנה 🕯️' : 'בלי עוגיות, מתוקים וחטיפים';
  if (c) {
    return `<section class="${inModal ? '' : 'card'} mark-done" data-day="${d}">
      <div class="big-emoji">${c.ok ? '🏆' : '🍪😉'}</div>
      <h2>${c.ok ? (shabbat ? 'שבת במסגרת!' : 'הצלחת היום!') : 'היום העוגייה ניצחה'}</h2>
      ${c.note ? `<div class="note-bubble">📝 ${esc(c.note)}</div>` : ''}
      <button class="link small" data-unmark="${d}">שינוי הסימון</button>
    </section>`;
  }
  return `<section class="${inModal ? '' : 'card lace'}" data-day="${d}">
    <div class="mark-q">${q}</div>
    <div class="mark-sub">${sub}</div>
    <div class="mark-btns">
      <button class="btn ok big" data-mark="ok" data-d="${d}">${shabbat ? 'במסגרת! 🙌' : 'הצלחתי! 💪'}</button>
      <button class="btn fail big" data-mark="fail" data-d="${d}">${shabbat ? 'קצת חרגתי 🙈' : 'נפלתי 🍪'}</button>
    </div>
    <textarea id="note-${d}" maxlength="140" placeholder="הערה קצרה (לא חובה)…"></textarea>
  </section>`;
}

function specialTodayHTML(list) {
  const sp = list[0];
  const reminder = J.SPECIAL_REMINDERS[Math.abs(hash(sp.id + D.todayKey())) % J.SPECIAL_REMINDERS.length];
  return `<section class="card special-today">
    <div class="se">${esc(sp.emoji)}</div>
    <h2>${list.map(x => esc(x.name)).join(' · ')}</h2>
    <div class="reminder">${reminder}</div>
    <p class="muted small">יום חגיגה = יום חופשי. אין סימון היום, והרצף שלך שמור 💗</p>
  </section>`;
}
function hash(s) { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return h; }

function countdownsHTML() {
  const s = state.settings;
  const t = D.todayKey();
  let html = '';
  if ((s.phase === 'p2') && s.weddingDate) {
    const n = D.diffDays(t, s.weddingDate);
    html += `<section class="card countdown"><div class="cd-emoji">👰</div><div class="cd-num">${Math.max(0, n)}<small>ימים</small></div>
      <div><b>${n > 0 ? 'עד החתונה של תיפי!' : n === 0 ? 'החתונה היום!!!' : 'החתונה עברה – לחצו על הכפתור 🥂'}</b><div class="muted small">${D.dualStr(s.weddingDate)}</div></div></section>`;
  }
  const next = S.nextSpecial(state, D.addDays(t, 1));
  if (next) {
    const n = D.diffDays(t, next.date);
    html += `<section class="card countdown"><div class="cd-emoji">${esc(next.emoji)}</div><div class="cd-num">${n}<small>${n === 1 ? 'יום' : 'ימים'}</small></div>
      <div><b>עד ${esc(next.name)}</b><div class="muted small">${D.dualStr(next.date)}</div></div></section>`;
  }
  return html;
}

function bindToday() {
  bindMarkButtons(view);
  view.querySelectorAll('[data-goto]').forEach(b => b.onclick = () => { tab = b.dataset.goto; render(); });
  const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
  on('engagedBtn', engagedPressed);
  on('openChoice', () => showEngagedSummary());
  on('weddingBtn', weddingPressed);
  on('showSummary', () => showFinalSummary());
  on('resumeMe', () => resumeMember(me()));
  on('goReminder', () => { tab = 'more'; scrollToReminder = true; render(); });
  on('skipReminder', () => { localStorage.setItem('pz-rem-skip', '1'); render(); });
}

function bindMarkButtons(root) {
  root.querySelectorAll('[data-mark]').forEach(b => b.onclick = () => {
    const d = b.dataset.d;
    const note = (document.getElementById('note-' + d)?.value || '').trim();
    mark(d, b.dataset.mark === 'ok', note);
  });
  root.querySelectorAll('[data-unmark]').forEach(b => b.onclick = async () => {
    await store.remove('checkins', S.ckId(meId, b.dataset.unmark));
  });
}

async function mark(d, ok, note) {
  const m = me();
  closeModal();
  saveBg(store.set('checkins', S.ckId(m.id, d), { member: m.id, date: d, ok, note: note.slice(0, 140), ts: Date.now() }));
  await new Promise(r => setTimeout(r, 50));
  // תגובה מצחיקה – כל פעם משהו אחר
  const shabbat = D.isShabbat(d);
  const joke = ok ? successJoke(m, shabbat)
    : (shabbat ? J.pick('shfail', J.SHABBAT_FAIL, { name: esc(m.name) }) : J.pick('fail', J.FAIL, { name: esc(m.name) }));
  let extra = '';
  if (ok && d === D.todayKey()) {
    const st = S.currentStreak(state, m);
    if (J.STREAK[st]) extra = J.pick('streak' + st, J.STREAK[st], { name: esc(m.name) });
    else if (st > 1) extra = `${st} ימים ברצף 🔥`;
  }
  openModal(`<div class="react">
    <div class="stage">${stageHTML(ok, m)}</div>
    <p class="joke">${joke}</p>
    ${extra ? `<div class="extra">${extra}</div>` : ''}
    <button class="btn block" data-close style="margin-top:14px">${C.pickOne(ok ? ['יש! 🎉', 'אני יודעת 💅', 'פצצה! 💣', 'תודה, תודה 🙇‍♀️'] : ['מחר מנצחות 💪', 'יאללה, ממשיכות 🙃', 'מחר אני מראה לה 😤'])}</button></div>`, { center: true });
  if (ok) C.celebrate(Boolean(extra)); else C.softFx();
}

// בחירת הערה להצלחה: מחמאות, ציניות, וגם לפי רווקה/נשואה
function successJoke(m, shabbat) {
  const vars = { name: esc(m.name) };
  const others = S.activeMembers(state).filter(x => x.id !== m.id);
  const singles = others.filter(x => x.relationship === 'single');
  const marrieds = others.filter(x => x.relationship === 'married');
  const r = Math.random();
  if (m.relationship === 'married' && singles.length && r < .22)
    return J.pick('match', J.MATCHMAKER, { ...vars, single: esc(C.pickOne(singles).name) });
  if (m.relationship === 'married' && r < .32) return J.pick('married', J.MARRIED, vars);
  if (m.relationship === 'single' && marrieds.length && r < .1)
    return J.pick('forsingle', J.FOR_SINGLE_FROM_MATCHMAKER, { ...vars, married: esc(C.pickOne(marrieds).name) });
  if (m.relationship === 'single' && r < .3) return J.pick('own', J.OWN_WEDDING, vars);
  return shabbat ? J.pick('shok', J.SHABBAT_OK, vars) : J.pick('ok', J.SUCCESS, vars);
}

function stageHTML(ok, m) {
  if (!ok) {
    const f = C.pickOne(C.FAIL_STAGE);
    return f.html === 'WINK' ? `<div class="pop">${A.winkCookieSVG()}</div>` : f.html;
  }
  // לפעמים (רק לפעמים) – מתוק מבואס
  if (Math.random() < .08) return `<div class="pop">${A.sadSweetSVG(C.pickOne(['cookie', 'donut', 'candy']))}</div>`;
  const st = C.pickOne(C.SUCCESS_STAGE);
  if (st.html === 'DRESS') return A.dressSVG(Math.max(3, S.currentStreak(state, m)), { color: m.color });
  return `<div class="${st.cls}" style="display:grid">${st.html}</div>`;
}

// ---------- קבוצה ----------
function renderGroup() {
  const s = state.settings;
  const ranges = S.phaseRanges(state);
  const hasP2 = Boolean(ranges.p2);
  if (!hasP2 && groupScope !== 'all') groupScope = 'all';
  const range = groupScope === 'p1' ? ranges.p1 : groupScope === 'p2' ? ranges.p2 : ranges.all;
  const t = D.todayKey();
  const ms = S.activeMembers(state);
  const markedToday = ms.filter(m => ['ok', 'fail'].includes(S.dayStatus(state, m, t))).length;
  let html = `<section class="card lace center">
    <h2>הקבוצה שלנו 👯‍♀️</h2>
    <div class="muted small">${D.dualLong(t)}</div>
    <p style="margin:8px 0 0">${S.isSpecial(state, t) ? 'היום יום חגיגה – אין סימונים 🎉' : `${markedToday} מתוך ${ms.filter(m => m.status === 'active').length} סימנו היום`}</p>
  </section>`;
  if (s.engagedDate) {
    html += `<div class="seg" style="margin-bottom:12px" id="scopeSeg">
      <button data-s="all" class="${groupScope === 'all' ? 'on' : ''}">כל התקופה</button>
      <button data-s="p1" class="${groupScope === 'p1' ? 'on' : ''}">שלב 1 💍</button>
      ${hasP2 ? `<button data-s="p2" class="${groupScope === 'p2' ? 'on' : ''}">שלב 2 👰</button>` : ''}
    </div>`;
  }
  html += `<section class="card"><h2>השמלות שלנו 👗✨</h2><p class="small muted">כל יום הצלחה ברצף מוסיף נצנץ לשמלה</p>
    <div class="dresses">${ms.map(m => { const st = S.currentStreak(state, m); return `<div class="dress-tile" style="--c:${m.color}">
      ${A.dressSVG(st, { color: m.color, veil: state.settings.phase === 'p2' })}
      <div class="nm">${esc(m.emoji)} ${esc(m.name)}</div><div class="sk">${st} 🔥</div></div>`; }).join('')}</div></section>`;
  for (const m of ms) {
    const st = S.dayStatus(state, m, t);
    const r = S.rangeStats(state, m, range);
    const streak = S.currentStreak(state, m);
    const c = state.checkins[S.ckId(m.id, t)];
    const stText = { ok: 'הצליחה', fail: 'נפלה', special: 'חגיגה', paused: 'בהפסקה', none: 'עוד לא', before: 'עוד לא הצטרפה', future: '' }[st];
    html += `<section class="card member-card">
      <span class="avatar lg" style="--c:${m.color}">${esc(m.emoji)}</span>
      <div><div class="name">${esc(m.name)} ${m.id === meId ? '<span class="badge">זו את</span>' : ''} ${m.status === 'paused' ? '<span class="badge gold">בהפסקה</span>' : ''}</div>
        <div class="meta">הצטרפה ב־${D.dualStr(m.joined)}</div></div>
      <div class="today-st">${statusIcon(st, m, t)}<small>${stText}</small></div>
      ${c && c.note ? `<div class="note-bubble" style="grid-column:1/-1">📝 ${esc(c.note)}</div>` : ''}
      ${gotReactsHTML(m, t)}
      ${m.status !== 'removed' ? reactBarHTML(m, t) : ''}
      <div class="stats">
        <div class="stat"><b>${streak}🔥</b><span>רצף נוכחי</span></div>
        <div class="stat"><b>${r.ok}</b><span>ימי הצלחה</span></div>
        <div class="stat"><b>${r.pct ?? '–'}${r.pct != null ? '%' : ''}</b><span>אחוז הצלחה</span></div>
      </div>
      <div class="member-bar" style="--c:${m.color}"><i style="width:${r.pct || 0}%"></i></div>
      <div class="small muted" style="grid-column:1/-1">שיא רצף: ${r.best} · ימי חגיגה: ${r.special}${r.missed ? ` · לא סומנו: ${r.missed}` : ''}</div>
    </section>`;
  }
  html += `<button class="btn ghost block" data-goto="more">➕ הוספה / ניהול משתתפות</button>`;
  view.innerHTML = html;
  bindReacts(view);
  const seg = $('#scopeSeg');
  if (seg) seg.onclick = e => { const b = e.target.closest('[data-s]'); if (b) { groupScope = b.dataset.s; renderGroup(); } };
  view.querySelectorAll('[data-goto]').forEach(b => b.onclick = () => { tab = b.dataset.goto; render(); });
}

// ---------- לוח שנה ----------
function renderCalendar() {
  const s = state.settings;
  const t = D.todayKey();
  if (!calMonth) calMonth = D.maxKey(t, s.startDate).slice(0, 7);
  const [y, mo] = calMonth.split('-').map(Number);
  const first = `${calMonth}-01`;
  const daysInMonth = new Date(y, mo, 0).getDate();
  const lead = D.dayOfWeek(first);
  const ms = S.activeMembers(state);
  const end = S.lastDay(state);
  const hebFirst = D.hebParts(first), hebLast = D.hebParts(`${calMonth}-${String(daysInMonth).padStart(2, '0')}`);
  const hebTitle = hebFirst.month === hebLast.month ? D.hebMonthName(hebFirst.month) : `${D.hebMonthName(hebFirst.month)}–${D.hebMonthName(hebLast.month)}`;

  let cells = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'שבת'].map(w => `<div class="wd">${w}</div>`).join('');
  for (let i = 0; i < lead; i++) cells += '<div></div>';
  for (let dn = 1; dn <= daysInMonth; dn++) {
    const d = `${calMonth}-${String(dn).padStart(2, '0')}`;
    const inRange = d >= s.startDate && d <= end;
    const sps = S.specialsOn(state, d);
    const cls = ['day'];
    if (d < s.startDate) cls.push('out');
    else if (d > end) cls.push('future');
    if (D.isShabbat(d)) cls.push('shabbat');
    if (d === t) cls.push('today');
    if (s.engagedDate && s.continued && d > s.engagedDate) cls.push('phase2');
    if (sps.length) cls.push('special');
    let flag = '';
    if (d === s.startDate) flag = '🏁';
    if (s.engagedDate && d === s.engagedDate) flag = '💍';
    if (s.endedDate && s.weddingArrived && d === s.endedDate) flag = '🥂';
    const dots = inRange && !sps.length ? ms.map(m => {
      const st = S.dayStatus(state, m, d);
      return st === 'ok' ? `<i class="dot" style="--c:${m.color}"></i>` : st === 'fail' ? `<i class="dot fail" style="--c:${m.color}"></i>` : '';
    }).join('') : '';
    cells += `<button class="${cls.join(' ')}" data-day="${d}" style="border:1px solid #f1e3df">
      ${flag ? `<span class="flag">${flag}</span>` : ''}
      <span class="g">${dn}</span><span class="h">${D.gematria(D.hebParts(d).day)}</span>
      ${sps.length ? `<span class="sp">${esc(sps[0].emoji)}</span>` : `<span class="dots">${dots}</span>`}
    </button>`;
  }
  view.innerHTML = `<section class="card">
    <div class="cal-head">
      <button id="calPrev" aria-label="חודש קודם">›</button>
      <div class="ttl"><b>${D.GREG_MONTHS[mo - 1]} ${y}</b><span class="muted small">${hebTitle} ${D.gematria(hebFirst.year % 1000)}</span></div>
      <button id="calNext" aria-label="חודש הבא">‹</button>
    </div>
    <div class="cal-grid">${cells}</div>
    <div class="legend">
      ${ms.map(m => `<span><i class="dot" style="--c:${m.color}"></i>${esc(m.name)}</span>`).join('')}
      <span><i class="dot fail" style="--c:#999"></i>נפילה</span>
      <span>🎉 יום חגיגה</span><span>🏁 התחלה</span>${s.engagedDate ? '<span>💍 אירוסין (סוף שלב 1)</span>' : ''}
    </div>
    <p class="small muted" style="margin-bottom:0">לחיצה על יום מראה את כל הסימונים וההערות. אפשר גם להשלים סימון של יום שפספסת.</p>
  </section>
  ${s.engagedDate ? phaseStatsCard() : ''}`;
  $('#calPrev').onclick = () => { calMonth = shiftMonth(calMonth, -1); renderCalendar(); };
  $('#calNext').onclick = () => { calMonth = shiftMonth(calMonth, 1); renderCalendar(); };
  view.querySelectorAll('.day[data-day]').forEach(b => b.onclick = () => openDay(b.dataset.day));
}
function shiftMonth(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function phaseStatsCard() {
  const r = S.phaseRanges(state);
  const ms = S.activeMembers(state);
  const block = (title, range) => `<h3 style="margin-top:10px">${title}</h3><div class="small muted">${D.dualStr(range[0])} – ${D.dualStr(range[1])}</div>
    <ul class="list-plain">${ms.map(m => { const x = S.rangeStats(state, m, range); return `<li class="row" style="margin:6px 0"><span class="avatar" style="--c:${m.color}">${esc(m.emoji)}</span><b>${esc(m.name)}</b><span class="muted small">${x.ok} ימי הצלחה · ${x.pct ?? '–'}${x.pct != null ? '%' : ''} · שיא ${x.best}</span></li>`; }).join('')}</ul>`;
  return `<section class="card"><h2>לפי שלבים</h2>${block('שלב 1 · עד האירוסין 💍', r.p1)}${r.p2 ? block('שלב 2 · עד החתונה 👰', r.p2) : ''}</section>`;
}

function openDay(d) {
  const s = state.settings;
  const sps = S.specialsOn(state, d);
  const ms = S.activeMembers(state);
  const m = me();
  const inRange = d >= s.startDate && d <= S.lastDay(state);
  let html = `<h2>${D.dualLong(d)}</h2>`;
  if (s.engagedDate === d) html += `<p class="badge gold">💍 יום האירוסין – סוף שלב 1</p>`;
  if (sps.length) {
    html += sps.map(x => `<div class="card special-today" style="margin:10px 0"><div class="se" style="font-size:2.4rem">${esc(x.emoji)}</div><b>${esc(x.name)}</b><div class="small muted">יום חופשי – בלי חשבון 💗</div></div>`).join('');
  } else if (!inRange) {
    html += `<p class="muted">${d < s.startDate ? 'לפני תחילת האתגר' : 'היום הזה עוד לא הגיע 🙂'}</p>`;
  } else {
    html += `<ul class="list-plain" style="margin:12px 0">${ms.map(x => {
      const st = S.dayStatus(state, x, d);
      const c = state.checkins[S.ckId(x.id, d)];
      const label = { ok: 'הצליחה ✅', fail: 'העוגייה ניצחה 🍪', paused: 'בהפסקה ⏸️', none: 'לא סומן', before: 'עוד לא הצטרפה' }[st] || '';
      const adminBtns = isAdmin() && x.id !== meId && st !== 'before' ? `<div class="admin-row">👑
        <button class="btn sm ${st === 'ok' ? '' : 'ghost'}" data-admin="ok" data-who="${x.id}" data-d="${d}">✅ הצליחה</button>
        <button class="btn sm ${st === 'fail' ? '' : 'ghost'}" data-admin="fail" data-who="${x.id}" data-d="${d}">🍪 נפלה</button>
        ${c ? `<button class="btn sm ghost" data-admin="clear" data-who="${x.id}" data-d="${d}">✖ ניקוי</button>` : ''}</div>` : '';
      return `<li style="margin-bottom:10px"><div class="row"><span class="avatar" style="--c:${x.color}">${esc(x.emoji)}</span><b>${esc(x.name)}</b><span class="muted small">${label}</span></div>
        ${c && c.note ? `<div class="note-bubble">📝 ${esc(c.note)}</div>` : ''}${adminBtns}</li>`;
    }).join('')}</ul>`;
    const myStatus = S.dayStatus(state, m, d);
    if (s.phase !== 'done' && ['none', 'ok', 'fail'].includes(myStatus)) {
      html += `<hr class="soft"><h3>הסימון שלי</h3>${markCardHTML(m, d, { inModal: true })}`;
    }
  }
  html += `<button class="btn ghost block" data-close style="margin-top:12px">סגירה</button>`;
  const sheet = openModal(html);
  bindMarkButtons(sheet);
  sheet.querySelectorAll('[data-unmark]').forEach(b => b.addEventListener('click', () => setTimeout(() => openDay(d), 150)));
  // מנהלת: שינוי סימון של משתתפת אחרת
  sheet.querySelectorAll('[data-admin]').forEach(b => b.onclick = () => {
    const { admin: act, who, d: day } = b.dataset;
    const id = S.ckId(who, day);
    const old = state.checkins[id];
    if (act === 'clear') saveBg(store.remove('checkins', id));
    else saveBg(store.set('checkins', id, { member: who, date: day, ok: act === 'ok', note: old ? old.note || '' : '', ts: Date.now(), byAdmin: meId }));
    toast(`עודכן הסימון של ${state.members[who]?.name} 👑`);
    setTimeout(() => openDay(day), 200);
  });
}

function isAdmin() { return Boolean(meId && state.settings.adminId === meId); }

// ---------- תאריכים מיוחדים ----------
let spForm = { mode: 'greg', emoji: '🎉', kind: 'other' };
function renderSpecials() {
  const t = D.todayKey();
  const list = Object.values(state.specials).sort((a, b) => a.date.localeCompare(b.date));
  const upcoming = list.filter(x => x.date >= t), past = list.filter(x => x.date < t);
  const item = x => {
    const n = D.diffDays(t, x.date);
    const by = x.by && state.members[x.by] ? ` · הוסיפה ${esc(state.members[x.by].name)}` : '';
    return `<div class="special-item ${n < 0 ? 'past' : ''}">
      <div class="se">${esc(x.emoji)}</div>
      <div><b>${esc(x.name)}</b><div class="when">${D.dualLong(x.date)}${by}</div></div>
      <div class="row"><div class="cd">${n === 0 ? '<b>היום!</b>' : n > 0 ? `<b>${n}</b>${n === 1 ? 'יום' : 'ימים'}` : 'עבר'}</div>
      <button class="del" data-del="${esc(x.id)}" aria-label="מחיקה">🗑️</button></div></div>`;
  };
  const hebYear = D.hebParts(t).year;
  view.innerHTML = `
    <section class="card lace"><h2>אירועים ותאריכים מיוחדים 🎉</h2>
      <p class="small muted">יום מיוחד = יום חופשי: בלי סימון, בלי חשבון, והרצף נשמר.</p>
      ${upcoming.length ? upcoming.map(item).join('') : '<p class="muted">אין אירועים קרובים</p>'}
    </section>
    <section class="card"><h2>הוספת תאריך מיוחד ✨</h2>
      <label class="field"><span>שם האירוע</span><input type="text" id="spName" maxlength="40" placeholder="למשל: החתונה של שירה"></label>
      <label class="field"><span>סוג</span><select id="spKind">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}" ${k === spForm.kind ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <div class="field"><span class="muted small">אימוג׳י</span><div class="emojis" id="spEmojis">${SPECIAL_EMOJIS.map(e => `<button data-e="${e}" class="${e === spForm.emoji ? 'on' : ''}">${e}</button>`).join('')}</div></div>
      <div class="field"><span class="muted small">בחירת תאריך לפי</span>
        <div class="seg" id="spMode"><button data-m="greg" class="${spForm.mode === 'greg' ? 'on' : ''}">לוח לועזי</button><button data-m="heb" class="${spForm.mode === 'heb' ? 'on' : ''}">לוח עברי</button></div></div>
      <div id="spDateBox">${datePickerHTML('sp', spForm.mode, hebYear)}</div>
      <div class="dual-preview" id="spPreview"></div>
      <button class="btn block" id="spAdd" style="margin-top:10px">הוספה ללוח 🎊</button>
    </section>
    ${past.length ? `<section class="card"><h3>אירועים שעברו</h3>${past.map(item).join('')}</section>` : ''}`;
  $('#spEmojis').onclick = e => { const b = e.target.closest('[data-e]'); if (!b) return; spForm.emoji = b.dataset.e; $('#spEmojis').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
  $('#spKind').onchange = e => { spForm.kind = e.target.value; };
  $('#spMode').onclick = e => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    spForm.mode = b.dataset.m;
    $('#spMode').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    $('#spDateBox').innerHTML = datePickerHTML('sp', spForm.mode, hebYear);
    bindDatePicker('sp', $('#spPreview'));
  };
  bindDatePicker('sp', $('#spPreview'));
  $('#spAdd').onclick = async () => {
    const name = $('#spName').value.trim();
    const date = readDatePicker('sp');
    if (!name) return toast('איך קוראים לאירוע? 🙂');
    if (!date) return toast('צריך לבחור תאריך 📅');
    const id = uid();
    await store.set('specials', id, { id, name, emoji: spForm.emoji, kind: spForm.kind, date, by: meId, ts: Date.now() });
    toast(`${spForm.emoji} ${name} נוסף ללוח!`);
    confetti(60);
  };
  view.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    const x = state.specials[b.dataset.del];
    if (x && confirm(`למחוק את "${x.name}"?`)) await store.remove('specials', x.id);
  });
}

// בוחר תאריך: לועזי או עברי
function datePickerHTML(prefix, mode, hebYear, value) {
  if (mode === 'greg') return `<input type="date" id="${prefix}Greg" min="2026-01-01" max="2031-12-31" value="${value || ''}">`;
  const p = D.hebParts(value || D.todayKey());
  const year = p ? p.year : hebYear;
  const months = D.hebMonthsOfYear(year);
  return `<div class="row">
    <select id="${prefix}HDay" aria-label="יום">${Array.from({ length: 30 }, (_, i) => `<option value="${i + 1}" ${p && p.day === i + 1 ? 'selected' : ''}>${D.gematria(i + 1)}</option>`).join('')}</select>
    <select id="${prefix}HMonth" aria-label="חודש">${months.map(m => `<option value="${m}" ${p && p.month === m ? 'selected' : ''}>${D.hebMonthName(m)}</option>`).join('')}</select>
    <select id="${prefix}HYear" aria-label="שנה">${[hebYear, hebYear + 1, hebYear + 2].map(y => `<option value="${y}" ${y === year ? 'selected' : ''}>${D.gematria(y % 1000)}</option>`).join('')}</select>
  </div>`;
}
function readDatePicker(prefix) {
  const g = document.getElementById(prefix + 'Greg');
  if (g) return g.value || null;
  const day = Number(document.getElementById(prefix + 'HDay').value);
  const month = document.getElementById(prefix + 'HMonth').value;
  const year = Number(document.getElementById(prefix + 'HYear').value);
  return D.hebToGreg(day, month, year);
}
function bindDatePicker(prefix, previewEl) {
  const update = () => {
    const k = readDatePicker(prefix);
    previewEl.textContent = k ? '📅 ' + D.dualLong(k) : (document.getElementById(prefix + 'Greg') ? '' : 'אין יום כזה בחודש הזה 🙃');
  };
  const yearSel = document.getElementById(prefix + 'HYear');
  if (yearSel) yearSel.addEventListener('change', () => {
    // עדכון רשימת החודשים (שנה מעוברת)
    const cur = document.getElementById(prefix + 'HMonth').value;
    const months = D.hebMonthsOfYear(Number(yearSel.value));
    document.getElementById(prefix + 'HMonth').innerHTML = months.map(m => `<option value="${m}" ${m === cur ? 'selected' : ''}>${D.hebMonthName(m)}</option>`).join('');
  });
  ['Greg', 'HDay', 'HMonth', 'HYear'].forEach(s => {
    const el = document.getElementById(prefix + s);
    if (el) { el.addEventListener('change', update); el.addEventListener('input', update); }
  });
  update();
}

// ---------- עוד / הגדרות ----------
let weddingMode = 'heb';
function renderMore() {
  const s = state.settings;
  const m = me();
  const all = Object.values(state.members).sort((a, b) => (a.ts || 0) - (b.ts || 0));
  const hebYear = D.hebParts(D.todayKey()).year;
  let html = `
    <section class="card lace"><h2>הפרופיל שלי</h2>
      <div class="row" style="margin:8px 0"><span class="avatar lg" style="--c:${m.color}">${esc(m.emoji)}</span><div><b>${esc(m.name)}</b>${isAdmin() ? ' <span class="badge gold">👑 מנהלת</span>' : ''}<div class="small muted">הצטרפת ב־${D.dualStr(m.joined)}</div></div></div>
      <div class="field"><span class="muted small">הצבע שלי</span><div class="swatches" id="myColors">${COLORS.map(c => `<button style="background:${c}" data-c="${c}" class="${c === m.color ? 'on' : ''}" aria-label="צבע"></button>`).join('')}</div></div>
      <div class="field"><span class="muted small">האימוג׳י שלי</span><div class="emojis" id="myEmojis">${EMOJIS.map(e => `<button data-e="${e}" class="${e === m.emoji ? 'on' : ''}">${e}</button>`).join('')}</div></div>
      <div class="field"><span class="muted small">רווקה או נשואה?</span>
        <div class="seg" id="myRel"><button data-r="single" class="${m.relationship === 'single' ? 'on' : ''}">רווקה 💃</button><button data-r="married" class="${m.relationship === 'married' ? 'on' : ''}">נשואה 💍</button><button data-r="" class="${!m.relationship ? 'on' : ''}">לא משנה</button></div></div>
      <label class="field"><span>תאריך ההצטרפות שלי (מכאן נספרות הסטטיסטיקות)</span>
        <input type="date" id="myJoined" min="${s.startDate}" max="${D.maxKey(D.todayKey(), s.startDate)}" value="${m.joined}"></label>
      <button class="link" id="logout">החלפת משתתפת (יציאה)</button>
    </section>

    ${isAdmin() ? `<section class="card"><h2>👑 כלי מנהלת</h2><p class="small">כדי לעזור למישהי: נכנסים ללשונית <b>לוח</b>, לוחצים על היום, וליד כל משתתפת יש כפתורים – <b>✅ הצליחה</b>, <b>🍪 נפלה</b> או <b>✖ ניקוי</b>. ההערה שלה נשמרת.</p></section>` : ''}
    ${pushSectionHTML(m)}
    ${reminderSectionHTML(m)}

    <section class="card"><h2>המשתתפות 👯‍♀️</h2>
      <p class="small muted">כדי להוסיף משתתפת – שלחו לה את הקישור. היא תבחר שם, צבע ואימוג׳י, והסטטיסטיקות שלה יתחילו מהיום שבו הצטרפה.</p>
      <button class="btn sm ghost" id="shareLink">📤 שיתוף הקישור</button>
      <ul class="list-plain" style="margin-top:10px">${all.map(x => `<li class="row between" style="margin:8px 0; ${x.status === 'removed' ? 'opacity:.5' : ''}">
        <span class="row"><span class="avatar" style="--c:${x.color}">${esc(x.emoji)}</span><span><b>${esc(x.name)}</b><br><span class="small muted">${x.status === 'removed' ? 'הוסרה' : x.status === 'paused' ? 'בהפסקה ⏸️' : 'פעילה'} · מ־${D.dualStr(x.joined)}</span></span></span>
        <span class="row">${x.status === 'removed'
          ? `<button class="btn sm ghost" data-restore="${x.id}">החזרה</button>`
          : `${x.status === 'paused' ? `<button class="btn sm ghost" data-resume="${x.id}">המשך ▶️</button>` : `<button class="btn sm ghost" data-pause="${x.id}">השהיה ⏸️</button>`}
             <button class="btn sm ghost" data-remove="${x.id}">הסרה</button>`}</span>
      </li>`).join('')}</ul>
    </section>

    <section class="card"><h2>היעד המשוער 🎯</h2>
      <p class="small muted">היעד של שלב 1 (ברירת מחדל: ט״ו בשבט). אם עוברות אותו – פשוט ממשיכות.</p>
      <input type="date" id="targetDate" value="${s.targetDate}">
      <div class="dual-preview">${D.dualLong(s.targetDate)}</div>
    </section>`;

  if (s.phase === 'p2' || s.phase === 'engaged' || (s.phase === 'done' && s.continued)) {
    html += `<section class="card"><h2>תאריך החתונה 👰</h2>
      ${s.weddingDate ? `<p><b>${D.dualLong(s.weddingDate)}</b></p>` : '<p class="muted small">עוד לא נקבע – השלב פתוח עד אז.</p>'}
      <div class="seg" id="wMode"><button data-m="greg" class="${weddingMode === 'greg' ? 'on' : ''}">לועזי</button><button data-m="heb" class="${weddingMode === 'heb' ? 'on' : ''}">עברי</button></div>
      <div id="wBox" style="margin-top:8px">${datePickerHTML('w', weddingMode, hebYear, s.weddingDate)}</div>
      <div class="dual-preview" id="wPreview"></div>
      <div class="row" style="margin-top:8px"><button class="btn sm" id="wSave">שמירת התאריך 💌</button>${s.weddingDate ? '<button class="btn sm ghost" id="wClear">ניקוי</button>' : ''}</div>
    </section>`;
  }

  html += `<section class="card"><h2>שלבי האתגר</h2>
    <p class="small">${phaseLabel()} · התחלנו ב־${D.dualStr(s.startDate)}${s.engagedDate ? ` · אירוסין: ${D.dualStr(s.engagedDate)}` : ''}${s.endedDate ? ` · סיום: ${D.dualStr(s.endedDate)}` : ''}</p>
    ${s.phase === 'p1' ? '<button class="engage-btn" id="engagedBtn">תיפי התארסה! 💍</button>' : ''}
    ${s.phase === 'engaged' ? '<button class="engage-btn" id="openChoice">מה עכשיו? 💍</button>' : ''}
    ${s.phase === 'p2' ? '<button class="engage-btn" id="weddingBtn">החתונה הגיעה! 🥂</button>' : ''}
    ${s.phase === 'done' ? '<button class="btn gold block" id="showSummary">לסיכום החגיגי ✨</button>' : ''}
    ${s.phase !== 'p1' ? '<button class="link small" id="undoPhase" style="margin-top:10px">לחצנו בטעות? ביטול השלב האחרון</button>' : ''}
  </section>
  <p class="center small muted">${isCloud() ? '☁️ מחובר לענן – כולן רואות את אותם נתונים' : '🧪 מצב ניסיון – הנתונים נשמרים רק במכשיר הזה'}</p>`;

  view.innerHTML = html;

  $('#myColors').onclick = e => { const b = e.target.closest('[data-c]'); if (b) store.update('members', meId, { color: b.dataset.c }); };
  $('#myEmojis').onclick = e => { const b = e.target.closest('[data-e]'); if (b) store.update('members', meId, { emoji: b.dataset.e }); };
  $('#logout').onclick = () => { if (confirm('לצאת ולבחור משתתפת אחרת?')) { meId = null; localStorage.removeItem('pz-me'); setUrlMe(null); render(); } };
  $('#shareLink').onclick = shareLink;
  bindReminder(m);
  bindPush(m);
  if (scrollToReminder) { scrollToReminder = false; $('#reminderCard').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  $('#myRel').onclick = e => { const b = e.target.closest('[data-r]'); if (b) store.update('members', meId, { relationship: b.dataset.r }); };
  $('#myJoined').onchange = e => {
    const v = e.target.value;
    if (v && v >= s.startDate && v <= D.maxKey(D.todayKey(), s.startDate)) { store.update('members', meId, { joined: v }); toast('תאריך ההצטרפות עודכן 📅'); }
  };
  $('#targetDate').onchange = e => { if (e.target.value) { store.setSettings({ targetDate: e.target.value }); toast('היעד עודכן 🎯'); } };
  view.querySelectorAll('[data-pause]').forEach(b => b.onclick = () => pauseMember(state.members[b.dataset.pause]));
  view.querySelectorAll('[data-resume]').forEach(b => b.onclick = () => resumeMember(state.members[b.dataset.resume]));
  view.querySelectorAll('[data-remove]').forEach(b => b.onclick = () => {
    const x = state.members[b.dataset.remove];
    if (confirm(`להסיר את ${x.name} מהאתגר? (ההיסטוריה שלה נשמרת, ואפשר להחזיר אותה)`)) store.update('members', x.id, { status: 'removed' });
  });
  view.querySelectorAll('[data-restore]').forEach(b => b.onclick = () => store.update('members', b.dataset.restore, { status: 'active' }));

  const wMode = $('#wMode');
  if (wMode) {
    wMode.onclick = e => {
      const b = e.target.closest('[data-m]'); if (!b) return;
      weddingMode = b.dataset.m;
      wMode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      $('#wBox').innerHTML = datePickerHTML('w', weddingMode, hebYear, s.weddingDate);
      bindDatePicker('w', $('#wPreview'));
    };
    bindDatePicker('w', $('#wPreview'));
    $('#wSave').onclick = async () => {
      const k = readDatePicker('w');
      if (!k) return toast('צריך לבחור תאריך 📅');
      await store.setSettings({ weddingDate: k });
      toast('💌 תאריך החתונה נשמר! מתחילות לספור');
      confetti(150);
    };
    const wc = $('#wClear'); if (wc) wc.onclick = () => store.setSettings({ weddingDate: null });
  }
  const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
  on('engagedBtn', engagedPressed);
  on('openChoice', () => showEngagedSummary());
  on('weddingBtn', weddingPressed);
  on('showSummary', () => showFinalSummary());
  on('undoPhase', undoPhase);
}

// ---------- התראות אמיתיות לטלפון (Firebase Cloud Messaging) ----------
const FB_V = '10.12.2';
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushSupported = () => 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
const myPushToken = () => localStorage.getItem('pz-push-token');

function pushSectionHTML(m) {
  if (!isCloud()) return '';
  const head = '<section class="card" id="pushCard"><h2>🔔 התראה אם שכחתי לסמן</h2>';
  const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
  const [hh, mm] = (m.pushTime || '23:00').split(':');
  if (!VAPID_KEY) return head + '<p class="small muted">ההתראות כמעט מוכנות – עוד רגע הן נפתחות 🛠️</p></section>';
  if (isIOS && !isStandalone()) return head + `<p class="small">באייפון ההתראות עובדות רק כשפותחים את האפליקציה <b>מהאייקון במסך הבית</b>:</p>
    <ol class="small"><li>בספארי: כפתור השיתוף ⬆️ ← "הוספה למסך הבית"</li><li>פותחים מהאייקון החדש</li><li>חוזרים לכאן ולוחצים "הפעלת התראות"</li></ol></section>`;
  if (!pushSupported()) return head + '<p class="small muted">הדפדפן הזה לא תומך בהתראות 😕 נסי מ־Chrome (אנדרואיד) או מהאייקון במסך הבית (אייפון, iOS 16.4 ומעלה).</p></section>';
  if (Notification.permission === 'denied') return head + '<p class="small">ההתראות חסומות בהגדרות הטלפון. כדי לפתוח: <b>הגדרות</b> ← <b>התראות</b> ← "פצצה לחתונה" (או בדפדפן: הגדרות האתר) ← לאפשר. ואז לחזור לכאן.</p></section>';
  const on = myPushToken() && (m.pushTokens || []).includes(myPushToken());
  return head + `
    <p class="small muted">אם עד השעה שתבחרי עוד לא סימנת – תקבלי התראה לטלפון, גם כשהאפליקציה סגורה. ברירת המחדל: 23:00. ביום חגיגה, בהפסקה ובליל שבת – אין התראות.</p>
    <div class="row" style="justify-content:center; direction:ltr; margin:10px 0">
      <select id="pushH" aria-label="שעה" style="width:90px; text-align:center; font-size:1.3rem">${hours.map(h => `<option ${h === hh ? 'selected' : ''}>${h}</option>`).join('')}</select>
      <b style="font-size:1.4rem">:</b>
      <select id="pushM" aria-label="דקות" style="width:90px; text-align:center; font-size:1.3rem">${['00', '15', '30', '45'].map(x => `<option ${x === mm ? 'selected' : ''}>${x}</option>`).join('')}</select>
    </div>
    ${on ? `<p class="center" style="margin:6px 0"><b>✅ ההתראות פעילות בטלפון הזה</b></p><button class="btn ghost block" id="pushOff">כיבוי ההתראות בטלפון הזה</button>`
         : `<button class="btn block" id="pushOn">🔔 הפעלת התראות</button>`}
  </section>`;
}

function bindPush(m) {
  const saveTime = () => { const h = $('#pushH'), mi = $('#pushM'); if (h) store.update('members', m.id, { pushTime: `${h.value}:${mi.value}` }); };
  const h = $('#pushH'); if (h) { h.onchange = saveTime; $('#pushM').onchange = saveTime; }
  const onBtn = $('#pushOn'); if (onBtn) onBtn.onclick = () => enablePush(m, onBtn);
  const offBtn = $('#pushOff'); if (offBtn) offBtn.onclick = async () => {
    const tokens = (m.pushTokens || []).filter(t => t !== myPushToken());
    localStorage.removeItem('pz-push-token');
    await store.update('members', m.id, { pushTokens: tokens, pushOn: tokens.length > 0 });
    toast('ההתראות כובו בטלפון הזה 🔕');
  };
}

async function enablePush(m, btn) {
  btn.disabled = true; btn.textContent = 'מפעילות… ⏳';
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('צריך לאשר התראות כדי שזה יעבוד 🙏'); render(); return; }
    const reg = await navigator.serviceWorker.register('firebase-messaging-sw.js');
    await navigator.serviceWorker.ready;
    const { getApp } = await import(`https://www.gstatic.com/firebasejs/${FB_V}/firebase-app.js`);
    const { getMessaging, getToken } = await import(`https://www.gstatic.com/firebasejs/${FB_V}/firebase-messaging.js`);
    const token = await getToken(getMessaging(getApp()), { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
    if (!token) throw new Error('no token');
    localStorage.setItem('pz-push-token', token);
    const tokens = [...new Set([...(m.pushTokens || []), token])].slice(-5);
    const t = `${$('#pushH').value}:${$('#pushM').value}`;
    await store.update('members', m.id, { pushTokens: tokens, pushOn: true, pushTime: t });
    toast('🔔 ההתראות הופעלו! נזכיר לך אם תשכחי');
    confetti(80);
    listenForeground();
  } catch (e) {
    console.error(e);
    toast('אופס, לא הצלחנו להפעיל התראות 😕 נסי שוב');
    render();
  }
}

// כשהאפליקציה פתוחה – מציגות את ההתראה כהודעה בתוך האפליקציה
let fgListening = false;
async function listenForeground() {
  if (fgListening || !isCloud() || !VAPID_KEY || !pushSupported() || Notification.permission !== 'granted' || !myPushToken()) return;
  fgListening = true;
  try {
    const { getApp } = await import(`https://www.gstatic.com/firebasejs/${FB_V}/firebase-app.js`);
    const { getMessaging, onMessage } = await import(`https://www.gstatic.com/firebasejs/${FB_V}/firebase-messaging.js`);
    onMessage(getMessaging(getApp()), p => toast((p.notification && p.notification.body) || (p.data && p.data.body) || 'לא לשכוח לסמן! 🔔'));
  } catch (e) { console.error(e); }
}
setTimeout(listenForeground, 5000);

// ---------- תזכורת יומית דרך יומן הטלפון ----------
let scrollToReminder = false;
const APP_URL = 'https://gilirimon7.github.io/pzatza/';
const platform = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : 'other';

function reminderSectionHTML(m) {
  const [hh, mm] = (m.reminderTime || '21:00').split(':');
  const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
  return `<section class="card" id="reminderCard"><h2>⏰ תזכורת יומית</h2>
    <p class="small muted">בוחרים שעה, ומוסיפים ליומן של הטלפון תזכורת שחוזרת כל יום – עם קישור ישר לאפליקציה.</p>
    <div class="row" style="justify-content:center; direction:ltr; margin:10px 0">
      <select id="remH" aria-label="שעה" style="width:90px; text-align:center; font-size:1.3rem">${hours.map(h => `<option ${h === hh ? 'selected' : ''}>${h}</option>`).join('')}</select>
      <b style="font-size:1.4rem">:</b>
      <select id="remM" aria-label="דקות" style="width:90px; text-align:center; font-size:1.3rem">${['00', '15', '30', '45'].map(x => `<option ${x === mm ? 'selected' : ''}>${x}</option>`).join('')}</select>
    </div>
    <div style="display:grid; gap:8px">
      <a class="btn ${platform === 'android' ? 'ghost' : ''} block center" id="remIos" style="text-decoration:none; display:block">📅 הוספה ליומן – אייפון</a>
      <a class="btn ${platform === 'android' ? '' : 'ghost'} block center" id="remAndroid" target="_blank" rel="noopener" style="text-decoration:none; display:block">📅 הוספה ליומן – אנדרואיד</a>
    </div>
    <details class="small muted" style="margin-top:10px"><summary>איך זה עובד?</summary>
      <p><b>אייפון:</b> לוחצים על הכפתור ← "הוסף הכול" (Add All). התזכורת תקפוץ כל יום בשעה שבחרת.</p>
      <p><b>אנדרואיד:</b> נפתח Google Calendar עם אירוע שחוזר כל יום ← לוחצים "שמירה". כדאי לוודא שההתראה מוגדרת ל"בזמן האירוע".</p>
      <p>רוצה לשנות שעה? מוחקים את האירוע מהיומן ("כל האירועים העתידיים") ומוסיפים חדש. בסוף האתגר – מוחקים אותו.</p>
    </details>
    ${m.reminderTime ? `<p class="small center" style="margin-bottom:0">השעה שבחרת: <b>${esc(m.reminderTime)}</b></p>` : ''}
  </section>`;
}

function googleCalLink(hhmm) {
  const t = D.todayKey().replace(/-/g, '');
  const start = `${t}T${hhmm}00`;
  const endH = hhmm.slice(0, 2), endM = String(Number(hhmm.slice(2)) + 5).padStart(2, '0');
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: '💣💍 פצצה לחתונה – לסמן את היום!',
    dates: `${start}/${t}T${endH}${endM}00`,
    ctz: 'Asia/Jerusalem',
    recur: 'RRULE:FREQ=DAILY',
    details: `הצלחת היום? נכנסות לסמן 👉 ${APP_URL}`
  });
  return 'https://calendar.google.com/calendar/render?' + q.toString();
}

function bindReminder(m) {
  const update = save => {
    const hhmm = $('#remH').value + $('#remM').value;
    $('#remIos').href = `reminders/${hhmm}.ics`;
    $('#remAndroid').href = googleCalLink(hhmm);
    // שומרים רק אחרי שהקישור נפתח, כדי שהרענון של המסך לא יפריע ללחיצה
    if (save) { const v = `${$('#remH').value}:${$('#remM').value}`; setTimeout(() => store.update('members', m.id, { reminderTime: v }), 800); }
  };
  $('#remH').onchange = () => update(false);
  $('#remM').onchange = () => update(false);
  const saveOnClick = () => { update(true); toast('⏰ מעולה! אשרי ביומן והתזכורת מוכנה'); };
  $('#remIos').addEventListener('click', saveOnClick);
  $('#remAndroid').addEventListener('click', saveOnClick);
  update(false);
}

async function shareLink() {
  const url = location.href.split('#')[0].split('?')[0];
  const text = 'מצטרפת לאתגר "פצצה לחתונה"? 💣💍 בלי מתוקים עד האירוסין של תיפי!';
  if (navigator.share) { try { await navigator.share({ title: 'פצצה לחתונה', text, url }); } catch { } }
  else { await navigator.clipboard?.writeText(url); toast('הקישור הועתק 📋'); }
}

async function pauseMember(x) {
  const t = D.todayKey();
  const pauses = [...(x.pauses || []), { from: t, to: null }];
  await store.update('members', x.id, { status: 'paused', pauses });
  toast(`${x.name} בהפסקה ⏸️ – הרצף שלה שמור`);
}
async function resumeMember(x) {
  const t = D.todayKey();
  const y = D.addDays(t, -1);
  let pauses = (x.pauses || []).map(p => p.to ? p : { ...p, to: y }).filter(p => p.to >= p.from);
  await store.update('members', x.id, { status: 'active', pauses });
  toast(`${x.name} חזרה לאתגר! 💪`);
}

// ---------- שלבים: אירוסין, חתונה, סיכום ----------
async function engagedPressed() {
  if (!confirm('תיפי באמת התארסה?! 💍 זה מסיים את שלב 1.')) return;
  await store.setSettings({ phase: 'engaged', engagedDate: D.todayKey() });
  engagedDismissed = false;
}
function maybeShowEngagedChoice() {
  if (state.settings.phase === 'engaged' && !engagedDismissed && me() && $('#modal').hidden) showEngagedSummary();
}
function showEngagedSummary() {
  const s = state.settings;
  const range = [s.startDate, s.engagedDate];
  openModal(`<div class="summary">
    ${A.RINGS_SVG}
    <h1>תיפי התארסה!!! 💍</h1>
    <p class="joke" style="font-family:'Suez One'">${J.ENGAGED[0]}</p>
    <p class="muted small">${D.dualStr(range[0])} – ${D.dualStr(range[1])} · ${D.diffDays(range[0], range[1]) + 1} ימים</p>
    ${summaryMembers(range)}
    <div class="choices">
      <button class="btn gold big" id="chContinue">ממשיכות עד החתונה! 👰</button>
      <button class="btn ghost" id="chEnd">מסיימות כאן</button>
      <button class="link small" data-close>אחליט אחר כך</button>
    </div></div>`, { center: true, onClose: () => { engagedDismissed = true; } });
  confetti(260, true);
  $('#chContinue').onclick = async () => {
    engagedDismissed = true;
    closeModal();
    await store.setSettings({ phase: 'p2', continued: true });
    toast('👰 שלב 2 נפתח! עכשיו עד החתונה');
    confetti(200);
  };
  $('#chEnd').onclick = async () => {
    engagedDismissed = true;
    closeModal();
    await store.setSettings({ phase: 'done', continued: false, endedDate: s.engagedDate });
    showFinalSummary();
  };
}
async function weddingPressed() {
  if (!confirm('החתונה הגיעה?! 🥂 זה מסיים את כל האתגר.')) return;
  await store.setSettings({ phase: 'done', endedDate: D.todayKey(), weddingArrived: true });
  showFinalSummary();
}
async function undoPhase() {
  const s = state.settings;
  if (!confirm('לבטל את השלב האחרון?')) return;
  if (s.phase === 'done' && s.continued) await store.setSettings({ phase: 'p2', endedDate: null, weddingArrived: false });
  else if (s.phase === 'done' || s.phase === 'p2') await store.setSettings({ phase: 'engaged', endedDate: null, continued: false });
  else if (s.phase === 'engaged') await store.setSettings({ phase: 'p1', engagedDate: null });
  engagedDismissed = true;
  toast('בוטל ↩️');
}

function summaryMembers(range) {
  const ms = S.activeMembers(state);
  const rows = ms.map(m => ({ m, r: S.rangeStats(state, m, range) }));
  const best = Math.max(0, ...rows.map(x => x.r.best));
  const totalOk = rows.reduce((a, x) => a + x.r.ok, 0);
  return rows.map(({ m, r }) => `<div class="sum-member" style="--c:${m.color}">
      <div class="row"><span class="avatar" style="--c:${m.color}">${esc(m.emoji)}</span><b>${esc(m.name)}</b>${r.best === best && best > 0 ? '<span class="trophy">👑 שיאנית הרצף</span>' : ''}</div>
      <div class="stats">
        <div class="stat"><b>${r.ok}</b><span>ימי הצלחה</span></div>
        <div class="stat"><b>${r.pct ?? '–'}${r.pct != null ? '%' : ''}</b><span>הצלחה</span></div>
        <div class="stat"><b>${r.best}</b><span>שיא רצף</span></div>
      </div></div>`).join('') + `<p><b>ביחד ויתרנו על ${totalOk} ימים של מתוקים 🍪🥲</b></p>`;
}

function showFinalSummary() {
  const s = state.settings;
  const r = S.phaseRanges(state);
  const all = [s.startDate, s.endedDate || S.lastDay(state)];
  const title = s.weddingArrived ? 'החתונה הגיעה! 🥂' : 'תיפי התארסה! 💍';
  openModal(`<div class="summary">
    ${s.weddingArrived ? A.CAKE_SVG : A.RINGS_SVG}
    <h1>${title}</h1>
    <p class="joke" style="font-family:'Suez One'">${s.weddingArrived ? J.WEDDING[Math.floor(Math.random() * J.WEDDING.length)] : J.ENGAGED[1]}</p>
    <p class="muted small">${D.dualStr(all[0])} – ${D.dualStr(all[1])} · ${D.diffDays(all[0], all[1]) + 1} ימים של אתגר</p>
    ${s.continued && r.p2 ? `<div class="phase-title">כל התקופה</div>` : ''}
    ${summaryMembers(all)}
    ${s.continued && r.p2 ? `<div class="phase-title">שלב 1 · עד האירוסין 💍</div>${summaryMembers(r.p1)}<div class="phase-title">שלב 2 · עד החתונה 👰</div>${summaryMembers(r.p2)}` : ''}
    <p class="hand" style="font-size:1.8rem;color:var(--rose-deep)">מזל טוב, ותודה שהייתן פצצות 💣💕</p>
    <button class="btn block" data-close>סגירה</button></div>`, { center: true });
  confetti(320, true);
}

// ---------- מודאל, טוסט, קונפטי ----------
let modalOnClose = null;
function openModal(html, { center = false, onClose = null } = {}) {
  const modal = $('#modal');
  modal.className = 'modal' + (center ? ' center' : '');
  modal.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  modal.hidden = false;
  modalOnClose = onClose;
  modal.onclick = e => { if (e.target === modal || e.target.closest('[data-close]')) closeModal(); };
  return modal.querySelector('.sheet');
}
function closeModal() {
  const modal = $('#modal');
  if (modal.hidden) return;
  modal.hidden = true;
  modal.innerHTML = '';
  const cb = modalOnClose; modalOnClose = null;
  cb && cb();
  if (pendingRender) { pendingRender = false; render(); }
  setTimeout(() => state && checkEvents(), 300);
}
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
}

// ---------- רענון בחצות (כשהאפליקציה פתוחה) ----------
let lastDayKey = D.todayKey();
setInterval(() => {
  if (D.todayKey() !== lastDayKey) { lastDayKey = D.todayKey(); lastThemeKey = ''; applyTheme(); render(); }
}, 60000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && state && D.todayKey() !== lastDayKey) { lastDayKey = D.todayKey(); lastThemeKey = ''; applyTheme(); render(); }
});

// ---------- התראה "יש עדכון" עם כפתור ----------
async function checkUpdate() {
  if (APP_VERSION === 'dev' || document.getElementById('updBar')) return;
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    const { v } = await r.json();
    if (!v || v === APP_VERSION) return;
    const bar = document.createElement('div');
    bar.id = 'updBar';
    bar.innerHTML = '<span>✨ יש עדכון חדש לאפליקציה!</span><button class="btn sm gold" id="updBtn">לעדכן עכשיו 💣</button>';
    document.body.appendChild(bar);
    document.getElementById('updBtn').onclick = () => {
      bar.querySelector('span').textContent = 'מעדכנות… ✨';
      const u = new URL(location.href);
      u.searchParams.set('u', v); // כתובת חדשה = עותק טרי
      location.replace(u);
    };
  } catch { /* בלי אינטרנט – ננסה בפעם הבאה */ }
}
setTimeout(checkUpdate, 4000);
setInterval(checkUpdate, 10 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });

// ---------- משיכה למטה לרענון ----------
(function pullToRefresh() {
  const ind = document.createElement('div');
  ind.id = 'ptr';
  ind.innerHTML = '<span class="ptr-bomb">💣</span><span class="ptr-text">מושכות לרענון…</span>';
  document.body.appendChild(ind);
  let startY = null, dist = 0;
  const LIMIT = 90;
  document.addEventListener('touchstart', e => {
    if (window.scrollY > 0 || !$('#modal').hidden || e.touches.length > 1) { startY = null; return; }
    startY = e.touches[0].clientY; dist = 0;
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (startY === null) return;
    dist = Math.max(0, e.touches[0].clientY - startY);
    if (window.scrollY > 0) { dist = 0; }
    const d = Math.min(dist, LIMIT * 1.4);
    ind.style.transform = `translate(-50%, ${d * .8 - 60}px)`;
    ind.style.opacity = Math.min(1, d / LIMIT);
    ind.querySelector('.ptr-bomb').style.transform = `rotate(${d * 3}deg)`;
    ind.querySelector('.ptr-text').textContent = dist > LIMIT ? 'משחררות ומתפוצצות! 💥' : 'מושכות לרענון…';
  }, { passive: true });
  document.addEventListener('touchend', () => {
    if (startY === null) return;
    if (dist > LIMIT) {
      ind.classList.add('go');
      ind.querySelector('.ptr-text').textContent = 'מרעננות… ✨';
      setTimeout(() => location.reload(), 350);
    } else {
      ind.style.transform = ''; ind.style.opacity = 0;
    }
    startY = null; dist = 0;
  });
})();

boot();
