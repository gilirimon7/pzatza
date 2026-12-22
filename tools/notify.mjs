// שולח התראה לטלפון למי שעוד לא סימנה היום, בשעה שבחרה (ברירת מחדל 23:00, שעון ישראל).
// רץ אוטומטית ב-GitHub Actions כל רבע שעה. צריך את הסוד FIREBASE_SERVICE_ACCOUNT.
// בדיקה ידנית: TEST_NAME="גילי" שולח לה התראת ניסיון מיד. DRY_RUN=1 – רק מדפיס, לא שולח.
import crypto from 'crypto';

const CHALLENGE = 'pzatza-2026';
const APP_URL = 'https://gilirimon7.github.io/pzatza/';
const DEFAULT_TIME = '23:00';
const DRY = process.env.DRY_RUN === '1';
const TEST_NAME = (process.env.TEST_NAME || '').trim();

const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || '{}');
if (!sa.client_email || !sa.private_key) { console.log('עוד לא הוגדר הסוד FIREBASE_SERVICE_ACCOUNT – מדלגות'); process.exit(0); }
const PROJECT = sa.project_id;
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/challenges/${CHALLENGE}`;

// ---------- הרשאה (JWT של חשבון השירות) ----------
async function accessToken() {
  const now = Math.floor(Date.now() / 1000);
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({
    iss: sa.client_email, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
    scope: 'https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/datastore'
  });
  const sig = crypto.createSign('RSA-SHA256').update(unsigned).sign(sa.private_key, 'base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${sig}` })
  });
  const j = await r.json();
  if (!j.access_token) throw new Error('auth failed: ' + JSON.stringify(j));
  return j.access_token;
}

// ---------- Firestore ----------
const val = v => {
  if (!v) return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(val);
  if ('mapValue' in v) return obj(v.mapValue.fields || {});
  return undefined;
};
const obj = f => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, val(v)]));
const toVal = x => Array.isArray(x) ? { arrayValue: { values: x.map(toVal) } } : typeof x === 'boolean' ? { booleanValue: x } : { stringValue: String(x) };

let TOKEN;
const H = () => ({ Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' });
async function list(col) {
  const out = {}; let page = '';
  do {
    const r = await fetch(`${BASE}/${col}?pageSize=300${page ? '&pageToken=' + page : ''}`, { headers: H() });
    const j = await r.json();
    for (const d of j.documents || []) out[d.name.split('/').pop()] = obj(d.fields || {});
    page = j.nextPageToken || '';
  } while (page);
  return out;
}
async function getDoc(path) {
  const r = await fetch(`${BASE}/${path}`, { headers: H() });
  if (r.status === 404) return null;
  return obj((await r.json()).fields || {});
}
async function patch(path, fields) {
  if (DRY) return console.log('  [dry] patch', path, fields);
  const mask = Object.keys(fields).map(k => 'updateMask.fieldPaths=' + k).join('&');
  const body = { fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, toVal(v)])) };
  const r = await fetch(`${BASE}/${path}?${mask}`, { method: 'PATCH', headers: H(), body: JSON.stringify(body) });
  if (!r.ok) console.error('  patch failed', r.status, await r.text());
}

// ---------- שעון ישראל ----------
function israelNow() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short'
  }).formatToParts(new Date()).map(x => [x.type, x.value]));
  const dow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  return { date: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}`, hour: Number(p.hour), dow };
}

// ---------- ההודעות ----------
const MSGS = [
  '{name}, עוד לא סימנת היום! העוגייה כבר חושבת שניצחה 🍪😏',
  'פצצה, איפה את? 💣 יום שלם בלי סימון – גם השמלה מתחילה לדאוג 👗',
  '{name}! הרצף שלך מחכה לך כמו כלה מתחת לחופה 💍 סמני כבר',
  'תזכורת עדינה (בערך): נו, סמני כבר 😤🔔',
  'הנצנצים על השמלה לא יוסיפו את עצמם, {name} ✨',
  'החטיפים מרכלים שנעלמת. תראי להם מי פה הבוסית 😎',
  'עוד דקה ונגמר היום – מה היה? הצלחה? נפילה? ספרי לנו! 📝',
  '{name}, האפליקציה מתגעגעת. גם הבורקס, אבל אותו לא שואלים 🥐'
];
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

async function send(token, m, test) {
  const body = (test ? '🧪 התראת ניסיון: ' : '') + pick(MSGS).replace(/\{name\}/g, m.name);
  const message = {
    token,
    notification: { title: 'פצצה לחתונה 💣💍', body },
    webpush: {
      notification: { icon: APP_URL + 'icons/icon-192.png', dir: 'rtl', lang: 'he' },
      fcm_options: { link: APP_URL + '?me=' + m.id }
    }
  };
  if (DRY) { console.log('  [dry] send to', m.name, '→', body); return 'ok'; }
  const r = await fetch(`https://fcm.googleapis.com/v1/projects/${PROJECT}/messages:send`, { method: 'POST', headers: H(), body: JSON.stringify({ message }) });
  if (r.ok) return 'ok';
  const txt = await r.text();
  console.error('  send failed', r.status, txt.slice(0, 300));
  return (r.status === 404 || /UNREGISTERED|registration-token-not-registered|INVALID_ARGUMENT/.test(txt)) ? 'dead' : 'error';
}

// ---------- הלוגיקה ----------
TOKEN = await accessToken();
const now = israelNow();
const settings = await getDoc('meta/settings');
const members = await list('members');
console.log('שעון ישראל:', now.date, now.hm, '| משתתפות:', Object.keys(members).length);

let targets = [];
if (TEST_NAME) {
  targets = Object.entries(members).filter(([, m]) => m.name === TEST_NAME && m.status !== 'removed').map(([id, m]) => ({ ...m, id }));
  if (!targets.length) console.log('לא נמצאה משתתפת בשם', TEST_NAME);
} else {
  if (!settings || settings.phase === 'done') { console.log('האתגר לא פעיל'); process.exit(0); }
  if (now.date < settings.startDate) { console.log('האתגר עוד לא התחיל'); process.exit(0); }
  if ((now.dow === 5 && now.hour >= 15) || (now.dow === 6 && now.hour < 18)) { console.log('שבת – בלי התראות'); process.exit(0); }
  const specials = Object.values(await list('specials'));
  if (specials.some(s => s.date === now.date)) { console.log('יום חגיגה – בלי התראות'); process.exit(0); }
  for (const [id, m] of Object.entries(members)) {
    const why = [];
    if (m.status !== 'active') why.push('לא פעילה');
    if (!(m.pushTokens || []).length) why.push('בלי התראות');
    if ((m.joined || '') > now.date) why.push('עוד לא הצטרפה');
    if ((m.pauses || []).some(p => now.date >= p.from && (!p.to || now.date <= p.to))) why.push('בהפסקה');
    if (now.hm < (m.pushTime || DEFAULT_TIME)) why.push('עוד לא הגיעה השעה');
    if (m.lastPushDate === now.date) why.push('כבר קיבלה היום');
    if (!why.length && await getDoc(`checkins/${id}_${now.date}`)) why.push('כבר סימנה');
    console.log(`- ${m.name}: ${why.length ? 'דילוג (' + why.join(', ') + ')' : 'שולחות!'}`);
    if (!why.length) targets.push({ ...m, id });
  }
}

for (const m of targets) {
  const alive = [];
  let sent = 0;
  for (const t of m.pushTokens || []) {
    const res = await send(t, m, Boolean(TEST_NAME));
    if (res !== 'dead') alive.push(t);
    if (res === 'ok') sent++;
  }
  console.log(`  ${m.name}: נשלחו ${sent} התראות`);
  const upd = {};
  if (!TEST_NAME && sent) upd.lastPushDate = now.date;
  if (alive.length !== (m.pushTokens || []).length) { upd.pushTokens = alive; upd.pushOn = alive.length > 0; }
  if (Object.keys(upd).length) await patch(`members/${m.id}`, upd);
}
console.log('סיום ✔');
