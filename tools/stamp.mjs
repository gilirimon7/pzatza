// מסמן גרסה חדשה לכל הקבצים, כדי שהטלפונים יורידו את העדכון ולא ישתמשו בעותק ישן.
// הרצה לפני כל העלאה: node tools/stamp.mjs   (מתוך תיקיית האפליקציה)
import fs from 'fs';
const V = Date.now().toString(36);
for (const f of fs.readdirSync('js').filter(f => f.endsWith('.js'))) {
  const p = 'js/' + f;
  let s = fs.readFileSync(p, 'utf8');
  s = s.replace(/(from '\.\/[\w-]+\.js)(\?v=\w+)?'/g, `$1?v=${V}'`);
  s = s.replace(/const APP_VERSION = '[^']*';/, `const APP_VERSION = '${V}';`);
  fs.writeFileSync(p, s);
}
let h = fs.readFileSync('index.html', 'utf8');
h = h.replace(/js\/app\.js(\?v=\w+)?"/, `js/app.js?v=${V}"`).replace(/style\.css(\?v=\w+)?"/, `style.css?v=${V}"`);
fs.writeFileSync('index.html', h);
fs.writeFileSync('version.json', JSON.stringify({ v: V }) + '\n');
console.log('version', V);
