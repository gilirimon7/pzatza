// יוצר קובצי יומן (ics) לתזכורת יומית – אחד לכל רבע שעה ביממה.
// הרצה: node tools/make-reminders.mjs   (מתוך תיקיית האפליקציה)
import fs from 'fs';
const URL = 'https://gilirimon7.github.io/pzatza/';
fs.mkdirSync('reminders', { recursive: true });

// קיפול שורות לפי התקן (עד 75 בתים לשורה, בלי לשבור תווים)
function fold(line) {
  const out = []; let cur = '', bytes = 0;
  for (const ch of line) {
    const b = Buffer.byteLength(ch);
    if (bytes + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; bytes = 0; }
    cur += ch; bytes += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}

for (let h = 0; h < 24; h++) for (const m of [0, 15, 30, 45]) {
  const hhmm = String(h).padStart(2, '0') + String(m).padStart(2, '0');
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//pzatza//reminder//HE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:pzatza-reminder-${hhmm}@pzatza`,
    'DTSTAMP:20261220T000000Z',
    `DTSTART:20261220T${hhmm}00`,
    'DURATION:PT5M',
    'RRULE:FREQ=DAILY',
    'SUMMARY:💣💍 פצצה לחתונה – לסמן את היום!',
    `DESCRIPTION:הצלחת היום? נכנסות לסמן 👉 ${URL}`,
    `URL:${URL}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:זמן לסמן בפצצה לחתונה 💍', 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'
  ];
  fs.writeFileSync(`reminders/${hhmm}.ics`, lines.map(fold).join('\r\n') + '\r\n');
}
console.log('done');
