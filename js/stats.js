// חישובי רצף, אחוזים ושלבים
import { addDays, todayKey, maxKey, minKey, diffDays } from './dates.js?v=mxydw6c2';

export const ckId = (memberId, date) => `${memberId}_${date}`;

export function specialsOn(state, date) {
  return Object.values(state.specials).filter(s => s.date === date);
}
export function isSpecial(state, date) {
  return Object.values(state.specials).some(s => s.date === date);
}
export function isPaused(member, date) {
  return (member.pauses || []).some(p => date >= p.from && (!p.to || date <= p.to));
}

// היום האחרון שנספר באתגר (היום, או יום הסיום אם האתגר הסתיים)
export function lastDay(state) {
  const t = todayKey();
  return state.settings.endedDate ? minKey(t, state.settings.endedDate) : t;
}
export function memberStart(state, m) {
  return maxKey(state.settings.startDate, m.joined || state.settings.startDate);
}

// טווחי השלבים
export function phaseRanges(state) {
  const s = state.settings;
  const end = lastDay(state);
  if (!s.engagedDate) return { p1: [s.startDate, end], p2: null, all: [s.startDate, end] };
  return {
    p1: [s.startDate, s.engagedDate],
    p2: s.continued ? [addDays(s.engagedDate, 1), end] : null,
    all: [s.startDate, end]
  };
}

// מצב של משתתפת ביום מסוים: 'ok' | 'fail' | 'special' | 'paused' | 'none' | 'before' | 'future'
export function dayStatus(state, m, date) {
  if (date < memberStart(state, m)) return 'before';
  if (date > lastDay(state)) return 'future';
  const c = state.checkins[ckId(m.id, date)];
  if (isSpecial(state, date)) return 'special';
  if (c) return c.ok ? 'ok' : 'fail';
  if (isPaused(m, date)) return 'paused';
  return 'none';
}

// רצף נוכחי: ימי הצלחה ברצף. ימים מיוחדים והשהיות לא שוברים ולא נספרים.
// אם היום עוד לא סומן – מתחילים מאתמול.
export function currentStreak(state, m) {
  let d = lastDay(state);
  const start = memberStart(state, m);
  let n = 0;
  if (dayStatus(state, m, d) === 'none') d = addDays(d, -1);
  while (d >= start) {
    const st = dayStatus(state, m, d);
    if (st === 'ok') n++;
    else if (st === 'special' || st === 'paused') { /* דילוג */ }
    else break;
    d = addDays(d, -1);
  }
  return n;
}

export function rangeStats(state, m, range) {
  const res = { ok: 0, fail: 0, special: 0, missed: 0, best: 0, pct: null, days: 0 };
  if (!range) return res;
  let [from, to] = range;
  from = maxKey(from, memberStart(state, m));
  to = minKey(to, lastDay(state));
  let run = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    res.days++;
    const st = dayStatus(state, m, d);
    if (st === 'ok') { res.ok++; run++; res.best = Math.max(res.best, run); }
    else if (st === 'fail') { res.fail++; run = 0; }
    else if (st === 'special') res.special++;
    else if (st === 'none' && d !== todayKey()) { res.missed++; run = 0; }
  }
  const marked = res.ok + res.fail;
  res.pct = marked ? Math.round((res.ok / marked) * 100) : null;
  return res;
}

export function dayNumber(state, date = lastDay(state)) {
  return diffDays(state.settings.startDate, date) + 1;
}

export function activeMembers(state) {
  return Object.values(state.members).filter(m => m.status !== 'removed')
    .sort((a, b) => (a.joined || '').localeCompare(b.joined || '') || (a.ts || 0) - (b.ts || 0));
}

export function nextSpecial(state, from = todayKey()) {
  return Object.values(state.specials).filter(s => s.date >= from).sort((a, b) => a.date.localeCompare(b.date))[0] || null;
}
