// The exam countdown: which exam it points at, and old settings.
import * as L from '../src/logic.js';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL ') + m); if (!c) fails++; };
const live = { mod: 'CVS', exam: '2027-01-28', examSet: false };
const xs = L.exams(live);
ok(xs.length === 3 && xs[0].n === 'EOM' && xs[0].d === '2027-01-12', 'the old trial date is replaced by the real exams');
let n = L.nextExam(xs, '2026-12-16');
ok(n.n === 'EOM' && n.days === 27, 'today points at EOM, 27 days: ' + n.days);
n = L.nextExam(xs, '2027-01-12'); ok(n.n === 'EOM' && n.on, 'on EOM day it says today');
n = L.nextExam(xs, '2027-01-13'); ok(n.n === 'FOM' && n.days === 5, 'after EOM it moves to FOM: ' + n.days);
n = L.nextExam(xs, '2027-01-21'); ok(n.n === 'العملي' && n.on, 'second practical day still counts as today');
ok(L.nextExam(xs, '2027-01-22') === null, 'after the last exam the countdown goes away');
ok(L.exams({ exam: '2027-02-01', examSet: true, mod: 'GIT' })[0].d === '2027-02-01', 'a date someone really set the old way is kept');
ok(L.exams({ exam: [{ n: 'B', d: '2027-02-02' }, { n: 'A', d: '2027-02-01', e: '2027-01-30' }, { n: 'x', d: 'bad' }] }).map(x => x.n + (x.e || '')).join() === 'A,B', 'list is sorted, bad rows and backwards second days dropped');
console.log(fails ? 'FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
