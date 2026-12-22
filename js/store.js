// שכבת הנתונים: Firebase (ענן, משותף) או localStorage (מצב ניסיון)
import { firebaseConfig, CHALLENGE_ID, DEFAULTS } from './config.js?v=mxye60uw';

const COLS = ['members', 'checkins', 'specials', 'events'];

function defaultSettings() {
  return { startDate: DEFAULTS.startDate, targetDate: DEFAULTS.targetDate, phase: 'p1', engagedDate: null, weddingDate: null, endedDate: null };
}
function emptyState() {
  return { settings: null, members: {}, checkins: {}, specials: {}, events: {} };
}

export const isCloud = () => Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

export async function createStore(onChange) {
  return isCloud() ? createFirebaseStore(onChange) : createLocalStore(onChange);
}

// ---------------- מצב ניסיון: שמירה מקומית ----------------
function createLocalStore(onChange) {
  const KEY = 'pzatza-local-' + CHALLENGE_ID;
  const chan = 'BroadcastChannel' in window ? new BroadcastChannel(KEY) : null;
  const load = () => {
    try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
  };
  let state = load();
  if (!state || !state.settings) {
    state = emptyState();
    state.settings = defaultSettings();
    for (const s of DEFAULTS.specials) state.specials[s.id] = { ...s, by: null, ts: Date.now() };
  }
  const save = () => {
    localStorage.setItem(KEY, JSON.stringify(state));
    chan && chan.postMessage('x');
    emit();
  };
  const emit = () => onChange(structuredClone(state));
  const reload = () => { const s = load(); if (s) { state = s; emit(); } };
  chan && (chan.onmessage = reload);
  window.addEventListener('storage', e => { if (e.key === KEY) reload(); });
  save();
  return {
    mode: 'local',
    async set(col, id, data) { state[col][id] = data; save(); },
    async update(col, id, patch) { state[col][id] = { ...(state[col][id] || {}), ...patch }; save(); },
    async remove(col, id) { delete state[col][id]; save(); },
    async setSettings(patch) { state.settings = { ...state.settings, ...patch }; save(); }
  };
}

// ---------------- ענן: Firebase Firestore ----------------
async function createFirebaseStore(onChange) {
  const V = '10.12.2';
  const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
  const fs = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`);
  const app = initializeApp(firebaseConfig);
  const db = fs.getFirestore(app);
  const base = ['challenges', CHALLENGE_ID];
  const settingsRef = fs.doc(db, ...base, 'meta', 'settings');
  const colRef = c => fs.collection(db, ...base, c);
  const docRef = (c, id) => fs.doc(db, ...base, c, id);

  const state = emptyState();
  let seeded = false;
  // מחכות שגם ההגדרות וגם רשימת המשתתפות ייטענו, כדי לא להציג לרגע את מסך ההצטרפות
  const loaded = new Set();
  const emit = () => { if (state.settings && loaded.has('members')) onChange(structuredClone(state)); };

  // פתיחה ראשונה בהחלט: יוצרים הגדרות ותאריכים מיוחדים, פעם אחת בלבד
  async function seedIfNeeded() {
    if (seeded) return; seeded = true;
    await fs.runTransaction(db, async tx => {
      const snap = await tx.get(settingsRef);
      if (snap.exists()) return;
      tx.set(settingsRef, defaultSettings());
      for (const s of DEFAULTS.specials) tx.set(docRef('specials', s.id), { ...s, by: null, ts: Date.now() });
    });
  }

  fs.onSnapshot(settingsRef, snap => {
    if (snap.exists()) { state.settings = snap.data(); emit(); }
    else if (!snap.metadata.fromCache) seedIfNeeded().catch(e => console.error(e));
  }, err => onError(err));

  for (const c of COLS) {
    fs.onSnapshot(colRef(c), snap => {
      const obj = {};
      snap.forEach(d => { obj[d.id] = d.data(); });
      state[c] = obj;
      loaded.add(c);
      emit();
    }, err => onError(err));
  }

  function onError(err) {
    console.error(err);
    window.dispatchEvent(new CustomEvent('store-error', { detail: err.message }));
  }

  return {
    mode: 'cloud',
    set: (col, id, data) => fs.setDoc(docRef(col, id), data),
    update: (col, id, patch) => fs.setDoc(docRef(col, id), patch, { merge: true }),
    remove: (col, id) => fs.deleteDoc(docRef(col, id)),
    setSettings: patch => fs.setDoc(settingsRef, patch, { merge: true })
  };
}
