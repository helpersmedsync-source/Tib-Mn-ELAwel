// Pure helpers shared by the screens and the data layer.
export const TY = { lec: 'محاضرة', lab: 'عملي', gd: 'GD' };
export const TAGS = ['اتلغت', 'اتأجلت', 'اتقدمت', 'المكان اتغير', 'جزء اتشال', 'جزء اتضاف', 'هاتوا حاجة معاكم', 'فيه تسجيل', 'حاجة غريبة'];
export const LMST = ['محاضرة أونلاين', 'تسجيل محاضرة', 'Quiz', 'Assignment', 'Announcement', 'Formative', 'ملف مختلف', 'حاجة تانية'];
export const SUBJ = ['ANA', 'Physiology', 'BIO', 'Pharma', 'Histology', 'Pathology', 'Micro', 'Para', 'مادة تانية'];
export const ALLG = ['A', 'B', 'C'].flatMap(x => Array.from({ length: 10 }, (_, i) => x + (i + 1)));
export const DEFCFG = { app: 'طب', rep: 'مندوب', repF: 'مندوبة', reps: 'مناديب', adm: 'أدمنز', ta: 'معيد', tan: {}, mod: 'CVS', ms: '2026-12-12' };
// The module's exams. A practical over two days has an end date (e).
// Which week of the module a day falls in, counting the week of ms (its first day) as 1. Weeks start on Saturday.
export const satOf = d => addD(d, -((parse(d).getDay() + 1) % 7));
export function weekNo(d, ms) { if (!isDayS(ms)) return 0; return Math.floor((parse(satOf(d)) - parse(satOf(ms))) / 864e5 / 7 + 0.5) + 1; }
const isDayS = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const ORD = ['الأول', 'التاني', 'التالت', 'الرابع', 'الخامس', 'السادس', 'السابع', 'التامن', 'التاسع', 'العاشر'];
export const weekName = n => n >= 1 && n <= 10 ? 'الأسبوع ' + ORD[n - 1] : n > 10 ? 'الأسبوع ' + n : '';
export const DEFEXAMS = [{ n: 'EOM', d: '2027-01-12' }, { n: 'FOM', d: '2027-01-18' }, { n: 'العملي', d: '2027-01-20', e: '2027-01-21' }];
const isDay = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
// What the settings hold: a list now; an older single date only if someone actually set it.
export function exams(cfg) {
  const x = cfg && cfg.exam;
  if (Array.isArray(x)) return x.filter(e => e && isDay(e.d)).map(e => ({ n: String(e.n || ''), d: e.d, ...(isDay(e.e) && e.e > e.d ? { e: e.e } : {}) })).sort((a, b) => a.d.localeCompare(b.d));
  if (cfg && cfg.examSet && isDay(x)) return [{ n: cfg.mod || '', d: x }];
  return DEFEXAMS.map(e => ({ ...e }));
}
// The exam the countdown points at: the first one that hasn't ended yet.
export function nextExam(list, today) {
  const e = list.find(x => (x.e || x.d) >= today);
  if (!e) return null;
  const days = Math.round((parse(e.d) - parse(today)) / 864e5);
  return { ...e, days: Math.max(0, days), on: today >= e.d };
}
export const DOMAIN = 'tib-app.example.com';

export const taOf = g => ((parseInt(String(g).slice(1), 10) - 1) % 5) + 1;
export const groupsOf = t => ['A', 'B', 'C'].map(x => x + t).concat(['A', 'B', 'C'].map(x => x + (t + 5)));
export const title = s => s.subj + ' ' + (TY[s.type] || s.type);
// A session is for a whole lecture group (grp: 'A'), a TA's pair of lab groups (ta: 1-5 means groups 1 and 6 of A, B and C),
// or a list of subgroups (gs: ['C1', 'C2', …]), like "C1-5" on the faculty's schedule.
export const gsText = gs => { const L0 = gs[0][0], ns = gs.map(g => +g.slice(1)); return gs.every(g => g[0] === L0) && ns.length > 2 && ns.every((n, i) => !i || n === ns[i - 1] + 1) ? L0 + ns[0] + ' لـ ' + L0 + ns[ns.length - 1] : gs.join('، '); };
export const forL = s => Array.isArray(s.gs) && s.gs.length ? (s.gs.length > 1 ? 'جروبات ' : 'جروب ') + gsText(s.gs) : s.grp ? 'جروب ' + s.grp : 'مجموعات ' + s.ta + ' و' + (s.ta + 5);
export const assigned = (s, reps) => Array.isArray(s.gs) && s.gs.length ? reps.filter(r => s.gs.includes(r.g)) : s.grp ? reps.filter(r => r.g[0] === s.grp) : reps.filter(r => taOf(r.g) === s.ta);
export const hits = (s, g) => !!g && (Array.isArray(s.gs) && s.gs.length ? s.gs.includes(g) : s.grp ? g[0] === s.grp : taOf(g) === s.ta);
// "C1-5", "A6-10", "A1,2,3,4" or "B7" as a list of subgroups; null if it isn't one.
export function groupList(tok) {
  const m = String(tok || '').replace(/\s+/g, '').replace(/[–—]/g, '-').toUpperCase().match(/^([ABC])(\d{1,2})(?:-([ABC])?(\d{1,2})|((?:,\d{1,2})+))?$/);
  if (!m || (m[3] && m[3] !== m[1])) return null;
  let ns = [+m[2]];
  if (m[4]) { const a = +m[2], b = +m[4]; if (b < a) return null; ns = Array.from({ length: b - a + 1 }, (_, i) => a + i); }
  else if (m[5]) ns = ns.concat(m[5].split(',').filter(Boolean).map(Number));
  if (ns.some(n => n < 1 || n > 10)) return null;
  return [...new Set(ns)].sort((a, b) => a - b).map(n => m[1] + n);
}
// The part of a session that says who it's for, as one value, to spot the same session twice.
export const whoKey = s => Array.isArray(s.gs) && s.gs.length ? s.gs.join(',') : s.grp || s.ta;
// The group part of a session made from a token: a letter, a 1-5 TA number, or a list of subgroups.
export const whoOf = w => { const gs = groupList(w); if (gs) return { gs }; w = String(w).toUpperCase(); return /^\d$/.test(w) ? { ta: +w } : { grp: w }; };
export const byTime = (a, b) => ((a.d || '') + (a.t || a.tm || '')).localeCompare((b.d || '') + (b.t || b.tm || ''));

export const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addD = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };

export const etext = e => e.t || (e.tags || []).join('، ');

// One session's state, from the entries logged on it and any admin decision.
// A leader can take back what they logged on a session (a "nothing new" tapped by mistake, or a change to edit).
// That's saved as an 'undo' entry naming it; both drop out everywhere, so counts and reminders follow.
// A partner's confirm from before the take-back no longer counts either: it confirmed the old version.
export const UNDOABLE = ['none', 'confirm', 'change', 'add', 'differ'];
const when = e => (e.d || '') + ' ' + (e.tm || '');
export function liveEntries(all) {
  const undos = all.filter(e => e.k === 'undo' && e.of);
  const gone = new Set(undos.map(e => e.r + '|' + e.of));
  const stale = e => e.k === 'confirm' && undos.some(u => u.s === e.s && u.r !== e.r && when(e) <= when(u));
  return all.filter(e => e.k !== 'undo' && !gone.has(e.r + '|' + e.id) && !stale(e));
}
// Only plain web links go on the page.
export const safeUrl = u => (typeof u === 'string' && /^https?:\/\/[^\s<>"']+$/i.test(u.trim()) && u.length < 600) ? u.trim() : '';
// An admin's call on a session. {ok:true} approves what the leaders wrote, {hold:true} waits for the rest;
// neither replaces the leaders' words, so only a real decision counts as one.
export const hard = d => (d && !d.ok && !d.hold) ? d : null;
// need = the leaders the session belongs to. Two agreeing on a change is enough for an admin to approve it
// ('ready', or 'hold' once an admin chose to wait); it goes out by itself once every one of them has confirmed.
export function status(s, es, dec, today, need) {
  if (hard(dec)) return dec.none ? 'none' : 'pub';
  if (!es.length) return s.d > today ? 'later' : 'missing';
  if (es.some(e => e.k === 'differ')) return 'flag';
  const did = new Set(es.map(e => e.r));
  // An admin can approve what one leader wrote without waiting for a second.
  if (did.size < 2) return dec && dec.ok ? (es.some(e => e.k === 'change' || e.k === 'add') ? 'pub' : 'none') : 'wait';
  if (!es.some(e => e.k === 'change' || e.k === 'add')) return 'none';
  // need: the ids of the leaders the session belongs to (or just how many).
  const allIn = !need || (Array.isArray(need) ? need.every(id => did.has(id)) : did.size >= need);
  if ((dec && dec.ok) || allIn) return 'pub';
  return dec && dec.hold ? 'hold' : 'ready';
}
// Did this leader still need to log or confirm this session?
export const owes = (st, es, rid) => st === 'missing' || (['wait', 'ready', 'hold'].includes(st) && !es.some(e => e.r === rid));

// What the open batch page shows for a published session. No rep names.
export function pubSession(s, es, d) {
  const dec = hard(d);
  const base = { kind: 's', ref: s.id, d: s.d, t: s.t || '', title: title(s), subj: s.subj || '', forL: forL(s), grp: s.grp || null, ta: s.ta || null, ...(Array.isArray(s.gs) && s.gs.length ? { gs: s.gs } : {}) };
  if (dec) return { ...base, byAdm: true, txt: dec.txt || '', files: dec.files || [], items: [], ...(dec.ed ? { ed: true } : {}) };
  const items = es.filter(e => e.k === 'change' || e.k === 'add').sort(byTime)
    .map(e => ({ tags: e.tags || [], t: e.t || '', files: e.files || [] }));
  return { ...base, byAdm: false, txt: '', items };
}
export function pubLms(l) {
  return { kind: 'l', ref: l.id, d: l.d, t: l.tm || '', subj: l.subj, lt: l.lt, txt: l.t || '', files: l.files || [], link: safeUrl(l.link), recl: safeUrl(l.recl), ...(l.ed ? { ed: true } : {}) };
}
// What the batch page shows for a published session, as one text an admin can edit.
export function shownText(s, es, d) {
  const dec = hard(d);
  if (dec) return dec.none ? '' : dec.txt || '';
  return es.filter(e => e.k === 'change' || e.k === 'add').sort(byTime).map(etext).filter(Boolean).join('\n');
}
export const shownFiles = (es, d) => { const dec = hard(d); return dec ? dec.files || [] : es.filter(e => e.k === 'change' || e.k === 'add').flatMap(e => e.files || []); };
export const pubFiles = p => (p.files || []).concat(...(p.items || []).map(i => i.files || []));
// Compare two published docs on what the page shows.
export const sameShown = (a, b) => canon(strip(a)) === canon(strip(b));
function strip(p) { if (!p) return null; const { at, ...rest } = p; return rest; }
// Same text for the same data, whatever order the keys come back in from the server.
export function canon(x) {
  if (Array.isArray(x)) return '[' + x.map(canon).join(',') + ']';
  if (x && typeof x === 'object') return '{' + Object.keys(x).sort().filter(k => x[k] !== undefined).map(k => JSON.stringify(k) + ':' + canon(x[k])).join(',') + '}';
  return JSON.stringify(x === undefined ? null : x);
}
// The whole batch page in one list, so a visitor reads one document instead of one per item.
// How many days back the app loads and the batch page shows. Shorter means fewer reads on the free plan.
export const WIN = 14;
// What the open batch page keeps for the whole module, beyond the last two weeks: parts taken out or put off,
// and every published file. old = what the page held before; since = the start of the two-week window; ms = module start.
const CUT_TAGS = ['جزء اتشال', 'اتأجلت', 'اتلغت'];
const CUT_WORDS = /اتشال|اتشالت|اتأجل|ملغي|ملغيه|ملغية|مش عليكم|مش علينا|مش مطلوب/;
export function cutOf(p) {
  const tags = p.byAdm ? [] : [...new Set((p.items || []).flatMap(e => e.tags || []).filter(t => CUT_TAGS.includes(t)))];
  const txt = p.kind === 'l' ? p.txt || '' : p.byAdm ? p.txt || '' : (p.items || []).map(e => e.t).filter(Boolean).join('\n');
  if (!tags.length && !CUT_WORDS.test(txt)) return null;
  return { id: p.id, d: p.d, subj: p.subj || '', title: p.kind === 'l' ? (p.subj + ' · ' + p.lt) : p.title, forL: p.forL || '', tags, txt: txt.slice(0, 600) };
}
export function moduleLists(P, old, since, ms) {
  const keepOld = (xs, key) => (Array.isArray(xs) ? xs : []).filter(x => x.d < since && (!ms || x.d >= ms));
  const R = keepOld(old && old.R).concat(P.map(cutOf).filter(Boolean)).sort(byTime);
  const F = keepOld(old && old.F).concat(P.flatMap(p => pubFiles(p).map(f => ({ id: f.id, k: f.k, name: f.name || '', subj: p.subj || '', d: p.d, ref: p.id })))).sort(byTime);
  const seen = new Set(); const Fu = F.filter(f => !seen.has(f.id) && seen.add(f.id));
  return { R: R.slice(-300), F: Fu.slice(-400) };
}
// Sessions from today on, for the open page's "tomorrow for your group".
export const nextList = (sessions, today, days = 3) => sessions.filter(s => s.d >= today && s.d <= addD(today, days)).sort(byTime)
  .map(s => ({ id: s.id, d: s.d, t: s.t || '', e: s.e || '', subj: s.subj, type: s.type, room: s.room || '', ...(s.grp ? { grp: s.grp } : {}), ...(s.ta ? { ta: s.ta } : {}), ...(Array.isArray(s.gs) && s.gs.length ? { gs: s.gs } : {}) }));
export function pageList(want) {
  let out = Object.keys(want).sort().map(id => ({ id, ...want[id] }));
  while (out.length && JSON.stringify(out).length > 800000) { out.sort(byTime); out = out.slice(1); out.sort((a, b) => a.id < b.id ? -1 : 1); }
  return out;
}

export function growth(r, entries, lms) {
  const days = new Set(entries.filter(e => e.r === r.id).map(e => e.d).concat(lms.filter(l => l.r === r.id).map(l => l.d)));
  return Math.min(5, days.size);
}
export const randDigits = n => { const a = new Uint32Array(n); crypto.getRandomValues(a); return Array.from(a, x => x % 10).join(''); };
export const randKey = n => { const c = 'abcdefghijkmnpqrstuvwxyz23456789'; const a = new Uint32Array(n); crypto.getRandomValues(a); return Array.from(a, x => c[x % c.length]).join(''); };
export const pw = (code, key) => 'tib.' + code + '.' + key;
export const emailOf = key => key + '@' + DOMAIN;

// Week 1 of the CVS module, from Med's schedule photo (lectures only).
export function seedSessions() {
  const S = [];
  const add = (id, d, t, e, subj, type, grp, room) => S.push({ id, d, t, e, subj, type, grp, room });
  const D1 = '2026-12-15', D2 = '2026-12-16', D3 = '2026-12-17';
  add('t1', D1, '08:30', '10:30', 'Pharma', 'lec', 'B', 'Eng.139');
  add('t2', D1, '08:30', '10:30', 'ANA', 'lec', 'A', 'Buss.111');
  add('t3', D1, '10:30', '12:30', 'Pharma', 'lec', 'A', 'Buss.111');
  add('t4', D1, '12:30', '14:30', 'BIO', 'lec', 'B', 'Buss.111');
  add('t5', D1, '14:30', '16:30', 'BIO', 'lec', 'A', 'Buss.111');
  add('w1', D2, '08:30', '10:00', 'Physiology', 'lec', 'A', 'Buss.111');
  add('w2', D2, '08:30', '10:30', 'BIO', 'lec', 'C', 'ENG.439');
  add('w3', D2, '10:00', '11:30', 'Physiology', 'lec', 'C', 'Buss.111');
  add('w4', D2, '12:30', '14:30', 'Pharma', 'lec', 'C', 'Buss.111');
  add('w5', D2, '14:30', '16:30', 'Physiology', 'lec', 'B', 'Buss.111');
  add('h1', D3, '08:30', '10:30', 'ANA', 'lec', 'B', 'Buss.316');
  add('h2', D3, '10:30', '12:30', 'ANA', 'lec', 'C', 'Buss.316');
  return S;
}
export const SEED_GROUPS = ['A1', 'B6', 'C2', 'A7', 'B3', 'C8', 'A4', 'B9', 'C5', 'A10'];

// One line per session: "2026-12-20 08:30 10:30 Pharma lec A Buss.111" (group letter, 1-5 for a TA's lab pair, or subgroups like C1-5 or A1,2,3,4).
export function parseSchedule(text) {
  const out = [], bad = [];
  text.split(/\n+/).map(l => l.trim()).filter(Boolean).forEach(l => {
    const m = l.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2})\s+(\d{1,2}:\d{2})\s+(\S+)\s+(lec|lab|gd)\s+([ABCabc](?:\d{1,2}(?:-[ABCabc]?\d{1,2}|(?:,\d{1,2})+)?)?|[1-5])(?:\s+(.*))?$/);
    if (!m || (/\d/.test(m[6]) && /[A-Za-z]/.test(m[6]) && !groupList(m[6]))) { bad.push(l); return; }
    const p = x => x.padStart(5, '0');
    out.push({ d: m[1], t: p(m[2]), e: p(m[3]), subj: m[4], type: m[5], ...whoOf(m[6]), room: (m[7] || '').trim() || 'لسه' });
  });
  return { out, bad };
}

// Pets a leader can put beside the tree. The keys are saved on their leader document and in the open batch page's tree.
export const PETS = { cat: 'قطة', dog: 'جرو', hamster: 'هامستر', rabbit: 'أرنب', bird: 'عصفورة', owl: 'بومة', crow: 'غراب', eagle: 'نسر', turtle: 'سلحفاة', duck: 'بطة' };
