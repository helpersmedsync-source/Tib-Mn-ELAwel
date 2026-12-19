import * as L from './logic.js';
import { readPhoto } from './schedocr.js';
import { makeTree, leafMini, petSvg } from './tree.js';

const S = { cfg: null, owner: undefined, login: { g: {}, a: {} }, tree: { L: [] }, vase: { n: 0 }, pubItems: [], user: undefined, me: undefined, reps: [], admins: [], sessions: [], entries: [], lms: [], msgs: [], upd: null, dec: {}, att: {}, codes: {}, loaded: {} };
let api = null;
export const _S = S;

// ---------- small helpers ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TODAY = () => L.iso(new Date());
const TMR = () => L.addD(TODAY(), 1);
const dfull = s => L.parse(s).toLocaleDateString('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });
const rel = s => s === TODAY() ? 'النهارده' : s === TMR() ? 'بكرة' : s === L.addD(TODAY(), -1) ? 'امبارح' : dfull(s);
const ft = t => { if (!t) return ''; let [h, m] = t.split(':').map(Number); const p = h < 12 ? 'ص' : 'م'; h = h % 12 || 12; return h + ':' + String(m).padStart(2, '0') + ' ' + p; };
const nowT = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const C = () => ({ ...L.DEFCFG, ...(S.cfg || {}), tan: { ...((S.cfg && S.cfg.tan) || {}) } });
const gx = (r, m, f) => r && r.f ? f : m;
const fn = r => (r && r.name ? r.name.split(' ')[0] : '؟');
const wR = () => C().rep;
const wRs = () => 'ال' + C().reps;
const wA = () => 'ال' + C().adm;
const wT = () => 'ال' + C().ta;
const lA = () => (/^ل/.test(C().adm) ? 'ل' : 'لل') + C().adm;
const REPS = () => S.reps.filter(r => !r.off);
const rep = id => S.reps.find(r => r.id === id) || (a => a ? { id, name: a.name, g: wA().replace(/^ال/, ''), f: 0, adm: true } : null)(S.admins.find(a => a.id === id)) || { id, name: 'حد اتشال', g: '-', f: 0 };
const mate = r => REPS().find(x => L.taOf(x.g) === L.taOf(r.g) && x.id !== r.id) || null;
const isAdm = () => !!S.me && (S.me.role === 'owner' || S.me.role === 'admin');
const isOwner = () => !!S.me && S.me.role === 'owner';
const meAdm = () => isAdm() ? S.admins.find(a => a.id === S.me.id) : null;
const meRep = () => S.me && S.me.role === 'rep' ? S.reps.find(r => r.id === S.me.id && !r.off) : null;
const can = k => { if (isOwner()) return true; const a = meAdm(); return !!(a && a.perms && a.perms[k]); };
// Settings switches the owner can give each admin. 'names' is the older switch that covered all three kinds of names.
const PERMS = [['reps', () => 'تعديل وتوزيع ' + wRs()], ['app', () => 'اسم التطبيق'], ['module', () => 'الموديول ومعاد الامتحان'], ['roles', () => 'أسامي الأدوار (' + C().rep + '، ' + C().adm + '…)'], ['anames', () => 'أسامي ' + wA()], ['tan', () => 'أسامي ' + C().ta], ['upd', () => 'تنبيه للكل إن فيه تحديث'], ['lead', () => 'يفتح شاشة ' + wRs() + ' ويسجل ويأكد زيهم'], ['schedph', () => 'يضيف الجدول من صورة'], ['pubed', () => 'يعدّل ويضيف على اللي اتنشر للدفعة'], ['del', () => 'يمسح خالص أي حاجة اتبعتت ومستنية قرار'], ['pin', () => 'يثبت إعلان فوق صفحة الدفعة']];
const PGROUPS = [['الناس', ['reps', 'lead', 'anames', 'tan', 'roles']], ['اللي بيتنشر للدفعة', ['pubed', 'del', 'pin', 'upd', 'schedph']], ['التطبيق', ['app', 'module']]];
const canN = k => can(k) || can('names');
const canSet = () => isOwner() || ['app', 'module', 'upd'].some(can) || ['roles', 'anames', 'tan'].some(canN);
const ents = id => S.entries.filter(e => e.s === id).sort(L.byTime);
const stOf = s => L.status(s, ents(s.id), S.dec[s.id], TODAY(), L.assigned(s, REPS()).map(x => x.id));
const KIND_LAB = { missing: 'ناقص', wait: 'مستني تأكيد', ready: 'اتأكد من اتنين', hold: 'مستني الباقي', flag: 'اختلاف', pub: 'اتنشر', none: 'مفيش جديد', later: 'جاية' };
const link = () => location.origin + location.pathname;

function errMsg(e) {
  const c = String(e && (e.code || e.message) || '');
  if (c.includes('permission-denied')) return 'مش مسموحلك تعمل ده';
  if (c.includes('unavailable') || c.includes('network')) return 'مفيش نت دلوقتي، جرب تاني';
  if (c.includes('too-many-requests')) return 'محاولات كتير، استنى شوية وجرب تاني';
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) return 'الكود مش مظبوط، جرب تاني';
  if (c.includes('email-already-in-use')) return 'الاسم ده متاخد، اختار اسم تاني';
  if (c.includes('owner-exists')) return 'فيه مالك متسجل خلاص';
  return 'حصلت مشكلة، جرب تاني (' + c.slice(0, 40) + ')';
}
const OFFQ = '، وهيترفع لوحده أول ما النت يرجع';
const offNow = () => !api.syncState().online;
async function run(p, ok) {
  // With no connection Firestore keeps the change on the phone and only answers once it reaches the server, so don't wait for it.
  if (offNow()) { Promise.resolve(p).catch(e => { console.error(e); toast(errMsg(e)); }); if (ok) toast(ok + OFFQ); return undefined; }
  try { const v = await p; if (ok) toast(ok); return v; } catch (e) { console.error(e); toast(errMsg(e)); return undefined; }
}
// ---------- the small status in the header ----------
let newVer = false;
function paintSync() {
  const el = document.getElementById('sync'); if (!el || !api) return;
  const { online, pending } = api.syncState();
  const [cls, txt] = newVer ? ['new', 'نسخة جديدة: دوس هنا'] : !online ? ['off', pending ? 'مفيش نت، فيه حاجات مستنية' : 'مفيش نت'] : pending ? ['up', 'بيرفع…'] : ['ok', 'متحدّث'];
  el.className = 'sync ' + cls; el.textContent = txt; el.hidden = false;
}
function syncInfo() {
  if (newVer) { location.reload(); return; }
  const { online, pending } = api.syncState();
  toast(!online ? 'مفيش نت دلوقتي. إنت شايف آخر حاجة اتحملت، واللي تسجله بيتحفظ على موبايلك ويترفع لوحده أول ما النت يرجع والتطبيق مفتوح.'
    : pending ? 'متوصل، وبيرفع آخر حاجات سجلتها.' : 'متوصل، وكل اللي قدامك هو آخر حاجة، وكل اللي سجلته اترفع.');
}

// ---------- files ----------
const URLS = new Map();
async function fileUrl(id) {
  if (URLS.has(id)) return URLS.get(id);
  const p = api.getFileBlob(id).then(b => b ? URL.createObjectURL(b) : null).catch(() => null);
  URLS.set(id, p);
  const u = await p; if (!u) URLS.delete(id); else READY.set(id, u); return u;
}
// Files already loaded on this phone go straight into the page, so a picture doesn't blink out and back on every update.
const READY = new Map();
function attHtml(list) {
  if (!list || !list.length) return '';
  return '<div class="att">' + list.map(f =>
    f.k === 'voice' ? '<audio controls preload="none" data-f="' + esc(f.id) + '" aria-label="رسالة صوتية"></audio>' :
    f.k === 'photo' ? '<img alt="صورة مرفقة" class="ph" data-f="' + esc(f.id) + '" data-act="photo"' + (READY.has(f.id) ? ' src="' + esc(READY.get(f.id)) + '"' : '') + '>' :
    '<button type="button" class="pdfchip" data-act="pdf" data-f="' + esc(f.id) + '" data-n="' + esc(f.name) + '"><b>PDF</b><span>' + esc(f.name) + '</span></button>').join('') + '</div>';
}
function linksHtml(l) {
  const a = L.safeUrl(l.link), b = L.safeUrl(l.recl);
  if (!a && !b) return '';
  const one = (u, t) => '<a class="btn ghost" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + t + '</a>';
  return '<div class="row">' + (a ? one(a, 'لينك المحاضرة') : '') + (b ? one(b, 'التسجيل') : '') + '</div>';
}
function grow(t) { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }
function hydrate() {
  app().querySelectorAll('textarea').forEach(t => { if (t.value) grow(t); });
  app().querySelectorAll('audio[data-f],img[data-f]').forEach(async el => {
    const u = await fileUrl(el.dataset.f);
    if (u) el.src = u; else { const n = document.createElement('span'); n.className = 'sm mute'; n.textContent = 'الملف ده مش متاح دلوقتي'; el.replaceWith(n); }
  });
  app().querySelectorAll('audio[data-u],img[data-u]').forEach(el => { el.src = el.dataset.u; });
}
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/'; let pdfp = null;
const loadS = src => new Promise((ok, no) => { const e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = no; document.head.appendChild(e); });
function pdfLib() { if (!pdfp) { pdfp = loadS(PDFJS + 'pdf.min.js').then(() => loadS(PDFJS + 'pdf.worker.min.js')).then(() => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; return window.pdfjsLib; }); pdfp.catch(() => { pdfp = null; }); } return pdfp; }
async function showPdf(id, name) {
  const ov = document.getElementById('ov');
  ov.innerHTML = '<div class="pdfv"><div class="pdfh"><b>' + esc(name) + '</b><span><a class="btn" id="pdfDl" download="' + esc(name) + '" hidden>حمّل</a> <button class="btn" data-act="ovclose">قفل</button></span></div><div id="pdfPages"><p style="color:#fff">بيفتح الملف…</p></div></div>'; ov.classList.add('on');
  const box = document.getElementById('pdfPages');
  try {
    const u = await fileUrl(id); if (!u) throw new Error('nofile');
    const dl = document.getElementById('pdfDl'); if (dl) { dl.href = u; dl.hidden = false; }
    const b = await (await fetch(u)).arrayBuffer();
    const lib = await pdfLib();
    const docu = await lib.getDocument({ data: new Uint8Array(b), isEvalSupported: false }).promise;
    box.innerHTML = ''; const W = Math.min(box.clientWidth || 340, 700), n = Math.min(docu.numPages, 30);
    for (let i = 1; i <= n; i++) {
      if (!ov.classList.contains('on')) return;
      const pg = await docu.getPage(i); const sc = W / pg.getViewport({ scale: 1 }).width; const vp = pg.getViewport({ scale: sc * Math.min(2, window.devicePixelRatio || 1) });
      const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; cv.style.width = W + 'px'; cv.setAttribute('aria-label', 'صفحة ' + i); box.appendChild(cv);
      await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
    }
    if (docu.numPages > n) box.insertAdjacentHTML('beforeend', '<p style="color:#fff">ودي أول ' + n + ' صفحة من ' + docu.numPages + '. حمّل الملف عشان تشوفه كله.</p>');
  } catch (x) { box.innerHTML = '<p style="color:#fff">مش قادر أعرض الملف هنا دلوقتي. جرب تاني وإنت متصل بالنت، أو دوس حمّل.</p>'; }
}
function showPhoto(src) {
  const ov = document.getElementById('ov');
  ov.innerHTML = '<div class="pdfv"><div class="pdfh"><b>صورة</b><button class="btn" data-act="ovclose">قفل</button></div><img alt="صورة مرفقة" src="' + esc(src) + '" style="max-width:100%;display:block;margin:auto;border-radius:10px"></div>';
  ov.classList.add('on');
}
function shrink(file) {
  return new Promise((ok, no) => {
    const u = URL.createObjectURL(file); const im = new Image();
    im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(b => b ? ok(b) : no(), 'image/jpeg', 0.75); };
    im.onerror = () => { URL.revokeObjectURL(u); no(); }; im.src = u;
  });
}

// ---------- recording ----------
let rec = null;
const fmtS = n => Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
function stopRec(keep) { if (!rec) return; rec.keep = keep; try { rec.mr.stop(); } catch (x) {} }
async function toggleRec() {
  if (rec) { stopRec(true); return; }
  const fallback = () => { toast('المايك مش متاح، اختار تسجيل من الموبايل'); const i = document.getElementById('voiceIn'); if (i) i.click(); };
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) return fallback();
  let strm; try { strm = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (x) { return fallback(); }
  let mr; try { mr = new MediaRecorder(strm, { audioBitsPerSecond: 32000 }); } catch (x) { mr = new MediaRecorder(strm); }
  const ch = [];
  rec = { mr, secs: 0, keep: true, t: setInterval(() => { if (!rec) return; rec.secs++; const b = document.querySelector('[data-act=rec]'); if (b) b.textContent = 'وقّف التسجيل ' + fmtS(rec.secs); if (rec.secs >= 900) stopRec(true); }, 1000) };
  mr.ondataavailable = e => { if (e.data && e.data.size) ch.push(e.data); };
  mr.onstop = () => {
    const r0 = rec; rec = null; clearInterval(r0.t); strm.getTracks().forEach(t => t.stop());
    if (!r0.keep || !pend) { render(true); return; }
    const b = new Blob(ch, { type: mr.mimeType || 'audio/webm' });
    pend.files.push({ blob: b, k: 'voice', name: 'تسجيل ' + fmtS(r0.secs), u: URL.createObjectURL(b) }); render(true); toast('الصوت اتسجل');
  };
  mr.start(); render(true);
}

// ---------- forms ----------
let openF = null, pend = null, busy = false;
const newPend = () => ({ tags: [], text: '', photo: null, files: [], kept: [], subj: 'Pharma', lt: 'محاضرة أونلاين', link: '', recl: '' });
const formOk = k => !!(pend && !busy && (pend.text.trim() || pend.photo || pend.files.length || pend.kept.length || (k !== 'lms' && pend.tags.length) || (k === 'lms' && (L.safeUrl(pend.link) || L.safeUrl(pend.recl)))));
// Voice, photo, PDF and audio-file buttons, and what's attached so far. Used by every form that takes files.
function fileRow() {
  return '<div class="row" style="margin-top:8px"><button type="button" class="file' + (rec ? ' rec' : '') + '" data-act="rec">' + (rec ? 'وقّف التسجيل ' + fmtS(rec.secs) : 'سجّل صوت') + '</button>' +
    '<label class="file">+ صور<input type="file" accept="image/*" multiple data-in="photo"></label>' +
    '<label class="file">+ PDF<input type="file" accept="application/pdf,.pdf" data-in="pdf"></label>' +
    '<label class="file">+ ملف صوت<input type="file" accept="audio/*" data-in="voice" id="voiceIn"></label></div>' +
    (pend.kept.length ? '<div class="att">' + pend.kept.map((f, i) => '<span class="pf"><b>' + (f.k === 'voice' ? 'صوت' : f.k === 'photo' ? 'صورة' : 'PDF') + '</b> ' + esc(f.k === 'pdf' ? f.name : 'اللي كان موجود') + '<button type="button" data-act="unkept" data-i="' + i + '" aria-label="شيله">×</button></span>').join('') + '</div>' : '') +
    (pend.files.length ? '<div class="att">' + pend.files.map((f, i) => f.k === 'voice'
      ? '<span class="pf" style="flex-basis:100%;max-width:340px"><audio controls preload="metadata" data-u="' + f.u + '" aria-label="الصوت اللي سجلته" style="flex:1;height:36px"></audio><button type="button" data-act="unfile" data-i="' + i + '" aria-label="شيل الصوت">×</button></span>'
      : f.k === 'photo' ? '<span class="pf"><img alt="" data-u="' + f.u + '" style="max-width:96px;border-radius:10px"><button type="button" data-act="unfile" data-i="' + i + '" aria-label="شيل الصورة">×</button></span>'
      : '<span class="pf"><b>PDF</b> ' + esc(f.name) + '<button type="button" data-act="unfile" data-i="' + i + '" aria-label="شيل الملف">×</button></span>').join('') + '</div>' : '') +
    (pend.photo ? '<span class="pf" style="margin-top:8px"><img alt="" data-u="' + pend.photo.u + '" style="max-width:120px;border-radius:10px"><button type="button" data-act="unphoto" aria-label="شيل الصورة">×</button></span>' : '');
}
function formHtml(kind, sid) {
  const hint = { change: 'إيه اللي حصل؟', add: 'إيه اللي عاوز تضيفه؟', differ: 'إيه اللي إنت شايفه مختلف؟', lms: 'ضيف محاضرة أو حاجة من الـ LMS', pubed: 'عدّل الكلام أو ضيف عليه، وتقدر تضيف صور أو PDF أو صوت' }[kind];
  const top = kind === 'lms'
    ? '<label class="f">المادة<select data-in="subj">' + L.SUBJ.map(x => '<option' + (pend.subj === x ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></label><div class="tags">' + L.LMST.map(x => '<button type="button" data-act="lt" data-v="' + x + '" aria-pressed="' + (pend.lt === x) + '">' + x + '</button>').join('') + '</div>' +
      '<label class="f">لينك المحاضرة (لو أونلاين، مش لازم)<input type="url" dir="ltr" inputmode="url" data-in="lnk" placeholder="https://" value="' + esc(pend.link) + '"></label>' +
      '<label class="f">لينك التسجيل (لو نزل)<input type="url" dir="ltr" inputmode="url" data-in="recl" placeholder="https://" value="' + esc(pend.recl) + '"></label>'
    : kind === 'pubed' ? '' : '<div class="tags">' + L.TAGS.map(x => '<button type="button" data-act="tag" data-v="' + x + '" aria-pressed="' + pend.tags.includes(x) + '">' + x + '</button>').join('') + '</div>';
  return '<div class="card" style="background:var(--bg);margin:12px 0 0"><h3>' + hint + '</h3>' + top +
    '<textarea data-in="text" placeholder="' + (kind === 'lms' ? 'النوتس اللي أخدتها، أو المطلوب من المحاضرة، أو اللي نزل على الـ LMS' : 'مثلا: الـ lab اتنقل لمعمل 2 في الدور التالت') + '">' + esc(pend.text) + '</textarea>' +
    fileRow() +
    '<div class="row"><button class="btn pri" data-act="submit" data-k="' + kind + '" data-s="' + (sid || '') + '"' + (formOk(kind) ? '' : ' disabled') + '>' + (busy ? 'بيرفع…' : 'ابعت') + '</button><button class="btn ghost" data-act="cancel">إلغاء</button></div></div>';
}
async function uploadPend() {
  const out = [];
  const all = pend.files.slice(); if (pend.photo) all.push(pend.photo);
  for (const f of all) {
    const u = await api.uploadFile(f.blob, f.k, f.name, p => { const b = document.querySelector('[data-act=submit]'); if (b) b.textContent = 'بيرفع… ' + Math.round(p * 100) + '%'; });
    u.done.catch(x => toast(errMsg(x)));
    out.push({ id: u.id, k: u.k, name: u.name });
  }
  return out;
}

// ---------- rep screen ----------
function entryHtml(e) {
  const r = rep(e.r);
  let body = e.k === 'none' ? '<span class="mute">مفيش جديد</span>' : e.k === 'confirm' ? '<span class="mute">أكد الكلام ده</span>' : '';
  if (e.k === 'add') body = '<span class="mute">ضاف: </span>';
  if (e.k === 'differ') body = '<span class="mute">' + gx(r, 'شايف', 'شايفة') + ' حاجة تانية: </span>';
  const tags = (e.tags || []).map(t => '<span class="tg">' + esc(t) + '</span>').join('');
  return '<li><b>' + esc(fn(r)) + '</b> <span class="meta">(' + esc(r.g) + ') · ' + (e.d === TODAY() ? '' : rel(e.d) + ' ') + ft(e.tm) + '</span><div>' + body + tags + (e.t ? esc(e.t) : '') + '</div>' + attHtml(e.files) + '</li>';
}
// ---------- short messages between leaders ----------
let msgFor = null; // { to, s, mid?, t }
const QUICK = ['تم', 'شفته، شكرا', 'كلمني نتأكد'];
function msgForm(to) {
  const x = rep(to);
  return '<div class="msgf"><label class="f">رسالة لـ' + esc(fn(x)) + '<textarea data-in="msgt" maxlength="300" placeholder="مثلا: تم، أو اسأله عن حاجة">' + esc(msgFor.t || '') + '</textarea></label>' +
    '<div class="row">' + QUICK.map(q => '<button class="btn ghost" data-act="msgchip" data-v="' + esc(q) + '">' + esc(q) + '</button>').join('') + '</div>' +
    '<div class="row"><button class="btn pri" data-act="msgsend"' + ((msgFor.t || '').trim() ? '' : ' disabled') + '>ابعت</button><button class="btn ghost" data-act="msgcancel">إلغاء</button></div>' +
    '<p class="sm mute">هيوصله تنبيه على الموبايل خلال دقايق، ويقدر يكمّل معاك على واتساب.</p></div>';
}
function msgBtns(s, es, r) {
  if (prevMode) return '';
  if (msgFor && msgFor.s === s.id && !msgFor.mid) return msgForm(msgFor.to);
  const ids = [...new Set(es.map(e => e.r))].filter(id => id !== r.id && S.reps.some(x => x.id === id));
  if (!ids.length) return '';
  return '<div class="row">' + ids.map(id => '<button class="btn ghost" data-act="msgopen" data-to="' + id + '" data-s="' + s.id + '">ابعت لـ' + esc(fn(rep(id))) + '</button>').join('') + '</div>';
}
function waText(m) { const s = S.sessions.find(x => x.id === m.s); return 'بخصوص ' + (s ? L.title(s) + ' (' + rel(s.d) + ')' : m.sn || 'الحصة') + ': ' + m.t + '\n'; }
function inbox(r) {
  const ms = S.msgs.filter(m => m.to === r.id && !m.seen).sort((a, b) => (b.d + b.tm).localeCompare(a.d + a.tm));
  if (!ms.length) return '';
  return '<h2>رسايل من زمايلك <span class="chip wait">' + ms.length + '</span></h2>' + ms.map(m => {
    const s = S.sessions.find(x => x.id === m.s), x = rep(m.from);
    return '<article class="card"><div class="meta"><b>' + esc(fn(x)) + '</b> · ' + esc(s ? L.title(s) : m.sn || '') + ' · ' + (m.d === TODAY() ? '' : rel(m.d) + ' ') + ft(m.tm) + '</div><p>' + esc(m.t) + '</p>' +
      (msgFor && msgFor.mid === m.id ? msgForm(m.from) : '<div class="row"><button class="btn dk" data-act="msgseen" data-id="' + m.id + '">تمام</button><button class="btn" data-act="msgopen" data-to="' + m.from + '" data-s="' + m.s + '" data-id="' + m.id + '">رد</button>' +
      '<a class="btn ghost" href="https://wa.me/?text=' + encodeURIComponent(waText(m)) + '" target="_blank" rel="noopener">كمّل على واتساب</a></div>') + '</article>';
  }).join('');
}
// Extra buttons fold under "المزيد", so each card shows at most two main buttons.
const moreBox = (k, inner) => inner ? '<details class="more" data-k="more_' + k + '"' + det('more_' + k) + '><summary>المزيد</summary>' + inner + '</details>' : '';
// The same lecture or section given to other groups the same day: what their leaders already said about it.
const sibsOf = s => S.sessions.filter(x => x.id !== s.id && x.d === s.d && x.subj === s.subj && x.type === s.type).sort(L.byTime);
function sibSay(x) {
  const d = L.hard(S.dec[x.id]);
  if (d) return d.none ? { none: true, by: wA() } : { tags: [], t: d.txt || '', files: d.files || [], by: wA() };
  const es = ents(x.id), ch = es.filter(e => e.k === 'change' || e.k === 'add');
  if (ch.length) return { tags: [...new Set(ch.flatMap(e => e.tags || []))], t: ch.map(e => e.t).filter(Boolean).join('. '), files: ch.flatMap(e => e.files || []), by: [...new Set(ch.map(e => fn(rep(e.r))))].join(' و') };
  if (es.some(e => e.k === 'none')) return { none: true, by: [...new Set(es.filter(e => e.k === 'none').map(e => fn(rep(e.r))))].join(' و') };
  return null;
}
function sibBox(s) {
  const said = sibsOf(s).map(x => ({ x, v: sibSay(x) })).filter(o => o.v);
  if (!said.length) return '';
  return '<div class="sib"><p class="sm"><b>نفس الحصة لجروبات تانية النهارده</b></p>' + said.map(({ x, v }) =>
    '<div class="sibi"><div class="meta">' + esc(L.forL(x)) + ' · ' + ft(x.t) + ' · كتب ' + esc(v.by) + '</div><p>' + (v.none ? '<span class="mute">مفيش جديد</span>' : (v.tags || []).map(t => '<span class="tg">' + esc(t) + '</span>').join('') + esc(v.t)) + '</p>' + attHtml(v.files) +
    '<div class="row"><button class="btn dk" data-act="sibsame" data-s="' + s.id + '" data-x="' + x.id + '">' + (v.none ? 'عندنا كمان مفيش جديد' : 'نفس الكلام عندنا') + '</button><button class="btn" data-act="open" data-k="change" data-s="' + s.id + '">عندنا مختلف</button></div></div>').join('') + '</div>';
}
function taskCard(s, r) {
  const me = actorId || r.id, es = ents(s.id), stt = stOf(s), mine = es.some(e => e.r === me);
  let extra = '';
  const others = L.assigned(s, REPS()).filter(x => x.id !== r.id).map(fn);
  const lab = { missing: 'ناقص', wait: mine ? 'مستني تأكيد' : 'محتاج تأكيدك', ready: mine ? 'اتأكد من اتنين' : 'محتاج تأكيدك', hold: mine ? 'مستني الباقي' : 'محتاج تأكيدك', flag: 'عند ' + wA(), pub: 'اتنشر', none: 'مفيش جديد', later: 'جاية' }[stt];
  let act = '';
  const form = openF && openF.s === s.id ? formHtml(openF.k, s.id) : '';
  if (!form) {
    if (stt === 'missing') act = sibBox(s) + '<div class="row"><button class="btn dk" data-act="none" data-s="' + s.id + '">مفيش جديد</button><button class="btn pri" data-act="open" data-k="change" data-s="' + s.id + '">فيه تغيير</button></div>';
    else if (['wait', 'ready', 'hold'].includes(stt) && !mine) {
      const ch = es.some(e => e.k === 'change' || e.k === 'add');
      if (ch) extra = '<div class="row"><button class="btn ghost" data-act="open" data-k="add" data-s="' + s.id + '">أضيف حاجة</button></div>';
      act = ch ? '<div class="row"><button class="btn dk" data-act="confirm" data-s="' + s.id + '">تمام، أكد</button><button class="btn" data-act="open" data-k="differ" data-s="' + s.id + '">كلامي مختلف</button></div>'
        : '<div class="row"><button class="btn dk" data-act="confirm" data-s="' + s.id + '">تمام، مفيش جديد</button><button class="btn" data-act="open" data-k="differ" data-s="' + s.id + '">لأ، فيه تغيير</button></div>';
    } else if (mine) {
      const own = L.hard(S.dec[s.id]) ? [] : es.filter(e => e.r === me && L.UNDOABLE.includes(e.k));
      const wrote = own.some(e => e.k === 'change' || e.k === 'add' || e.k === 'differ');
      const lab = wrote ? 'عدّل اللي كتبته' : es.some(e => e.k === 'change' || e.k === 'add') && !own.some(e => e.k === 'none') ? 'أكدت بالغلط؟ رجّعها' : 'دوست مفيش جديد بالغلط؟ رجّعها';
      act = '<p class="done">إنت سجلت دي، شكرا' + (stt === 'wait' ? '. مستنيين حد من زمايلك يأكد' : stt === 'ready' ? '. اتأكدت من اتنين، و' + wA() + ' ممكن يوافقوا أو يستنوا الباقي' : stt === 'hold' ? '. ' + wA() + ' مستنيين باقي زمايلك يأكدوا' : '') + '</p>' +
        (own.length ? '<div class="row"><button class="btn ghost" data-act="undonone" data-s="' + s.id + '">' + lab + '</button></div>' : '');
      extra = '<div class="row"><button class="btn ghost" data-act="open" data-k="add" data-s="' + s.id + '">أضيف حاجة</button></div>';
    }
    else if (stt === 'later') act = '<div class="row"><button class="btn ghost" data-act="open" data-k="change" data-s="' + s.id + '">فيه تغيير؟ سجله من دلوقتي</button></div>';
    else if (stt === 'flag') act = '<p class="sm mute">فيه كلامين مختلفين، و' + wA() + ' هيأكدوا قبل ما تتنشر.</p>';
    else if (stt === 'pub' || stt === 'none') act = '<p class="done">' + (stt === 'pub' ? 'اتنشرت للدفعة' : 'اتأكد إن مفيش جديد') + '</p><div class="row"><button class="btn ghost" data-act="open" data-k="add" data-s="' + s.id + '">أضيف حاجة</button></div>';
  }
  if (prevMode && !form && ['wait', 'ready', 'hold'].includes(stt)) { const ch = es.some(e => e.k === 'change' || e.k === 'add'); act += '<div class="row"><button class="btn pri" data-act="okone" data-s="' + s.id + '" data-n="' + (ch ? '' : '1') + '">' + (ch ? 'اعتمدها وانشرها' : 'اعتمد إن مفيش جديد') + '</button></div>'; }
  return '<article class="card st ' + stt + '"><div class="th"><div><h3>' + esc(L.title(s)) + '</h3><div class="meta">' + (s.d !== TODAY() ? rel(s.d) + ' · ' : '') + L.forL(s) + ' · ' + ft(s.t) + (s.e ? ' لـ ' + ft(s.e) : '') + ' · ' + esc(s.room) + '</div></div><span class="chip ' + stt + '">' + lab + '</span></div>' +
    (others.length ? '<div class="meta" style="margin-top:6px">معاك فيها: ' + others.map(esc).join('، ') + '</div>' : '') +
    (es.length ? '<ol class="hist">' + es.map(entryHtml).join('') + '</ol>' : '') + act + form + (form ? '' : msgFor && msgFor.s === s.id && !msgFor.mid ? msgBtns(s, es, r) : moreBox(s.id, extra + msgBtns(s, es, r))) + '</article>';
}

// ---------- tree ----------
const treeSvg = makeTree({ esc, wA, C });
// The leader picks a pet that sits on the lawn under the tree. Everyone in the batch sees it there.
function petPick(r) {
  const cur = L.PETS[r.pet] ? r.pet : '';
  return '<div class="petpick"><p class="sm" style="margin:12px 0 6px"><b>اختار حيوانك الأليف</b> <span class="mute">هيقعد تحت الشجرة</span></p><div class="pets">' +
    Object.entries(L.PETS).map(([k, n]) => '<button class="petb" data-act="pet" data-p="' + k + '" aria-pressed="' + (cur === k) + '"><svg viewBox="-14 -27 28 29" aria-hidden="true">' + petSvg(k) + '</svg><span>' + n + '</span></button>').join('') +
    (cur ? '<button class="petb none" data-act="pet" data-p="" aria-pressed="false"><span>من غير</span></button>' : '') + '</div></div>';
}
// Take back a thank-you flower given by mistake.
function unflowerHtml() {
  const got = REPS().filter(r => (r.flowers || 0) > 0);
  if (!got.length) return '';
  return '<details data-k="unflw"' + det('unflw') + '><summary class="sm">إديت وردة بالغلط؟ شيلها</summary><div class="row">' + got.map(r => '<button class="btn ghost" data-act="unflw" data-r="' + r.id + '">شيل وردة من ' + esc(fn(r)) + ' (' + r.flowers + ')</button>').join('') + '</div></details>';
}
function liveLeaves() { return REPS().slice().sort((a, b) => a.g.localeCompare(b.g, 'en', { numeric: true })).map(r => ({ id: r.id, name: fn(r), t: L.taOf(r.g), l: L.growth(r, S.entries, S.lms), f: r.flowers || 0, p: r.pet || '' })); }

function examRows() {
  const xs = L.exams(C());
  return '<h3 style="margin-top:14px">الامتحانات</h3>' + xs.map((x, i) => '<div class="grid2 exrow"><label class="f">الامتحان<input type="text" maxlength="20" data-in="exn" data-i="' + i + '" value="' + esc(x.n) + '"></label><label class="f">اليوم<input type="date" data-in="exd" data-i="' + i + '" value="' + x.d + '"></label><label class="f">يوم تاني (لو على يومين)<input type="date" data-in="exe" data-i="' + i + '" value="' + (x.e || '') + '"></label><div class="row" style="align-self:end"><button class="btn ghost" data-act="exdel" data-i="' + i + '">شيل</button></div></div>').join('') +
    '<div class="row"><button class="btn" data-act="exadd">ضيف امتحان</button></div>';
}
function strip() {
  const x = L.nextExam(L.exams(C()), TODAY()); if (!x) return '';
  const nm = esc(x.n || C().mod), when = dday(x);
  if (x.on) return '<div class="strip">النهارده امتحان الـ ' + nm + '، بالتوفيق<span> · ' + when + '</span></div>';
  return '<div class="strip">فاضل <b>' + x.days + '</b> يوم على امتحان الـ ' + nm + '<span> · ' + when + '</span></div>';
}
const dmon = s => L.parse(s).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' });
const dday = x => x.e ? L.parse(x.d).getDate() + ' و' + dmon(x.e) : dmon(x.d);

// Which lists are open or closed, so a screen update doesn't fold them back.
const dOpen = {};
const det = (k, def) => ((k in dOpen ? dOpen[k] : false) || def) ? ' open' : '';
// Weeks start on Saturday. Used to give each week its own box.
const wkOf = d => L.addD(d, -((L.parse(d).getDay() + 1) % 7));
// A week's name by its number in the module (الأسبوع الأول، التاني…), or its date before the module started.
const wkName = w => (L.weekName(L.weekNo(w, C().ms)) || 'أسبوع ' + dmon(w)) + (w === wkOf(TODAY()) ? ' (الأسبوع ده)' : '');
const wkShort = w => (L.weekName(L.weekNo(w, C().ms)) || 'أسبوع ' + dmon(w)).replace(/^الأسبوع /, '');
// A row of week buttons, oldest first. Every week stays closed until its button is tapped; a second tap closes it.
const wkSel = {};
function weekTabs(key, xs, body) {
  const wks = [...new Set(xs.map(s => wkOf(s.d)))].sort();
  if (!wks.length) return '';
  const w = wks.includes(wkSel[key]) ? wkSel[key] : '';
  return '<div class="wktabs" role="tablist">' + wks.map(x => '<button role="tab" data-act="wksel" data-k="' + key + '" data-w="' + x + '" aria-selected="' + (x === w) + '">' + esc(wkShort(x)) + (x === wkOf(TODAY()) ? ' <span class="sm">(ده)</span>' : '') + ' <span class="chip">' + xs.filter(s => wkOf(s.d) === x).length + '</span></button>').join('') + '</div>' +
    (w ? '<section class="wkbox"><h2 class="wkh">' + esc(wkName(w)) + '</h2>' + body(xs.filter(s => wkOf(s.d) === w)) + '</section>' : '<p class="sm mute">دوس على أسبوع عشان تفتحه.</p>');
}
// Delete a submission for good, after a second tap.
const delBtn = (x, lab) => can('del') ? '<button class="btn ghost" data-act="delsub" data-x="' + x + '"' + (delArm === x ? ' style="color:var(--bad)"' : '') + '>' + (delArm === x ? 'متأكد؟ امسح خالص' : lab) + '</button>' : '';
let justIn = false;
function vRep(asR) {
  const pv = !!asR, r = asR || meRep();
  if (!r) return '<div class="card"><h3>حسابك مش متفعل دلوقتي</h3><p class="mute">كلم ' + wA() + ' يعملولك كود جديد.</p><div class="row"><button class="btn" data-act="out">خروج</button></div></div>';
  const p = mate(r), T = TODAY();
  const mineS = s => L.assigned(s, REPS()).some(x => x.id === r.id);
  const today = S.sessions.filter(s => s.d === T && mineS(s)).sort(L.byTime);
  // This week, Saturday to Friday: the leader's own sessions first, then the rest of the batch's (any leader can add a note on those too).
  const wk = L.addD(T, -((L.parse(T).getDay() + 1) % 7)), wkEnd = L.addD(wk, 6);
  const inWk = S.sessions.filter(s => s.d >= wk && s.d <= wkEnd && s.d !== T).sort(L.byTime);
  const myWk = inWk.filter(mineS), restWk = inWk.filter(s => !mineS(s));
  const who = pv ? actorId : r.id;
  const myLeft = myWk.filter(s => s.d < T && L.owes(stOf(s), ents(s.id), who)).length;
  const busyTmr = S.sessions.some(s => s.d === TMR() && mineS(s));
  const left = today.filter(s => L.owes(stOf(s), ents(s.id), who)).length;
  if (!pv) dCnt = { rep: left };
  let notes = '';
  const pa = p && S.att[p.id + '_' + T];
  if (pa && pa.v === false) notes += '<div class="note">' + esc(fn(p)) + ' ' + gx(p, 'قال إنه مش هيحضر', 'قالت إنها مش هتحضر') + ' النهارده، فالعملي عليك لوحدك. شكرا إنك ' + gx(r, 'مغطي', 'مغطية') + '.</div>';
  const first = !pv && justIn; if (first) dOpen.mytree = true; // the welcome opens the tree once, then it stays as they leave it
  if (first) { notes += '<div class="note" style="background:var(--okbg);color:var(--ok)">أهلا بيك في شجرة الدفعة. دي ورقتك، وهتكبر مع كل يوم بتسجل فيه.</div>'; justIn = false; }
  const fl = r.flowers || 0, mine = S.att[r.id + '_' + TMR()];
  const owedT = today.filter(s => !['pub', 'none'].includes(stOf(s)) || L.owes(stOf(s), ents(s.id), who)), doneT = today.filter(s => !owedT.includes(s));
  const inF = xs => !!openF && xs.some(s => s.id === openF.s);
  return strip() + (pv ? notes : '<details class="treecard tmini" data-k="mytree"' + det('mytree', first) + '><summary><svg width="26" height="32" viewBox="-14 -40 28 42" aria-hidden="true">' + leafMini('#5ea63b', '#ff6a3d') + '</svg><span><b>أهلا يا ' + esc(fn(r)) + '</b><span class="meta">' + (fl ? ' · معاك ' + (fl > 1 ? fl + ' ورد' : 'وردة') + ' شكر' : ' · ورقتك بتكبر كل يوم بتسجل فيه') + '</span></span><span class="sm mute tsee">الشجرة</span></summary><div class="meta">' + wR(r) + ' ' + r.g + ' · محاضرات جروب ' + r.g[0] + ' وعملي مجموعات ' + L.taOf(r.g) + ' و' + (L.taOf(r.g) + 5) + (p ? ' مع ' + esc(fn(p)) : '') + '</div>' +
    keep('tree-rep', treeSvg(liveLeaves(), 'rep', r.id, S.vase.n)) + '<p class="sm" style="margin:6px 0 0">' + (fl ? 'على ورقتك ' + (fl > 1 ? 'ورد' : 'وردة') + ' شكر من ' + wA() + '. ' : '') + 'ورقتك بتكبر كل يوم بتسجل فيه.</p>' + petPick(r) + '</details>' + notes + inbox(r)) +
    '<h2>مهام النهارده <span class="chip ' + (left ? 'missing' : 'pub') + '">' + (left ? 'فاضل ' + left : 'خلصت كله') + '</span></h2>' +
    (today.length ? '<div class="prog" role="progressbar" aria-label="اللي خلص من مهام النهارده" aria-valuemin="0" aria-valuemax="' + today.length + '" aria-valuenow="' + (today.length - left) + '"><i style="width:' + Math.round(100 * (today.length - left) / today.length) + '%"></i></div><p class="sm mute">خلصت ' + (today.length - left) + ' من ' + today.length + '</p>' : '') +
    (owedT.length ? owedT.map(s => taskCard(s, r)).join('') : '<div class="card mute">' + (today.length ? 'خلصت كل اللي عليك النهارده، شكرا.' : 'مفيش حاجة عليك النهارده.') + '</div>') +
    (doneT.length ? '<details class="fold" data-k="donet"' + det('donet', inF(doneT)) + '><summary>خلصت النهارده <span class="chip pub">' + doneT.length + '</span></summary>' + doneT.map(s => taskCard(s, r)).join('') + '</details>' : '') +
    (myWk.length ? '<details class="fold" data-k="mywk"' + det('mywk', myLeft > 0 || inF(myWk)) + '><summary>باقي حصصك الأسبوع ده' + (myLeft ? ' <span class="chip missing">فاضل ' + myLeft + '</span>' : ' <span class="chip">' + myWk.length + '</span>') + '</summary><p class="sm mute">ضيف ملاحظة أو تغيير على أي حصة ليك، سواء فاتت أو جاية.</p><div id="mywk">' + myWk.map(s => taskCard(s, r)).join('') + '</div></details>' : '') +
    (restWk.length ? '<details data-k="restwk"' + det('restwk', openF && restWk.some(s => s.id === openF.s)) + ' style="margin-top:14px"><summary><b>حصص باقي الدفعة الأسبوع ده (' + restWk.length + ')</b><span class="sm mute"> · لو عرفت تغيير في حصة مش بتاعتك، سجله هنا</span></summary>' + restWk.map(s => taskCard(s, r)).join('') + '</details>' : '') +
    (openF && openF.k === 'lms' ? formHtml('lms') : '<div class="row"><button class="btn ghost" data-act="open" data-k="lms">محاضرة أونلاين، تسجيل، أو حاجة على الـ LMS؟ ضيفها</button></div>') +
    (pv || !busyTmr ? '' : '<div class="card" style="margin-top:20px"><div class="th"><h3>هتحضر بكرة؟</h3>' + (mine ? '<span class="chip ' + (mine.v ? 'pub' : 'missing') + '">' + (mine.v ? 'هحضر' : 'مش هحضر') + '</span>' : '') + '</div><p class="sm mute">لو مش هتحضر، ' + (p ? esc(fn(p)) + ' ' + gx(p, 'هيعرف إنه', 'هتعرف إنها') + ' هيغطي العملي' : wA() + ' هيعرفوا') + '.</p><div class="row"><button class="btn" data-act="att" data-v="1">هحضر</button><button class="btn" data-act="att" data-v="0">مش هحضر</button></div></div>') + (pv ? '' : pushCard());
}
function vLead() {
  const live = REPS();
  if (!live.length) return seg('rep') + '<div class="card mute">مفيش ' + wRs() + ' لسه.</div>';
  if (leadAs === null) leadAs = LS.get('leadAs') || '';
  const r = live.find(x => x.id === leadAs) || live[0];
  const top = '<div class="card"><label class="f">شاشة مين؟<select data-in="leadas">' + live.map(x => '<option value="' + x.id + '"' + (x.id === r.id ? ' selected' : '') + '>' + esc(x.name) + ' (' + esc(x.g) + ')</option>').join('') + '</select></label><p class="sm mute">إنت شايف حصص ' + esc(fn(r)) + ' زي ما بتظهرله. اللي تسجله أو تأكده بيتسجل باسمك إنت ويتحسب تأكيد، وتقدر تعتمد على طول.</p></div>';
  actorId = S.me.id; prevMode = true;
  try { return seg('rep') + top + vRep(r); } finally { actorId = null; prevMode = false; }
}

// The 9 PM reminder: shown only once the site has a web push key.
const VAPID = () => (window.TIB_CONFIG || {}).vapidKey;
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
let pushBusy = false;
const pushOn = () => api.pushReady() && Notification.permission === 'granted' && !!LS.get('push');
function pushCard(adm) {
  if (!VAPID()) return '';
  const hr = adm ? '10' : '9';
  const what = adm ? 'هيوصلك تنبيه فيه كام حصة اتسجلت النهارده وكام حاجة مستنية قرارك، عشان تدخل تشيك' : 'لو فيه حصة عليك لسه متسجلتش، هيوصلك تنبيه';
  const also = adm ? ' وهيوصلك كمان أول ما ' + wRs() + ' يأكدوا تغيير.' : ' وهيوصلك كمان لما زميلك يسجل تغيير محتاج تأكيدك أو يبعتلك رسالة.';
  const box = (body, btn) => '<div class="card" style="margin-top:20px"><h3>التنبيهات</h3><p class="sm mute">' + body + also + '</p>' + (btn || '') + '</div>';
  if (isIOS() && !standalone()) return box('عشان يوصلك التنبيه على الموبايل، ضيف الموقع على الشاشة الرئيسية الأول: دوس Share وبعدين Add to Home Screen، وافتحه من الأيقونة.');
  if (!api.pushReady()) return '';
  if (Notification.permission === 'denied') return box('التنبيهات مقفولة للموقع ده من إعدادات الموبايل. افتحها من هناك عشان يوصلك التنبيه.');
  if (Notification.permission === 'granted' && LS.get('push')) return box('شغال. ' + what + ' الساعة ' + hr + ' بالليل.');
  return box(what + ' الساعة ' + hr + ' بالليل.' + (adm ? '' : ' مش هيوصلك حاجة لو كله متسجل.'), '<div class="row"><button class="btn pri" data-act="pushon"' + (pushBusy ? ' disabled' : '') + '>' + (pushBusy ? 'بيتفعّل…' : 'فعّل التنبيه') + '</button></div>');
}

// ---------- sign-in / setup ----------
let si = { step: 'start' };
function vSignin() {
  if (S.owner === null) return vSetup();
  const groups = Object.keys(S.login.g || {}).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  if (si.step === 'pick') return '<h1>إنت ' + C().rep + ' أنهي جروب؟</h1><p class="mute">اختار الجروب اللي ' + wA() + ' حطوك عليه.</p>' +
    (groups.length ? '<div class="cells">' + groups.map(g => '<button class="btn" data-act="pickg" data-g="' + g + '">' + g + '</button>').join('') + '</div>' : '<div class="card mute">لسه مفيش ' + C().reps + ' ليهم أكواد. ' + wA() + ' بيعملوها من شاشة ' + wRs() + '.</div>') +
    '<div class="row"><button class="btn ghost" data-act="back">رجوع</button></div>';
  if (si.step === 'code' || si.step === 'admin') {
    const ad = si.step === 'admin';
    return '<div class="card" style="text-align:center"><div class="av" style="margin:auto;color:#fff">' + (ad ? 'أ' : esc(si.g)) + '</div><h1 style="margin-top:12px">' + (ad ? 'دخول ' + wA() : 'جروب ' + esc(si.g)) + '</h1>' +
      (ad ? '<label class="f" style="text-align:start">اسم الدخول<input type="text" id="userIn" autocomplete="username" autocapitalize="none" dir="ltr" spellcheck="false"></label>' : '') +
      '<p class="mute">' + (ad ? 'والكود اللي من 6 أرقام.' : 'اكتب الكود اللي ' + wA() + ' بعتوهولك. هتكتبه مرة واحدة، والموبايل هيفتكرك بعد كده.') + '</p>' +
      '<input class="code" type="password" inputmode="numeric" maxlength="' + (ad ? 6 : 4) + '" autocomplete="current-password" aria-label="الكود" id="codeIn"><p class="sm" id="codeMsg" style="color:var(--bad)"></p>' +
      '<div class="row"><button class="btn pri" data-act="' + (ad ? 'adminIn' : 'code') + '">ادخل</button><button class="btn ghost" data-act="back">رجوع</button></div></div>';
  }
  return '<h1>كل تغيير يوصل للدفعة كلها</h1><p class="mute">لما محاضرة تتأجل، أو جزء يتشال، أو حاجة تنزل على الـ LMS، ' + C().rep + ' واحد يسجلها في ثانية، وزميله يأكد، والدفعة كلها تعرف.</p>' +
    '<div class="steps"><div><b>1</b><span>ال' + C().rep + ' يسجل: "مفيش جديد" بضغطة، أو التغيير في سطر</span></div><div><b>2</b><span>زميله يأكد بضغطة، ولو اختلفوا ' + wA() + ' يحسموا</span></div><div><b>3</b><span>الدفعة تشوفه في صفحة واحدة متثبتة في الجروب</span></div></div>' +
    '<div class="row"><button class="btn pri" data-act="start">أنا ' + C().rep + '، ادخل</button><button class="btn" data-act="startAdmin">أنا من ' + wA() + '</button></div><div class="row"><a class="btn ghost" href="#batch">شوف صفحة الدفعة</a></div>' +
    '<p class="sm mute" style="margin-top:18px">على الآيفون: افتح الموقع من Safari، دوس زرار المشاركة وبعدين "Add to Home Screen". على أندرويد: من قايمة Chrome اختار "Add to Home screen" أو "Install app". ادخل من الأيقونة بعد كده.</p>';
}
function vSetup() {
  return '<h1>إعداد ' + esc(C().app) + ' لأول مرة</h1><p class="mute">الخطوة دي بتتعمل مرة واحدة. اللي يعملها بيبقى المالك، وهو بس اللي يفتح الصلاحيات للأدمنز التانيين.</p>' +
    '<div class="card"><label class="f">اسمك اللي هيظهر<input type="text" id="sN" maxlength="30"></label>' +
    '<label class="f">اسم دخول بالإنجليزي (حروف صغيرة وأرقام)<input type="text" id="sU" maxlength="20" dir="ltr" autocapitalize="none" spellcheck="false" placeholder="med"></label>' +
    '<label class="f">اختار كود من 6 أرقام<input type="password" id="sC" inputmode="numeric" maxlength="6" class="code"></label>' +
    '<label class="f">اكتبه تاني<input type="password" id="sC2" inputmode="numeric" maxlength="6" class="code"></label>' +
    '<p class="sm" id="sMsg" style="color:var(--bad)"></p><div class="row"><button class="btn pri" data-act="setup">ابدأ</button></div></div>' +
    '<p class="sm mute">هيتعمل معاه جدول أول أسبوع في الـ CVS و10 ' + C().reps + ' بأسامي مؤقتة تغيرها بعد كده.</p>';
}

// ---------- admin ----------
const seg = v => '<div class="seg"><a href="#admin"' + (v === 'admin' ? ' aria-current="page"' : '') + '>اللوحة</a>' + (can('reps') ? '<a href="#team"' + (v === 'team' ? ' aria-current="page"' : '') + '>' + wRs() + '</a>' : '') + (can('lead') ? '<a href="#rep"' + (v === 'rep' ? ' aria-current="page"' : '') + '>شاشة ' + wRs() + '</a>' : '') + (canSet() ? '<a href="#settings"' + (v === 'settings' ? ' aria-current="page"' : '') + '>الإعدادات</a>' : '') + '</div>';
function vLocked(v) { return seg(v) + '<div class="card"><h3>الشاشة دي مقفولة عليك</h3><p class="mute">المالك بس اللي يقدر يفتحهالك من الإعدادات.</p></div>'; }
let flash = null;
// The leaders' screen opened by an admin who has the 'lead' switch: actorId is who the taps are recorded as.
let actorId = null, prevMode = false, leadAs = null;
const leadOn = () => isAdm() && can('lead') && route() === 'rep';
function flashHtml() {
  if (!flash) return '';
  const msg = flash.g
    ? 'أهلا يا ' + flash.name + '، ده دخولك على ' + C().app + ' كـ' + flash.word + ' لجروب ' + flash.g + ':\n' + link() + '\nاختار جروب ' + flash.g + ' واكتب الكود ' + flash.code + '\nضيف الموقع على الشاشة الرئيسية الأول، وبعدين ادخل منه.'
    : 'أهلا يا ' + flash.name + '، ده دخولك على ' + C().app + ':\n' + link() + '\nدوس "أنا من ' + wA() + '"، اسم الدخول: ' + flash.user + '\nوالكود: ' + flash.code;
  return '<div class="card" style="border-color:var(--acc)"><div class="th"><h3>الكود بتاع ' + esc(flash.name) + ': <span dir="ltr" style="letter-spacing:4px">' + esc(flash.code) + '</span></h3><button class="btn ghost" data-act="flashx" aria-label="قفل">×</button></div><textarea id="flashTxt" readonly style="min-height:120px;margin-top:8px">' + esc(msg) + '</textarea><div class="row"><button class="btn pri" data-act="copyflash">انسخ الرسالة</button></div><p class="sm mute">ابعتهاله على الواتساب. الكود ده للدخول بس، ولو ضاع اعمله كود جديد.</p></div>';
}
// Which admin tab is open; the phone remembers it.
let aTab = null, addOpen = false;
const curTab = () => { if (!aTab) aTab = LS.get('atab') || 'dec'; if (!['dec', 'pub', 'sched', 'sum'].includes(aTab)) aTab = 'dec'; return aTab; };
let sel = null, drag = null, justDragged = false, pop = null, delArm = null;
// The batch tree, flower-giving and how often each leader logged. On the team page, for every admin.
function teamTree() {
  const counts = {}; S.entries.forEach(e => counts[e.r] = (counts[e.r] || 0) + 1); S.lms.forEach(l => counts[l.r] = (counts[l.r] || 0) + 1);
  return ('<h2>شجرة الدفعة</h2><div class="treecard">' + keep('tree-admin', treeSvg(liveLeaves(), 'admin', null, S.vase.n)) + '<p class="sm mute">دوس على ورقة أي ' + C().rep + ' عشان تبعتله وردة شكر.</p>' + unflowerHtml() + '</div>') + '<details class="fold" data-k="replist"' + det('replist') + '><summary>' + wRs() + ' وعدد مرات التسجيل <span class="chip">' + REPS().length + '</span></summary>' + ('<h2>' + wRs() + '</h2><div class="card"><ul class="list">' + REPS().slice().sort((a, b) => (counts[b.id] || 0) - (counts[a.id] || 0)).map(r => '<li><span>' + esc(r.name) + ' <span class="meta">' + r.g + (r.key ? '' : ' · مالوش كود') + '</span></span><span class="chip pub">' + (counts[r.id] || 0) + ' مرة</span></li>').join('') + '</ul></div>') + '</details>' + (pushOn() ? pushCard(true) : '');
}
function vTeamLite() { return seg('team') + teamTree(); }
function vTeam() {
  const live = REPS(), free = L.ALLG.filter(g => !live.some(r => r.g === g));
  return seg('team') + flashHtml() + '<h1>توزيع ' + wRs() + '</h1><p class="mute">اسحب أي ' + C().rep + ' على الجروب اللي هيغطيه، ولو فيه حد هيتبدلوا. أو دوس عليه وبعدين على الجروب.</p>' +
    [1, 2, 3, 4, 5].map(t => {
      const rs = live.filter(r => L.taOf(r.g) === t);
      const cells = L.groupsOf(t).map(g => { const r = live.find(x => x.g === g); return '<div class="cell' + (r ? ' full' : '') + '" data-drop="' + g + '" data-act="drop"><span class="gl">' + g + '</span>' + (r ? '<span class="rp' + (sel === r.id ? ' sel' : '') + '" data-drag="' + r.id + '">' + esc(fn(r)) + '</span>' : '') + '</div>'; }).join('');
      const warn = rs.length < 2 ? '<span class="chip flag">محتاج ' + C().rep + ' تاني</span>' : rs.length > 2 ? '<span class="chip wait">' + rs.length + ' ' + C().reps + '</span>' : '<span class="chip pub">متغطي</span>';
      return '<section class="card"><div class="th"><h3>' + wT() + ' ' + t + (C().tan[t] ? ' · ' + esc(C().tan[t]) : '') + ' · مجموعات ' + t + ' و' + (t + 5) + '</h3>' + warn + '</div><div class="cells">' + cells + '</div></section>';
    }).join('') +
    '<p class="sm mute">الأحسن يبقى مع كل ' + C().ta + ' اتنين: واحد من ناحية الـ 1 وواحد من ناحية الـ 6، عشان يغطوا بعض.</p>' +
    '<h2>تعديل ' + wRs() + '</h2><div class="card"><p class="sm mute">غيّر الاسم واكتب عليه، اعمل كود دخول، أو شيله.</p><ul class="list">' +
    live.slice().sort((a, b) => a.g.localeCompare(b.g, 'en', { numeric: true })).map(r => {
      const cd = S.codes[r.id];
      return '<li class="redit"><input type="text" data-in="rname" data-r="' + r.id + '" value="' + esc(r.name) + '" aria-label="اسم ' + esc(r.name) + '"><span class="meta">' + r.g + (cd ? ' · كود <span dir="ltr">' + esc(cd.code) + '</span>' : r.key ? '' : ' · مالوش كود') + '</span>' +
        '<button class="btn' + (r.key ? '' : ' dk') + '" data-act="rcode" data-r="' + r.id + '">' + (r.key ? 'كود جديد' : 'اعمل كود') + '</button>' +
        (cd ? '<button class="btn ghost" data-act="rshow" data-r="' + r.id + '">رسالته</button>' : '') +
        '<button class="btn ghost" data-act="rdel" data-r="' + r.id + '"' + (delArm === r.id ? ' style="color:var(--bad)"' : '') + '>' + (delArm === r.id ? 'متأكد؟ شيل' : 'شيل') + '</button></li>';
    }).join('') + '</ul>' +
    '<h3 style="margin-top:14px">ضيف ' + C().rep + '</h3>' + (free.length ? '<div class="grid2"><label class="f">الاسم<input type="text" id="nN" maxlength="40"></label><label class="f">الجروب<select id="nG">' + free.map(g => '<option>' + g + '</option>').join('') + '</select></label></div><div class="row"><button class="btn dk" data-act="radd">ضيف واعمله كود</button></div>' : '<p class="sm mute">كل الجروبات عليها حد.</p>') + '</div>' + teamTree();
}
function vSettings() {
  const own = isOwner(), fld = (k, l) => '<label class="f">' + l + '<input type="text" maxlength="24" data-in="cfg" data-k="' + k + '" value="' + esc(C()[k]) + '"></label>';
  const others = S.admins.filter(a => !a.owner);
  return seg('settings') + flashHtml() + '<h1>الإعدادات</h1>' +
    (can('app') ? '<h2>اسم التطبيق</h2><div class="card"><label class="f">الاسم اللي الكل بيشوفه<input type="text" maxlength="30" data-in="cfg" data-k="app" value="' + esc(C().app) + '"></label><p class="sm mute">بيتغير جوه الموقع كله وفي ملخص الواتساب. اسم الأيقونة على الشاشة الرئيسية بيفضل طب.</p></div>' : '') +
    (can('upd') ? '<h2>فيه تحديث للتطبيق</h2><div class="card"><p class="sm mute">لما تنزل نسخة جديدة، ابعت للكل تنبيه. اللي يدوس عليه بيفتح التطبيق على الجديد على طول، ومش محتاج يضيفه للشاشة تاني.</p><label class="f">إيه الجديد (اختياري)<input type="text" maxlength="120" data-in="updn" value="' + esc(updNote) + '" placeholder="مثلا: رسايل بين ' + wRs() + '"></label><div class="row"><button class="btn pri" data-act="updsend">ابعت التنبيه للكل</button></div></div>' : '') +
    (can('module') ? '<h2>الموديول والامتحان</h2><div class="card"><div class="grid2"><label class="f">الموديول<input type="text" maxlength="20" data-in="mod" value="' + esc(C().mod) + '"></label><label class="f">أول يوم في الموديول (الأسبوع الأول)<input type="date" data-in="ms" value="' + esc(C().ms || '') + '"></label><label class="f">لينك درايف الدفعة<input type="url" dir="ltr" data-in="drive" placeholder="https://drive.google.com/..." value="' + esc(C().drive || '') + '"></label></div>' + examRows() + '<p class="sm mute">اسم الموديول بيظهر في صفحة الدفعة والملخص. أول يوم في الموديول بيحدد الأسبوع الأول والتاني… في صفحة الدفعة، فغيّره مع كل موديول جديد. العداد فوق الشجرة بيعد لأقرب امتحان، ولما يعدي بيروح للي بعده. للعملي اللي على يومين حط اليوم التاني.</p></div>' : '') +
    (canN('roles') || canN('anames') || canN('tan') ? '<h2>الأسامي</h2><div class="card">' : '') +
    (canN('roles') ? '<p class="sm mute">سمّي الأدوار زي ما الدفعة بتقولها، مثلا "ليدر" بدل "' + esc(C().rep) + '". الكلام في كل الشاشات بيتغير معاها.</p><div class="grid2">' +
      fld('rep', 'اللي بيسجل') + fld('reps', 'الجمع') + fld('adm', 'الإدارة') + fld('ta', 'المسؤول عن العملي') + '</div>' : '') +
    (canN('anames') ? '<h3 style="margin-top:14px">أسامي ' + wA() + '</h3><div class="grid2">' + S.admins.map(a => '<label class="f">' + (a.owner ? 'المالك' : '<span dir="ltr">' + esc(a.user) + '</span>') + '<input type="text" maxlength="24" data-in="aname" data-a="' + a.id + '" value="' + esc(a.name) + '"></label>').join('') + '</div>' : '') +
    (canN('tan') ? '<h3 style="margin-top:14px">اسم كل ' + esc(C().ta) + '</h3><div class="grid2">' + [1, 2, 3, 4, 5].map(t => '<label class="f">' + wT() + ' ' + t + ' (مجموعات ' + t + ' و' + (t + 5) + ')<input type="text" maxlength="24" data-in="tan" data-t="' + t + '" value="' + esc(C().tan[t] || '') + '" placeholder="اختياري"></label>').join('') + '</div>' : '') +
    (canN('roles') || canN('anames') || canN('tan') ? '</div>' : '') +
    (own ? '<h2>' + wA() + ' والصلاحيات</h2><div class="card"><p class="sm mute">إنت بس اللي تقدر تضيف أدمن أو تفتحله حاجة. أي حاجة تفتحهاله هيقدر يعملها، والباقي يفضل معاك لوحدك.</p>' +
      (others.length ? others.map(a => {
        const pm = a.perms || {}, cd = S.codes[a.id];
        return '<div class="perm"><div class="th"><b>' + esc(a.name) + ' <span class="meta" dir="ltr">' + esc(a.user) + (cd ? ' · ' + esc(cd.code) : '') + '</span></b><span><button class="btn ghost" data-act="acode" data-a="' + a.id + '">كود جديد</button>' + (cd ? '<button class="btn ghost" data-act="ashow" data-a="' + a.id + '">رسالته</button>' : '') + '<button class="btn ghost" data-act="adel" data-a="' + a.id + '"' + (delArm === a.id ? ' style="color:var(--bad)"' : '') + '>' + (delArm === a.id ? 'متأكد؟ شيل' : 'شيل') + '</button></span></div>' +
          '<p class="sm mute" style="margin:6px 0 2px">يقدر يغيّر:</p>' + PGROUPS.map(([gl, ks]) => {
            const on = k => !!(pm[k] || (pm.names && ['roles', 'anames', 'tan'].includes(k))), n = ks.filter(on).length;
            return '<details class="more" data-k="pg-' + a.id + '-' + gl + '"' + det('pg-' + a.id + '-' + gl) + '><summary>' + gl + ' <span class="chip' + (n ? ' pub' : '') + '">' + n + ' من ' + ks.length + '</span></summary>' +
              ks.map(k => PERMS.find(x => x[0] === k)).filter(Boolean).map(([k, l]) => '<label class="sw"><input type="checkbox" data-in="perm" data-a="' + a.id + '" data-k="' + k + '"' + (on(k) ? ' checked' : '') + '>' + esc(l()) + '</label>').join('') + '</details>';
          }).join('') + '</div>';
      }).join('') : '<p class="mute">لسه مفيش أدمنز غيرك.</p>') +
      '<h3 style="margin-top:14px">ضيف أدمن</h3><div class="grid2"><label class="f">الاسم<input type="text" id="aN" maxlength="30"></label><label class="f">اسم دخول بالإنجليزي<input type="text" id="aU" maxlength="20" dir="ltr" autocapitalize="none" spellcheck="false" placeholder="nadine"></label></div><div class="row"><button class="btn dk" data-act="aadd">ضيف واعمله كود</button></div></div>' : '');
}
let pinDraft = '', lmsDraft = { t: '', link: '', recl: '' }, updNote = '', thanks = true, ownFor = null, ownDraft = '', sumEdit = {}, lmsEdit = null, bulkTxt = '', bulkOpen = false, ocrNote = '', ocrBusy = '';
// The summary for the batch's group, one page per range: today, each week, or all of them.
const sumKeys = () => { const T = TODAY(), ms = C().ms, m0 = ms && ms <= T ? wkOf(ms) : '', w1 = wkOf(L.addD(T, -(L.WIN - 1))), w0 = m0 > w1 ? m0 : w1, ws = []; for (let w = w0; w <= T; w = L.addD(w, 7)) ws.push(w); return ['day', ...ws, 'all']; };
const sumRange = k => {
  const T = TODAY(), ks = sumKeys();
  if (k === 'day') return { from: T, to: T, head: 'تغييرات النهارده، ' + dfull(T), when: 'النهارده' };
  if (k === 'all') return { from: ks[1], to: T, head: 'كل التغييرات من ' + dmon(ks[1]), when: 'الفترة دي', byWeek: true };
  return { from: k, to: L.addD(k, 6) < T ? L.addD(k, 6) : T, head: 'تغييرات ' + wkName(k).replace(' (الأسبوع ده)', ''), when: 'الأسبوع ده' };
};
const sumLabel = k => k === 'day' ? 'النهارده' : k === 'all' ? 'الكل' : wkShort(k) + (k === wkOf(TODAY()) ? ' (ده)' : '');
let sumTab = null;
function summary(withThanks, k) {
  const { from, to, head, when, byWeek } = sumRange(k || wkOf(TODAY()));
  const pubs = S.sessions.filter(s => s.d >= from && s.d <= to && stOf(s) === 'pub').sort(L.byTime);
  const nones = S.sessions.filter(s => s.d >= from && s.d <= to && stOf(s) === 'none').length;
  const ptxt = s => { const d = L.hard(S.dec[s.id]); return d ? d.txt : ents(s.id).filter(e => e.k === 'change' || e.k === 'add').map(L.etext).join('. '); };
  let o = head + ' في موديول ' + C().mod + '\n', last = '', lastW = '';
  pubs.forEach(s => {
    if (byWeek && wkOf(s.d) !== lastW) { lastW = wkOf(s.d); o += '\n*' + wkName(lastW).replace(' (الأسبوع ده)', '') + '*\n'; }
    if (s.d !== last) { o += '\n' + dfull(s.d) + '\n'; last = s.d; } o += '• ' + L.title(s) + ' (' + L.forL(s) + '): ' + ptxt(s) + '\n';
  });
  const lp = S.lms.filter(l => l.st === 'pub' && l.d >= from && l.d <= to);
  if (lp.length) { o += '\nمحاضرات ومن الـ LMS\n'; lp.forEach(l => { o += '• ' + l.subj + ' ' + l.lt + ': ' + l.t + '\n'; if (L.safeUrl(l.link)) o += '  لينك المحاضرة: ' + L.safeUrl(l.link) + '\n'; if (L.safeUrl(l.recl)) o += '  التسجيل: ' + L.safeUrl(l.recl) + '\n'; }); }
  if (!pubs.length && !lp.length) o += '\nمفيش تغييرات اتنشرت ' + when + ' لحد دلوقتي.\n';
  if (nones) o += '\nباقي الحصص اللي اتسجلت مفيش فيها جديد (' + nones + ').\n';
  if (withThanks) {
    const cnt = {}; S.entries.filter(e => e.d >= from && e.d <= to).forEach(e => cnt[e.r] = (cnt[e.r] || 0) + 1); S.lms.filter(l => l.d >= from && l.d <= to).forEach(l => cnt[l.r] = (cnt[l.r] || 0) + 1);
    const top = Object.keys(cnt).filter(id => S.reps.some(r => r.id === id)).sort((a, b) => cnt[b] - cnt[a]).slice(0, 5).map(id => fn(rep(id)));
    if (top.length) o += '\nشكرا للي ساعدونا ' + when + ': ' + top.join('، ') + '.\n';
  }
  return o + '\nالتفاصيل كلها هنا: ' + link() + '#batch';
}
const sumText = k => k in sumEdit ? sumEdit[k] : summary(thanks, k);
function vAdmin() {
  const T = TODAY();
  const flags = S.sessions.filter(s => stOf(s) === 'flag').sort(L.byTime);
  const lmsNew = S.lms.filter(l => l.st === 'new');
  const waits = S.sessions.filter(s => stOf(s) === 'wait').sort(L.byTime);
  const readies = S.sessions.filter(s => ['ready', 'hold'].includes(stOf(s))).sort(L.byTime);
  const readyHtml = readies.map(s => {
    const es = ents(s.id), st = stOf(s), all = L.assigned(s, REPS()), did = new Set(es.map(e => e.r));
    const rest = all.filter(x => !did.has(x.id)).map(fn);
    return '<article class="card st ready"><div class="th"><div><h3>' + esc(L.title(s)) + '</h3><div class="meta">' + rel(s.d) + ' · ' + L.forL(s) + ' · أكد ' + all.filter(x => did.has(x.id)).length + ' من ' + all.length + '</div></div><span class="chip ' + st + '">' + KIND_LAB[st] + '</span></div>' +
      '<ol class="hist">' + es.map(entryHtml).join('') + '</ol>' + (rest.length ? '<p class="sm mute">لسه مأكدوش: ' + rest.map(esc).join('، ') + '</p>' : '') +
      (can('del') ? '<div class="row">' + [...did].map(id => delBtn('e|' + s.id + '|' + id, 'امسح اللي بعته ' + fn(rep(id)))).join('') + '</div>' : '') +
      '<div class="row"><button class="btn dk" data-act="okdec" data-s="' + s.id + '">وافق وانشرها</button>' + (st === 'ready' ? '<button class="btn" data-act="holddec" data-s="' + s.id + '">استنى الباقي</button>' : '') + '</div></article>';
  }).join('');
  const from = L.addD(T, -6);
  const pubN = S.sessions.filter(s => s.d >= from && stOf(s) === 'pub').length + S.lms.filter(l => l.st === 'pub' && l.d >= from).length;
  const today = S.sessions.filter(s => s.d === T).sort(L.byTime);
  const miss = today.filter(s => stOf(s) === 'missing').length;
  const abs = Object.values(S.att).filter(a => a.d === TMR() && a.v === false).map(a => rep(a.r));
  const flagHtml = flags.map(s => {
    const es = ents(s.id).filter(e => e.k !== 'confirm');
    return '<article class="card st flag"><div class="th"><div><h3>' + esc(L.title(s)) + '</h3><div class="meta">' + rel(s.d) + ' · ' + L.forL(s) + '</div></div><span class="chip flag">اختلاف</span></div><div class="vs">' +
      es.map(e => '<div><b>' + esc(fn(rep(e.r))) + '</b> <span class="meta">(' + esc(rep(e.r).g) + ')</span><p>' + esc(L.etext(e) || 'مفيش جديد') + '</p>' + attHtml(e.files) + '<button class="btn dk" style="width:100%" data-act="pick" data-s="' + s.id + '" data-e="' + e.id + '">اعتمد كلام ' + esc(fn(rep(e.r))) + '</button>' + delBtn('e|' + s.id + '|' + e.r, 'امسح اللي بعته') + '</div>').join('') + '</div>' +
      (ownFor === s.id ? '<label class="f">اكتب الكلام الصح<textarea id="ownTxt" data-in="ownT" placeholder="بعد ما سألت ' + wT() + ' أو الدكتور">' + esc(ownDraft) + '</textarea></label><div class="row"><button class="btn pri" data-act="ownsave" data-s="' + s.id + '">انشر</button><button class="btn ghost" data-act="owncancel">إلغاء</button></div>'
        : '<div class="row"><button class="btn" data-act="own" data-s="' + s.id + '">أكتب الصح بنفسي</button><button class="btn" data-act="nochange" data-s="' + s.id + '">مفيش تغيير</button></div>') + '</article>';
  }).join('');
  const lmsLab = { new: 'جديد', contact: 'هنكلم الدكتور', pub: 'اتنشر للدفعة', seen: 'اتشاف' };
  const lmsCard = l => {
    const ad = S.admins.find(a => a.id === l.r), r = ad ? { name: ad.name, g: wA().replace(/^ال/, '') } : rep(l.r);
    return '<article class="card"><div class="th"><div><h3>' + esc(l.subj) + ' · ' + esc(l.lt) + '</h3><div class="meta">من ' + esc(fn(r)) + ' (' + esc(r.g) + ') · ' + rel(l.d) + ' ' + ft(l.tm) + '</div></div><span class="chip ' + (l.st === 'new' ? 'flag' : l.st === 'pub' ? 'pub' : l.st === 'contact' ? 'wait' : 'none') + '">' + lmsLab[l.st] + '</span></div>' +
      (lmsEdit === l.id
        ? '<label class="f">الكلام<textarea id="leT" data-in="leT">' + esc(lmsDraft.t) + '</textarea></label><label class="f">لينك المحاضرة<input type="url" dir="ltr" id="leL" data-in="leL" value="' + esc(lmsDraft.link) + '"></label><label class="f">لينك التسجيل<input type="url" dir="ltr" id="leR" data-in="leR" value="' + esc(lmsDraft.recl) + '"></label>' + (pend ? fileRow() : '') + '<div class="row"><button class="btn pri" data-act="lmssave" data-id="' + l.id + '">' + (busy ? 'بيرفع…' : 'احفظ') + '</button><button class="btn ghost" data-act="lmscancel">إلغاء</button></div>'
        : '<p>' + esc(l.t) + '</p>' + linksHtml(l) + attHtml(l.files) + (l.st !== 'pub' || can('pubed') ? '<div class="row"><button class="btn ghost" data-act="lmsedit" data-id="' + l.id + '">عدّل</button></div>' : '')) +
      (lmsEdit === l.id ? '' : l.st === 'new' || l.st === 'contact' ? '<div class="row"><button class="btn dk" data-act="lms" data-id="' + l.id + '" data-v="pub">انشرها للدفعة</button>' + (l.st === 'new' ? '<button class="btn" data-act="lms" data-id="' + l.id + '" data-v="contact">هنكلم الدكتور</button>' : '') + '<button class="btn ghost" data-act="lms" data-id="' + l.id + '" data-v="seen">مش محتاجة حاجة</button>' + delBtn('l|' + l.id, 'امسح') + '</div>' : l.st === 'pub' ? '<div class="row"><button class="btn ghost" data-act="lms" data-id="' + l.id + '" data-v="seen">شيلها من صفحة الدفعة</button></div>' : '') + '</article>';
  };
  // What already went to the batch page, for whoever may correct or add to it.
  const pubCard = s => {
    const es = ents(s.id), st = stOf(s), d = S.dec[s.id], txt = L.shownText(s, es, d), fl = L.shownFiles(es, d), ed = L.hard(d) && L.hard(d).ed;
    return '<article class="card"><div class="th"><div><h3>' + esc(L.title(s)) + '</h3><div class="meta">' + rel(s.d) + ' · ' + L.forL(s) + '</div></div><span class="chip ' + st + '">' + (ed ? 'اتعدّلت' : KIND_LAB[st]) + '</span></div>' +
      (openF && openF.k === 'pubed' && openF.s === s.id && pend
        ? formHtml('pubed', s.id)
        : (txt ? '<p style="white-space:pre-line">' + esc(txt) + '</p>' : '<p class="mute">اتسجل إن مفيش جديد.</p>') + attHtml(fl) + (can('pubed') ? '<div class="row"><button class="btn ghost" data-act="pubedit" data-s="' + s.id + '">' + (st === 'none' ? 'ضيف تغيير' : 'عدّل أو ضيف') + '</button></div>' : '')) + '</article>';
  };
  const pubList = S.sessions.filter(s => s.d >= L.addD(T, -L.WIN) && s.d <= T && ['pub', 'none'].includes(stOf(s))).sort(L.byTime).reverse();
  const pubBoxes = (xs, card) => {
    const day = xs.filter(s => s.d === T), rest = xs.filter(s => s.d !== T), wks = [...new Set(rest.map(s => wkOf(s.d)))].sort().reverse();
    const ed = rest.find(s => !!openF && openF.k === 'pubed' && openF.s === s.id); if (ed) wkSel.a = wkOf(ed.d);
    return (day.length ? '<details class="fold" data-k="pubed-day"' + det('pubed-day', true) + '><summary>النشر اليومي: النهارده <span class="chip">' + day.length + '</span></summary>' + day.map(card).join('') + '</details>' : '') +
      weekTabs('a', rest, ws => ws.map(card).join(''));
  };
  const byNew = (x, y) => (y.d + y.tm).localeCompare(x.d + x.tm);
  const lmsOpen = S.lms.filter(l => l.st === 'new' || l.st === 'contact').sort(byNew), lmsDone = S.lms.filter(l => l.st !== 'new' && l.st !== 'contact').sort(byNew).slice(0, 15);
  const upcoming = S.sessions.filter(s => s.d >= T).sort(L.byTime);
  const counts = {}; S.entries.forEach(e => counts[e.r] = (counts[e.r] || 0) + 1); S.lms.forEach(l => counts[l.r] = (counts[l.r] || 0) + 1);
  const at = curTab(), decN = flags.length + readies.filter(s => stOf(s) === 'ready').length + lmsNew.length;
  const tabs = [['dec', 'قراراتك', decN], ['pub', 'اتنشر'], ['sched', 'الجدول'], ['sum', 'الملخص']];
  dCnt = Object.fromEntries(tabs.map(([k, , n]) => [k, n || 0]));
  let body;
  // Today's numbers on one line on top of the decisions; the session list and tomorrow's absences fold under it.
  const todayStrip = '<div class="kpis"><div class="k1"><b>' + decN + '</b><span class="sm">محتاج قرارك</span></div><div class="k2"><b>' + pubN + '</b><span class="sm">اتنشر آخر 7 أيام</span></div><div class="k3"><b>' + miss + '</b><span class="sm">لسه ناقص النهارده</span></div></div>' + (pushOn() ? '' : pushCard(true)) +
    '<details class="fold" data-k="todaycov"' + det('todaycov') + '><summary>تغطية النهارده <span class="chip ' + (miss ? 'missing' : 'pub') + '">' + (miss ? 'فاضل ' + miss : today.length + ' حصص') + '</span>' + (abs.length ? ' <span class="chip wait">غياب بكرة ' + abs.length + '</span>' : '') + '</summary><div class="card">' + (today.length ? '<ul class="list">' + today.map(s => { const t = stOf(s); return '<li><span><b>' + esc(L.title(s)) + '</b><br><span class="meta">' + ft(s.t) + ' · ' + L.forL(s) + '</span></span><span class="chip ' + t + '">' + KIND_LAB[t] + '</span></li>'; }).join('') + '</ul>' : '<p class="mute">مفيش حصص في الجدول النهارده.</p>') + '</div>' +
    (abs.length ? '<h3>غياب بكرة</h3><div class="card">' + abs.map(r => esc(r.name) + ' (' + esc(r.g) + ')').join('، ') + '.</div>' : '') + '</details>';
  // What already went to the batch page: corrections, additions, the pinned note and the lecture notes that were handled.
  const pinHtml = can('pin') ? '<div class="card"><h3>إعلان مثبت فوق صفحة الدفعة</h3>' + (C().pin && C().pin.t ? '<p style="white-space:pre-line">' + esc(C().pin.t) + '</p>' : '<p class="sm mute">مفيش إعلان مثبت دلوقتي.</p>') +
    '<textarea id="pinTxt" data-in="pinT" maxlength="400" placeholder="مثلا: امتحان الـ EOM اتنقل لقاعة 120">' + esc(pinDraft) + '</textarea><div class="row"><button class="btn pri" data-act="pinsave">' + (C().pin && C().pin.t ? 'غيّر الإعلان' : 'ثبّت الإعلان') + '</button>' + (C().pin && C().pin.t ? '<button class="btn ghost" data-act="pinoff">شيل الإعلان</button>' : '') + '</div></div>' : '';
  const pubBody = '<p class="sm mute">كل اللي اتنشر للدفعة في آخر أسبوعين' + (can('pubed') ? '، وتقدر تعدّل أو تضيف عليه' : '') + '.</p>' + pinHtml +
    (pubList.length ? pubBoxes(pubList, pubCard) : '<div class="card mute">لسه مفيش حاجة اتنشرت.</div>') +
    (lmsDone.length ? '<details class="fold" data-k="lmsdone"' + det('lmsdone', lmsDone.some(l => l.id === lmsEdit)) + '><summary>محاضرات والـ LMS اللي اتعاملت معاها <span class="chip">' + lmsDone.length + '</span></summary>' + lmsDone.map(lmsCard).join('') + '</details>' : '');
  if (at === 'pub') body = pubBody;
  else if (at === 'sched') body = '<div class="row" style="margin-top:0"><button class="btn ' + (addOpen ? 'ghost' : 'pri') + '" data-act="addopen">' + (addOpen ? 'اقفل الإضافة' : '＋ ضيف حصة أو جدول') + '</button></div>' +
    (addOpen || bulkOpen || ocrBusy || ocrNote ? '<div class="card">' + ('<h3 style="margin-top:14px">ضيف حصة</h3><div class="grid2">' +
    '<label class="f">المادة<select id="aS">' + L.SUBJ.slice(0, -1).map(x => '<option>' + x + '</option>').join('') + '</select></label>' +
    '<label class="f">النوع<select id="aT"><option value="lec">محاضرة</option><option value="lab">عملي</option><option value="gd">GD</option></select></label>' +
    '<label class="f">اليوم<input type="date" id="aD" value="' + TMR() + '"></label>' +
    '<label class="f">الساعة<input type="time" id="aH" value="08:30"></label>' +
    '<label class="f">لمين<select id="aW"><option>A</option><option>B</option><option>C</option>' + [1, 2, 3, 4, 5].map(t => '<option value="' + t + '">مجموعات ' + t + ' و' + (t + 5) + '</option>').join('') + ['A', 'B', 'C'].flatMap(x => ['1-5', '6-10'].map(h => '<option value="' + x + h + '">جروبات ' + L.gsText(L.groupList(x + h)) + '</option>')).join('') + '</select></label>' +
    '<label class="f">المكان<input type="text" id="aR" placeholder="Buss.111"></label></div><div class="row"><button class="btn dk" data-act="addS">ضيف</button></div>' +
    '<details data-k="bulk" style="margin-top:12px"' + det('bulk', bulkOpen) + '><summary>ضيف جدول أسبوع كامل' + (can('schedph') ? '، من صورة أو نص' : '') + '</summary>' +
    (can('schedph') ? '<div class="row"><label class="file">' + (ocrBusy ? esc(ocrBusy) : 'ارفع صورة الجدول') + '<input type="file" accept="image/*" data-in="schedphoto"' + (ocrBusy ? ' disabled' : '') + '></label></div>' : '') +
    (ocrNote ? '<p class="sm" style="background:var(--okbg);padding:8px 10px;border-radius:10px">' + ocrNote + '</p>' : '') + '<p class="sm mute">' + (can('schedph') ? 'أو ' : '') + 'اكتب/الصق بنفسك: سطر لكل حصة: اليوم، البداية، النهاية، المادة، النوع (lec أو lab أو gd)، الجروب (A أو B أو C، أو رقم ' + C().ta + ' من 1 لـ 5، أو جروبات زي C1-5 أو A1,2,3,4)، المكان.</p><textarea id="bulk" data-in="bulktxt" dir="ltr" placeholder="' + L.addD(T, 4) + ' 08:30 10:30 Pharma lec A Buss.111">' + esc(bulkTxt) + '</textarea><div class="row"><button class="btn dk" data-act="bulk">ضيفهم</button></div></details></div>') + '</div>' : '') + ('<h2>الجدول</h2><div class="card"><p class="sm mute">أي حصة هنا بتتوزع لوحدها على ' + wRs() + ' المسؤولين عنها.</p>' +
    (upcoming.length ? '<ul class="list">' + upcoming.map(s => '<li><span><b>' + esc(L.title(s)) + '</b><br><span class="meta">' + rel(s.d) + ' · ' + ft(s.t) + ' · ' + L.forL(s) + ' · ' + esc(s.room) + '</span></span><button class="btn ghost" data-act="delS" data-s="' + s.id + '"' + (delArm === s.id ? ' style="color:var(--bad)"' : '') + '>' + (delArm === s.id ? 'متأكد؟' : 'شيل') + '</button></li>').join('') + '</ul>' : '<p class="mute">مفيش حصص جاية في الجدول.</p>'));
  else if (at === 'sum') body = (() => {
    const ks = sumKeys(), k = ks.includes(sumTab) ? sumTab : wkOf(T), ed = k in sumEdit;
    return '<h2>ملخص لجروب الدفعة</h2>' +
      '<div class="row" style="margin-top:0"><button class="btn" data-act="copysum" data-t="day">انسخ النهارده</button><button class="btn" data-act="copysum" data-t="' + wkOf(T) + '">انسخ الأسبوع ده</button><button class="btn" data-act="copysum" data-t="all">انسخ الكل</button></div>' +
      '<div class="wktabs" role="tablist">' + ks.map(x => '<button role="tab" data-act="sumtab" data-t="' + x + '" aria-selected="' + (x === k) + '">' + esc(sumLabel(x)) + '</button>').join('') + '</div>' +
      '<div class="card"><textarea id="sum" data-in="sum" data-t="' + k + '" style="min-height:240px">' + esc(sumText(k)) + '</textarea>' +
      (ed ? '<p class="sm mute">انت معدّل في الصفحة دي، وتعديلك بيفضل زي ما هو لحد ما ترجّعه. <button class="btn ghost" data-act="sumreset">رجّع الملخص التلقائي</button></p>' : '<p class="sm mute">تقدر تعدّل في الكلام قبل ما تنسخه.</p>') +
      '<label class="f" style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-act="thanks" ' + (thanks ? 'checked' : '') + ' style="width:20px;height:20px">سطر شكر بأسماء ' + wRs() + '</label><div class="row"><button class="btn pri" data-act="copy">انسخ ' + esc(k === 'day' ? 'النهارده' : k === 'all' ? 'الكل' : sumLabel(k).replace(' (ده)', '')) + ' للواتساب</button></div></div>';
  })();
  else body = todayStrip + '<p class="sm mute">هنا بس اللي مستنيك، وأول ما تخلّصه يختفي.</p>' +
    (flagHtml || readyHtml || lmsOpen.length || waits.length ? flagHtml + readyHtml + lmsOpen.map(lmsCard).join('') + ((waits.length ? '<h2>مستني تأكيد زميل</h2><p class="sm mute">تقدر تعتمد كلام ليدر واحد على طول من غير ما تستنى التأكيد.</p>' + waits.map(s => { const es = ents(s.id), ch = es.filter(e => e.k === 'change' || e.k === 'add'), e = ch[ch.length - 1] || es[es.length - 1], nm = esc(fn(rep(e.r))); return '<article class="card"><div class="th"><div><h3>' + esc(L.title(s)) + '</h3><div class="meta">' + rel(s.d) + ' · ' + L.forL(s) + '</div></div><span class="chip wait">ليدر واحد بس</span></div><p><b>' + nm + ':</b> ' + esc(ch.length ? ch.map(L.etext).join('. ') : 'مفيش جديد') + '</p>' + attHtml(ch.flatMap(x => x.files || [])) + '<div class="row"><button class="btn dk" data-act="okone" data-s="' + s.id + '" data-n="' + (ch.length ? '' : '1') + '">' + (ch.length ? 'اعتمد كلام ' + nm + ' وانشره' : 'اعتمد إن مفيش جديد') + '</button>' + delBtn('e|' + s.id + '|' + e.r, 'امسح اللي بعته') + '</div><p class="sm mute">أو استنى لحد ما حد من زمايله يأكد.</p></article>'; }).join('') : '')) : '<div class="card mute">مفيش حاجة مستنياك دلوقتي.</div>') +
    '';
  return seg('admin') + strip() + body;
}

// ---------- open batch page ----------
const LS = { get: k => { try { return localStorage.getItem('tib-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('tib-' + k, v); } catch (e) {} } };
// One thank-you per item from each phone; every one adds a flower to the batch's vase under the tree.
const thxGot = () => { try { return new Set(JSON.parse(LS.get('thx') || '[]')); } catch (e) { return new Set(); } };
const FLW = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="#ff8fb1"><circle cx="12" cy="6.5" r="3.6"/><circle cx="17.2" cy="10.3" r="3.6"/><circle cx="15.2" cy="16.4" r="3.6"/><circle cx="8.8" cy="16.4" r="3.6"/><circle cx="6.8" cy="10.3" r="3.6"/></g><circle cx="12" cy="12" r="2.6" fill="#ffd23f"/></svg>';
const thxBtn = id => thxGot().has(id) || thxBusy === id ? '<span class="thx done">' + FLW + (thxBusy === id ? 'بتتبعت…' : 'وصلت وردتك') + '</span>' : '<button class="thx" data-act="thx" data-i="' + esc(id) + '" aria-label="ابعت وردة شكر للمزهرية">' + FLW + 'شكرا</button>';
let thxBusy = null;
// The open batch page: a pinned note, a search box, today's box, then the past weeks behind week buttons.
let bq = '';
const norm = t => String(t || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
const itemText = s => s.kind === 'l' ? [s.subj, s.lt, s.txt].join(' ') : [s.title, s.forL, s.txt, ...(s.items || []).map(e => (e.tags || []).join(' ') + ' ' + e.t)].join(' ');
// Share one change straight to a WhatsApp group (or whatever the phone offers).
const shareBtn = id => '<button class="btn ghost shr" data-act="share" data-i="' + esc(id) + '" aria-label="شارك على واتساب">شارك</button>';
function shareText(p) {
  const body = p.kind === 'l' ? p.txt : p.byAdm ? p.txt : (p.items || []).map(e => ((e.tags || []).length ? '[' + e.tags.join('، ') + '] ' : '') + (e.t || '')).join('\n');
  return (p.kind === 'l' ? p.subj + ' · ' + p.lt : p.title + ' (' + p.forL + ')') + '، ' + dfull(p.d) + '\n' + String(body || '').trim() + '\n\nالتفاصيل: ' + link() + '#batch';
}
function batchList() {
  const g = LS.get('group') || '', only = LS.get('only') === '1', T = TODAY();
  let items = S.pubItems.filter(p => p.kind === 's' || p.kind === 'l');
  if (only && g) items = items.filter(s => s.kind === 'l' || L.hits(s, g));
  items.sort(L.byTime);
  const card = s => s.kind === 'l'
    ? '<article class="card item"><div class="th"><div><h3>' + esc(s.subj) + ' · ' + esc(s.lt) + '</h3><div class="meta">' + (s.t ? ft(s.t) + ' · ' : '') + 'محاضرة أو LMS' + (s.ed ? ' · اتعدّلت بعد النشر' : '') + '</div></div></div><p style="white-space:pre-line">' + esc(s.txt) + '</p>' + linksHtml(s) + attHtml(s.files) + '<div class="row thxrow">' + shareBtn(s.id) + thxBtn(s.id) + '</div></article>'
    : '<article class="card item' + (L.hits(s, g) ? ' hit' : '') + '"><div class="th"><div><h3>' + esc(s.title) + '</h3><div class="meta">' + ft(s.t) + ' · ' + esc(s.forL) + '</div></div>' + (L.hits(s, g) ? '<span class="chip missing">يخصك</span>' : '') + '</div>' +
      (s.byAdm ? '<p style="white-space:pre-line">' + esc(s.txt) + '</p>' + attHtml(s.files) : (s.items || []).map(e => '<p>' + (e.tags || []).map(t => '<span class="tg">' + esc(t) + '</span>').join('') + esc(e.t) + '</p>' + attHtml(e.files)).join('')) +
      '<div class="row thxrow"><p class="sm mute">' + (s.ed ? 'اتعدّلت بعد النشر' : s.byAdm ? 'اتأكد من ' + wA() : 'أكده اتنين من ' + wRs()) + '</p><span class="row" style="margin:0;gap:6px">' + shareBtn(s.id) + thxBtn(s.id) + '</span></div></article>';
  const byDay = xs => { let last = '', o = ''; xs.forEach(s => { if (s.d !== last) { o += '<h3 class="dayh">' + (s.d === T ? 'النهارده، ' : s.d === L.addD(T, 1) ? 'بكرة، ' : '') + dfull(s.d) + '</h3>'; last = s.d; } o += card(s); }); return o; };
  const q = norm(bq);
  if (q) {
    const hit = items.filter(s => q.split(' ').every(w => norm(itemText(s)).includes(w)));
    hit.sort((x, y) => y.d.localeCompare(x.d) || (x.t || '').localeCompare(y.t || ''));
    return hit.length ? '<p class="sm mute">' + hit.length + ' نتيجة لـ "' + esc(bq.trim()) + '"</p>' + byDay(hit) : '<div class="card mute">مفيش حاجة فيها "' + esc(bq.trim()) + '". جرب كلمة تانية، زي اسم المادة.</div>';
  }
  const daily = items.filter(s => s.d >= T), past = items.filter(s => s.d < T);
  return ((daily.length ? '<section class="wkbox day"><h2 class="wkh">النشر اليومي</h2>' + byDay(daily) + '</section>' : '') +
    (past.length ? '<h2 class="wkh">الأسابيع اللي فاتت</h2>' + weekTabs('b', past, byDay) : '')) || '<div class="card mute">مفيش تغييرات' + (only && g ? ' تخص ' + g : '') + ' لحد دلوقتي.</div>';
}
// The open batch page has four parts: the changes, tomorrow for your group, what was taken out of the syllabus, and the files.
const BTABS = [['ch', 'اللي اتغير'], ['tmr', 'جدولي'], ['cut', 'اللي اتشال'], ['files', 'الملفات']];
let cutSubj = '', fileSubj = '', tmrDay = '';
const driveUrl = () => { const u = C().drive; return typeof u === 'string' && /^https:\/\/(drive|docs)\.google\.com\//.test(u) ? u : ''; };
function vTomorrow(g) {
  const T = TODAY(), N = (S.tree && S.tree.N) || [];
  if (!g) return '<div class="card mute">اختار جروبك فوق عشان تشوف جدولك.</div>';
  const mine = N.filter(s => L.hits(s, g));
  const days = [...new Set(mine.map(s => s.d))].sort();
  if (!days.length) return '<div class="card mute">مفيش حصص لـ ' + esc(g) + ' في الأيام الجاية في الجدول لحد دلوقتي.</div>';
  const d = days.includes(tmrDay) ? tmrDay : days.includes(T) && nowT() < '16:00' ? T : (days.find(x => x > T) || days[days.length - 1]);
  const pub = Object.fromEntries((S.pubItems || []).filter(p => p.kind === 's').map(p => [p.ref, p]));
  return '<div class="wktabs" role="tablist">' + days.map(x => '<button role="tab" data-act="tmrday" data-d="' + x + '" aria-selected="' + (x === d) + '">' + (x === T ? 'النهارده' : x === L.addD(T, 1) ? 'بكرة' : esc(dfull(x).split('،')[0])) + '</button>').join('') + '</div>' +
    '<section class="wkbox"><h2 class="wkh">' + esc(dfull(d)) + ' · ' + esc(g) + '</h2>' + mine.filter(s => s.d === d).map(s => {
      const p = pub[s.id];
      return '<article class="card item' + (p ? ' hit' : '') + '"><div class="th"><div><h3>' + esc(L.title(s)) + '</h3><div class="meta">' + ft(s.t) + (s.e ? ' لـ ' + ft(s.e) : '') + (s.room ? ' · ' + esc(s.room) : '') + '</div></div>' + (p ? '<span class="chip missing">فيه تغيير</span>' : '') + '</div>' +
        (p ? '<p style="white-space:pre-line">' + esc(p.byAdm ? p.txt : (p.items || []).map(e => (e.tags || []).join('، ') + (e.t ? ' ' + e.t : '')).join('\n')) + '</p>' : '') + '</article>';
    }).join('') + '</section><p class="sm mute">الجدول ده من جدول الموديول، والتغييرات بتظهر عليه أول ما تتنشر.</p>';
}
function vCut() {
  const R = (S.tree && S.tree.R) || [], subs = [...new Set(R.map(x => x.subj).filter(Boolean))].sort();
  if (!R.length) return '<div class="card mute">لسه مفيش حاجة اتشالت أو اتأجلت في الموديول ده.</div>';
  const sj = subs.includes(cutSubj) ? cutSubj : '';
  const xs = R.filter(x => !sj || x.subj === sj).slice().sort((a, b) => (a.subj || '').localeCompare(b.subj || '') || L.byTime(a, b));
  let last = '', o = '';
  xs.forEach(x => { if (!sj && x.subj !== last) { o += '<h3 class="dayh">' + esc(x.subj || 'مواد تانية') + '</h3>'; last = x.subj; }
    o += '<article class="card item"><div class="th"><div><h3>' + esc(x.title) + '</h3><div class="meta">' + esc(dfull(x.d)) + (x.forL ? ' · ' + esc(x.forL) : '') + '</div></div></div><p>' + (x.tags || []).map(t => '<span class="tg">' + esc(t) + '</span>').join('') + '</p><p style="white-space:pre-line">' + esc(x.txt) + '</p></article>'; });
  return '<p class="sm mute">كل جزء اتشال أو اتأجل أو اتلغى من أول الموديول، عشان تذاكر وإنت عارف.</p>' +
    '<div class="wktabs" role="tablist"><button role="tab" data-act="cutsubj" data-s="" aria-selected="' + !sj + '">كل المواد <span class="chip">' + R.length + '</span></button>' + subs.map(x => '<button role="tab" data-act="cutsubj" data-s="' + esc(x) + '" aria-selected="' + (x === sj) + '">' + esc(x) + ' <span class="chip">' + R.filter(y => y.subj === x).length + '</span></button>').join('') + '</div>' + o;
}
function vFiles() {
  const F = ((S.tree && S.tree.F) || []).slice().reverse(), subs = [...new Set(F.map(x => x.subj).filter(Boolean))].sort(), du = driveUrl();
  const sj = subs.includes(fileSubj) ? fileSubj : '';
  const xs = F.filter(x => !sj || x.subj === sj);
  return (du ? '<a class="card drive" href="' + esc(du) + '" target="_blank" rel="noopener noreferrer"><b>درايف الدفعة</b><span class="sm mute">كل المحاضرات والملفات على جوجل درايف</span></a>' : '') +
    (F.length ? '<div class="wktabs" role="tablist"><button role="tab" data-act="filesubj" data-s="" aria-selected="' + !sj + '">كل المواد <span class="chip">' + F.length + '</span></button>' + subs.map(x => '<button role="tab" data-act="filesubj" data-s="' + esc(x) + '" aria-selected="' + (x === sj) + '">' + esc(x) + ' <span class="chip">' + F.filter(y => y.subj === x).length + '</span></button>').join('') + '</div>' +
      '<div class="card">' + attHtml(xs.filter(f => f.k !== 'voice')) + (xs.some(f => f.k === 'voice') ? '<p class="sm mute" style="margin-top:10px">تسجيلات صوت</p>' + attHtml(xs.filter(f => f.k === 'voice')) : '') + '</div>'
      : '<div class="card mute">لسه مفيش ملفات اتنشرت.</div>');
}
function subCard(g) {
  if (!g || !VAPID() || !('Notification' in window) || !('serviceWorker' in navigator)) return '';
  const sub = LS.get('sub'), subG = LS.get('subg');
  if (sub && subG === g) return '<div class="row subrow"><span class="sm">بيجيلك تنبيه بتغييرات ' + esc(g) + '</span><button class="btn ghost" data-act="unsub">وقّف التنبيه</button></div>';
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) && !(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  return '<div class="row subrow"><button class="btn" data-act="sub">' + (sub ? 'خلّي التنبيه لـ ' + esc(g) + ' بدل ' + esc(subG) : 'نبّهني بتغييرات ' + esc(g)) + '</button>' + (ios ? '<span class="sm mute">على الآيفون لازم تضيف التطبيق للشاشة الرئيسية الأول</span>' : '') + '</div>';
}
function vBatch() {
  const g = LS.get('group') || '', only = LS.get('only') === '1', pin = C().pin, bt = BTABS.some(x => x[0] === LS.get('btab')) ? LS.get('btab') : 'ch';
  const body = bt === 'tmr' ? vTomorrow(g) : bt === 'cut' ? vCut() : bt === 'files' ? vFiles() :
    '<label class="f bsearch"><span class="sr">دوّر</span><input type="search" data-in="bq" placeholder="دوّر على مادة أو كلمة، زي Pharma أو معمل" value="' + esc(bq) + '" autocomplete="off"></label>' +
    '<div id="blist">' + batchList() + '</div>';
  return '<section class="bhero"><h1>اللي اتغير</h1><p class="mute">موديول ' + esc(C().mod) + '، آخر أسبوعين. مفتوحة للدفعة كلها من غير تسجيل.</p>' +
    '<div class="grid2" style="margin-top:12px"><label class="f">جروبك<select data-in="group"><option value="">اختار</option>' + L.ALLG.map(x => '<option' + (g === x ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></label>' +
    '<label class="f" style="display:flex;gap:8px;align-items:end;padding-bottom:10px"><input type="checkbox" data-in="only" ' + (only ? 'checked' : '') + ' style="width:22px;height:22px">اللي يخصني بس</label></div>' + subCard(g) + '</section>' + strip() +
    (pin && pin.t ? '<div class="card pin" role="note"><b>إعلان مهم</b><p style="white-space:pre-line">' + esc(pin.t) + '</p></div>' : '') +
    '<div class="btabs" role="tablist">' + BTABS.map(([k, l]) => '<button role="tab" data-act="btab" data-t="' + k + '" aria-selected="' + (k === bt) + '">' + l + '</button>').join('') + '</div>' +
    body +
    '<h2>شجرة الدفعة</h2><div class="treecard">' + keep('tree-batch', treeSvg((S.tree.L || []).map((x, i) => ({ id: 'x' + i, name: x.n || '', ...x })), 'batch', null, S.vase.n)) + '<p class="sm mute">كل ورقة ' + C().rep + ' من الدفعة بيساعد الكل. شكرا ليهم.</p></div>';
}

// ---------- routing and render ----------
const app = () => document.getElementById('app');
function route() { const h = location.hash.slice(1); if (['admin', 'batch', 'team', 'settings', 'rep'].includes(h)) return h; return isAdm() ? 'admin' : 'rep'; }
let pending = false, raf = 0;
const SKEL = '<div class="skc"><div class="sk" style="height:18px;width:55%"></div><div class="sk" style="height:12px;width:80%;margin-top:12px"></div><div class="sk" style="height:40px;margin-top:14px"></div></div><div class="skc"><div class="sk" style="height:18px;width:45%"></div><div class="sk" style="height:12px;width:70%;margin-top:12px"></div></div><div class="skc"><div class="sk" style="height:18px;width:60%"></div></div><span class="vh">بيحمل…</span>';
const RM = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const buzz = () => { if (!RM() && navigator.vibrate) try { navigator.vibrate(8); } catch (e) {} };
let dCnt = {}, holdUntil = 0, holdT = 0, lastKey = '', enterT = 0, lastHtml = '';
const T0 = Date.now();
// A green check on the card, then it slides away, before the screen moves on.
function celebrate(card) {
  if (!card || RM() || card.querySelector('.okfx')) return;
  card.insertAdjacentHTML('beforeend', '<div class="okfx" aria-hidden="true"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="28"/><path d="M20 33l8 8 16-17"/></svg></div>');
  holdUntil = Date.now() + 850; setTimeout(() => card.classList.add('out'), 420);
}
function hideSplash() { const sp = document.getElementById('splash'); if (!sp || sp.classList.contains('hide')) return; setTimeout(() => { sp.classList.add('hide'); setTimeout(() => sp.remove(), 450); }, Math.max(0, 500 - (Date.now() - T0))); }
const IC = {
  dec: '<path d="M4 13l3.5 3.5L14 10"/><path d="M4 6h16M14 18h6M17 12h3"/>',
  today: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  sched: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  sum: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h5"/>',
  pub: '<path d="M4 10v4l3 .5L15 19V5L7 9.5z"/><path d="M18 9a4 4 0 0 1 0 6"/>',
  batch: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.2c2.9.3 5 2.6 5 5.8"/>',
  rep: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 9l2 2 4-4M8 16h8"/>',
  in: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 8l-4 4 4 4M6 12h10"/>'
};
const ico = k => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + '</svg>';
function paintDock(v) {
  const el = document.getElementById('dock'); if (!el) return;
  const nv = v === 'team' || v === 'settings' ? 'admin' : v;
  const cnt = n => n ? '<span class="cnt">' + n + '</span>' : '';
  const lnk = (k, l, ic, n) => '<a href="#' + k + '"' + (k === nv ? ' aria-current="page"' : '') + '>' + ico(ic) + cnt(n) + '<span>' + esc(l) + '</span></a>';
  let h;
  if (!S.me) h = lnk('rep', 'الدخول', 'in') + lnk('batch', 'صفحة الدفعة', 'batch');
  else if (isAdm()) {
    const at = curTab(), onA = nv === 'admin' || (nv === 'rep' && !can('lead'));
    h = [['dec', 'قراراتك'], ['pub', 'اتنشر'], ['sched', 'الجدول'], ['sum', 'الملخص']].map(([k, l]) => '<button data-act="atab" data-t="' + k + '"' + (onA && v !== 'team' && v !== 'settings' && k === at ? ' aria-current="page"' : '') + '>' + ico(k) + cnt(dCnt[k]) + '<span>' + l + '</span></button>').join('') + lnk('batch', 'الدفعة', 'batch');
  } else h = lnk('rep', 'مهامي', 'rep', dCnt.rep) + lnk('batch', 'صفحة الدفعة', 'batch');
  h = '<div>' + h + '</div>';
  if (el.innerHTML !== h) el.innerHTML = h;
}
function paintHello() {
  const el = document.getElementById('hello'); if (!el) return;
  if (!S.me) { el.hidden = true; return; }
  const nm = ((meRep() || S.me || {}).name || '').split(' ')[0], hr = new Date().getHours();
  const h = '<div class="sub">' + dfull(TODAY()) + '</div><h1>' + (hr < 12 ? 'صباح الخير' : 'مساء الخير') + (nm ? ' يا ' + esc(nm) : '') + '</h1>';
  if (el.innerHTML !== h) el.innerHTML = h; el.hidden = false;
}
// ---------- appearance: light, dark, or follow the phone ----------
const THM = { auto: 'زي الموبايل', light: 'فاتح', dark: 'داكن' };
const THI = { auto: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>', light: IC.today, dark: '<path d="M20 14.5A8 8 0 0 1 9.5 4 7 7 0 1 0 20 14.5z"/>' };
const thIco = k => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + THI[k] + '</svg>';
const thmNow = () => { const t = LS.get('theme'); return t === 'light' || t === 'dark' ? t : 'auto'; };
function paintThm() {
  const t = thmNow(), b = document.getElementById('thm'); if (!b) return;
  b.innerHTML = thIco(t); b.title = 'المظهر: ' + THM[t]; b.setAttribute('aria-label', 'المظهر: ' + THM[t]);
  const m = document.getElementById('thmMenu'); if (m && !m.hidden) m.innerHTML = Object.keys(THM).map(k => '<button role="menuitemradio" aria-checked="' + (k === t) + '" data-act="setthm" data-v="' + k + '">' + thIco(k) + THM[k] + '</button>').join('');
}
function thmMenu(open) {
  const m = document.getElementById('thmMenu'), b = document.getElementById('thm'); if (!m || !b) return;
  m.hidden = !open; b.setAttribute('aria-expanded', String(!!open)); if (open) paintThm();
}
function setThm(t) {
  if (!THM[t]) return; LS.set('theme', t);
  const root = document.documentElement; if (t === 'auto') delete root.dataset.theme; else root.dataset.theme = t;
  thmMenu(false); paintThm(); toast('المظهر: ' + THM[t]);
}
// The tree is a big drawing. Each screen update keeps the drawing that's already on screen when it hasn't changed,
// instead of building it again, so scrolling over it stays smooth.
const keepHtml = {}, keepNode = {};
const hashS = t => { let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + t.length; };
function keep(k, html) { keepHtml[k] = html; return '<div data-keep="' + k + '" data-h="' + hashS(html) + '"></div>'; }
function fillKeeps() {
  app().querySelectorAll('[data-keep]').forEach(ph => {
    const k = ph.dataset.keep, h = keepHtml[k];
    let n = keepNode[k];
    if (!n || n.dataset.kh !== ph.dataset.h) { const t = document.createElement('div'); t.innerHTML = h; n = t.firstElementChild; if (!n) { ph.remove(); return; } n.dataset.kh = ph.dataset.h; keepNode[k] = n; }
    ph.replaceWith(n);
  });
}
let lastScroll = 0, scrollT = 0;
function render(force) {
  // While a finger is scrolling, an update from the database waits until the page stops, so nothing moves under it.
  if (!force && Date.now() - lastScroll < 900) { clearTimeout(scrollT); scrollT = setTimeout(() => render(), 950 - (Date.now() - lastScroll)); return; }
  if (Date.now() < holdUntil) { clearTimeout(holdT); holdT = setTimeout(() => render(true), holdUntil - Date.now()); return; }
  const a = document.activeElement;
  if (!force && a && app().contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox') { pending = true; return; }
  pending = false;
  const v = route();
  document.getElementById('appName').textContent = C().app; document.title = C().app;
  document.getElementById('who').innerHTML = S.me ? '<button class="demo" data-act="out" style="cursor:pointer">خروج</button>' : '';
  let html;
  if (v === 'batch') html = vBatch();
  else if (S.owner === undefined || (S.user === undefined)) html = SKEL;
  else if (!S.user || S.me === null) html = S.user && S.me === null ? '<div class="card"><h3>الحساب ده مش متفعل</h3><p class="mute">كلم ' + wA() + ' يعملولك كود جديد.</p><div class="row"><button class="btn" data-act="out">خروج</button></div></div>' : vSignin();
  else if (S.me === undefined || !S.loaded.reps || !S.loaded.admins) html = SKEL;
  else if (isAdm()) html = v === 'team' ? (can('reps') ? vTeam() : vTeamLite()) : v === 'settings' ? (canSet() ? vSettings() : vLocked(v)) : v === 'rep' && can('lead') ? vLead() : vAdmin();
  else html = vRep();
  const key = v + '|' + (S.me && isAdm() ? curTab() : '') + '|' + (html === SKEL ? 'L' : S.me ? 'M' : 'O');
  const el = app();
  if (key !== lastKey && html !== SKEL && !RM()) { el.classList.add('enter'); clearTimeout(enterT); enterT = setTimeout(() => el.classList.remove('enter'), 700); }
  else if (key === lastKey) el.classList.remove('enter');
  lastKey = key;
  // Most updates from the database don't change what's on this screen. Rebuilding it anyway makes the page jump while
  // someone is scrolling (the tree is big), so only rebuild when the screen really changed.
  const same = !force && !pop && html === lastHtml && el.childElementCount > 0;
  lastHtml = html;
  if (!same) { el.innerHTML = html; fillKeeps(); }
  paintDock(v); paintHello();
  if (html !== SKEL) hideSplash();
  if (!same) hydrate();
  if (pop) { const el = app().querySelector('.leaf[data-r="' + pop + '"]'); if (el) el.classList.add('pop'); pop = null; }
  const ci = document.getElementById('codeIn') || document.getElementById('userIn'); if (ci && !ci.value) ci.focus();
}
function later() { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => render()); }
let tt;
function toast(m) { const t = document.getElementById('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3400); }

// ---------- wiring ----------
let unMember = null, unMe = null, recT = 0;
// A little random wait, so when many phones see the same change usually one writes it and the rest see it done.
function schedReconcile(ms) { clearTimeout(recT); recT = setTimeout(() => { if (S.me && S.loaded.sessions && S.loaded.entries && S.loaded.dec && S.loaded.lms && S.loaded.reps) api.reconcile(S, TODAY()).then(r => { if (r && r.retry) schedReconcile(r.retry); }).catch(() => {}); }, ms || 1500 + Math.random() * 3000); }
export function setup(theApi) {
  api = theApi;
  api.onSync(paintSync);
  paintThm(); setTimeout(hideSplash, 3000);
  window.addEventListener('online', () => { paintSync(); api.bump(); });
  window.addEventListener('offline', paintSync);
  // A new version loads by itself when nothing is half typed or still uploading; otherwise the pill offers it.
  const safeReload = () => {
    const a = document.activeElement, typing = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox';
    const st = api.syncState();
    return !typing && !openF && !pend && !lmsEdit && !busy && !ownFor && !pinDraft.trim() && !bulkTxt.trim() && !Object.keys(sumEdit).length && st.online && !st.pending;
  };
  window.addEventListener('tib-update', () => { newVer = true; paintSync(); if (safeReload()) setTimeout(() => { if (safeReload()) location.reload(); }, 400); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && newVer && safeReload()) location.reload(); });
  api.bump();
  document.addEventListener('toggle', e => { const d = e.target; if (d && d.dataset && d.dataset.k && d.isConnected) dOpen[d.dataset.k] = d.open; }, true);
  api.watchPublic(TODAY(), (k, v) => { if (k === 'err') { console.warn(v); return; } S[k] = v; later(); if (k === 'pubItems' || k === 'tree') schedReconcile(); });
  api.onAuth(user => {
    S.user = user; if (unMe) { unMe(); unMe = null; } if (unMember) { unMember(); unMember = null; }
    S.me = user ? undefined : null; S.loaded = {}; S.codes = {};
    if (user) unMe = api.watchMe(me => {
      const same = S.me && me && S.me.role === me.role && S.me.id === me.id;
      S.me = me; if (!same && me && VAPID()) api.refreshPush(VAPID(), LS.get('push')).then(t => { if (t) LS.set('push', t); }).catch(() => {});
      if (!same) { if (unMember) unMember(); unMember = null; S.loaded = {}; if (me) unMember = api.watchMember(me, TODAY(), (k, v) => { if (k === 'err') { console.warn(v); return; } S[k] = k === 'dec' ? Object.fromEntries(v.map(d => [d.id, d])) : k === 'att' ? Object.fromEntries(v.map(d => [d.id, d])) : v; S.loaded[k] = true; later(); schedReconcile(); }); }
      later();
    });
    later();
  });
  wire();
  render(true);
}

function wire() {
  // A finger that moves to scroll is not a tap: a click that comes at the end of a swipe or a scroll is dropped,
  // so scrolling past cards, week buttons, pictures and files never opens them.
  let tg = null;
  document.addEventListener('touchstart', e => { const t = e.touches[0]; if (t) tg = { x: t.clientX, y: t.clientY, sy: window.scrollY, moved: false, end: 0 }; }, { passive: true, capture: true });
  document.addEventListener('touchmove', e => { const t = e.touches[0]; if (tg && t && (Math.abs(t.clientY - tg.y) > 10 || Math.abs(t.clientX - tg.x) > 10)) tg.moved = true; }, { passive: true, capture: true });
  document.addEventListener('touchend', () => { if (tg) tg.end = Date.now(); }, { passive: true, capture: true });
  document.addEventListener('scroll', () => { lastScroll = Date.now(); }, { passive: true, capture: true });
  document.addEventListener('click', e => {
    const swiped = tg && tg.end && Date.now() - tg.end < 700 && (tg.moved || Math.abs(window.scrollY - tg.sy) > 6);
    if (swiped || (tg && Date.now() - lastScroll < 250)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  document.addEventListener('focusout', () => setTimeout(() => { if (pending) render(); }, 50));
  document.addEventListener('click', e => { if (!e.target.closest('#thm,#thmMenu')) thmMenu(false); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') thmMenu(false); });
  document.addEventListener('click', async e => {
    if (justDragged) return;
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    // Phones keep the keyboard's field focused when a button is tapped; let go of it so the screen can update.
    const fa = document.activeElement; if (fa && fa !== b && app().contains(fa) && /^(INPUT|TEXTAREA|SELECT)$/.test(fa.tagName)) fa.blur();
    const a = b.dataset.act, sid = b.dataset.s;
    if (a === 'sync') { syncInfo(); return; }
    if (a === 'theme') { thmMenu(document.getElementById('thmMenu').hidden); return; }
    if (a === 'setthm') { setThm(b.dataset.v); return; }
    buzz();
    if (['none', 'confirm', 'okdec', 'pick'].includes(a) || (a === 'lms' && ['pub', 'seen'].includes(b.dataset.v))) celebrate(b.closest('.card'));
    else holdUntil = 0; // another tap shows its result right away
    setTimeout(() => api.bump(), 0);
    if (!['rdel', 'adel', 'delS', 'delsub'].includes(a)) delArm = null;
    const r = leadOn() ? (a => a && { id: a.id, name: a.name, g: '', f: 0, flowers: 0 })(meAdm()) : meRep();
    const log = (k, extra) => {
      const g0 = L.growth(r, S.entries, S.lms);
      const { done } = api.logEntry({ s: sid, r: r.id, k, tags: [], t: '', d: TODAY(), tm: nowT(), files: [], ...extra });
      done.catch(x => toast(errMsg(x)));
      return () => { if (meRep() && L.growth(r, S.entries, S.lms) > g0) { pop = r.id; return '، وورقتك كبرت'; } return ''; };
    };
    switch (a) {
      case 'thx': {
        const id = b.dataset.i, got = thxGot(); if (got.has(id) || thxBusy) break;
        thxBusy = id; render(true);
        try { await api.thank(); got.add(id); LS.set('thx', JSON.stringify([...got].slice(-300))); toast('وردتك اتحطت في مزهرية الدفعة. شكرا'); }
        catch (x) { console.error(x); toast(offNow() ? 'محتاج نت عشان تبعت الوردة' : 'مقدرتش أبعتها دلوقتي، جرب كمان شوية'); }
        thxBusy = null; break;
      }
      case 'start': si = { step: 'pick' }; break;
      case 'startAdmin': si = { step: 'admin' }; break;
      case 'back': si = { step: si.step === 'code' ? 'pick' : 'start' }; break;
      case 'pickg': si = { step: 'code', g: b.dataset.g }; break;
      case 'code': case 'adminIn': {
        const v = document.getElementById('codeIn').value, msg = document.getElementById('codeMsg'), ad = a === 'adminIn';
        if (!new RegExp('^\\d{' + (ad ? 6 : 4) + '}$').test(v)) { msg.textContent = 'الكود ' + (ad ? 6 : 4) + ' أرقام'; return; }
        let key;
        if (ad) { const u = document.getElementById('userIn').value.trim().toLowerCase(); key = (S.login.a || {})[u]; if (!key) { msg.textContent = 'اسم الدخول ده مش موجود'; return; } }
        else { key = (S.login.g || {})[si.g]; if (!key) { msg.textContent = 'الجروب ده مالوش كود دلوقتي'; return; } }
        b.disabled = true; b.textContent = 'بيدخل…';
        try { await api.signInKey(key, v); justIn = !ad; si = { step: 'start' }; location.hash = ad ? '#admin' : '#rep'; }
        catch (x) { msg.textContent = errMsg(x); b.disabled = false; b.textContent = 'ادخل'; }
        return;
      }
      case 'setup': {
        const n = document.getElementById('sN').value.trim(), u = document.getElementById('sU').value.trim().toLowerCase(), c1 = document.getElementById('sC').value, c2 = document.getElementById('sC2').value, msg = document.getElementById('sMsg');
        if (!n) { msg.textContent = 'اكتب اسمك'; return; }
        if (!/^[a-z0-9._]{2,20}$/.test(u)) { msg.textContent = 'اسم الدخول حروف إنجليزي صغيرة وأرقام بس'; return; }
        if (!/^\d{6}$/.test(c1)) { msg.textContent = 'الكود 6 أرقام'; return; }
        if (c1 !== c2) { msg.textContent = 'الكودين مش زي بعض'; return; }
        b.disabled = true; b.textContent = 'بيجهز…';
        try { await api.setupOwner({ name: n, user: u, code: c1 }); location.hash = '#admin'; toast('تمام، إنت المالك. احفظ اسم الدخول والكود'); }
        catch (x) { msg.textContent = errMsg(x); b.disabled = false; b.textContent = 'ابدأ'; }
        return;
      }
      case 'out': stopRec(false); openF = null; if (LS.get('push')) { try { await api.disablePush(); } catch (x) {} LS.set('push', ''); } await api.out(); location.hash = '#rep'; return;
      case 'pushon': {
        pushBusy = true; render(true);
        try { const t = await api.enablePush(VAPID()); LS.set('push', t); toast('تمام، التنبيه اتفعّل'); }
        catch (x) { const c = String(x && x.code || ''); toast(c === 'push/denied' ? 'التنبيهات اترفضت. تقدر تفتحها من إعدادات الموبايل.' : c === 'push/unsupported' ? 'الموبايل ده مش بيدعم التنبيهات من المواقع' : errMsg(x)); }
        pushBusy = false; break;
      }
      case 'none': { const g = log('none'); toast('شكرا يا ' + fn(r) + '، اتسجل إن مفيش جديد' + (offNow() ? OFFQ : '') + g()); break; }
      case 'sibsame': {
        const x = S.sessions.find(y => y.id === b.dataset.x), v = x && sibSay(x); if (!v) return;
        const g = v.none ? log('none') : log('change', { tags: v.tags, t: v.t, files: v.files, sib: x.id });
        toast('شكرا، اتسجل نفس كلام ' + L.forL(x) + (offNow() ? OFFQ : '') + g()); break;
      }
      case 'confirm': { const g = log('confirm'); toast('شكرا، كده اتأكدت' + (offNow() ? OFFQ : '') + g()); break; }
      case 'open': openF = { s: sid || null, k: b.dataset.k }; pend = newPend(); break;
      case 'undonone': {
        if (L.hard(S.dec[sid])) { toast(wA() + ' حسموا الحصة دي خلاص. لو فيه حاجة، ضيفها بـ "أضيف حاجة".'); break; }
        const mineX = S.entries.filter(e => e.s === sid && e.r === r.id && L.UNDOABLE.includes(e.k)).sort(L.byTime);
        const wrote = mineX.filter(e => e.k === 'change' || e.k === 'add' || e.k === 'differ');
        mineX.forEach(e => api.logEntry({ s: sid, r: r.id, k: 'undo', of: e.id, tags: [], t: '', d: TODAY(), tm: nowT(), files: [] }).done.catch(x => toast(errMsg(x))));
        pend = newPend();
        if (wrote.length) {
          pend.text = wrote.map(e => e.t || '').filter(Boolean).join('\n');
          pend.tags = [...new Set(wrote.flatMap(e => e.tags || []))];
          pend.kept = wrote.flatMap(e => e.files || []);
        }
        openF = { s: sid, k: wrote.some(e => e.k === 'differ') ? 'differ' : wrote.length && !wrote.some(e => e.k === 'change') ? 'add' : 'change' };
        toast(wrote.length ? 'عدّل اللي كتبته وابعته تاني' : 'رجعناها. اكتب التغيير تحت، أو دوس مفيش جديد تاني لو غيرت رأيك');
        break;
      }
      case 'unkept': if (pend) pend.kept.splice(+b.dataset.i, 1); break;
      case 'cancel': stopRec(false); openF = null; pend = null; break;
      case 'tag': { const v = b.dataset.v, i = pend.tags.indexOf(v); i < 0 ? pend.tags.push(v) : pend.tags.splice(i, 1); break; }
      case 'lt': pend.lt = b.dataset.v; break;
      case 'unfile': if (pend) pend.files.splice(+b.dataset.i, 1); break;
      case 'unphoto': if (pend) pend.photo = null; break;
      case 'rec': toggleRec(); return;
      case 'submit': {
        const k = b.dataset.k;
        if (k === 'pubed' && !can('pubed')) return;
        busy = true; render(true);
        let files = [];
        try { files = (pend.kept || []).concat(await uploadPend()); } catch (x) { busy = false; render(true); toast(errMsg(x)); return; }
        busy = false;
        if (k === 'pubed') {
          const txt = pend.text.trim();
          openF = null; pend = null;
          await run(api.decide(sid, { none: false, txt, files, ed: true }), 'اتعدّلت واتنشرت للدفعة'); break;
        }
        if (k === 'lms') {
          const g0 = L.growth(r, S.entries, S.lms);
          api.reportLms({ r: r.id, subj: pend.subj, lt: pend.lt, t: pend.text.trim(), files, link: L.safeUrl(pend.link), recl: L.safeUrl(pend.recl), d: TODAY(), tm: nowT() }).done.catch(x => toast(errMsg(x)));
          toast((offNow() ? 'اتحفظت على موبايلك' + OFFQ : 'اتبعت ' + lA() + '. شكرا إنك واخد بالك') + (meRep() && L.growth(r, S.entries, S.lms) > g0 ? '، وورقتك كبرت' : ''));
        } else {
          const g = log(k, { tags: pend.tags.slice(), t: pend.text.trim(), files });
          toast(offNow() ? 'اتحفظت على موبايلك' + OFFQ + g() : (k === 'differ' ? 'اتبعت ' + lA() + ' يأكدوا قبل ما يتنشر' : 'شكرا يا ' + fn(r) + '، كده الدفعة كلها هتعرف') + g());
        }
        openF = null; pend = null; break;
      }
      case 'pet': {
        const k = b.dataset.p || '';
        if (k && !L.PETS[k]) break;
        if ((r.pet || '') === k) { toast(k ? L.PETS[k] + ' معاك خلاص' : ''); break; }
        if (offNow()) { run(api.setPet(r.id, k), k ? 'اخترت ' + L.PETS[k] : 'شلت الحيوان'); break; }
        try { await api.setPet(r.id, k); toast(k ? 'اخترت ' + L.PETS[k] + '، شوفه تحت الشجرة' : 'شلت الحيوان من تحت الشجرة'); }
        catch (e) { console.error(e); toast(String(e && e.code).includes('permission-denied') ? 'اختيار الحيوان لسه مش متاح، جرب كمان شوية' : errMsg(e)); }
        break;
      }
      case 'att': { const v = b.dataset.v === '1', p = mate(r); run(api.setAtt(r.id, TMR(), v)); toast(v ? 'تمام، شكرا' : 'تمام، ' + (p ? fn(p) + ' هيعرف' : wA() + ' هيعرفوا')); break; }
      case 'pdf': showPdf(b.dataset.f, b.dataset.n); return;
      case 'photo': if (b.src) showPhoto(b.src); return;
      case 'ovclose': document.getElementById('ov').classList.remove('on'); return;
      // admin board
      case 'pick': { const en = S.entries.find(x => x.id === b.dataset.e); await run(api.decide(sid, en.k === 'none' ? { none: true, txt: '' } : { none: false, txt: L.etext(en), files: en.files || [] }), 'اتنشر للدفعة'); break; }
      case 'own': ownFor = sid; ownDraft = ''; break;
      case 'msgopen': msgFor = { to: b.dataset.to, s: sid, mid: b.dataset.id || null, t: '' }; break;
      case 'msgcancel': msgFor = null; break;
      case 'msgchip': if (msgFor) msgFor.t = b.dataset.v; break;
      case 'msgsend': {
        if (!msgFor || !r || !(msgFor.t || '').trim()) return;
        const m = msgFor, s = S.sessions.find(x => x.id === m.s); msgFor = null;
        if (m.mid) api.seenMsg(m.mid).catch(() => {});
        api.sendMsg({ from: r.id, to: m.to, s: m.s, sn: s ? L.title(s) : '', t: m.t.trim().slice(0, 300), d: TODAY(), tm: nowT() }).done.catch(x => toast(errMsg(x)));
        toast('اتبعتت لـ' + fn(rep(m.to)) + '، وهيوصله تنبيه'); break;
      }
      case 'msgseen': await run(api.seenMsg(b.dataset.id)); break;
      case 'okdec': await run(api.decide(sid, { ok: true }), 'اتوافق عليها واتنشرت للدفعة'); break;
      case 'holddec': await run(api.decide(sid, { hold: true }), 'تمام، هنستنى باقي ' + wRs()); break;
      case 'updsend': {
        if (!can('upd')) return;
        await run(api.announceUpd(updNote.trim().slice(0, 120)), 'هيوصل للكل تنبيه إن فيه تحديث خلال دقايق'); updNote = ''; break;
      }
      case 'owncancel': ownFor = null; break;
      case 'pubedit': {
        const s0 = S.sessions.find(x => x.id === sid); if (!s0 || !can('pubed')) return;
        stopRec(false); openF = { s: sid, k: 'pubed' }; pend = newPend();
        pend.text = L.shownText(s0, ents(sid), S.dec[sid]); pend.kept = L.shownFiles(ents(sid), S.dec[sid]).slice(); break;
      }
      case 'lmsedit': { const l = S.lms.find(x => x.id === b.dataset.id); if (!l) return; stopRec(false); openF = null; lmsEdit = l.id; lmsDraft = { t: l.t || '', link: l.link || '', recl: l.recl || '' }; pend = newPend(); pend.kept = (l.files || []).slice(); break; }
      case 'lmscancel': stopRec(false); lmsEdit = null; pend = null; break;
      case 'lmssave': {
        const id = b.dataset.id, t = lmsDraft.t.trim(), link = lmsDraft.link.trim(), recl = lmsDraft.recl.trim();
        if (!t) { toast('اكتب الكلام الأول'); return; }
        if ((link && !L.safeUrl(link)) || (recl && !L.safeUrl(recl))) { toast('اللينك لازم يبدأ بـ https://'); return; }
        const was = S.lms.find(x => x.id === id), pubd = was && was.st === 'pub';
        if (pubd && !can('pubed')) return;
        let files = was ? was.files || [] : [];
        if (pend) { if (busy) return; busy = true; render(true); try { files = pend.kept.concat(await uploadPend()); } catch (x) { busy = false; render(true); toast(errMsg(x)); return; } busy = false; }
        lmsEdit = null; pend = null; await run(api.editLms(id, { t, link: L.safeUrl(link), recl: L.safeUrl(recl), files, ...(pubd ? { ed: true } : {}) }), pubd ? 'اتعدّلت واتنشرت للدفعة' : 'اتحفظ'); break;
      }
      case 'ownsave': { const v = ownDraft.trim(); if (!v) { toast('اكتب الكلام الأول'); return; } ownFor = null; ownDraft = ''; await run(api.decide(sid, { none: false, txt: v }), 'اتنشر للدفعة'); break; }
      case 'nochange': await run(api.decide(sid, { none: true, txt: '' }), 'اتسجل إن مفيش تغيير'); break;
      case 'okone': await run(api.decide(sid, { ok: true }), b.dataset.n ? 'تمام، اتسجل إن مفيش جديد' : 'اتعتمد كلامه واتنشر للدفعة'); break;
      case 'lms': await run(api.setLms(b.dataset.id, b.dataset.v), { pub: 'اتنشرت في صفحة الدفعة', contact: 'اتعلمت: هنكلم الدكتور', seen: 'تمام' }[b.dataset.v]); break;
      case 'thanks': thanks = b.checked; if (Object.keys(sumEdit).length) toast('الصفحات اللي عدّلت فيها مش هتتغير لحد ما ترجّعها'); break;
      case 'sumtab': sumTab = b.dataset.t; break;
      case 'copysum': {
        const v = sumText(b.dataset.t), lab = b.dataset.t === 'day' ? 'تغييرات النهارده' : b.dataset.t === 'all' ? 'كل التغييرات' : 'تغييرات الأسبوع';
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(() => toast('اتنسخت ' + lab + '، الصقها في جروب الدفعة')).catch(() => { sumTab = b.dataset.t; render(true); toast('افتحتلك الصفحة، انسخ منها'); }); else { sumTab = b.dataset.t; render(true); toast('افتحتلك الصفحة، انسخ منها'); }
        return;
      }
      case 'leaf': { const rid = b.dataset.r; pop = rid; if (isAdm()) { await run(api.flower(rid), 'وصلت وردة شكر لـ' + fn(rep(rid))); } else toast('دي ورقتك. بتكبر كل يوم بتسجل فيه'); break; }
      case 'copy': case 'copyflash': {
        const t = document.getElementById(a === 'copy' ? 'sum' : 'flashTxt');
        const done = () => toast(a === 'copy' ? 'اتنسخ، الصقه في جروب الدفعة' : 'اتنسخت، ابعتها على الواتساب');
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.value).then(done).catch(() => { t.select(); toast('اتعلم النص، انسخه من القايمة'); }); else { t.select(); toast('اتعلم النص، انسخه من القايمة'); }
        return;
      }
      case 'flashx': flash = null; break;
      case 'sumreset': { const k = (document.getElementById('sum') || {}).dataset; if (k && k.t) delete sumEdit[k.t]; break; }
      case 'atab': aTab = b.dataset.t; LS.set('atab', aTab); if (location.hash && location.hash !== '#admin' && !(location.hash === '#rep' && !can('lead'))) location.hash = '#admin'; window.scrollTo(0, 0); break;
      case 'addopen': addOpen = !addOpen; break;
      case 'addS': {
        const w = document.getElementById('aW').value, d = document.getElementById('aD').value || TMR(), h = document.getElementById('aH').value || '08:30';
        const [hh, mm] = h.split(':').map(Number); const e2 = String(Math.min(23, hh + 2)).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
        const s = { d, t: h, e: e2, subj: document.getElementById('aS').value, type: document.getElementById('aT').value, room: document.getElementById('aR').value.trim() || 'لسه', ...L.whoOf(w) };
        await run(api.addSession(s), 'اتضافت واتوزعت على ' + (L.assigned(s, REPS()).map(fn).join(' و') || 'محدش لسه'));
        break;
      }
      case 'bulk': {
        const { out, bad } = L.parseSchedule(document.getElementById('bulk').value);
        if (bad.length) { toast('فيه ' + bad.length + ' سطر مش مفهوم، أولهم: ' + bad[0].slice(0, 40)); return; }
        if (!out.length) { toast('الصق الجدول الأول'); return; }
        await run(api.addSessions(out), 'اتضاف ' + out.length + ' حصة للجدول'); bulkTxt = ''; ocrNote = ''; bulkOpen = false; dOpen.bulk = false; break;
      }
      case 'exadd': { const xs = L.exams(C()), last = xs[xs.length - 1]; xs.push({ n: 'امتحان', d: last ? L.addD(last.e || last.d, 1) : TMR() }); await run(api.setCfg({ exam: xs }), 'اتضاف، غيّر اسمه ومعاده'); break; }
      case 'exdel': { const xs = L.exams(C()); xs.splice(+b.dataset.i, 1); await run(api.setCfg({ exam: xs }), 'اتشال'); break; }
      case 'pinsave': { if (!can('pin')) return; const v = pinDraft.trim(); if (!v) { toast('اكتب الإعلان الأول'); return; } pinDraft = ''; await run(api.setCfg({ pin: { t: v, at: L.iso(new Date()) } }), 'الإعلان اتثبت فوق صفحة الدفعة'); break; }
      case 'pinoff': if (!can('pin')) return; await run(api.setCfg({ pin: null }), 'الإعلان اتشال'); break;
      case 'btab': LS.set('btab', b.dataset.t); break;
      case 'tmrday': tmrDay = b.dataset.d; break;
      case 'cutsubj': cutSubj = b.dataset.s; break;
      case 'filesubj': fileSubj = b.dataset.s; break;
      case 'share': {
        const p = (S.pubItems || []).find(x => x.id === b.dataset.i); if (!p) return;
        const t = shareText(p);
        if (navigator.share) { navigator.share({ text: t }).catch(() => {}); return; }
        window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank', 'noopener'); return;
      }
      case 'sub': {
        const g = LS.get('group'); if (!g) { toast('اختار جروبك الأول'); return; }
        try { const id = await api.subGroup(VAPID(), g, LS.get('sub') || null); LS.set('sub', id); LS.set('subg', g); toast('تمام، هيجيلك تنبيه بأي تغيير يخص ' + g); }
        catch (x) { const c = String(x && (x.code || x.message) || ''); toast(c.includes('denied') ? 'التنبيهات مقفولة من إعدادات الموبايل' : c.includes('unsupported') ? 'الموبايل ده مش بيدعم التنبيهات من هنا' : errMsg(x)); }
        break;
      }
      case 'unsub': { const id = LS.get('sub'); if (id) await run(api.unsubGroup(id), 'التنبيه وقف'); LS.set('sub', ''); LS.set('subg', ''); break; }
      case 'wksel': wkSel[b.dataset.k] = wkSel[b.dataset.k] === b.dataset.w ? '' : b.dataset.w; break;
      case 'delsub': {
        if (!can('del')) return;
        const x = b.dataset.x; if (delArm !== x) { delArm = x; break; } delArm = null;
        const [t, a1, a2] = x.split('|');
        if (t === 'l') { await run(api.delLms(a1), 'اتمسحت خالص'); break; }
        const ids = S.entries.filter(e => e.s === a1 && e.r === a2).map(e => e.id);
        if (ids.length) await run(api.delEntries(ids), 'اتمسح اللي بعته ' + fn(rep(a2)) + ' خالص'); break;
      }
      case 'delS': if (delArm !== sid) { delArm = sid; break; } delArm = null; await run(api.delSession(sid), 'الحصة اتشالت من الجدول'); break;
      // reps
      case 'unflw': { const x = rep(b.dataset.r); if (!x || !(x.flowers > 0)) return; await run(api.unflower(x.id), 'اتشالت وردة من ' + fn(x)); break; }
      case 'rcode': { const x = rep(b.dataset.r); b.disabled = true; b.textContent = 'بيعمل…'; const code = await run(api.issueRepCode(x)); if (code) flash = { name: fn(x), code, g: x.g, word: wR(x) }; window.scrollTo({ top: 0 }); break; }
      case 'rshow': { const x = rep(b.dataset.r), cd = S.codes[x.id]; if (cd) flash = { name: fn(x), code: cd.code, g: x.g, word: wR(x) }; window.scrollTo({ top: 0 }); break; }
      case 'rdel': { const id = b.dataset.r; if (delArm !== id) { delArm = id; break; } delArm = null; const x = rep(id); await run(api.removeRep(x), 'اتشال ' + fn(x) + '، والجروب ' + x.g + ' بقى فاضي'); break; }
      case 'radd': {
        const n = document.getElementById('nN').value.trim(), g = document.getElementById('nG').value, f = 0;
        if (!n) { toast('اكتب الاسم الأول'); return; }
        b.disabled = true; b.textContent = 'بيضيف…';
        const rid = await run(api.addRep({ name: n, g, f }));
        if (rid) { const code = await run(api.issueRepCode({ id: rid, g, uid: null })); if (code) flash = { name: n.split(' ')[0], code, g, word: C().rep }; window.scrollTo({ top: 0 }); }
        break;
      }
      case 'drop': {
        const t = e.target.closest('[data-drag]'), g = b.dataset.drop;
        if (t) { const id = t.dataset.drag; if (sel === id) sel = null; else if (sel) return moveRep(sel, g); else sel = id; }
        else if (sel) return moveRep(sel, g);
        break;
      }
      // admins
      case 'aadd': {
        const n = document.getElementById('aN').value.trim(), u = document.getElementById('aU').value.trim().toLowerCase();
        if (!n) { toast('اكتب الاسم الأول'); return; }
        if (!/^[a-z0-9._]{2,20}$/.test(u)) { toast('اسم الدخول حروف إنجليزي صغيرة وأرقام بس'); return; }
        if ((S.login.a || {})[u]) { toast('اسم الدخول ده متاخد'); return; }
        b.disabled = true; b.textContent = 'بيضيف…';
        const code = await run(api.addAdmin({ name: n, user: u }));
        if (code) flash = { name: n.split(' ')[0], code, user: u }; window.scrollTo({ top: 0 }); break;
      }
      case 'acode': { const x = S.admins.find(y => y.id === b.dataset.a); b.disabled = true; const code = await run(api.issueAdminCode(x)); if (code) flash = { name: fn(x), code, user: x.user }; window.scrollTo({ top: 0 }); break; }
      case 'ashow': { const x = S.admins.find(y => y.id === b.dataset.a), cd = S.codes[x.id]; if (cd) flash = { name: fn(x), code: cd.code, user: x.user }; window.scrollTo({ top: 0 }); break; }
      case 'adel': { const id = b.dataset.a; if (delArm !== id) { delArm = id; break; } delArm = null; const x = S.admins.find(y => y.id === id); await run(api.removeAdmin(x), 'اتشال ' + fn(x) + ' من ' + wA()); break; }
      default: return;
    }
    render(true);
  });
  document.addEventListener('input', e => {
    const k = e.target.dataset.in; if (!k) return;
    if (k === 'text' && pend) { pend.text = e.target.value; const sb = document.querySelector('[data-act=submit]'); if (sb) sb.disabled = !formOk(openF.k); }
    if (k === 'subj' && pend) pend.subj = e.target.value;
    if (k === 'msgt' && msgFor) { msgFor.t = e.target.value; const sb = document.querySelector('[data-act=msgsend]'); if (sb) sb.disabled = !msgFor.t.trim(); }
    if (k === 'updn') updNote = e.target.value;
    if (k === 'ownT') ownDraft = e.target.value;
    if (k === 'sum') sumEdit[e.target.dataset.t] = e.target.value;
    if (k === 'pinT') pinDraft = e.target.value;
    if (k === 'bq') { bq = e.target.value; const el = document.getElementById('blist'); if (el) { el.innerHTML = batchList(); hydrate(); } }
    if (k === 'bulktxt') bulkTxt = e.target.value;
    if (k === 'leT' || k === 'leL' || k === 'leR') lmsDraft[{ leT: 't', leL: 'link', leR: 'recl' }[k]] = e.target.value;
    if (e.target.tagName === 'TEXTAREA') grow(e.target);
    if ((k === 'lnk' || k === 'recl') && pend) { pend[k === 'lnk' ? 'link' : 'recl'] = e.target.value; const sb = document.querySelector('[data-act=submit]'); if (sb) sb.disabled = !formOk(openF.k); }
  });
  document.addEventListener('change', async e => {
    const k = e.target.dataset.in; if (!k) return;
    lastHtml = ''; // the field now shows what was picked; let the next update redraw it from the saved data
    const val = e.target.value;
    if (k === 'group') { LS.set('group', val); render(true); }
    if (k === 'bulktxt') bulkTxt = val;
    if (k === 'schedphoto' && e.target.files && e.target.files[0] && can('schedph')) {
      const f = e.target.files[0]; bulkOpen = true; ocrNote = '';
      try {
        const res = await readPhoto(f, TODAY(), m => { ocrBusy = m; render(true); });
        const key = x => [x.d, x.t, x.subj, x.type, L.whoKey(x)].join('|');
        const have = new Set(S.sessions.map(key));
        const fresh = res.lines.filter(l => { const p = L.parseSchedule(l).out[0]; return !p || !have.has(key(p)); });
        const dup = res.lines.length - fresh.length;
        bulkTxt = (bulkTxt.trim() ? bulkTxt.trim() + '\n' : '') + fresh.join('\n');
        ocrNote = !res.lines.length ? 'مقدرتش أقرا حصص من الصورة دي. جرب صورة أوضح للجدول، أو اكتبه تحت.'
          : 'قريت ' + res.lines.length + ' حصة من الصورة' + (dup ? '، منهم ' + dup + ' موجودين في الجدول قبل كده فسيبتهم' : '') + '. راجع السطور تحت وصلّح أي غلط، وبعدين دوس ضيفهم.' +
            (res.unread.length ? ' ومقدرتش أفهم: ' + esc(res.unread.slice(0, 3).join('، ')) : '');
      } catch (x) { ocrNote = x && x.code === 'ocr/load' ? 'محتاج نت عشان أقرا الصورة.' : 'حصلت مشكلة وأنا بقرا الصورة. جرب تاني أو اكتب الجدول تحت.'; console.error(x); }
      ocrBusy = ''; e.target.value = ''; render(true);
    }
    if (k === 'only') { LS.set('only', e.target.checked ? '1' : '0'); render(true); }
    if (k === 'exn' || k === 'exd' || k === 'exe') {
      const xs = L.exams(C()), x = xs[+e.target.dataset.i]; if (!x) return;
      if (k === 'exn') { if (!val.trim()) return; x.n = val.trim(); }
      if (k === 'exd') { if (!val) return; x.d = val; }
      if (k === 'exe') { if (val && val > x.d) x.e = val; else delete x.e; }
      await run(api.setCfg({ exam: L.exams({ exam: xs }) }), 'اتظبطت الامتحانات');
    }
    if (k === 'mod' && val.trim()) await run(api.setCfg({ mod: val.trim() }), 'اتحفظ');
    if (k === 'drive') { const v = val.trim(); if (v && !/^https:\/\/(drive|docs)\.google\.com\//.test(v)) { toast('ده مش لينك جوجل درايف'); return; } await run(api.setCfg({ drive: v }), v ? 'لينك الدرايف اتحفظ' : 'لينك الدرايف اتشال'); }
    if (k === 'ms' && val) await run(api.setCfg({ ms: val }), 'اتحفظ: الأسبوع الأول بيبدأ من ' + dmon(wkOf(val)));
    if (k === 'photo' && pend && e.target.files.length) {
      const fs = [...e.target.files].slice(0, 10); let n = 0;
      for (const f of fs) { try { const bl = await shrink(f); if (!pend) return; pend.files.push({ blob: bl, k: 'photo', name: 'صورة.jpg', u: URL.createObjectURL(bl) }); n++; } catch (x) { toast('مش قادر أقرا صورة من دول'); } }
      e.target.value = ''; render(true); if (n) toast(n > 1 ? n + ' صور اتضافوا' : 'الصورة اتضافت');
    }
    if ((k === 'voice' || k === 'pdf') && pend && e.target.files[0]) {
      const f = e.target.files[0];
      if (k === 'pdf' && !/pdf$/i.test(f.type) && !/\.pdf$/i.test(f.name)) { toast('ده مش ملف PDF'); return; }
      if (f.size > api.maxBytes()) { toast('الملف كبير أوي، الحد ' + Math.round(api.maxBytes() / 1e6) + ' ميجا'); return; }
      pend.files.push({ blob: f, k, name: f.name || (k === 'pdf' ? 'ملف.pdf' : 'صوت'), u: URL.createObjectURL(f) }); render(true); toast(k === 'pdf' ? 'الملف اتضاف' : 'الصوت اتضاف');
    }
    if (k === 'rname') { const x = rep(e.target.dataset.r), v = val.trim(); if (x && v && v !== x.name) await run(api.renameRep(x.id, v), 'اتغير الاسم لـ' + v); }
    if (k === 'cfg') { const key = e.target.dataset.k; let v = val.trim(); if (key !== 'app') v = v.replace(/^ال(?=\S{2})/, ''); await run(api.setCfg({ [key]: v || L.DEFCFG[key] }), 'اتحفظ'); }
    if (k === 'aname') { const v = val.trim(); if (v) await run(api.renameAdmin(e.target.dataset.a, v), 'اتحفظ'); }
    if (k === 'tan') await run(api.setCfg({ ['tan.' + e.target.dataset.t]: val.trim() }), 'اتحفظ');
    if (k === 'leadas') { leadAs = val; LS.set('leadAs', val); openF = null; pend = null; render(true); }
    if (k === 'perm') { const x = S.admins.find(y => y.id === e.target.dataset.a); await run(api.setPerm(x, e.target.dataset.k, e.target.checked), e.target.checked ? 'اتفتحت لـ' + x.name : 'اتقفلت على ' + x.name); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.target.id === 'codeIn' || e.target.id === 'userIn')) { e.preventDefault(); const bt = document.querySelector('[data-act=code],[data-act=adminIn]'); if (bt) bt.click(); }
    const ov = document.getElementById('ov'); if (e.key === 'Escape' && ov.classList.contains('on')) ov.classList.remove('on');
    const l = e.target.closest && e.target.closest('.leaf[data-act]'); if (l && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); l.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
  });
  window.addEventListener('hashchange', () => { stopRec(false); openF = null; sel = null; delArm = null; flash = null; render(true); window.scrollTo({ top: 0 }); });
  document.addEventListener('pointerdown', e => { const t = e.target.closest('[data-drag]'); if (!t) return; drag = { id: t.dataset.drag, x: e.clientX, y: e.clientY, el: t, ghost: null }; });
  document.addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.ghost) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return; const g = drag.el.cloneNode(true); g.className = 'rp ghost'; document.body.appendChild(g); drag.ghost = g; drag.el.style.opacity = '.3'; }
    drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
    document.querySelectorAll('.cell.over').forEach(c => c.classList.remove('over'));
    const h = document.elementFromPoint(e.clientX, e.clientY); const c = h && h.closest('[data-drop]'); if (c) c.classList.add('over');
  });
  document.addEventListener('pointerup', e => {
    if (!drag) return; const d = drag; drag = null; if (!d.ghost) return; d.ghost.remove(); justDragged = true; setTimeout(() => { justDragged = false; }, 60);
    const h = document.elementFromPoint(e.clientX, e.clientY); const c = h && h.closest('[data-drop]'); if (c) moveRep(d.id, c.dataset.drop); else render(true);
  });
  document.addEventListener('pointercancel', () => { if (drag && drag.ghost) drag.ghost.remove(); drag = null; render(true); });
}
async function moveRep(id, g) {
  if (!can('reps')) return;
  const r = rep(id), o = REPS().find(x => x.g === g && x.id !== id); sel = null;
  if (r.g === g) { render(true); return; }
  const old = r.g;
  await run(api.moveRep(r, g, o), fn(r) + ' ' + gx(r, 'بقى', 'بقت') + ' على ' + g + (o ? '، و' + fn(o) + ' ' + gx(o, 'اتنقل', 'اتنقلت') + ' لـ ' + old : ''));
  render(true);
}
export { render };
