// The 9 PM reminder: who gets one, checked against the emulator with no real sending.
import { plan, planAdmin } from '../scripts/remind.mjs';
import { liveEntries } from '../src/logic.js';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL ') + m); if (!c) fails++; };
const today = '2026-12-16', tomorrow = '2026-12-17';
const reps = [{ id: 'r1', name: 'سارة علي', g: 'A1' }, { id: 'r2', name: 'عمر', g: 'B6' }, { id: 'r3', name: 'منى', g: 'C2' }, { id: 'r4', name: 'قديم', g: 'A2', off: 1 }];
const members = { u1: { role: 'rep', id: 'r1' }, u2: { role: 'rep', id: 'r2' }, u3: { role: 'rep', id: 'r3' }, u4: { role: 'rep', id: 'r4' }, u9: { role: 'owner', id: 'a0' } };
const push = { u1: { t: 't1' }, u2: { t: 't2' }, u4: { t: 't4' }, u9: { t: 't9' } };
const sessions = [
  { id: 's1', d: today, t: '08:30', subj: 'Physiology', type: 'lec', grp: 'A' },   // r1, r4(off)
  { id: 's2', d: today, t: '10:30', subj: 'ANA', type: 'lab', ta: 1 },             // r1 (A1), r2 (B6)
  { id: 's3', d: tomorrow, t: '08:30', subj: 'Pharma', type: 'lec', grp: 'B' },    // r2 tomorrow
];
const base = { today, tomorrow, sessions, dec: {}, reps, members, push, cfg: { app: 'طب من الاول' } };
let m = plan({ ...base, entries: [], att: {} });
const of = u => m.find(x => x.uid === u);
ok(of('u1') && of('u1').body.includes('حصتين'), 'leader with two unlogged sessions today gets one note: ' + (of('u1') || {}).body);
ok(of('u2') && of('u2').body.includes('ANA') && of('u2').body.includes('بكرة'), 'leader with one unlogged and a session tomorrow: ' + (of('u2') || {}).body);
ok(!of('u3'), 'leader who never turned the reminder on gets nothing');
ok(!of('u4') && !of('u9'), 'removed leaders and admins get nothing');
ok(of('u1').title === 'طب من الاول', 'title is the app name');
m = plan({ ...base, entries: [{ s: 's1', r: 'r1', k: 'none' }, { s: 's2', r: 'r1', k: 'none' }], att: {} });
ok(!of('u1'), 'leader who logged everything gets nothing');
ok(of('u2') && of('u2').body.includes('ANA'), 'partner still reminded when only one of the two logged');
m = plan({ ...base, entries: [{ s: 's2', r: 'r1', k: 'none' }, { s: 's2', r: 'r2', k: 'none' }, { s: 's1', r: 'r1', k: 'none' }], att: { 'r2_2026-12-17': { v: true } } });
ok(m.length === 0, 'nothing left and tomorrow answered: no notes at all');
// Doing one of the two doesn't silence the other.
m = plan({ ...base, entries: [], att: { 'r2_2026-12-17': { v: true } } });
ok(of('u2') && of('u2').body.includes('ANA') && !of('u2').body.includes('بكرة'), 'answered tomorrow but today not logged: still reminded to log: ' + (of('u2') || {}).body);
m = plan({ ...base, entries: [{ s: 's2', r: 'r1', k: 'none' }, { s: 's2', r: 'r2', k: 'none' }], att: {} });
ok(of('u2') && of('u2').body.includes('بكرة') && !of('u2').body.includes('فاضلك'), 'logged today but tomorrow not answered: still asked about tomorrow: ' + (of('u2') || {}).body);
// A "nothing new" taken back counts as not logged.
m = plan({ ...base, entries: liveEntries([{ id: 'e1', s: 's1', r: 'r1', k: 'none' }, { id: 'e2', s: 's2', r: 'r1', k: 'none' }, { id: 'e3', s: 's2', r: 'r1', k: 'undo', of: 'e2' }]), att: {} });
ok(of('u1') && of('u1').body.includes('ANA'), 'leader who took back a nothing-new is reminded about that session: ' + (of('u1') || {}).body);
ok(liveEntries([{ id: 'e1', s: 's1', r: 'r1', k: 'none' }, { id: 'x', s: 's1', r: 'r2', k: 'undo', of: 'e1' }]).length === 1, "a leader cannot take back someone else's entry");
{ const le = liveEntries([{ id: 'a', s: 's2', r: 'r1', k: 'change', t: 'old', d: today, tm: '10:00' }, { id: 'b', s: 's2', r: 'r2', k: 'confirm', d: today, tm: '10:05' }, { id: 'c', s: 's2', r: 'r1', k: 'undo', of: 'a', d: today, tm: '10:10' }, { id: 'd', s: 's2', r: 'r1', k: 'change', t: 'new', d: today, tm: '10:11' }]);
  ok(le.map(e => e.id).join() === 'd', 'after an edit the partner has to confirm the new version');
  m = plan({ ...base, entries: le, att: {} }); ok(of('u2') && of('u2').body.includes('ANA'), 'and the partner is reminded'); }
// The 10 PM note for admins.
const mem2 = { ...members, u8: { role: 'admin', id: 'a1' }, u7: { role: 'admin', id: 'a2' } };
const push2 = { ...push, u8: { t: 't8' } };
const ab = { today, sessions, dec: {}, members: mem2, push: push2, cfg: { app: 'طب من الاول' } };
let a = planAdmin({ ...ab, entries: [{ s: 's1', r: 'r1', k: 'none' }], lms: [{ st: 'new' }, { st: 'pub' }] });
ok(a.length === 2 && a.some(x => x.uid === 'u9') && a.some(x => x.uid === 'u8'), 'owner and admins with the notification on get it, leaders and admins without it do not');
ok(a[0].body.includes('اتسجل 1 من 2') && a[0].body.includes('حاجة واحدة') && a[0].body.includes('تأكيد زميل'), 'admin note: ' + a[0].body);
a = planAdmin({ ...ab, entries: [{ s: 's1', r: 'r1', k: 'differ' }, { s: 's1', r: 'r4', k: 'none' }, { s: 's2', r: 'r1', k: 'none' }, { s: 's2', r: 'r2', k: 'none' }], lms: [] });
ok(a[0].body.includes('اتسجل 2 من 2') && !a[0].body.includes('فاضل') && a[0].body.includes('محتاجة قرارك'), 'everything logged, one disagreement: ' + a[0].body);
{ const rs = [...reps, { id: 'r6', name: 'هالة', g: 'A3' }];
  a = planAdmin({ ...ab, reps: rs, entries: [{ s: 's1', r: 'r1', k: 'change', t: 'x' }, { s: 's1', r: 'r2', k: 'confirm' }, { s: 's2', r: 'r1', k: 'none' }, { s: 's2', r: 'r2', k: 'none' }], lms: [] });
  ok(a[0] && a[0].body.includes('محتاجة قرارك'), 'a change two leaders confirmed, with a third still out, counts as waiting for a decision: ' + (a[0] || {}).body); }
a = planAdmin({ ...ab, sessions: sessions.filter(s => s.d !== today), entries: [], lms: [] });
ok(a.length === 0, 'no sessions today and nothing waiting: no admin note');
console.log(fails ? 'FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
