// طب: quick notifications, every few minutes on GitHub Actions (free, no paid Firebase plan needed).
// - A leader logs a change: the other leaders on that session get "confirm it" (lab: the subgroup's leaders; lecture: the whole group's).
// - A leader confirms a change: the admins hear it; once two agree they can approve it or wait for the rest.
// - A leader sends a colleague a short message: it arrives as a notification.
// - The owner presses "there's an update": every phone gets a notice that opens the new version.
// Each run reads a few small docs and stops when there's nothing new. Nothing goes out between 11 PM and 7 AM Cairo time;
// what came in then goes out at 7.
// DRY=1 prints instead of sending.
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import * as L from '../src/logic.js';

const TZ = 'Africa/Cairo';
const SITE = process.env.SITE_URL || 'https://helpersmedsync-source.github.io/Tib-Mn-ELAwel/';
const first = r => ((r && r.name) || '').split(' ')[0] || 'زميلك';
const gx = (r, m, f) => r && r.f ? f : m;
const cut = (t, n) => { t = String(t || '').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const CH = ['change', 'add'];

function cairoNow(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
  return { day: p.year + '-' + p.month + '-' + p.day, hour: +p.hour };
}
const phonesOf = (members, push, ok) => Object.entries(members).filter(([uid, m]) => ok(m) && push[uid] && push[uid].t).map(([uid]) => ({ uid, token: push[uid].t }));

// Notes about logged sessions. fresh = entries that came in since the last run; entries = everything live on those sessions.
// Pure, so the test can check it without sending anything.
export function planEntries({ today, fresh, entries, sessions, dec, reps, members, push, admins = [] }) {
  // An admin with the leaders' screen switch can log too; their entries carry the admin's id.
  const live = reps.filter(r => !r.off), rep = id => reps.find(r => r.id === id) || admins.find(a => a.id === id);
  const out = [];
  const yday = L.addD(today, -1);
  for (const s of sessions) {
    if (s.d < yday) continue;
    const es = entries.filter(e => e.s === s.id).sort(L.byTime);
    const nw = fresh.filter(e => e.s === s.id && es.some(x => x.id === e.id));
    if (!nw.length) continue;
    const all = L.assigned(s, live), st = L.status(s, es, dec[s.id], today, all.map(x => x.id));
    const did = new Set(es.map(e => e.r));
    const title = L.title(s);
    // 1. Ask the others to confirm a change.
    const ch = nw.filter(e => CH.includes(e.k));
    if (ch.length && ['wait', 'ready', 'hold'].includes(st)) {
      const e = ch[ch.length - 1], by = rep(e.r);
      const body = first(by) + ' ' + gx(by, 'سجّل', 'سجّلت') + ' تغيير في ' + title + (s.d === today ? '' : ' (' + s.d.slice(5) + ')') + ': ' + cut(L.etext(e), 90) + '. لو شايفه صح دوس وأكده.';
      for (const r of all) {
        if (did.has(r.id)) continue;
        phonesOf(members, push, m => m.role === 'rep' && m.id === r.id).forEach(p => out.push({ ...p, title: 'محتاج تأكيدك', body, hash: '#rep', tag: 'tib-cf-' + s.id }));
      }
    }
    // 2. Tell the admins once a change is confirmed.
    const hasCh = es.some(e => CH.includes(e.k));
    const confirmed = nw.some(e => e.k === 'confirm' || (CH.includes(e.k) && es.some(x => x.r !== e.r && x.id !== e.id)));
    if (hasCh && confirmed && ['ready', 'hold', 'pub'].includes(st) && !L.hard(dec[s.id])) {
      const by = rep(nw[nw.length - 1].r);
      const body = st === 'pub'
        ? 'كل اللي عليهم ' + title + ' أكدوا، واتنشرت للدفعة.'
        : first(by) + ' ' + gx(by, 'أكد', 'أكدت') + ' ' + title + '. أكد ' + all.filter(r => did.has(r.id)).length + ' من ' + all.length + '. ' + (st === 'ready' ? 'تقدر توافق دلوقتي أو تستنى الباقي.' : 'إنت قلت هنستنى الباقي.');
      phonesOf(members, push, m => m.role === 'owner' || m.role === 'admin').forEach(p => out.push({ ...p, title: 'اتأكد تغيير', body, hash: '#admin', tag: 'tib-ok-' + s.id }));
    }
  }
  return out;
}

export function planMsgs({ msgs, reps, members, push }) {
  const rep = id => reps.find(r => r.id === id);
  const out = [];
  for (const m of msgs) {
    if (m.seen) continue;
    const body = (m.sn ? m.sn + ': ' : '') + cut(m.t, 140);
    phonesOf(members, push, x => x.role === 'rep' && x.id === m.to).forEach(p => out.push({ ...p, title: 'رسالة من ' + first(rep(m.from)), body, hash: '#rep', tag: 'tib-msg-' + m.id }));
  }
  return out;
}

export function planUpd({ upd, members, push }) {
  const body = 'فيه نسخة جديدة. دوس هنا وهيفتح عليها على طول.' + (upd.n ? ' الجديد: ' + cut(upd.n, 120) : '');
  return phonesOf(members, push, () => true).map(p => ({ ...p, title: 'طب اتحدّث', body, hash: '?fresh=' + (upd.v || 1) + '#', tag: 'tib-upd' }));
}

// Students who asked for notes about their group (on the open batch page): one note per phone for what was newly published.
// fresh = items on the batch page that weren't there at the last run; subs = { id: { t, g } }.
export function planSubs({ fresh, subs }) {
  const out = [];
  for (const [sid, sb] of Object.entries(subs)) {
    if (!sb || !sb.t || !sb.g) continue;
    const mine = fresh.filter(p => p.kind === 'l' || L.hits(p, sb.g));
    if (!mine.length) continue;
    const one = mine[0], name = p => p.kind === 'l' ? p.subj + ' · ' + p.lt : p.title;
    const txt = p => p.kind === 'l' || p.byAdm ? p.txt : (p.items || []).map(e => e.t || (e.tags || []).join('، ')).filter(Boolean).join('. ');
    const body = mine.length === 1 ? name(one) + ': ' + cut(txt(one), 110) : mine.length + ' تغييرات جديدة تخصك: ' + mine.slice(0, 3).map(name).join('، ');
    out.push({ sub: sid, token: sb.t, title: 'تغيير يخص ' + sb.g, body, hash: '#batch', tag: 'tib-sub' });
  }
  return out;
}

async function main() {
  const sa = process.env.FIREBASE_SERVICE_ACCOUNT;
  const emu = process.env.FIRESTORE_EMULATOR_HOST;
  if (!sa && !emu) { console.log('No FIREBASE_SERVICE_ACCOUNT secret yet, nothing to do.'); return; }
  const app = sa ? initializeApp({ credential: cert(JSON.parse(sa)) }) : initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-tib' });
  const db = getFirestore(app);
  const dry = process.env.DRY === '1';
  const now = cairoNow();
  if (!dry && (now.hour < 7 || now.hour >= 23)) { console.log('Cairo hour is ' + now.hour + ': quiet hours, sending at 7.'); return; }

  const mark = db.doc('meta/notify');
  const st = (await mark.get()).data() || {};
  // First run ever: start from now, so old history doesn't go out.
  const since = st.since || Timestamp.now();
  const ms = t => (t && t.toMillis ? t.toMillis() : 0);
  const all = async q => (await q.get()).docs.map(d => ({ id: d.id, ...d.data() }));
  const upd = (await db.doc('meta/upd').get()).data();
  const newUpd = upd && ms(upd.at) > (st.upd || 0) && (st.upd || st.since);
  const freshRaw = await all(db.collection('entries').where('at', '>', since));
  const msgs = await all(db.collection('msgs').where('at', '>', since));
  // What's on the open batch page now, against what was there at the last run.
  const P = (((await db.doc('pub/tree').get()).data() || {}).P || []);
  const ids = P.map(p => p.id), seen = Array.isArray(st.pub) ? new Set(st.pub) : null;
  const freshPub = seen ? P.filter(p => !seen.has(p.id) && p.d >= L.addD(now.day, -1)) : [];
  if (!freshRaw.length && !msgs.length && !newUpd && !freshPub.length) {
    if (!st.since || !seen || ids.length !== seen.size) await mark.set({ since, upd: st.upd || ms(upd && upd.at), pub: ids }, { merge: true });
    console.log('Nothing new.'); return;
  }

  const byId = async col => Object.fromEntries((await db.collection(col).get()).docs.map(d => [d.id, d.data()]));
  const members = await byId('members'), push = await byId('push');
  const reps = await all(db.collection('reps')), admins = await all(db.collection('admins'));
  const out = [];
  if (freshRaw.length) {
    const sids = [...new Set(freshRaw.map(e => e.s).filter(Boolean))];
    const sessions = [], raw = [], dec = {};
    for (const id of sids) { const d = await db.doc('sessions/' + id).get(); if (d.exists) sessions.push({ id, ...d.data() }); const x = await db.doc('dec/' + id).get(); if (x.exists) dec[id] = x.data(); }
    for (let i = 0; i < sids.length; i += 30) raw.push(...await all(db.collection('entries').where('s', 'in', sids.slice(i, i + 30))));
    const entries = L.liveEntries(raw);
    out.push(...planEntries({ today: now.day, fresh: freshRaw, entries, sessions, dec, reps, members, push, admins }));
  }
  out.push(...planMsgs({ msgs, reps, members, push }));
  if (newUpd) out.push(...planUpd({ upd: { ...upd, v: ms(upd.at) }, members, push }));
  if (freshPub.length) out.push(...planSubs({ fresh: freshPub, subs: await byId('subs') }));

  const top = [...freshRaw, ...msgs].reduce((a, x) => (ms(x.at) > ms(a) ? x.at : a), since);
  console.log(now.day + ': ' + freshRaw.length + ' new entries, ' + msgs.length + ' messages, ' + freshPub.length + ' newly published' + (newUpd ? ', an update notice' : '') + ' → ' + out.length + ' notification(s).');
  if (dry) { out.forEach(m => console.log('  ' + (m.uid || 'student ' + m.sub) + ' · ' + m.title + ': ' + m.body)); return; }
  const fcm = getMessaging(app);
  let sent = 0;
  for (const m of out) {
    try {
      await fcm.send({ token: m.token, webpush: { headers: { Urgency: 'high', TTL: '21600' }, data: { title: m.title, body: m.body, url: SITE + m.hash, tag: m.tag } } });
      sent++;
    } catch (e) {
      const c = e && e.code || '';
      console.log('  could not send to one phone: ' + c);
      if (c === 'messaging/registration-token-not-registered' || c === 'messaging/invalid-registration-token') await db.doc(m.sub ? 'subs/' + m.sub : 'push/' + m.uid).delete();
    }
  }
  await mark.set({ since: top, upd: newUpd ? ms(upd.at) : (st.upd || ms(upd && upd.at)), pub: ids, at: FieldValue.serverTimestamp() }, { merge: true });
  console.log('Sent ' + sent + '.');
}

if (import.meta.url === 'file://' + process.argv[1]) main().catch(e => { console.error(e); process.exit(1); });
