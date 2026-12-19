// Runs the real data layer against the local Firebase emulators and checks who can do what.
import { initializeApp } from 'firebase/app';
import { initializeAuth, inMemoryPersistence, connectAuthEmulator, createUserWithEmailAndPassword } from 'firebase/auth';
import { initializeFirestore, memoryLocalCache, connectFirestoreEmulator, doc, getDoc, getDocs, setDoc, collection, updateDoc, query, where, terminate, deleteDoc } from 'firebase/firestore';
import { makeApi } from '../src/data.js';
import * as L from '../src/logic.js';

const cfg = { apiKey: 'demo-key', authDomain: 'demo-tib.firebaseapp.com', projectId: 'demo-tib', appId: '1:1:web:1' };
const AUTH = 'http://127.0.0.1:9099';
let n = 0, fails = 0;
function client(name) {
  const app = initializeApp(cfg, name + (n++));
  const auth = initializeAuth(app, { persistence: inMemoryPersistence });
  connectAuthEmulator(auth, AUTH, { disableWarnings: true });
  const db = initializeFirestore(app, { localCache: memoryLocalCache(), ignoreUndefinedProperties: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  const o = { authEmu: AUTH }, api = makeApi(app, auth, db, o); api._o = o; return api;
}
const ok = (c, m) => { if (c) console.log('  ok  ' + m); else { fails++; console.log('  FAIL ' + m); } };
async function allowed(p, m) { try { await p; ok(true, m); } catch (e) { ok(false, m + ' -> ' + e.code); } }
async function denied(p, m) { try { await p; ok(false, m + ' (was allowed)'); } catch (e) { ok(e.code === 'permission-denied', m + (e.code === 'permission-denied' ? '' : ' -> ' + e.code)); } }
const get = (api, ...p) => getDoc(doc(api.db, ...p));
const list = async (api, col, q) => (await getDocs(q ? query(collection(api.db, col), q) : collection(api.db, col))).docs.map(d => ({ id: d.id, ...d.data() }));

// clean slate
await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-tib/databases/(default)/documents', { method: 'DELETE' });
await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-tib/accounts', { method: 'DELETE' });

const pub = client('pub'), own = client('own'), adm = client('adm'), rep1 = client('rep1'), rep2 = client('rep2'), bad = client('bad');
const TODAY = '2026-12-15';

console.log('Before setup');
ok(!(await get(pub, 'meta', 'owner')).exists(), 'no owner yet, readable by anyone');

console.log('Owner setup');
await allowed(own.setupOwner({ name: 'Med', user: 'med', code: '123456' }), 'first person claims the site');
ok((await get(pub, 'meta', 'cfg')).data().app === 'طب', 'app name is طب');
ok((await list(own, 'reps')).length === 10, '10 placeholder reps');
ok((await list(own, 'sessions')).length === 12, '12 CVS week-1 lectures');
const login = (await get(pub, 'pub', 'login')).data();
ok(login.a.med && !login.g.A1, 'login list has the owner only');

console.log('Stranger with their own account');
const cred = await createUserWithEmailAndPassword(bad.auth, 'x@x.com', 'xxxxxx1');
const buid = cred.user.uid;
await denied(setDoc(doc(bad.db, 'members', buid), { role: 'owner', id: 'a_x' }), 'cannot make themself owner');
await denied(setDoc(doc(bad.db, 'meta', 'owner'), { uid: buid }), 'cannot take over meta/owner');
await denied(getDocs(collection(bad.db, 'reps')), 'cannot read reps');
await denied(getDocs(collection(bad.db, 'sessions')), 'cannot read sessions');
await denied(getDocs(collection(bad.db, 'acodes')), 'cannot read admin codes');
await denied(getDocs(collection(bad.db, 'rcodes')), 'cannot read rep codes');
await denied(setDoc(doc(bad.db, 'pubItems', 'x'), { d: TODAY }), 'cannot write the batch page');
await denied(updateDoc(doc(bad.db, 'meta', 'cfg'), { app: 'hacked' }), 'cannot rename app');
await allowed(getDocs(collection(pub.db, 'pubItems')), 'anyone can read the batch page');
await denied(getDocs(collection(pub.db, 'entries')), 'signed-out cannot read entries');

console.log('Owner adds an admin');
const sCode = await own.addAdmin({ name: 'Sara', user: 'sara' });
ok(/^\d{6}$/.test(sCode), 'admin code is 6 digits');
const sKey = (await get(pub, 'pub', 'login')).data().a.sara;
await allowed(adm.signInKey(sKey, sCode), 'admin signs in with user name + code');
await adm.signInKey(sKey, '000000').then(() => ok(false, 'wrong code is refused'), e => ok(e.code.startsWith('auth/'), 'wrong code is refused'));
await adm.signInKey(sKey, sCode);
const admins = await list(own, 'admins');
const sara = admins.find(a => a.user === 'sara');
await denied(adm.addRep({ name: 'X', g: 'A2', f: 0 }), 'admin without the reps switch cannot add reps');
await denied(updateDoc(doc(adm.db, 'meta', 'cfg'), { app: 'تست' }), 'admin without the app switch cannot rename the app');
await denied(updateDoc(doc(adm.db, 'meta', 'cfg'), { rep: 'ليدر' }), 'admin without the names switch cannot change role words');
await denied(adm.setCfg({ mod: 'CVS', exam: '2027-01-29' }), 'admin without the module switch cannot set module and exam date');
await denied(updateDoc(doc(adm.db, 'meta', 'cfg'), { junk: 1 }), 'nobody adds unknown fields to the app settings');
await denied(getDocs(collection(adm.db, 'acodes')), 'admin cannot read admin codes');
await denied(adm.setPerm(sara, 'reps', true), 'admin cannot give themself a switch');
await allowed(own.setPerm(sara, 'reps', true), 'owner turns on reps switch');
await allowed(own.setPerm(sara, 'module', true), 'owner turns on the module switch');
await allowed(adm.setCfg({ mod: 'CVS', exam: '2027-01-29' }), 'with the module switch, admin sets module and exam date');
await allowed(adm.setCfg({ exam: [{ n: 'EOM', d: '2027-01-12' }, { n: 'العملي', d: '2027-01-20', e: '2027-01-21' }] }), 'with the module switch, admin sets the list of exams');
await allowed(own.setPerm(sara, 'roles', true), 'owner turns on the role words switch');
await allowed(adm.setCfg({ rep: 'ليدر', reps: 'ليدرز' }), 'with the role words switch, admin renames reps to leaders');
await denied(adm.setCfg({ 'tan.1': 'د. أحمد' }), 'role words switch alone does not cover TA names');
await denied(adm.renameAdmin(sara.id, 'سارة م'), 'role words switch alone does not cover admin names');
await allowed(own.setPerm(sara, 'tan', true), 'owner turns on the TA names switch');
await allowed(adm.setCfg({ 'tan.1': 'د. أحمد' }), 'with it, admin names a TA');
await allowed(updateDoc(doc(own.db, 'admins', sara.id), { 'perms.roles': false, 'perms.tan': false, 'perms.names': true }), 'an admin with the older all-names switch');
await allowed(adm.renameAdmin(sara.id, 'سارة'), 'older names switch still covers admin names');
await allowed(own.setPerm({ ...sara, perms: { names: true } }, 'tan', false), 'owner turns one part off');
const sp = (await getDoc(doc(own.db, 'admins', sara.id))).data().perms;
ok(!('names' in sp) && sp.roles && sp.anames && sp.tan === false, 'older switch is split, with only that part off');
await denied(updateDoc(doc(adm.db, 'meta', 'cfg'), { app: 'تست' }), 'still cannot rename the app');
await allowed(own.setCfg({ app: 'طب' }), 'owner can rename the app');

console.log('Admin with the reps switch sets up reps');
const reps = await list(adm, 'reps');
const r1 = reps.find(r => r.g === 'A1'), r2 = reps.find(r => r.g === 'B6');
await allowed(adm.renameRep(r1.id, 'أحمد'), 'rename a rep');
await allowed(adm.flower(r1.id), 'admin gives a flower');
await allowed(adm.unflower(r1.id), 'admin takes the flower back');
await adm.unflower(r1.id);
ok(((await get(adm, 'reps', r1.id)).data().flowers || 0) === 0, 'flowers never go below zero');
const c1 = await adm.issueRepCode(r1);
const c2 = await adm.issueRepCode({ ...r2 });
ok(/^\d{4}$/.test(c1), 'rep code is 4 digits');
await allowed(getDocs(collection(adm.db, 'rcodes')), 'admin with reps switch reads rep codes');
const lg = (await get(pub, 'pub', 'login')).data();
ok(lg.g.A1 && lg.g.B6, 'login list has A1 and B6');

console.log('Reps');
await allowed(rep1.signInKey(lg.g.A1, c1), 'rep A1 signs in with group + code');
await allowed(rep2.signInKey(lg.g.B6, c2), 'rep B6 signs in');
await rep1.signInKey(lg.g.A1, '0000').then(() => ok(false, 'wrong rep code refused'), e => ok(e.code.startsWith('auth/'), 'wrong rep code refused'));
await rep1.signInKey(lg.g.A1, c1);
await allowed(getDocs(collection(rep1.db, 'sessions')), 'rep reads the schedule');
await denied(getDocs(collection(rep1.db, 'rcodes')), 'rep cannot read codes');
await denied(rep1.addSession({ d: TODAY, t: '09:00' }), 'rep cannot add sessions');
await denied(rep1.renameRep(r1.id, 'x'), 'rep cannot rename');
await denied(updateDoc(doc(rep1.db, 'members', rep1.uid()), { role: 'owner' }), 'rep cannot promote themself');
await allowed(rep1.setPet(r1.id, 'owl'), 'leader picks a pet for the tree');
ok((await get(rep1, 'reps', r1.id)).data().pet === 'owl', 'the pet is saved on their leader doc');
await allowed(rep1.setPet(r1.id, ''), 'leader can go back to no pet');
await denied(rep1.setPet(r2.id, 'cat'), 'leader cannot pick a pet for another leader');
await denied(rep1.setPet(r1.id, 'dragon'), 'only pets from the list');
await denied(updateDoc(doc(rep1.db, 'reps', r1.id), { pet: 'cat', flowers: 9 }), 'picking a pet cannot change anything else');
await denied(setDoc(doc(rep1.db, 'entries', 'fake'), { s: 't1', r: r2.id, k: 'none', d: TODAY }), 'rep cannot log in another rep\'s name');
{ const ownId = (await get(own, 'members', own.uid())).data().id, E = (c, id, r) => setDoc(doc(c.db, 'entries', id), { s: 't1', r, k: 'none', d: TODAY });
  await allowed(E(own, 'o1', ownId), 'owner logs on the leaders\' screen as themself');
  await denied(E(own, 'o2', r1.id), 'owner cannot log in a leader\'s name');
  await denied(E(adm, 'a1', sara.id), 'admin without the leaders\' screen switch cannot log');
  await allowed(own.setPerm(sara, 'lead', true), 'owner gives an admin the leaders\' screen');
  await allowed(E(adm, 'a2', sara.id), 'that admin logs as themself');
  await denied(E(adm, 'a3', r1.id), 'that admin cannot log in a leader\'s name');
  await allowed(own.setPerm(sara, 'lead', false), 'owner takes the switch back');
  await denied(E(adm, 'a4', sara.id), 'without it again, the admin cannot log');
  for (const id of ['o1', 'a2']) await deleteDoc(doc(own.db, 'entries', id)); }
await allowed(setDoc(doc(rep1.db, 'entries', 'undo1'), { s: 't1', r: r1.id, k: 'undo', of: 'x', d: TODAY, tm: '10:00' }), 'rep takes back their own entry');
const lec = rep1.reportLms({ r: r1.id, subj: 'Pathology', lt: 'تسجيل محاضرة', t: 'المطلوب أول محاضرتين', recl: 'https://example.com/rec', link: '', files: [], d: TODAY, tm: '10:00' });
await allowed(lec.done, 'rep adds a recorded lecture with its link');
await denied(rep1.editLms(lec.id, { t: 'x' }), 'rep cannot edit it after sending');
await allowed(own.editLms(lec.id, { t: 'المطلوب: rheumatic fever و endocarditis', recl: 'https://example.com/rec2' }), 'owner edits what the leader added');

console.log('Messages between leaders');
const m1 = rep1.sendMsg({ from: r1.id, to: r2.id, s: 's1', sn: 'Pharma محاضرة', t: 'تم', d: TODAY, tm: '10:05' });
await allowed(m1.done, 'A1 sends B6 a short message');
await denied(setDoc(doc(rep1.db, 'msgs', 'fake'), { from: r2.id, to: r1.id, s: 's1', t: 'x', d: TODAY, tm: '10:00', by: rep1.uid(), seen: false }), 'cannot send in another leader\'s name');
await denied(setDoc(doc(rep1.db, 'msgs', 'self'), { from: r1.id, to: r1.id, s: 's1', t: 'x', d: TODAY, tm: '10:00', by: rep1.uid(), seen: false }), 'cannot message themself');
await denied(setDoc(doc(rep1.db, 'msgs', 'long'), { from: r1.id, to: r2.id, s: 's1', t: 'x'.repeat(301), d: TODAY, tm: '10:00', by: rep1.uid(), seen: false }), 'message over 300 letters refused');
ok((await list(rep2, 'msgs', where('to', '==', r2.id))).length === 1, 'B6 reads it');
await denied(updateDoc(doc(rep1.db, 'msgs', m1.id), { seen: true }), 'sender cannot mark it read');
await denied(updateDoc(doc(rep2.db, 'msgs', m1.id), { t: 'changed' }), 'receiver cannot change the text');
await allowed(rep2.seenMsg(m1.id), 'B6 marks it read');
await denied(getDocs(collection(adm.db, 'msgs')), 'admins do not read leaders\' messages');

console.log('Update notice');
await denied(rep1.announceUpd(''), 'a leader cannot send the update notice');
await denied(adm.announceUpd(''), 'an admin without the right cannot');
await allowed(own.announceUpd('رسايل بين الليدرز'), 'the owner sends it');
await allowed(own.setPerm(sara, 'upd', true), 'owner gives an admin the right');
await allowed(adm.announceUpd(''), 'then that admin can send it');

const blob = new Blob([new Uint8Array(2_000_000).map((_, i) => i % 251)], { type: 'audio/webm' });
const fu = await rep1.uploadFile(blob, 'voice', 'تسجيل', null);
await fu.done; const f = { id: fu.id, k: fu.k, name: fu.name };
ok(f.id, 'rep uploads a 2 MB voice note (3 pieces)');
const back = await rep2.getFileBlob(f.id);
ok(back && back.size === 2_000_000, 'another rep reads it back whole');
await denied(pub.getFileBlob(f.id), 'signed-out cannot read an unpublished file');
await denied(setDoc(doc(rep2.db, 'files', f.id, 'c', '009'), { b: null }), 'other rep cannot add pieces to it');
for (const [k, type, size, name] of [['photo', 'image/jpeg', 350_000, 'صورة.jpg'], ['pdf', 'application/pdf', 9_900_000, 'lecture.pdf'], ['voice', 'audio/mp4', 1_200_000, 'تسجيل']]) {
  const bytes = new Uint8Array(size).map((_, i) => (i * 7 + size) % 256);
  const u = await rep1.uploadFile(new Blob([bytes], { type }), k, name, null);
  await allowed(u.done, 'rep uploads a ' + k + ' of ' + (size / 1e6) + ' MB');
  const got = await rep2.getFileBlob(u.id);
  const gb = got && new Uint8Array(await got.arrayBuffer());
  ok(gb && gb.length === size && gb.every((x, i) => x === bytes[i]) && got.type === type, 'the ' + k + ' comes back byte for byte');
}

console.log('Files through the Drive script (a local copy of tools/drive-upload.gs)');
{
  const http = await import('http');
  const store = new Map(); let down = false, seq = 0;
  // Same checks as the real script: the sign-in token must belong to someone with a members doc, read with that token.
  async function member(token) {
    const parts = String(token || '').split('.'); if (parts.length !== 3) return null;
    let sub; try { sub = JSON.parse(Buffer.from(parts[1], 'base64url').toString()).sub; } catch (e) { return null; }
    const r = await fetch('http://127.0.0.1:8080/v1/projects/demo-tib/databases/(default)/documents/members/' + sub, { headers: { Authorization: 'Bearer ' + token } });
    return r.status === 200 ? sub : null;
  }
  const srv = http.createServer(async (q, res) => {
    const send = o => { res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify(o)); };
    if (down) { res.writeHead(500); res.end('down'); return; }
    if (q.method === 'GET') { const id = new URL(q.url, 'http://x').searchParams.get('id') || ''; const f = store.get(id); return send(f ? { ok: true, type: f.type, data: f.data } : { ok: false, err: 'no' }); }
    let body = ''; for await (const c of q) body += c;
    const b = JSON.parse(body); const uid = await member(b.token);
    if (!uid) return send({ ok: false, err: 'auth' });
    if (Buffer.from(b.data, 'base64').length > 25 * 1024 * 1024) return send({ ok: false, err: 'big' });
    const id = 'drv' + (++seq).toString().padStart(10, '0'); store.set(id, { type: b.type, data: b.data, by: uid }); send({ ok: true, id });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + srv.address().port + '/exec';
  ok(rep1.maxBytes() === 10e6, 'without the script the cap stays 10 MB');
  rep1._o.driveUrl = url; rep2._o.driveUrl = url; pub._o.driveUrl = url;
  ok(rep1.maxBytes() === 25e6, 'with the script the cap is 25 MB');
  const size = 20_000_000, bytes = new Uint8Array(size).map((_, i) => (i * 13 + 5) % 256);
  const u = await rep1.uploadFile(new Blob([bytes], { type: 'application/pdf' }), 'pdf', 'big.pdf', null);
  await allowed(u.done, 'rep uploads a 20 MB PDF to Drive');
  const meta = (await get(rep1, 'files', u.id)).data();
  ok(meta.drive && meta.size === 0 && meta.bytes === size && meta.n === 0, 'Firestore keeps only a note of where it is');
  ok((await getDocs(collection(rep1.db, 'files', u.id, 'c'))).empty, 'no pieces stored in Firestore');
  const got = await rep2.getFileBlob(u.id), gb = new Uint8Array(await got.arrayBuffer());
  ok(gb.length === size && gb.every((x, i) => x === bytes[i]) && got.type === 'application/pdf', 'another rep gets the 20 MB PDF back byte for byte');
  for (const [k, type, sz] of [['voice', 'audio/webm', 900_000], ['photo', 'image/jpeg', 400_000]]) {
    const by = new Uint8Array(sz).map((_, i) => (i + sz) % 256);
    const v = await rep1.uploadFile(new Blob([by], { type }), k, k, null); await v.done;
    const g = new Uint8Array(await (await rep2.getFileBlob(v.id)).arrayBuffer());
    ok(g.length === sz && g.every((x, i) => x === by[i]) && (await get(rep1, 'files', v.id)).data().drive, 'a ' + k + ' goes to Drive and comes back whole');
  }
  await denied(pub.getFileBlob(u.id), 'signed-out still cannot open an unpublished Drive file');
  const fake = await fetch(url, { method: 'POST', body: JSON.stringify({ token: 'a.eyJzdWIiOiJub2JvZHkifQ.c', data: 'aGk=', name: 'x', type: 'text/plain' }) }).then(r => r.json());
  ok(fake.ok === false && fake.err === 'auth', 'the script turns away someone who is not a member');
  down = true;
  const small = new Uint8Array(500_000).map((_, i) => i % 200);
  const fb = await rep1.uploadFile(new Blob([small], { type: 'image/jpeg' }), 'photo', 's.jpg', null);
  await allowed(fb.done, 'when the script is down a small file still saves in Firestore');
  ok(!(await get(rep1, 'files', fb.id)).data().drive && (await rep2.getFileBlob(fb.id)).size === 500_000, 'and reads back from Firestore');
  let threw = false; try { await rep1.uploadFile(new Blob([new Uint8Array(12_000_000)], { type: 'application/pdf' }), 'pdf', 'x.pdf', null); } catch (e) { threw = true; }
  ok(threw, 'when the script is down a file over 10 MB is refused with an error, not lost silently');
  down = false; srv.close();
  for (const c of [rep1, rep2, pub]) delete c._o.driveUrl;
}

const ss = await list(rep1, 'sessions');
const s1 = ss.find(s => L.assigned ? true : true && s.d === '2026-12-15');
const e1 = rep1.logEntry({ s: s1.id, r: r1.id, k: 'change', tags: ['اتأجلت'], t: 'اتأجلت لبكرة', d: TODAY, tm: '08:10', files: [f] });
await allowed(e1.done, 'rep A1 logs a change with a voice note');
await denied(updateDoc(doc(rep1.db, 'entries', e1.id), { t: 'x' }), 'entries cannot be edited after');
const e2 = rep2.logEntry({ s: s1.id, r: r2.id, k: 'change', tags: ['اتأجلت'], t: 'اتأجلت', d: TODAY, tm: '08:12', files: [] });
await allowed(e2.done, 'rep B6 confirms');
await allowed(rep1.setAtt(r1.id, '2026-12-16', 1), 'rep answers attendance');
await denied(rep1.setAtt(r2.id, '2026-12-16', 1), 'not for another rep');
const lm = rep1.reportLms({ r: r1.id, subj: 'ANA', lt: 'quiz', t: 'كويز', d: TODAY, tm: '08:20', files: [] });
await allowed(lm.done, 'rep reports an LMS item');
await denied(rep1.setLms(lm.id, 'pub'), 'rep cannot publish LMS');

console.log('Publishing to the batch page');
const page = async () => ((await get(pub, 'pub', 'tree')).data() || {}).P || [];
async function state(api, me) {
  return { me, reps: await list(api, 'reps'), sessions: await list(api, 'sessions'), entries: await list(api, 'entries'), lms: await list(api, 'lms'),
    dec: Object.fromEntries((await list(api, 'dec')).map(d => [d.id, d])), pubItems: await list(api, 'pubItems'), tree: (await get(api, 'pub', 'tree')).data() };
}
const need = L.assigned(s1, (await list(rep1, 'reps')).filter(r => !r.off)).length;
ok(need > 2 && L.status(s1, (await list(rep1, 'entries')).filter(e => e.s === s1.id), null, TODAY, need) === 'ready', 'two agree on a lecture with more leaders: waits for an admin (' + need + ' leaders)');
await rep1.reconcile(await state(rep1, { role: 'rep', id: r1.id }), TODAY, { force: true });
ok(!(await page()).some(i => i.id === 's_' + s1.id), 'not on the batch page yet');
await denied(rep1.decide(s1.id, { ok: true }), 'a leader cannot approve it');
await allowed(adm.decide(s1.id, { hold: true }), 'admin chooses to wait for the rest');
ok(L.status(s1, (await list(adm, 'entries')).filter(e => e.s === s1.id), (await get(adm, 'dec', s1.id)).data(), TODAY, need) === 'hold', 'shows as waiting for the rest');
await allowed(adm.decide(s1.id, { ok: true }), 'admin approves it after two confirmed');
await rep1.reconcile(await state(rep1, { role: 'rep', id: r1.id }), TODAY, { force: true });
let items = await page();
const it = items.find(i => i.id === 's_' + s1.id);
ok(it && it.items.length === 2 && !JSON.stringify(it).includes('أحمد'), 'confirmed change shows on the batch page, no rep names');
ok(await pub.getFileBlob(f.id).then(b => b.size === 2_000_000), 'its voice note is now readable by anyone with the page');
const tr = (await get(pub, 'pub', 'tree')).data();
ok(tr.L.length === 10 && tr.L.some(x => x.n === 'أحمد'), 'tree has 10 leaves with the leaders\' first names');
console.log('Subgroup lists on the schedule');
{ const { out, bad } = L.parseSchedule('2026-12-20 08:30 10:30 Physiology lab C1-5 Lab.317,318\n2026-12-21 10:30 12:30 Physiology lab A1,2,3,4 Lab.317\n2026-12-19 08:30 10:30 Micro lec C Eng.139\n2026-12-19 08:30 10:30 Micro lab C9-3 x');
  ok(out.length === 3 && bad.length === 1, 'reads C1-5 and A1,2,3,4 lines, refuses a backwards range');
  ok(out[0].gs.join() === 'C1,C2,C3,C4,C5' && out[0].room === 'Lab.317,318' && out[1].gs.join() === 'A1,A2,A3,A4' && out[2].grp === 'C', 'groups and rooms come out right');
  ok(L.forL(out[0]) === 'جروبات C1 لـ C5' && L.hits(out[0], 'C3') && !L.hits(out[0], 'C6'), 'shows and matches the subgroups');
  ok(L.assigned(out[1], [{ g: 'A4' }, { g: 'A5' }, { g: 'B1' }]).map(x => x.g).join() === 'A4', 'only those subgroups\' leaders get it');
  ok(L.pubSession({ id: 'z', ...out[0] }, [], { ok: true, none: true }).gs.length === 5, 'the batch page item keeps the list'); }
console.log('Thank-you vase');
ok(await pub.thank() === 1, 'signed-out visitor puts the first flower in the vase');
await denied(updateDoc(doc(pub.db, 'pub', 'vase'), { n: 5 }), 'cannot jump the count');
await denied(setDoc(doc(bad.db, 'pub', 'vase'), { n: 0, dn: 0, at: new Date() }), 'cannot reset the vase');
await denied(deleteDoc(doc(pub.db, 'pub', 'vase')), 'cannot delete the vase');
ok(await pub.thank() === 2, 'a second thanks a moment later adds one more (waits out the one-second gap)');
{ const v = (await get(pub, 'pub', 'vase')).data(); ok(v.n === 2 && v.dn === 2, 'vase counts 2 today'); }

console.log('Students sign up for notes about their group');
{ const { serverTimestamp: sts } = await import('firebase/firestore');
  await allowed(setDoc(doc(pub.db, 'subs', 'sub1'), { t: 'x'.repeat(40), g: 'A3', at: sts() }), 'a visitor signs up for group A3 notes');
  await allowed(setDoc(doc(pub.db, 'subs', 'sub1'), { t: 'x'.repeat(40), g: 'B2', at: sts() }), 'and switches to B2');
  await denied(getDoc(doc(pub.db, 'subs', 'sub1')), 'nobody can read the sign-ups');
  await denied(setDoc(doc(pub.db, 'subs', 'sub2'), { t: 'x'.repeat(40), g: 'D1', at: sts() }), 'a group that does not exist is refused');
  await denied(setDoc(doc(pub.db, 'subs', 'sub3'), { t: 'x'.repeat(40), g: 'A1', at: sts(), extra: 1 }), 'extra fields are refused');
  await allowed(deleteDoc(doc(pub.db, 'subs', 'sub1')), 'the phone can stop its notes'); }
await allowed(adm.setLms(lm.id, 'pub'), 'admin publishes the LMS item');
await allowed(adm.decide(ss[1].id, { none: false, txt: 'المحاضرة في مدرج 2' }), 'admin publishes their own change');
await adm.reconcile(await state(adm, { role: 'admin', id: sara.id }), TODAY, { force: true });
items = await page();
ok(items.some(i => i.id === 'l_' + lm.id) && items.some(i => i.id === 's_' + ss[1].id), 'LMS item and admin change on the batch page');
await allowed(adm.delSession(ss[1].id), 'admin deletes a session');
await adm.reconcile(await state(adm, { role: 'admin', id: sara.id }), TODAY, { force: true });
ok(!(await page()).some(i => i.id === 's_' + ss[1].id), 'its batch page item goes too');
{ const st = await state(adm, { role: 'admin', id: sara.id });
  ok((await adm.reconcile(st, TODAY)).n === 0, 'nothing to write when the page is already right');
  ok(L.sameShown({ a: 1, items: [{ t: 'x', files: [], tags: ['A'] }] }, { items: [{ tags: ['A'], files: [], t: 'x' }], a: 1, at: 5 }), 'same item with keys in another order counts as the same');
  st.tree = { ...st.tree, P: [] };
  const r1x = await adm.reconcile(st, TODAY);
  ok(r1x.n === 0 && r1x.retry > 60000, 'a phone that just wrote the page waits before writing it again'); }

console.log('Moving and removing');
await allowed(adm.moveRep({ ...r1, key: lg.g.A1 }, 'B6', { ...r2, key: lg.g.B6 }), 'swap A1 and B6');
const lg2 = (await get(pub, 'pub', 'login')).data();
ok(lg2.g.B6 === lg.g.A1 && lg2.g.A1 === lg.g.B6, 'login list follows the swap');
await allowed(rep1.signInKey(lg2.g.B6, c1), 'rep keeps their code after the move');
const r2now = (await list(adm, 'reps')).find(r => r.id === r2.id);
await allowed(adm.removeRep(r2now), 'remove a rep');
await denied(rep2.signInKey(lg.g.B6, c2).then(() => getDocs(collection(rep2.db, 'sessions'))), 'removed rep loses access');
await denied(adm.removeAdmin(sara), 'admin cannot remove admins');
await allowed(own.removeAdmin(sara), 'owner removes the admin');
await denied(getDocs(collection(adm.db, 'sessions')), 'removed admin loses access');

console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
