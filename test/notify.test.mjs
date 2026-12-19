// Quick notifications: who gets a "confirm it", when admins hear a change was confirmed, messages and the update notice.
import { planEntries, planMsgs, planUpd, planSubs } from '../scripts/notify.mjs';
import * as L from '../src/logic.js';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL ') + m); if (!c) fails++; };
const today = '2026-12-16';
// Lecture group A has three leaders; lab groups 1 and 6 have A1 and B6.
const reps = [{ id: 'r1', name: 'سارة علي', g: 'A1', f: 1 }, { id: 'r2', name: 'عمر', g: 'B6' }, { id: 'r3', name: 'منى', g: 'A3', f: 1 }, { id: 'r4', name: 'كريم', g: 'A2' }, { id: 'r5', name: 'قديم', g: 'A4', off: 1 }];
const members = { u1: { role: 'rep', id: 'r1' }, u2: { role: 'rep', id: 'r2' }, u3: { role: 'rep', id: 'r3' }, u4: { role: 'rep', id: 'r4' }, u5: { role: 'rep', id: 'r5' }, u9: { role: 'owner', id: 'a0' }, u8: { role: 'admin', id: 'a1' } };
const push = Object.fromEntries(['u1', 'u2', 'u3', 'u4', 'u5', 'u9', 'u8'].map(u => [u, { t: 't' + u }]));
const lab = { id: 'lab', d: today, t: '10:30', subj: 'ANA', type: 'lab', ta: 1 };
const lec = { id: 'lec', d: today, t: '08:30', subj: 'Pharma', type: 'lec', grp: 'A' };
const sessions = [lab, lec];
const base = { today, sessions, dec: {}, reps, members, push };
const to = (m, u) => m.filter(x => x.uid === u);

// Status: two agreeing is enough for an admin, all of them publish by themselves.
const e = (id, s, r, k, t = '') => ({ id, s, r, k, t, d: today, tm: '09:0' + id.slice(-1) });
ok(L.status(lec, [e('a1', 'lec', 'r1', 'change', 'x'), e('a2', 'lec', 'r3', 'confirm')], null, today, 3) === 'ready', 'lecture: two of three agree → ready for an admin');
ok(L.status(lec, [e('a1', 'lec', 'r1', 'change', 'x'), e('a2', 'lec', 'r3', 'confirm')], { hold: true }, today, 3) === 'hold', 'admin chose to wait → hold');
ok(L.status(lec, [e('a1', 'lec', 'r1', 'change', 'x'), e('a2', 'lec', 'r3', 'confirm')], { ok: true }, today, 3) === 'pub', 'admin approved → published');
ok(L.status(lec, [e('a1', 'lec', 'r1', 'change', 'x'), e('a2', 'lec', 'r3', 'confirm'), e('a3', 'lec', 'r4', 'confirm')], { hold: true }, today, 3) === 'pub', 'all three agree → published even after "wait"');
ok(L.status(lab, [e('b1', 'lab', 'r1', 'change', 'x'), e('b2', 'lab', 'r2', 'confirm')], null, today, 2) === 'pub', 'lab with two leaders: both agree → published as before');
ok(L.status(lec, [e('a1', 'lec', 'r1', 'none'), e('a2', 'lec', 'r3', 'confirm')], null, today, 3) === 'none', '"nothing new" from two needs no admin');
ok(L.status(lec, [e('a1', 'lec', 'r1', 'change', 'x')], null, today, 3) === 'wait', 'one leader alone still waits for a second');
ok(L.status(lec, [e('a1', 'lec', 'r1', 'change', 'x')], { ok: true }, today, 3) === 'pub', 'admin approves one leader\'s change → published');
ok(L.status(lec, [e('a1', 'lec', 'r1', 'none')], { ok: true }, today, 3) === 'none', 'admin approves one leader\'s "nothing new"');
ok(L.owes('ready', [e('a1', 'lec', 'r1', 'change')], 'r4') && !L.owes('ready', [e('a1', 'lec', 'r1', 'change')], 'r1'), 'the rest still owe a confirm while it waits');

// 1. A change on the lecture asks the other two group-A leaders, not the author, not group B, not a removed leader.
let ch = e('c1', 'lec', 'r1', 'change', 'المحاضرة اتأجلت لبكرة');
let m = planEntries({ ...base, fresh: [ch], entries: [ch] });
ok(to(m, 'u3').length === 1 && to(m, 'u4').length === 1, 'lecture change: both other group A leaders asked to confirm');
ok(!to(m, 'u1').length && !to(m, 'u2').length && !to(m, 'u5').length, 'not the author, not group B, not a removed leader');
ok(to(m, 'u3')[0].body.includes('سارة سجّلت تغيير في Pharma') && to(m, 'u3')[0].body.includes('اتأجلت'), 'says who logged what: ' + to(m, 'u3')[0].body);
ok(!to(m, 'u9').length, 'admins not told yet, nobody confirmed');
// A lab change asks the subgroup partner only.
ch = e('d1', 'lab', 'r2', 'add', 'هاتوا البالطو');
m = planEntries({ ...base, fresh: [ch], entries: [ch] });
ok(to(m, 'u1').length === 1 && m.filter(x => x.title === 'محتاج تأكيدك').length === 1, 'lab change: only the subgroup partner is asked');
// "nothing new" asks nobody.
ch = e('d2', 'lab', 'r2', 'none');
ok(!planEntries({ ...base, fresh: [ch], entries: [ch] }).length, '"nothing new" sends nothing');

// 2. A confirm tells the admins.
const c1 = e('c1', 'lec', 'r1', 'change', 'اتأجلت'), c2 = e('c2', 'lec', 'r3', 'confirm');
m = planEntries({ ...base, fresh: [c2], entries: [c1, c2] });
ok(to(m, 'u9').length === 1 && to(m, 'u8').length === 1, 'owner and admin hear it was confirmed');
ok(to(m, 'u9')[0].body.includes('أكد 2 من 3') && to(m, 'u9')[0].body.includes('توافق'), 'with the count and the choice: ' + to(m, 'u9')[0].body);
ok(!to(m, 'u4').length, 'a confirm asks nobody again (they were asked when the change came in)');
m = planEntries({ ...base, fresh: [e('c3', 'lec', 'r4', 'confirm')], entries: [c1, c2, e('c3', 'lec', 'r4', 'confirm')] });
ok(to(m, 'u9').length === 1 && to(m, 'u9')[0].body.includes('اتنشرت'), 'when all confirm admins hear it went out: ' + to(m, 'u9')[0].body);
m = planEntries({ ...base, dec: { lec: { none: false, txt: 'x' } }, fresh: [c2], entries: [c1, c2] });
ok(!to(m, 'u9').length, 'nothing to admins once they decided themselves');
// Old sessions are left alone; taken-back entries too.
m = planEntries({ ...base, sessions: [{ ...lec, d: '2026-12-10' }], fresh: [c1], entries: [c1] });
ok(!m.length, 'nothing for a session from last week');
m = planEntries({ ...base, fresh: [c1], entries: L.liveEntries([c1, { id: 'u', s: 'lec', r: 'r1', k: 'undo', of: 'c1', d: today, tm: '09:09' }]) });
ok(!m.length, 'nothing for a change already taken back');

// 3. Messages go to the leader they're for.
m = planMsgs({ msgs: [{ id: 'm1', from: 'r1', to: 'r2', sn: 'ANA عملي', t: 'تم' }, { id: 'm2', from: 'r2', to: 'r1', t: 'x', seen: true }], reps, members, push });
ok(m.length === 1 && m[0].uid === 'u2' && m[0].title === 'رسالة من سارة' && m[0].body === 'ANA عملي: تم', 'message reaches its leader: ' + m[0].title + ' / ' + m[0].body);

// 4. The update notice goes to every phone and opens the new version.
m = planUpd({ upd: { n: 'رسايل', v: 123 }, members, push });
ok(m.length === 7 && m[0].hash.startsWith('?fresh=123') && m[0].body.includes('رسايل'), 'update notice to all ' + m.length + ' phones');


// Students who asked for notes about their group on the open batch page.
{ const P = [
    { id: 's_a', kind: 's', d: today, title: 'Pharma محاضرة', forL: 'جروب A', grp: 'A', byAdm: true, txt: 'اتنقلت Buss.120' },
    { id: 's_b', kind: 's', d: today, title: 'ANA عملي', forL: 'جروبات B1 لـ B5', gs: ['B1', 'B2', 'B3', 'B4', 'B5'], byAdm: false, items: [{ tags: ['جزء اتشال'], t: 'سلايد 4' }] },
    { id: 'l_x', kind: 'l', d: today, subj: 'Pathology', lt: 'تسجيل محاضرة', txt: 'التسجيل نزل' }];
  const subs = { s1: { t: 'tok1', g: 'A3' }, s2: { t: 'tok2', g: 'B2' }, s3: { t: 'tok3', g: 'C9' }, s4: { g: 'A1' } };
  const n = planSubs({ fresh: P, subs });
  const of = id => n.find(x => x.sub === id);
  ok(of('s1') && of('s1').body.includes('2 تغييرات') && of('s1').body.includes('Pharma'), 'A3 hears about the group A lecture and the lecture note: ' + (of('s1') || {}).body);
  ok(of('s2') && of('s2').body.includes('ANA') && !of('s2').body.includes('Pharma'), 'B2 hears about its lab, not group A');
  ok(of('s3') && of('s3').body.startsWith('Pathology'), 'C9 hears only about the lecture note: ' + (of('s3') || {}).body);
  ok(!of('s4') && n.every(x => x.hash === '#batch'), 'a sign-up with no phone address gets nothing, and every note opens the batch page');
  ok(planSubs({ fresh: [], subs }).length === 0, 'nothing new published, nothing sent'); }
// What the batch page keeps for the whole module.
{ const P = [
    { id: 's_a', kind: 's', d: '2026-12-15', subj: 'Pharma', title: 'Pharma محاضرة', forL: 'جروب A', byAdm: false, items: [{ tags: ['جزء اتشال'], t: 'Lec 1 slide 26', files: [{ id: 'f1', k: 'pdf', name: 'x.pdf' }] }] },
    { id: 's_b', kind: 's', d: '2026-12-16', subj: 'ANA', title: 'ANA محاضرة', forL: 'جروب B', byAdm: true, txt: 'المحاضرة في قاعة 120', files: [] },
    { id: 'l_c', kind: 'l', d: '2026-12-16', subj: 'Pathology', lt: 'تسجيل محاضرة', txt: 'المحاضرة التانية ملغية', files: [{ id: 'f2', k: 'photo', name: 'p.jpg' }] }];
  const old = { R: [{ id: 's_old', d: '2026-12-02', subj: 'ANA', title: 'قديم', tags: ['اتأجلت'], txt: '' }, { id: 's_mod', d: '2026-12-13', subj: 'BIO', title: 'في الموديول', tags: ['اتأجلت'], txt: '' }], F: [{ id: 'f0', k: 'pdf', name: 'old.pdf', subj: 'BIO', d: '2026-12-13' }] };
  const { R, F } = L.moduleLists(P, old, '2026-12-14', '2026-12-12');
  ok(R.map(x => x.id).join() === 's_mod,s_a,l_c', 'taken-out parts: tagged or said in words, kept from earlier in the module, not from before it: ' + R.map(x => x.id).join());
  ok(F.map(f => f.id).join() === 'f0,f1,f2' && F.find(f => f.id === 'f1').subj === 'Pharma', 'every published file is kept with its subject');
  const N = L.nextList([{ id: 'x', d: '2026-12-16', t: '08:30', subj: 'ANA', type: 'lec', grp: 'A', room: 'Buss.111' }, { id: 'y', d: '2026-12-15', subj: 'ANA', type: 'lec', grp: 'A' }, { id: 'z', d: '2026-12-25', subj: 'ANA', type: 'lec', grp: 'A' }], '2026-12-16');
  ok(N.length === 1 && N[0].room === 'Buss.111', 'the open page gets the next few days of the schedule only'); }
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
