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
await until(() => !!api.uid() && text().includes('CVS'), 'owner lands on the admin board', 15000);
show('admin');
go('#team'); await until(() => text().includes('توزيع'), 'team screen lists placeholder reps'); show('team');
go('#settings'); await until(() => text().includes('اسم'), 'settings screen'); show('settings');
go('#batch'); await until(() => text().length > 50, 'batch page'); show('batch');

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
const acts = [...W.document.querySelectorAll('#app [data-act]')].map(b => b.dataset.act);
console.log('       rep buttons: ' + [...new Set(acts)].join(' '));
const nb = $('[data-act=none]'); const before = ui._S.entries.length; click('[data-act=none]');
await until(() => ui._S.entries.length === before + 1, 'rep taps "no change" and it is saved');
ok2(text().includes('كل حصص الأسبوع'), 'rep sees every session this week');
const pastBtn = [...W.document.querySelectorAll('details [data-act=none]')][0];
if (pastBtn) { const n0 = ui._S.entries.length; pastBtn.dispatchEvent(new W.MouseEvent('click', { bubbles: true })); await until(() => ui._S.entries.length === n0 + 1, 'rep logs on a past session'); } else ok2(false, 'past session has buttons');
ok2(!$('[data-act=att]'), 'no attend question when A1 has nothing tomorrow');
if ($('[data-act=att]')) { click('[data-act=att]'); await sleep(800); }
go('#batch'); await until(() => text().length > 50, 'rep sees batch page');
go('#admin'); await sleep(400); ok2(!text().includes('القرارات') , 'rep is not shown the admin board');
function ok2(c, m) { if (c) console.log('  ok  ' + m); else { fails++; console.log('  FAIL ' + m); } }

console.log(errors.length ? 'errors:\n' + errors.slice(0, 10).join('\n') : 'no page errors');
console.log(fails || errors.length ? 'FAILED' : 'all passed');
process.exit(fails || errors.length ? 1 : 0);
