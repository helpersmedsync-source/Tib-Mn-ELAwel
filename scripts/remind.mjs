// طب: the evening notifications. Run on GitHub Actions (free), not on a phone.
// 9 PM: each leader who still has a session today that they haven't logged, or hasn't said if they'll come tomorrow.
// 10 PM: each admin, with how much of today got logged and how much waits for a decision.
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
      const es = entries.filter(e => e.s === s.id), st = L.status(s, es, dec[s.id], today, L.assigned(s, live).map(x => x.id));
      return L.owes(st, es, r.id);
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

// The 10 PM note for admins. Pure, so the test can check it.
export function planAdmin({ today, sessions, entries, dec, lms, members, push, cfg, reps = [] }) {
  const live = reps.filter(r => !r.off);
  const st = s => L.status(s, entries.filter(e => e.s === s.id), dec[s.id], today, L.assigned(s, live).map(x => x.id));
  const tod = sessions.filter(s => s.d === today);
  const done = tod.filter(s => st(s) !== 'missing').length;
  const flags = sessions.filter(s => s.d <= today && st(s) === 'flag').length;
  const waits = sessions.filter(s => s.d <= today && st(s) === 'wait').length;
  const ready = sessions.filter(s => st(s) === 'ready').length;
  const need = flags + ready + lms.filter(l => l.st === 'new').length;
  if (!tod.length && !need && !waits) return [];
  const parts = [];
  if (tod.length) parts.push('اتسجل ' + done + ' من ' + tod.length + (tod.length === 1 ? ' حصة' : ' حصص') + ' النهارده' + (done === tod.length ? '' : '، وفاضل ' + (tod.length - done)));
  if (need) parts.push((need === 1 ? 'فيه حاجة واحدة' : 'فيه ' + need + ' حاجات') + ' محتاجة قرارك');
  if (waits) parts.push((waits === 1 ? 'حصة مستنية' : waits + ' حصص مستنية') + ' تأكيد زميل');
  const body = parts.join('. ') + '. ادخل شيك.';
  const out = [];
  for (const [uid, m] of Object.entries(members)) {
    if (m.role !== 'owner' && m.role !== 'admin') continue;
    if (!push[uid] || !push[uid].t) continue;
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
  // Runs at 18, 19 and 20 UTC so 9 PM and 10 PM in Cairo are covered in summer and winter. Each note goes once a day.
  const today = now.day, tomorrow = L.addD(today, 1);
  const markRep = db.doc('meta/remind'), markAdm = db.doc('meta/remindAdm');
  const sentOn = async ref => ((await ref.get()).data() || {}).d === today;
  const doRep = force || (now.hour >= 21 && now.hour <= 23 && !(await sentOn(markRep)));
  const doAdm = force || (now.hour >= 22 && now.hour <= 23 && !(await sentOn(markAdm)));
  if (!doRep && !doAdm) { console.log('Cairo hour is ' + now.hour + '. Nothing due now.'); return; }

  const all = async (q) => (await q.get()).docs.map(d => ({ id: d.id, ...d.data() }));
  // Today and tomorrow for the leaders; the last two weeks too for the admins' open decisions.
  const from = L.addD(today, -14);
  const sessions = await all(db.collection('sessions').where('d', '>=', from).where('d', '<=', tomorrow));
  const ids = sessions.filter(s => s.d <= today).map(s => s.id);
  const entries = [];
  const raw = [];
  for (let i = 0; i < ids.length; i += 30) raw.push(...await all(db.collection('entries').where('s', 'in', ids.slice(i, i + 30))));
  entries.push(...L.liveEntries(raw));
  const dec = {};
  for (const id of ids) { const d = await db.doc('dec/' + id).get(); if (d.exists) dec[id] = d.data(); }
  const reps = await all(db.collection('reps'));
  const byId = async col => Object.fromEntries((await db.collection(col).get()).docs.map(d => [d.id, d.data()]));
  const members = await byId('members'), push = await byId('push');
  const att = Object.fromEntries((await all(db.collection('att').where('d', '==', tomorrow))).map(a => [a.id, a]));
  const lms = doAdm ? await all(db.collection('lms').where('st', '==', 'new')) : [];
  const cfg = (await db.doc('meta/cfg').get()).data() || {};

  const fcm = dry ? null : getMessaging(app);
  async function send(msgs, hash, tag) {
    let sent = 0;
    for (const m of msgs) {
      try {
        await fcm.send({ token: m.token, webpush: { headers: { Urgency: 'high', TTL: '10800' }, data: { title: m.title, body: m.body, url: SITE + hash, tag: tag + '-' + today } } });
        sent++;
      } catch (e) {
        const c = e && e.code || '';
        console.log('  could not send to one phone: ' + c);
        if (c === 'messaging/registration-token-not-registered' || c === 'messaging/invalid-registration-token') await db.doc('push/' + m.uid).delete();
      }
    }
    return sent;
  }
  for (const [on, label, msgs, hash, tag, mark] of [
    [doRep, 'leader', doRep ? plan({ today, tomorrow, sessions, entries, dec, reps, members, push, att, cfg }) : [], '#rep', 'tib-remind', markRep],
    [doAdm, 'admin', doAdm ? planAdmin({ today, sessions, entries, dec, lms, members, push, cfg, reps }) : [], '#admin', 'tib-admin', markAdm],
  ]) {
    if (!on) continue;
    console.log(today + ': ' + msgs.length + ' ' + label + ' note(s).');
    if (dry) { msgs.forEach(m => console.log('  ' + m.uid + ': ' + m.body)); continue; }
    const sent = await send(msgs, hash, tag);
    if (process.env.FORCE !== '1') await mark.set({ d: today, n: sent, at: FieldValue.serverTimestamp() });
    console.log('Sent ' + sent + ' ' + label + ' note(s).');
  }
}

if (import.meta.url === 'file://' + process.argv[1]) main().catch(e => { console.error(e); process.exit(1); });
