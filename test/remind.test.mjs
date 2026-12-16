// The 9 PM reminder: who gets one, checked against the emulator with no real sending.
import { plan } from '../scripts/remind.mjs';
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
console.log(fails ? 'FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
