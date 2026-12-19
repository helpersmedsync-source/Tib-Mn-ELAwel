// Drives the real screens in a fake browser (jsdom) against the local emulators.
import { JSDOM } from 'jsdom';
import fs from 'fs';
const html = fs.readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
const dom = new JSDOM(html, { url: 'https://example.github.io/tib/', pretendToBeVisual: true });
const W = dom.window;
for (const k of ['window', 'document', 'location', 'localStorage', 'navigator', 'HTMLElement', 'Node', 'Event', 'KeyboardEvent', 'MouseEvent', 'requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle'])
  Object.defineProperty(globalThis, k, { value: W[k], configurable: true, writable: true });
W.scrollTo = () => {};
const errors = [];
W.addEventListener('error', e => errors.push(e.message));
process.on('unhandledRejection', e => errors.push(String(e && e.stack || e)));
const cerr = console.error; console.error = (...a) => { errors.push(a.join(' ')); };

const { initializeApp } = await import('firebase/app');
const { initializeAuth, inMemoryPersistence, connectAuthEmulator } = await import('firebase/auth');
const { initializeFirestore, memoryLocalCache, connectFirestoreEmulator, getDoc, doc } = await import('firebase/firestore');
const { makeApi } = await import('../src/data.js');
await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-tib/databases/(default)/documents', { method: 'DELETE' });
await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-tib/accounts', { method: 'DELETE' });
const fb = initializeApp({ apiKey: 'demo-key', projectId: 'demo-tib', appId: '1:1:web:1' });
const auth = initializeAuth(fb, { persistence: inMemoryPersistence });
connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
const db = initializeFirestore(fb, { localCache: memoryLocalCache(), ignoreUndefinedProperties: true });
connectFirestoreEmulator(db, '127.0.0.1', 8080);
const api = makeApi(fb, auth, db, { authEmu: 'http://127.0.0.1:9099' });
const ui = await import('../src/ui.js');
ui.setup(api);

const $ = s => W.document.querySelector(s);
const text = () => W.document.getElementById('app').textContent.replace(/\s+/g, ' ');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
async function until(pred, m, ms = 8000) { const t = Date.now(); while (Date.now() - t < ms) { if (pred()) { console.log('  ok  ' + m); return true; } await sleep(100); } fails++; console.log('  FAIL ' + m + '\n       screen: ' + text().slice(0, 300)); return false; }
const click = s => { const b = $(s); if (!b) { fails++; console.log('  FAIL no ' + s); return; } b.dispatchEvent(new W.MouseEvent('click', { bubbles: true })); };
const go = h => { W.location.hash = h; W.dispatchEvent(new W.HashChangeEvent('hashchange')); };
const show = l => console.log('       ' + l + ': ' + text().slice(0, 220));

console.log('First open');
await until(() => text().includes('لأول مرة'), 'setup screen shows when no owner');
$('#sN').value = 'Med'; $('#sU').value = 'med'; $('#sC').value = '123456'; $('#sC2').value = '123456';
click('[data-act=setup]');
await until(() => !!api.uid() && !!$('[data-act=atab]'), 'owner lands on the admin board', 15000);
{ click('[data-act=theme]'); await sleep(50); ok2(!$('#thmMenu').hidden && W.document.querySelectorAll('[data-act=setthm]').length === 3, 'the appearance button opens light, dark and phone choices');
  click('[data-act=setthm][data-v=dark]'); await sleep(50); ok2(W.document.documentElement.dataset.theme === 'dark' && W.localStorage.getItem('tib-theme') === 'dark' && $('#thmMenu').hidden, 'dark is chosen and kept on the phone');
  click('[data-act=theme]'); await sleep(50); click('[data-act=setthm][data-v=auto]'); await sleep(50); ok2(!W.document.documentElement.dataset.theme && W.localStorage.getItem('tib-theme') === 'auto', 'back to following the phone');
  ok2(!!$('#dock [data-act=atab][data-t=dec]') && !!$('#dock a[href="#batch"]'), 'the admin tabs and the batch page sit in the bottom bar'); }
show('admin');
go('#team'); await until(() => text().includes('توزيع'), 'team screen lists placeholder reps'); show('team');
go('#settings'); await until(() => text().includes('اسم'), 'settings screen'); show('settings');
ok2(W.document.querySelectorAll('.exrow').length === 3 && text().includes('الامتحانات'), 'settings list the three exams');
go('#batch'); await until(() => text().length > 50, 'batch page'); show('batch');
ok2(!!$('.strip') && $('.strip').textContent.includes('امتحان الـ'), 'countdown shows the nearest exam: ' + ($('.strip') || {}).textContent);
console.log('Batch page: day order, pets, thank-you vase');
const L1 = await import('../src/logic.js');
{ const S = ui._S, T = new Date().toISOString().slice(0, 10), wk = d => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 1) % 7)); return x.toISOString().slice(0, 10); };
  const add = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const it = (id, d) => ({ id, kind: 's', ref: id, d, t: '08:30', title: 'Pharma محاضرة', forL: 'جروب A', grp: 'A', ta: null, byAdm: true, txt: 'اتغير المكان', files: [] });
  // A live update of the page can land mid-test, so the sample items are put back before each look.
  // Live updates from the emulator are held back here, so only the sample items show.
  let own = false, fxT = S.tree, fxP = S.pubItems;
  Object.defineProperty(S, 'tree', { configurable: true, get: () => fxT, set: v => { if (own) fxT = v; } });
  Object.defineProperty(S, 'pubItems', { configurable: true, get: () => fxP, set: v => { if (own) fxP = v; } });
  const put = () => { own = true; S.pubItems = [it('pO', add(T, -8)), it('pT', T), it('pY', add(T, -1))]; S.tree = { L: [{ n: 'سارة', t: 1, l: 2, f: 0, p: 'cat' }, { n: 'عمر', t: 2, l: 1, f: 1, p: 'duck' }, { n: 'ليلى', t: 3, l: 0, f: 0 }], P: S.pubItems }; own = false; };
  put();
  ui.render(true);
  const ids = () => [...W.document.querySelectorAll('[data-act=thx]')].map(b => b.dataset.i);
  const tabs = W.document.querySelectorAll('.wktabs [data-act=wksel]');
  ok2(ids().join() === 'pT', "today's box first, and the past weeks stay closed: " + ids().join());
  ok2(!!$('.wkbox.day [data-i=pT]') && text().includes('النشر اليومي') && tabs.length === 2 && text().includes('الأسابيع اللي فاتت'), 'past weeks sit as week buttons on top, one week shown at a time');
  ok2([...tabs].map(b => b.dataset.w).join() === [...tabs].map(b => b.dataset.w).sort().join() && ![...tabs].some(b => b.getAttribute('aria-selected') === 'true'), 'the week buttons go oldest first, none open');
  put(); click('.wktabs [data-act=wksel]'); await sleep(400);
  ok2(ids().join() === 'pT,pO', 'tapping the older week opens that week alone: ' + ids().join());
  click('.wktabs [data-act=wksel]'); await sleep(400);
  ok2(ids().join() === 'pT', 'tapping it again closes it');
  click('.wktabs [data-act=wksel]:last-child'); await sleep(400);
  { const L0 = await import('../src/logic.js');
    ok2(L0.weekNo('2026-12-19', '2026-12-12') === 2 && L0.weekNo('2026-12-24', '2026-12-12') === 2 && L0.weekNo('2026-12-18', '2026-12-12') === 1 && L0.weekNo('2026-12-26', '2026-12-12') === 3 && L0.weekNo('2026-12-11', '2026-12-12') === 0, 'weeks are numbered from the module start, Saturday to Friday');
    ok2(L0.weekName(1) === 'الأسبوع الأول' && L0.weekName(2) === 'الأسبوع التاني' && L0.weekName(0) === '', 'weeks are named الأول، التاني…'); }
  ok2(!!$('.tree g.pet[aria-label*="قطة"]') && !!$('.tree g.pet[aria-label*="بطة"]'), "the leaders' pets show on the open batch page");
  ok2(!!$('.tree .vase') && text().includes('مزهرية شكر الدفعة'), 'the empty thank-you vase stands under the tree');
  const n0 = (S.vase && S.vase.n) || 0;
  click('[data-act=thx][data-i=pY]');
  await until(() => (S.vase.n || 0) === n0 + 1 && JSON.parse(W.localStorage.getItem('tib-thx') || '[]').includes('pY'), 'a tap on شكرا puts a flower in the vase');
  put(); ui.render(true);
  ok2(!$('[data-act=thx][data-i=pY]') && text().includes('وصلت وردتك') && $('.tree .vase').querySelectorAll('circle').length > 3 && text().includes('شكر من الدفعة'), 'that item now says the flower arrived and the vase shows it');
  const el = W.document.getElementById('app').firstElementChild; ui.render(); ok2(W.document.getElementById('app').firstElementChild === el, 'an update that changes nothing leaves the screen as it is');
  const bqIn = () => $('input[data-in=bq]');
  put(); ui.render(true);
  bqIn().value = 'pharma'; bqIn().dispatchEvent(new W.Event('input', { bubbles: true })); await sleep(50);
  ok2(W.document.querySelectorAll('#blist .card.item').length === 3 && ids().join() === 'pT,pO' && text().includes('3 نتيجة'), 'search finds the subject in every week, newest first, even in closed weeks: ' + ids().join());
  ok2(W.document.activeElement !== null && !!bqIn(), 'the search box stays while typing');
  bqIn().value = 'كلمةمشموجودة'; bqIn().dispatchEvent(new W.Event('input', { bubbles: true })); await sleep(50);
  ok2(ids().length === 0 && text().includes('مفيش حاجة فيها'), 'a search with no match says so');
  put(); bqIn().value = ''; bqIn().dispatchEvent(new W.Event('input', { bubbles: true })); await sleep(50);
  ok2(ids().join() === 'pT', 'clearing the search brings the boxes back');
  const tr0 = $('.tree'); put(); ui.render(true);
  ok2($('.tree') === tr0, 'a screen update keeps the same tree drawing when it has not changed');
  const touch = (type, y) => { const ev = new W.Event(type, { bubbles: true }); Object.defineProperty(ev, 'touches', { value: y === undefined ? [] : [{ clientX: 100, clientY: y }] }); return ev; };
  const tab = $('.wktabs [data-act=wksel]');
  tab.dispatchEvent(touch('touchstart', 300)); tab.dispatchEvent(touch('touchmove', 240)); tab.dispatchEvent(touch('touchend'));
  tab.dispatchEvent(new W.MouseEvent('click', { bubbles: true })); await sleep(300);
  ok2(ids().join() === 'pT', 'a click at the end of a swipe does not open the week');
  const tab2 = $('.wktabs [data-act=wksel]');
  tab2.dispatchEvent(touch('touchstart', 300)); tab2.dispatchEvent(touch('touchend'));
  tab2.dispatchEvent(new W.MouseEvent('click', { bubbles: true })); await sleep(300);
  ok2(ids().join() === 'pT,pO', 'a real tap still opens it ' + ids().join());
  click('.wktabs [data-act=wksel]'); await sleep(300);
  // Share a change: with no share sheet, it opens WhatsApp with the text.
  let opened = ''; W.open = u => { opened = u; return null; };
  click('[data-act=share][data-i=pT]'); await sleep(50);
  ok2(opened.startsWith('https://wa.me/?text=') && decodeURIComponent(opened).includes('اتغير المكان') && decodeURIComponent(opened).includes('#batch'), 'شارك opens WhatsApp with the change and the link');
  // The other parts of the page.
  const T2 = L1.addD(T, 1);
  const put2 = () => { put(); own = true; S.tree = { ...S.tree, N: [{ id: 'n1', d: T2, t: '08:30', e: '10:30', subj: 'ANA', type: 'lab', room: 'H.101', gs: ['A1', 'A2'] }, { id: 'n2', d: T2, t: '10:30', subj: 'Pharma', type: 'lec', room: 'Buss.111', grp: 'B' }],
    R: [{ id: 'r1', d: add(T, -3), subj: 'Pharma', title: 'Pharma محاضرة', forL: 'جروب A', tags: ['جزء اتشال'], txt: 'Lec 1 slide 26' }, { id: 'r2', d: add(T, -2), subj: 'ANA', title: 'ANA محاضرة', forL: 'جروب B', tags: [], txt: 'المحاضرة التانية ملغية' }],
    F: [{ id: 'fx', k: 'pdf', name: 'Pharma notes.pdf', subj: 'Pharma', d: add(T, -3) }] }; own = false; };
  W.localStorage.setItem('tib-group', 'A1');
  put2(); click('[data-act=btab][data-t=tmr]'); await sleep(300);
  ok2(text().includes('ANA عملي') && text().includes('H.101') && !text().includes('Buss.111'), "جدولي shows A1's sessions with their room, not group B's");
  put2(); click('[data-act=btab][data-t=cut]'); await sleep(300);
  ok2(text().includes('Lec 1 slide 26') && text().includes('ملغية') && W.document.querySelectorAll('[data-act=cutsubj]').length === 3, 'اللي اتشال lists the parts taken out, with a button per subject');
  put2(); click('[data-act=cutsubj][data-s=ANA]'); await sleep(300);
  ok2(text().includes('ملغية') && !text().includes('Lec 1 slide 26'), 'one subject at a time');
  put2(); click('[data-act=btab][data-t=files]'); await sleep(300);
  ok2(text().includes('Pharma notes.pdf'), 'الملفات lists the published files');
  put2(); click('[data-act=btab][data-t=ch]'); await sleep(300);
  ok2(!!$('input[data-in=bq]'), 'back to the changes');
  W.localStorage.removeItem('tib-group'); put(); delete S.tree; delete S.pubItems; S.tree = fxT; S.pubItems = fxP; ui.render(true); }

console.log('Owner edits a posted lecture note');
{ const { doc: dd, setDoc: sd, collection: cc } = await import('firebase/firestore');
  const me = ui._S.me;
  await sd(dd(db, 'lms', 'patho1'), { r: me.id, subj: 'Pathology', lt: 'تسجيل محاضرة', t: 'سطر 1\nسطر 2\nسطر 3\nسطر 4\nسطر 5\nسطر 6\nسطر 7\nسطر 8', files: [], link: '', recl: '', d: '2026-12-16', tm: '15:44', st: 'pub', by: api.uid() });
  go('#admin'); click('[data-act=atab][data-t=pub]');
  await until(() => !!$('[data-act=lmsedit][data-id=patho1]'), 'the handled note sits on the published tab with an edit button');
  ok2(text().includes('من Med'), 'shows it came from the owner, not a removed leader');
  click('[data-act=lmsedit][data-id=patho1]'); await sleep(100);
  const ta = () => $('#leT');
  ok2(ta() && ta().value.startsWith('سطر 1'), 'edit box opens with the note');
  ta().value = 'سطر 1 بعد التعديل\nسطر 2'; ta().dispatchEvent(new W.Event('input', { bubbles: true }));
  const r = $('#leR'); r.value = 'https://example.com/rec'; r.dispatchEvent(new W.Event('input', { bubbles: true }));
  ta().blur(); ui.render(); await sleep(100);
  ok2(ta() && ta().value.startsWith('سطر 1 بعد التعديل'), 'what was typed survives a screen update');
  click('[data-act=lmssave][data-id=patho1]');
  await until(() => { const l = ui._S.lms.find(x => x.id === 'patho1'); return l && l.t.startsWith('سطر 1 بعد التعديل') && l.recl === 'https://example.com/rec' && l.ed === true; }, 'the edit is saved and the note is marked as edited after it went out');
}

console.log('Owner corrects and adds to what went to the batch page');
{ const { doc: dd, setDoc: sd } = await import('firebase/firestore');
  const L = await import('../src/logic.js'), T = new Date().toISOString().slice(0, 10), Y = L.addD(T, -1);
  await sd(dd(db, 'sessions', 'pe1'), { d: Y, t: '10:30', e: '12:30', subj: 'Physiology', type: 'lec', room: 'Buss.111', grp: 'A' });
  await sd(dd(db, 'sessions', 'pe2'), { d: Y, t: '12:30', e: '14:30', subj: 'ANA', type: 'lec', room: 'Buss.111', grp: 'A' });
  await sd(dd(db, 'dec', 'pe1'), { none: false, txt: 'المحاضرة اتنقلت Buss.120', files: [{ id: 'f1', n: 'x.pdf' }], by: api.uid() });
  await sd(dd(db, 'dec', 'pe2'), { none: true, txt: '', by: api.uid() });
  go('#admin'); click('[data-act=atab][data-t=pub]');
  await until(() => !!$('.wktabs [data-k=a]') && !$('[data-act=pubedit][data-s=pe1]'), 'the published weeks stay closed until tapped');
  click('.wktabs [data-k=a]:last-child'); await sleep(100);
  await until(() => text().includes('كل اللي اتنشر للدفعة') && !!$('[data-act=pubedit][data-s=pe1]') && !!$('[data-act=pubedit][data-s=pe2]'), 'the published tab lists what went to the batch page, with an edit button on each');
  const tx = () => $('#app textarea[data-in=text]');
  const pick = async (k, file) => { const el = W.document.querySelector('#app [data-in=' + k + ']'); Object.defineProperty(el, 'files', { value: [file], configurable: true }); el.dispatchEvent(new W.Event('change', { bubbles: true })); await sleep(150); };
  click('[data-act=pubedit][data-s=pe1]'); await sleep(100);
  ok2(tx() && tx().value === 'المحاضرة اتنقلت Buss.120' && text().includes('اللي كان موجود'), 'the edit box opens with what the batch page shows and its file');
  ok2(!!$('#app [data-in=photo][multiple]') && !!$('#app [data-in=pdf]') && !!$('#app [data-act=rec]'), 'the edit can take photos, a PDF and a voice note');
  tx().value = 'المحاضرة اتنقلت Buss.120\nوهتبدأ 10:45'; tx().dispatchEvent(new W.Event('input', { bubbles: true }));
  await pick('pdf', new File([new Uint8Array(300_000).map((_, i) => i % 31)], 'Physio slides.pdf', { type: 'application/pdf' }));
  ok2(text().includes('Physio slides.pdf'), 'the new PDF shows on the edit before saving');
  click('[data-act=submit][data-k=pubed]');
  await until(() => { const d = ui._S.dec.pe1; return d && d.ed === true && d.txt.endsWith('وهتبدأ 10:45') && (d.files || []).length === 2 && d.files.some(f => f.name === 'Physio slides.pdf'); }, 'the correction is published with the old file and the new PDF, marked as edited');
  const p = L.pubSession(ui._S.sessions.find(x => x.id === 'pe1'), [], ui._S.dec.pe1);
  ok2(p.ed === true && p.txt.includes('10:45') && p.files.length === 2, 'the batch page copy carries the edit, both files and the edited mark');
  click('[data-act=pubedit][data-s=pe2]'); await sleep(100);
  tx().value = 'الدكتور ضاف سكشن'; tx().dispatchEvent(new W.Event('input', { bubbles: true }));
  click('[data-act=submit][data-k=pubed]');
  await until(() => { const d = ui._S.dec.pe2; return d && d.none === false && d.txt === 'الدكتور ضاف سكشن'; }, 'a session marked "nothing new" can get an added change');
  // A published lecture note takes a new PDF too.
  const det = $('details[data-k=lmsdone]'); if (det) det.open = true;
  click('[data-act=lmsedit][data-id=patho1]'); await sleep(100);
  await pick('pdf', new File([new Uint8Array(200_000).map((_, i) => i % 17)], 'Patho extra.pdf', { type: 'application/pdf' }));
  click('[data-act=lmssave][data-id=patho1]');
  await until(() => { const l = ui._S.lms.find(x => x.id === 'patho1'); return l && (l.files || []).some(f => f.name === 'Patho extra.pdf'); }, 'a published lecture note can get a PDF added in its edit');
  ok2(!!$('.wktabs [data-k=a]'), 'the published list shows its weeks as week buttons');
}

console.log('Owner deletes a submission that waits for a decision');
{ const { doc: dd, setDoc: sd } = await import('firebase/firestore');
  const L = await import('../src/logic.js'), T = new Date().toISOString().slice(0, 10), Y = L.addD(T, -1), me = ui._S.me;
  await sd(dd(db, 'sessions', 'pd1'), { d: Y, t: '14:30', e: '16:30', subj: 'Pharma', type: 'lec', room: 'Buss.111', grp: 'A' });
  await sd(dd(db, 'entries', 'pd1e'), { s: 'pd1', r: me.id, k: 'change', tags: [], t: 'كلام غلط', d: Y, tm: '15:00', files: [], by: api.uid() });
  await sd(dd(db, 'lms', 'pdl'), { r: me.id, subj: 'Pharma', lt: 'تسجيل محاضرة', t: 'سبام', files: [], link: '', recl: '', d: T, tm: '10:00', st: 'new', by: api.uid() });
  go('#admin'); click('[data-act=atab][data-t=dec]');
  const kE = '[data-act=delsub][data-x="e|pd1|' + me.id + '"]', kL = '[data-act=delsub][data-x="l|pdl"]';
  await until(() => !!$(kE) && !!$(kL), 'what waits for a decision has a delete button');
  click(kE); await sleep(100);
  ok2($(kE) && $(kE).textContent.includes('متأكد'), 'the first tap only asks to be sure');
  click(kE);
  await until(() => !ui._S.entries.some(e => e.id === 'pd1e'), 'the second tap deletes what was sent for good');
  click(kL); await sleep(100); click(kL);
  await until(() => !ui._S.lms.some(l => l.id === 'pdl'), 'a waiting lecture note can be deleted for good too');
  // The pinned note: set it on the published tab, see it on top of the batch page, take it off.
  click('[data-act=atab][data-t=pub]'); await until(() => !!$('#pinTxt'), 'the published tab has a box for a pinned note');
  $('#pinTxt').value = 'امتحان الـ EOM في قاعة 120'; $('#pinTxt').dispatchEvent(new W.Event('input', { bubbles: true }));
  click('[data-act=pinsave]');
  await until(() => ui._S.cfg && ui._S.cfg.pin && ui._S.cfg.pin.t === 'امتحان الـ EOM في قاعة 120', 'the pinned note is saved');
  go('#batch'); await until(() => !!$('.card.pin') && $('.card.pin').textContent.includes('قاعة 120'), 'it shows on top of the batch page');
  go('#admin'); click('[data-act=atab][data-t=pub]'); await until(() => !!$('[data-act=pinoff]'), 'there is a button to take it off');
  click('[data-act=pinoff]'); await until(() => ui._S.cfg && !ui._S.cfg.pin, 'taking it off clears it');
  go('#admin'); click('[data-act=atab][data-t=dec]');
  // The same Physiology lab today for B1-B2 (already written about) and for A1 (not yet).
  await sd(dd(db, 'sessions', 'sb1'), { d: T, t: '10:30', e: '12:30', subj: 'Physiology', type: 'lab', room: 'Lab.320', gs: ['B1', 'B2'] });
  await sd(dd(db, 'sessions', 'sa1'), { d: T, t: '12:30', e: '14:30', subj: 'Physiology', type: 'lab', room: 'Lab.320', gs: ['A1'] });
  await sd(dd(db, 'entries', 'sb1e'), { s: 'sb1', r: me.id, k: 'change', tags: ['مكان'], t: 'المعمل اتنقل 335', d: T, tm: '11:00', files: [], by: api.uid() });
  // A session today for group A, so the leaders' screens below have something to log.
  await sd(dd(db, 'sessions', 'pr1'), { d: T, t: '08:30', e: '10:30', subj: 'Pharma', type: 'lec', room: 'Buss.111', grp: 'A' });
  // And earlier this week, one of group A's and one of group B's (on a Saturday the week has no earlier day; then two days on).
  const wk = L.addD(T, -((L.parse(T).getDay() + 1) % 7)), Dw = wk < T ? L.addD(T, -1) : L.addD(T, 2);
  await sd(dd(db, 'sessions', 'pr2'), { d: Dw, t: '08:30', e: '10:30', subj: 'ANA', type: 'lec', room: 'Buss.111', grp: 'A' });
  await sd(dd(db, 'sessions', 'pr3'), { d: Dw, t: '10:30', e: '12:30', subj: 'ANA', type: 'lec', room: 'Buss.111', grp: 'B' });
  await sd(dd(db, 'sessions', 'pr5'), { d: T, t: '12:30', e: '14:30', subj: 'Micro', type: 'lec', room: 'Buss.111', grp: 'A' });
  globalThis.__satWeek = !(wk < T);
}

console.log('Owner edits the week summary');
{ ok2(!!$('[data-act=atab][data-t=dec]') && !$('#sum'), 'the admin board opens on the decisions tab, without the summary');
  click('[data-act=atab][data-t=sum]');
  await until(() => !!$('#sum'), 'the week summary is on the summary tab');
  ok2(!$('.tree'), 'the summary tab holds the summary alone, without the tree');
  const sm = () => $('#sum');
  ok2(!sm().readOnly, 'the summary can be edited');
  sm().value = 'ملخص معدّل بإيدي\nسطر تاني'; sm().dispatchEvent(new W.Event('input', { bubbles: true }));
  sm().blur(); ui.render(); await sleep(100);
  ok2(sm().value.startsWith('ملخص معدّل بإيدي'), 'the summary edit survives a screen update');
  click('[data-act=sumreset]'); await sleep(100);
  ok2(!sm().value.startsWith('ملخص معدّل بإيدي') && !$('[data-act=sumreset]'), 'reset brings back the automatic summary');
  const st = [...W.document.querySelectorAll('[data-act=sumtab]')].map(b => b.dataset.t);
  ok2(st[0] === 'day' && st[st.length - 1] === 'all' && st.length >= 4, 'the summary has a page for today, one per week, and one for all: ' + st.join());
  ok2(!!$('[data-act=copysum][data-t=day]') && !!$('[data-act=copysum][data-t=all]') && W.document.querySelectorAll('[data-act=copysum]').length === 3, 'quick copy buttons for today, this week and all');
  const wkText = sm().value;
  sm().value = 'تعديل على الأسبوع'; sm().dispatchEvent(new W.Event('input', { bubbles: true }));
  click('[data-act=sumtab][data-t=day]'); await sleep(100);
  ok2(sm().value.startsWith('تغييرات النهارده') && sm().value !== wkText, "today's page has today's summary, apart from the week");
  click('[data-act=sumtab][data-t=all]'); await sleep(100);
  ok2(sm().value.startsWith('كل التغييرات من'), 'the all page covers every week');
  click('[data-act=sumtab][data-t="' + st[st.length - 2] + '"]'); await sleep(100);
  ok2(sm().value === 'تعديل على الأسبوع', "an edit on one page stays on that page only");
  click('[data-act=sumreset]'); await sleep(100);
  click('[data-act=copysum][data-t=day]'); await sleep(100);
  ok2(sm().value.startsWith('تغييرات النهارده'), 'with no clipboard, the copy button opens that page to copy from');
}

click('[data-act=atab][data-t=dec]'); await sleep(100); ok2(!!$('.kpis') && !!$('details[data-k=todaycov]') && !$('#sum') && !$('[data-act=atab][data-t=today]'), "today's counts sit on top of the decisions, with today's sessions folded under them");
go('#team'); await sleep(300); ok2(W.document.querySelectorAll('.tree .nm').length > 0 && W.document.querySelectorAll('.tree .tw').length > 0 && text().includes('عدد مرات التسجيل'), 'the team page shows the tree, a twig and name for each leader, and how often each logged');
go('#settings'); await sleep(300); ok2(W.document.querySelectorAll('.perm details').length === 0 || W.document.querySelectorAll('.perm details').length % 3 === 0, 'each admin\'s switches come in three groups');
go('#admin');
click('[data-act=atab][data-t=sched]'); await sleep(100); ok2(!$('#aS'), 'the add-session form waits behind its button');
click('[data-act=addopen]'); await sleep(100); ok2(!!$('#aS') && !!$('[data-act=addS]'), 'the button opens the add-session form');
console.log("Owner opens the leaders' screen");
{ go('#admin'); await sleep(150); ok2(!!$('.seg a[href="#rep"]'), "the owner sees a link to the leaders' screen");
  go('#rep'); await until(() => !!$('select[data-in=leadas]'), "the leaders' screen opens with a pick of whose screen");
  ok2(!$('[data-act=pet]') && !$('[data-act=att]') && !$('[data-act=msgopen]'), 'no pet, attendance or messages for the admin there');
  const nb = $('#app [data-act=none]');
  if (nb) { const sid = nb.dataset.s; nb.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
    await until(() => ui._S.entries.some(e => e.s === sid && e.r === ui._S.me.id && e.k === 'none'), "what the owner taps is recorded in the owner's own name");
    await until(() => !!$('#app [data-act=okone][data-s="' + sid + '"]') || !!$('#app [data-act=undonone][data-s="' + sid + '"]'), 'the card shows it as the owner\'s and offers to approve');
    await sleep(900); click('#app [data-act=undonone][data-s="' + sid + '"]');
    await until(() => !ui._S.entries.some(e => e.s === sid && e.r === ui._S.me.id), 'the owner can take it back'); click('#app [data-act=cancel]'); }
  else console.log('       (no open session on that screen to tap)');
  go('#admin'); await sleep(200); }
console.log('Add an admin and a rep code from the screens');
go('#settings'); await sleep(300);
const reps = (await import('firebase/firestore')).getDocs;
const r1 = { id: 'r_1', g: 'A1', uid: null };
const code = await api.issueRepCode(r1);
await until(() => (ui._S.login.g || {}).A1, 'login list updated for A1');
click('[data-act=out]');
await until(() => !api.uid() && text().includes('ادخل'), 'signed out to start screen');
click('[data-act=start]');
await until(() => !!$('[data-act=pickg][data-g=A1]'), 'group buttons show A1');
click('[data-act=pickg][data-g=A1]');
await until(() => !!$('#codeIn'), 'code box');
$('#codeIn').value = code; click('[data-act=code]');
await until(() => api.uid() && ui._S.me && ui._S.me.role === 'rep' && ui._S.loaded.sessions, 'rep signed in', 10000);
await sleep(500); show('rep');
{ const sb = '[data-act=sibsame][data-s=sa1][data-x=sb1]';
  await until(() => !!$(sb) && text().includes('نفس الحصة لجروبات تانية') && text().includes('المعمل اتنقل 335'), "a leader sees what was said about the same lab for other groups today");
  click(sb);
  await until(() => ui._S.entries.some(e => e.s === 'sa1' && e.r === ui._S.me.id && e.k === 'change' && e.t === 'المعمل اتنقل 335' && e.sib === 'sb1'), 'one tap logs the same change for their own lab'); }
const acts = [...W.document.querySelectorAll('#app [data-act]')].map(b => b.dataset.act);
console.log('       rep buttons: ' + [...new Set(acts)].join(' '));
ok2(!!$('details[data-k=mytree] summary') && $('details[data-k=mytree] summary').textContent.includes('أهلا'), "the leader's tree folds into one line");
ok2(!!$('details[data-k=mytree] .tree .nm.me') && $('details[data-k=mytree] .tree .nm.me').textContent === 'إنت', 'the leader sees their own leaf marked on the tree');
ok2(W.document.querySelectorAll('details[data-k=mytree] [data-act=pet]').length === 10, 'the leader can pick from 10 pets');
ok2(!$('details[data-k=mytree] .tree .tk'), 'the admins are not written on the trunk anymore');
click('[data-act=pet][data-p=cat]');
await until(() => !!$('details[data-k=mytree] .tree .pet.me') && $('details[data-k=mytree] .tree .pn.me').textContent === 'إنت', 'the picked cat scratches the trunk, marked as theirs');
ok2($('[data-act=pet][data-p=cat]').getAttribute('aria-pressed') === 'true', 'the cat shows as picked');
click('[data-act=pet][data-p=owl]');
await until(() => !!$('details[data-k=mytree] .tree .pet.me[aria-label^="بومة"]') && !!$('details[data-k=mytree] .tree .hol'), 'the first owl sits in the hollow of the trunk');
ok2(!!$('details[data-k=mytree] .tree [fill="url(#wtr)"]'), 'the lake shows under the tree');
const nb = $('[data-act=none]'); const before = ui._S.entries.length; click('[data-act=none]');
await until(() => ui._S.entries.length === before + 1, 'rep taps "no change" and it is saved');
{ const sidU = nb.dataset.s; await until(() => !!$('[data-act=undonone][data-s="' + sidU + '"]'), 'rep sees a button to take back the "no change"');
  click('[data-act=undonone][data-s="' + sidU + '"]');
  await until(() => !ui._S.entries.some(e => e.s === sidU && e.k === 'none'), 'after taking it back the session is open to log again');
  ok2(!!W.document.querySelector('#app textarea'), 'the change form opens right away');
  click('[data-act=cancel]'); await until(() => !!$('[data-act=none][data-s="' + sidU + '"]'), 'the session shows its buttons again');
  const b0 = ui._S.entries.length; click('[data-act=none][data-s="' + sidU + '"]'); await until(() => ui._S.entries.length === b0 + 1, 'rep can log "no change" again'); }
ok2(text().includes('باقي حصصك الأسبوع ده'), "rep sees the rest of their own week first");
ok2(!!$('details[data-k=restwk]') && !$('details[data-k=restwk]').open, "the batch's other sessions sit in a folded list");
const pastBtn = $('#mywk [data-act=none]');
if (pastBtn) { const n0 = ui._S.entries.length; pastBtn.dispatchEvent(new W.MouseEvent('click', { bubbles: true })); await until(() => ui._S.entries.length === n0 + 1, 'rep logs on their own earlier session'); } else if (globalThis.__satWeek) console.log('       (Saturday: no earlier day this week to log)'); else ok2(false, 'own earlier session has buttons');
{ const d = $('details[data-k=restwk]'); d.open = true; d.dispatchEvent(new W.Event('toggle')); await sleep(50);
  const ob = $('details[data-k=restwk] [data-act=none]'), n0 = ui._S.entries.length;
  if (ob) { ob.dispatchEvent(new W.MouseEvent('click', { bubbles: true })); await until(() => ui._S.entries.length === n0 + 1, "rep logs on another group's session"); await sleep(300); ok2($('details[data-k=restwk]').open, 'the list stays open after the screen updates'); } else if (globalThis.__satWeek) console.log('       (Saturday: no earlier session of another group this week)'); else ok2(false, 'other sessions have buttons'); }
ok2(!$('[data-act=att]'), 'no attend question when A1 has nothing tomorrow');
if ($('[data-act=att]')) { click('[data-act=att]'); await sleep(800); }
// Editing a change the leader wrote: take it back, the form comes back filled, send the new version.
{ const ob = $('[data-act=open][data-k=change]');
  if (!ob) ok2(false, 'a session offers "فيه تغيير"'); else {
    const sidC = ob.dataset.s; click('[data-act=open][data-k=change][data-s="' + sidC + '"]'); await sleep(100);
    const ta = () => W.document.querySelector('#app textarea[data-in=text]');
    const type = (el, v) => { el.value = v; el.dispatchEvent(new W.Event('input', { bubbles: true })); };
    type(ta(), 'المحاضرة اتنقلت لقاعة 3'); await sleep(50); click('[data-act=submit][data-s="' + sidC + '"]');
    await until(() => ui._S.entries.some(e => e.s === sidC && e.k === 'change' && e.t === 'المحاضرة اتنقلت لقاعة 3'), 'rep logs a change');
    await until(() => $('[data-act=undonone][data-s="' + sidC + '"]') && $('[data-act=undonone][data-s="' + sidC + '"]').textContent.includes('عدّل'), 'rep sees "edit what you wrote"');
    ok2(!!$('[data-act=open][data-k=add][data-s="' + sidC + '"]'), 'rep can also add to their own logged session');
    click('[data-act=undonone][data-s="' + sidC + '"]'); await sleep(150);
    ok2(ta() && ta().value === 'المحاضرة اتنقلت لقاعة 3', 'the form comes back with what they wrote');
    type(ta(), 'المحاضرة اتنقلت لقاعة 4'); await sleep(50); click('[data-act=submit][data-s="' + sidC + '"]');
    await until(() => { const m = ui._S.entries.filter(e => e.s === sidC && e.r === 'r_1'); return m.length === 1 && m[0].t === 'المحاضرة اتنقلت لقاعة 4'; }, 'only the edited version counts');
  } }
// Messages: a button on a session a colleague logged, quick replies, and an inbox with WhatsApp.
{ const sid = ui._S.entries.find(e => e.r === 'r_1').s; // a session this leader logged, so it is surely on their screen
  const sOk = ui._S.reps.some(x => x.id === 'r_2');
  ui._S.entries.push({ id: 'fake1', s: sid, r: 'r_2', k: 'change', t: 'اتأجلت', d: ui._S.entries[0].d, tm: '07:00' }); ui.render(true); await sleep(100);
  const mb = $('[data-act=msgopen][data-to=r_2][data-s="' + sid + '"]');
  ok2(sOk && !!mb, 'a session a colleague logged has "send to" them');
  if (mb) {
    click('[data-act=msgopen][data-to=r_2][data-s="' + sid + '"]'); await sleep(100);
    ok2(!!$('[data-act=msgsend]') && $('[data-act=msgsend]').disabled, 'message form opens, send is off while empty');
    click('[data-act=msgchip][data-v="تم"]'); await sleep(100);
    ok2($('textarea[data-in=msgt]').value === 'تم' && !$('[data-act=msgsend]').disabled, 'a quick reply fills it');
    click('[data-act=msgsend]'); await sleep(300);
    const { getDocs: gd, collection: col, query: qq, where: ww } = await import('firebase/firestore');
    const got = (await gd(qq(col(db, 'msgs'), ww('from', '==', 'r_1')))).docs.map(d => d.data());
    ok2(got.length === 1 && got[0].to === 'r_2' && got[0].t === 'تم' && got[0].s === sid, 'the message is saved for that colleague');
    ok2(W.document.getElementById('toast').textContent.includes('اتبعتت'), 'toast says it was sent');
  }
  ui._S.entries = ui._S.entries.filter(e => e.id !== 'fake1');
  ui._S.msgs = [{ id: 'mx', from: 'r_2', to: 'r_1', s: sid, sn: 'حصة', t: 'كلمني نتأكد', d: ui._S.entries[0].d, tm: '07:05', seen: false }]; ui.render(true); await sleep(100);
  ok2(text().includes('رسايل من زمايلك') && text().includes('كلمني نتأكد'), 'the inbox shows a colleague\'s message');
  const wa = W.document.querySelector('#app a[href^="https://wa.me/?text="]');
  ok2(!!wa && decodeURIComponent(wa.href).includes('كلمني نتأكد'), 'with a WhatsApp button carrying the text');
  ok2(!!$('[data-act=msgseen][data-id=mx]') && !!$('[data-act=msgopen][data-id=mx]'), 'and "تمام" and "رد" buttons');
  ui._S.msgs = []; ui.render(true); }
// A leader adds an online lecture with its link and notes.
{ click('[data-act=open][data-k=lms]'); await sleep(100);
  const set = (q, v) => { const el = W.document.querySelector(q); el.value = v; el.dispatchEvent(new W.Event('input', { bubbles: true })); };
  click('[data-act=lt][data-v="تسجيل محاضرة"]'); await sleep(50);
  set('#app textarea[data-in=text]', 'نوتس المحاضرة'); set('[data-in=recl]', 'https://example.com/rec'); set('[data-in=lnk]', 'javascript:alert(1)'); await sleep(50);
  const l0 = ui._S.lms.length; click('[data-act=submit][data-k=lms]');
  await until(() => ui._S.lms.length === l0 + 1, 'leader adds a recorded lecture');
  const nl = ui._S.lms.find(l => l.t === 'نوتس المحاضرة');
  ok2(nl && nl.recl === 'https://example.com/rec' && !nl.link && nl.lt === 'تسجيل محاضرة', 'the recording link is kept and a bad link is dropped'); }
// A leader adds a lecture with a PDF and a voice file from the phone's file picker.
{ click('[data-act=open][data-k=lms]'); await sleep(100);
  const set = (q, v) => { const el = W.document.querySelector(q); el.value = v; el.dispatchEvent(new W.Event('input', { bubbles: true })); };
  const pick = async (k, file) => { const el = W.document.querySelector('[data-in=' + k + ']'); Object.defineProperty(el, 'files', { value: [file], configurable: true }); el.dispatchEvent(new W.Event('change', { bubbles: true })); await sleep(150); };
  click('[data-act=lt][data-v="تسجيل محاضرة"]'); await sleep(50);
  set('#app textarea[data-in=text]', 'محاضرة بملفات'); await sleep(50);
  const pdfBytes = new Uint8Array(2_500_000).map((_, i) => i % 199), voiceBytes = new Uint8Array(600_000).map((_, i) => i % 97);
  await pick('pdf', new File([pdfBytes], 'Patho L3.pdf', { type: 'application/pdf' }));
  await pick('voice', new File([voiceBytes], 'voice.m4a', { type: 'audio/mp4' }));
  ok2(text().includes('Patho L3.pdf'), 'the PDF shows on the form before sending');
  const l0 = ui._S.lms.length; click('[data-act=submit][data-k=lms]');
  await until(() => ui._S.lms.length === l0 + 1, 'leader sends the lecture with its files');
  const nl = ui._S.lms.find(l => l.t === 'محاضرة بملفات');
  ok2(nl && nl.files.length === 2 && nl.files.some(f => f.k === 'pdf') && nl.files.some(f => f.k === 'voice'), 'the lecture keeps both files');
  for (const f of (nl ? nl.files : [])) {
    const want = f.k === 'pdf' ? pdfBytes : voiceBytes;
    let gb = null; for (let i = 0; i < 40 && !gb; i++) { const b = await api.getFileBlob(f.id).catch(() => null); const a = b && new Uint8Array(await b.arrayBuffer()); if (a && a.length === want.length) gb = a; else await sleep(250); }
    ok2(gb && gb.every((x, i) => x === want[i]), 'the ' + f.k + ' reached the server whole');
  } }
go('#batch'); await until(() => text().length > 50, 'rep sees batch page');
go('#admin'); await sleep(400); ok2(!text().includes('القرارات') , 'rep is not shown the admin board');
// Offline: the status says so, a save goes on the phone and goes up when the net is back.
const pill = () => W.document.getElementById('sync').textContent;
await until(() => pill() === 'متحدّث', 'status shows up to date');
const { disableNetwork, enableNetwork } = await import('firebase/firestore');
await disableNetwork(db);
await until(() => pill().startsWith('مفيش نت'), 'status shows no connection');
go('#rep'); await sleep(300);
const offBtn = $('#mywk [data-act=none]') || $('details [data-act=none]') || $('#app [data-act=none]');
const n1 = ui._S.entries.length;
if (offBtn) { offBtn.dispatchEvent(new W.MouseEvent('click', { bubbles: true })); await until(() => ui._S.entries.length === n1 + 1, 'offline note shows at once'); }
ok2(W.document.getElementById('toast').textContent.includes('أول ما النت يرجع'), 'toast says it will upload later');
const fu = await Promise.race([api.uploadFile(new Blob([new Uint8Array(1_500_000)]), 'pdf', 'x.pdf', null), sleep(3000).then(() => null)]);
ok2(fu && fu.id, 'offline file is kept without waiting');
await until(() => pill() === 'مفيش نت، فيه حاجات مستنية', 'status shows things waiting');
await enableNetwork(db);
const up = await Promise.race([fu.done.then(() => true), sleep(15000).then(() => false)]);
ok2(up, 'the file goes up once back online');
await until(() => pill() === 'متحدّث', 'status back to up to date', 15000);
const { getDocFromServer } = await import('firebase/firestore');
const lastE = ui._S.entries.find(e => e.r === 'r_1' && !e.at) || ui._S.entries[ui._S.entries.length - 1];
ok2((await getDocFromServer(doc(db, 'entries', lastE.id))).exists(), 'offline note reached the server');

function ok2(c, m) { if (c) console.log('  ok  ' + m); else { fails++; console.log('  FAIL ' + m); } }

console.log(errors.length ? 'errors:\n' + errors.slice(0, 10).join('\n') : 'no page errors');
console.log(fails || errors.length ? 'FAILED' : 'all passed');
process.exit(fails || errors.length ? 1 : 0);
