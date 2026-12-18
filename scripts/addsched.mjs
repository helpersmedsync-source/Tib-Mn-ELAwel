// طب: add a week of the schedule (one line per session, as the app's "paste the schedule" box takes it), from GitHub Actions.
// Used when the owner sends Claude a schedule to enter. MODE=check only lists; MODE=add adds what isn't there yet.
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import * as L from '../src/logic.js';

const sa = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!sa && !process.env.FIRESTORE_EMULATOR_HOST) { console.log('No FIREBASE_SERVICE_ACCOUNT secret.'); process.exit(1); }
const app = sa ? initializeApp({ credential: cert(JSON.parse(sa)) }) : initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-tib' });
const db = getFirestore(app);
const { out, bad } = L.parseSchedule(String(process.env.LINES || '').replace(/\\n/g, '\n'));
if (bad.length || !out.length) { console.log('Lines not understood: ' + bad.length + (bad[0] ? ' (first: ' + bad[0] + ')' : '') + ', sessions read: ' + out.length); process.exit(1); }
const bads = out.filter(s => !L.SUBJ.includes(s.subj));
if (bads.length) { console.log('Subject not in the app\'s list: ' + bads.map(s => s.subj).join(', ')); process.exit(1); }
const from = out.map(s => s.d).sort()[0], to = out.map(s => s.d).sort().pop();
const have = (await db.collection('sessions').where('d', '>=', from).where('d', '<=', to).get()).docs.map(d => ({ id: d.id, ...d.data() }));
const key = s => [s.d, s.t, s.subj, s.type, L.whoKey(s)].join('|');
const haveK = new Set(have.map(key)), fresh = out.filter(s => !haveK.has(key(s)));
const show = s => s.d + ' ' + s.t + ' ' + s.subj + ' ' + s.type + ' ' + L.whoKey(s) + ' ' + s.room;
console.log('Already in the schedule from ' + from + ' to ' + to + ': ' + have.length);
have.sort(L.byTime).forEach(s => console.log('  have  ' + show(s) + (out.some(o => key(o) === key(s)) ? '' : '   (not in the new list)')));
console.log('New: ' + fresh.length + ' of ' + out.length);
fresh.forEach(s => console.log('  new   ' + show(s)));
// A session already there for the same day, time, subject and type whose groups the new line only widens (A1-4 -> A1-5).
const base = s => [s.d, s.t, s.subj, s.type].join('|');
const widen = fresh.map(s => {
  if (!s.gs) return null;
  const old = have.filter(h => base(h) === base(s) && Array.isArray(h.gs) && h.gs.every(g => s.gs.includes(g)));
  return old.length === 1 ? { id: old[0].id, from: old[0].gs, s } : null;
}).filter(Boolean);
widen.forEach(w => console.log('  widen ' + show(w.s) + '   (was ' + w.from.join(',') + ')'));
if (process.env.MODE !== 'add' && process.env.MODE !== 'widen') { console.log('Check only; nothing written.'); process.exit(0); }
if (process.env.MODE === 'widen') {
  if (!widen.length) { console.log('Nothing to widen.'); process.exit(1); }
  const wb = db.batch();
  widen.forEach(w => wb.update(db.collection('sessions').doc(w.id), { gs: w.s.gs, room: w.s.room }));
  await wb.commit();
  console.log('Widened ' + widen.length + ' sessions.');
  process.exit(0);
}
const b = db.batch();
fresh.forEach(s => b.set(db.collection('sessions').doc(), s));
await b.commit();
console.log('Added ' + fresh.length + ' sessions.');
