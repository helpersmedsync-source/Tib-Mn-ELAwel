// طب: the 9 PM reminder. Runs on GitHub Actions (free), not on a phone.
// It reads today's sessions with the project's own server key and sends a notification
// to each leader who still has a session today that they haven't logged.
// Needs the secret FIREBASE_SERVICE_ACCOUNT (the JSON key from Firebase > Project settings > Service accounts).
// FORCE=1 sends now whatever the hour. DRY=1 prints instead of sending.
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import * as L from '../src/logic.js';

const TZ = 'Africa/Cairo';
const SITE = process.env.SITE_URL || 'https://helpersmedsync-source.github.io/Tib-Mn-ELAwel/';

function cairoNow(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
  return { day: p.year + '-' + p.month + '-' + p.day, hour: +p.hour };
}

// Who gets what. Pure, so the test can check it without sending anything.
export function plan({ today, tomorrow, sessions, entries, dec, reps, members, push, att, cfg }) {
  const live = reps.filter(r => !r.off);
  const out = [];
  for (const [uid, m] of Object.entries(members)) {
    if (m.role !== 'rep' || !push[uid] || !push[uid].t) continue;
    const r = live.find(x => x.id === m.id); if (!r) continue;
    const mine = s => L.assigned(s, live).some(x => x.id === r.id);
    const left = sessions.filter(s => s.d === today && mine(s)).filter(s => {
      const es = entries.filter(e => e.s === s.id), st = L.status(s, es, dec[s.id], today);
      return st === 'missing' || (st === 'wait' && !es.some(e => e.r === r.id));
    });
    const tmr = sessions.some(s => s.d === tomorrow && mine(s)) && !att[r.id + '_' + tomorrow];
    if (!left.length && !tmr) continue;
    const first = (r.name || '').split(' ')[0];
    const n = left.length;
    const what = n === 1 ? L.title(left[0]) : n === 2 ? 'حصتين' : n + ' حصص';
    const body = (first ? 'يا ' + first + '، ' : '') + (n ? 'فاضلك ' + what + ' النهارده متسجلتش. سجل حتى لو مفيش جديد' + (tmr ? '، وقولنا هتحضر بكرة؟' : '.') : 'قولنا هتحضر بكرة؟');
    out.push({ uid, token: push[uid].t, title: (cfg && cfg.app) || 'طب', body });
  }
  return out;
}

async function main() {
  const sa = process.env.FIREBASE_SERVICE_ACCOUNT;
  const emu = process.env.FIRESTORE_EMULATOR_HOST;
  if (!sa && !emu) { console.log('No FIREBASE_SERVICE_ACCOUNT secret yet, nothing to do.'); return; }
  const app = sa ? initializeApp({ credential: cert(JSON.parse(sa)) }) : initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-tib' });
  const db = getFirestore(app);
  const now = cairoNow();
  const dry = process.env.DRY === '1';
  const force = process.env.FORCE === '1' || dry;
  const phones = await db.collection('push').get();
  console.log('Connected to Firebase. Phones with the reminder on: ' + phones.size + '.');
  if (process.env.TEST === '1') {
    const fcm = getMessaging(app); let ok = 0;
    for (const d of phones.docs) {
      try { await fcm.send({ token: d.data().t, webpush: { headers: { Urgency: 'high', TTL: '600' }, data: { title: 'طب', body: 'تجربة: التذكير شغال على الموبايل ده.', url: SITE + '#rep', tag: 'tib-test' } } }); ok++; }
      catch (e) { console.log('  could not send to one phone: ' + (e && e.code || '')); }
    }
    console.log('Test sent to ' + ok + ' of ' + phones.size + '.'); return;
  }
  // Runs at 18:00 and 19:00 UTC so it lands at 9 PM in Cairo in summer and winter; sends once a day.
  if (!force && (now.hour < 21 || now.hour > 23)) { console.log('Cairo hour is ' + now.hour + ', not reminder time.'); return; }
  const mark = db.doc('meta/remind');
  if (!force && ((await mark.get()).data() || {}).d === now.day) { console.log('Already sent today.'); return; }

  const today = now.day, tomorrow = L.addD(today, 1);
  const all = async (q) => (await q.get()).docs.map(d => ({ id: d.id, ...d.data() }));
  const sessions = await all(db.collection('sessions').where('d', 'in', [today, tomorrow]));
  const ids = sessions.filter(s => s.d === today).map(s => s.id);
  const entries = [];
  for (let i = 0; i < ids.length; i += 30) entries.push(...await all(db.collection('entries').where('s', 'in', ids.slice(i, i + 30))));
  const dec = {};
  for (const id of ids) { const d = await db.doc('dec/' + id).get(); if (d.exists) dec[id] = d.data(); }
  const reps = await all(db.collection('reps'));
  const byId = async col => Object.fromEntries((await db.collection(col).get()).docs.map(d => [d.id, d.data()]));
  const members = await byId('members'), push = await byId('push');
  const att = Object.fromEntries((await all(db.collection('att').where('d', '==', tomorrow))).map(a => [a.id, a]));
  const cfg = (await db.doc('meta/cfg').get()).data() || {};

  const msgs = plan({ today, tomorrow, sessions, entries, dec, reps, members, push, att, cfg });
  console.log(today + ': ' + msgs.length + ' reminder(s).');
  if (dry) { msgs.forEach(m => console.log('  ' + m.uid + ': ' + m.body)); return; }
  const fcm = getMessaging(app);
  let sent = 0;
  for (const m of msgs) {
    try {
      await fcm.send({ token: m.token, webpush: { headers: { Urgency: 'high', TTL: '10800' }, data: { title: m.title, body: m.body, url: SITE + '#rep', tag: 'tib-remind-' + today } } });
      sent++;
    } catch (e) {
      const c = e && e.code || '';
      console.log('  could not send to one phone: ' + c);
      if (c === 'messaging/registration-token-not-registered' || c === 'messaging/invalid-registration-token') await db.doc('push/' + m.uid).delete();
    }
  }
  if (process.env.FORCE !== '1') await mark.set({ d: today, n: sent, at: FieldValue.serverTimestamp() });
  console.log('Sent ' + sent + '.');
}

if (import.meta.url === 'file://' + process.argv[1]) main().catch(e => { console.error(e); process.exit(1); });
