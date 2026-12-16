// طب: post a lecture or LMS note to the batch page in the owner's name, from GitHub Actions.
// Used when the owner asks Claude to publish something for them. Inputs come from the workflow form.
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import * as L from '../src/logic.js';

const sa = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!sa && !process.env.FIRESTORE_EMULATOR_HOST) { console.log('No FIREBASE_SERVICE_ACCOUNT secret.'); process.exit(1); }
const app = sa ? initializeApp({ credential: cert(JSON.parse(sa)) }) : initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-tib' });
const db = getFirestore(app);
const t = String(process.env.TEXT || '').replace(/\\n/g, '\n').trim();
const subj = String(process.env.SUBJ || '').trim(), lt = String(process.env.LT || '').trim();
if (!t || !L.SUBJ.includes(subj) || !L.LMST.includes(lt)) { console.log('Missing text, or subject / kind not in the app\'s lists.'); process.exit(1); }
const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
const owner = ((await db.doc('meta/owner').get()).data() || {}).uid;
const me = owner && (await db.doc('members/' + owner).get()).data();
if (!me) { console.log('No owner found.'); process.exit(1); }
const l = { r: me.id, subj, lt, t, files: [], link: L.safeUrl(process.env.LINK || ''), recl: L.safeUrl(process.env.RECL || ''), d: p.year + '-' + p.month + '-' + p.day, tm: p.hour + ':' + p.minute, st: 'pub', by: owner };
const ref = db.collection('lms').doc();
await ref.set({ ...l, at: FieldValue.serverTimestamp() });
await db.doc('pubItems/l_' + ref.id).set({ ...L.pubLms({ id: ref.id, ...l }), at: FieldValue.serverTimestamp() });
console.log('Posted ' + subj + ' · ' + lt + ' on ' + l.d + ' ' + l.tm + ' (' + t.split('\n').length + ' lines).');
