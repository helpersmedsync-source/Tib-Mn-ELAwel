// طب: read a photo of the week's timetable into schedule lines that an admin checks before adding.
// Reading happens on the phone with Tesseract (free, no account); this file cleans the picture and makes sense of the words.
import * as L from './logic.js';

const DAYS = { sat: 6, sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5 };
const SUBJ = { ana: 'ANA', anat: 'ANA', anatomy: 'ANA', phys: 'Physiology', physio: 'Physiology', physiology: 'Physiology', bio: 'BIO', biochem: 'BIO', biochemistry: 'BIO', b10: 'BIO', pharma: 'Pharma', pharmacology: 'Pharma', histo: 'Histology', histology: 'Histology', path: 'Pathology', patho: 'Pathology', pathology: 'Pathology', micro: 'Micro', microbio: 'Micro', microbiology: 'Micro', mic: 'Micro', para: 'Para', parasit: 'Para', parasito: 'Para', parasitology: 'Para' };
const TYPE = { lecture: 'lec', lec: 'lec', lab: 'lab', labs: 'lab', practical: 'lab', prac: 'lab', gd: 'gd' };
const pad = n => String(n).padStart(2, '0');
// Timetables write afternoon hours as 12.30, 2.30, 4.30: anything before 8 is PM.
const hm = (h, m) => { h = +h; if (h < 8) h += 12; return pad(h) + ':' + pad(m); };

// Black text on white, table lines gone, coloured text and solid header bands kept. Works on canvas ImageData.
export function cleanPixels(px, W, H) {
  const d = new Uint8Array(W * H);
  for (let i = 0, j = 0; i < d.length; i++, j += 4) d[i] = Math.min(px[j], px[j + 1], px[j + 2]) < 140 ? 1 : 0;
  for (let y = 0; y < H; y++) { let s = 0; for (let x = 0; x < W; x++) s += d[y * W + x]; if (s > W * 0.7) for (let x = 0; x < W; x++) d[y * W + x] ^= 1; }
  const minX = Math.floor(W * 0.12), minY = Math.floor(H * 0.08);
  for (let y = 0; y < H; y++) for (let x = 0; x < W;) { if (!d[y * W + x]) { x++; continue; } let e = x; while (e < W && d[y * W + e]) e++; if (e - x >= minX) for (let k = x; k < e; k++) d[y * W + k] = 2; x = e; }
  for (let x = 0; x < W; x++) for (let y = 0; y < H;) { if (!d[y * W + x]) { y++; continue; } let e = y; while (e < H && d[e * W + x]) e++; if (e - y >= minY) for (let k = y; k < e; k++) d[k * W + x] = 2; y = e; }
  for (let i = 0, j = 0; i < d.length; i++, j += 4) { const v = d[i] === 1 ? 0 : 255; px[j] = px[j + 1] = px[j + 2] = v; px[j + 3] = 255; }
}

// The week's dates: "from 15/12 to 17/12/2026", or else the coming week from today.
function weekDates(text, today) {
  const m = text.match(/(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{4}))?[^0-9]{1,12}?(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/);
  let start;
  if (m) start = m[6] + '-' + pad(m[2]) + '-' + pad(m[1]);
  else { const y = text.match(/(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/); start = y ? y[3] + '-' + pad(y[2]) + '-' + pad(y[1]) : today; }
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(start) && !isNaN(L.parse(start));
  return ok ? start : today;
}
const dateFor = (start, dow) => { for (let i = 0; i < 7; i++) { const d = L.addD(start, i); if (L.parse(d).getDay() === dow) return d; } return start; };

// words: [{ text, bbox: { x0, y0, x1, y1 } }] as Tesseract gives them.
export function fromWords(words, today) {
  const W = words.map(w => ({ t: (w.text || w.t || '').replace(/[|‘’'"]/g, '').trim(), b: w.bbox || w.b })).filter(w => w.t);
  const all = W.map(w => w.t).join(' ');
  const start = weekDates(all, today);
  const dayW = W.filter(w => /^[A-Za-z]{3,}$/.test(w.t) && DAYS[w.t.slice(0, 3).toLowerCase()] !== undefined && /day$/i.test(w.t)).sort((a, b) => a.b.y0 - b.b.y0);
  if (!dayW.length) return { lines: [], unread: [], why: 'nodays' };
  const lh = Math.max(20, ...dayW.map(w => w.b.y1 - w.b.y0));
  const top = dayW[0].b.y0 - lh;
  // Time columns from the header row above the first day.
  const head = W.filter(w => w.b.y1 <= top + lh * 0.5 && /\d{1,2}[.:]?\d{2}/.test(w.t)).sort((a, b) => a.b.x0 - b.b.x0);
  const cols = [];
  head.forEach(w => { const c = cols[cols.length - 1]; if (c && w.b.x0 - c.x1 < lh * 1.5) { c.t += ' ' + w.t; c.x1 = w.b.x1; } else cols.push({ x0: w.b.x0, x1: w.b.x1, t: w.t }); });
  let prevEnd = null;
  cols.forEach(c => {
    const ts = [...c.t.matchAll(/(\d{1,2})[.:](\d{2})/g)].map(m => hm(m[1], m[2]));
    let s = ts.length >= 2 ? ts[0] : prevEnd, e = ts.length >= 2 ? ts[1] : ts[0];
    if (!s && ts.length === 1) s = ts[0];
    if (!e || e <= s) { const [h, m] = (s || '08:30').split(':').map(Number); e = pad(h + 2) + ':' + pad(m); }
    c.s = s || '08:30'; c.e = e; prevEnd = e;
  });
  const leftEdge = cols.length ? cols[0].x0 - lh * 1.5 : Math.max(...dayW.map(w => w.b.x1)) + lh;
  const colOf = x => { let k = -1; cols.forEach((c, i) => { if (x >= c.x0 - lh * 1.5) k = i; }); return k; };
  const lines = [], unread = [];
  dayW.forEach((dw, r) => {
    const y0 = dw.b.y0 - lh * 0.8, y1 = r + 1 < dayW.length ? dayW[r + 1].b.y0 - lh * 0.8 : Infinity;
    const date = dateFor(start, DAYS[dw.t.slice(0, 3).toLowerCase()]);
    const inRow = W.filter(w => w !== dw && w.b.y0 >= y0 && w.b.y0 < y1 && w.b.x0 >= leftEdge);
    const byCol = {};
    inRow.forEach(w => { const k = colOf(w.b.x0); (byCol[k] = byCol[k] || []).push(w); });
    Object.entries(byCol).forEach(([k, ws]) => {
      ws.sort((a, b) => Math.abs(a.b.y0 - b.b.y0) < lh * 0.5 ? a.b.x0 - b.b.x0 : a.b.y0 - b.b.y0);
      const txt = ws.map(w => w.t).join(' ').replace(/\s+/g, ' ');
      const col = cols[+k] || { s: '08:30', e: '10:30' };
      const re = /(?:from\s*(\d{1,2})[.:](\d{2})\s*[:\-–to]*\s*(\d{1,2})[.:](\d{2})\s*)?([A-Za-z0-9]+)\s+(lectures?|lec|labs?|practical|prac|gd)\s+(?:group\s*|grp\s*)?([ABCabc]\s*\d{1,2}(?:\s*[-–]\s*\d{1,2}|(?:\s*,\s*\d{1,2})+)|[ABCabc](?:\s*\d{1,2})?|\d{1,2})\b\s*(?:\(\s*([^)]*?)\s*\))?/gi;
      let m, any = false;
      while ((m = re.exec(txt))) {
        const subj = SUBJ[m[5].toLowerCase()] || m[5];
        const type = TYPE[m[6].toLowerCase()] || 'lec';
        let w = m[7].replace(/\s+/g, '').replace(/–/g, '-').toUpperCase();
        // "C1-5" or "A1,2,3,4" stays a list of subgroups; a single "C3" means that TA's pair, as before.
        if (L.groupList(w) && /[-,]/.test(w)) { /* keep */ } else if (/^[ABC]\d+$/.test(w)) w = String(L.taOf(w)); else if (/^\d+$/.test(w)) w = String(((+w - 1) % 5) + 1);
        const s = m[1] ? hm(m[1], m[2]) : col.s, e = m[3] ? hm(m[3], m[4]) : col.e;
        const room = (m[8] || '').replace(/\s+/g, '') || 'لسه';
        lines.push(date + ' ' + s + ' ' + e + ' ' + subj + ' ' + type + ' ' + w + ' ' + room);
        any = true;
      }
      if (!any && /[A-Za-z]{3,}/.test(txt)) unread.push(dw.t + ': ' + txt);
    });
  });
  lines.sort();
  return { lines, unread, start };
}

// Load Tesseract from its public CDN the first time an admin uses this, then read the picture.
let tess = null;
function loadTess() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!tess) tess = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'; s.onload = () => ok(window.Tesseract); s.onerror = () => { tess = null; no(Object.assign(new Error('ocr'), { code: 'ocr/load' })); }; document.head.appendChild(s); });
  return tess;
}
export async function readPhoto(file, today, onStep) {
  onStep && onStep('بيجهز الصورة…');
  const bmp = await createImageBitmap(file);
  const k = Math.min(2.5, 3200 / Math.max(bmp.width, bmp.height));
  const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
  const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(bmp, 0, 0, cv.width, cv.height);
  const id = cx.getImageData(0, 0, cv.width, cv.height); cleanPixels(id.data, cv.width, cv.height); cx.putImageData(id, 0, 0);
  onStep && onStep('بيحمل القارئ (أول مرة بس)…');
  const T = await loadTess();
  const worker = await T.createWorker('eng');
  try {
    onStep && onStep('بيقرا الجدول…');
    const { data } = await worker.recognize(cv);
    return fromWords(data.words || [], today);
  } finally { worker.terminate(); }
}
