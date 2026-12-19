// Firebase layer: listeners and every write the screens make.
import { initializeApp, deleteApp } from 'firebase/app';
import { initializeAuth, inMemoryPersistence, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged, connectAuthEmulator } from 'firebase/auth';
import { doc, collection, onSnapshot, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, query, where, orderBy, increment, Bytes, serverTimestamp, deleteField, documentId, waitForPendingWrites, runTransaction } from 'firebase/firestore';
import * as L from './logic.js';

const CH = 900000;

export function makeApi(app, auth, db, opts = {}) {
  const R = (...p) => doc(db, ...p);
  const C = (...p) => collection(db, ...p);
  const uid = () => auth.currentUser && auth.currentUser.uid;
  const newId = (col, prefix = '') => prefix + doc(C(col)).id;

  async function createAccount(key, code) {
    const sec = initializeApp(app.options, 'sec-' + Date.now() + Math.random());
    const sa = initializeAuth(sec, { persistence: inMemoryPersistence });
    if (opts.authEmu) connectAuthEmulator(sa, opts.authEmu, { disableWarnings: true });
    try {
      const c = await createUserWithEmailAndPassword(sa, L.emailOf(key), L.pw(code, key));
      return c.user.uid;
    } finally {
      await signOut(sa).catch(() => {});
      await deleteApp(sec).catch(() => {});
    }
  }

  // ---------- listeners ----------
  // A listener the rules refuse stops for good. Right after sign-in or a role change the rules can lag
  // a moment behind, so try again a few times before giving up.
  function live(make, onFail) {
    let un = null, stop = false, tries = 0, t = 0;
    const start = () => { un = make(() => { tries = 0; }, e => { un = null; if (stop) return; if (tries++ < 6) t = setTimeout(start, 500 * 2 ** tries); else onFail && onFail(e); }); };
    start();
    return () => { stop = true; clearTimeout(t); if (un) un(); };
  }
  function watchPublic(today, cb) {
    const since = L.addD(today, -L.WIN);
    const un = [
      onSnapshot(R('meta', 'cfg'), { includeMetadataChanges: true }, s => { setCache(s.metadata.fromCache); cb('cfg', s.exists() ? s.data() : null); }, e => cb('err', e)),
      onSnapshot(R('meta', 'owner'), s => cb('owner', s.exists() ? s.data() : null), e => cb('err', e)),
      onSnapshot(R('pub', 'login'), s => cb('login', s.exists() ? s.data() : { g: {}, a: {} }), e => cb('err', e)),
      onSnapshot(R('pub', 'tree'), s => {
        const t = s.exists() ? s.data() : { L: [] };
        cb('tree', t);
        // The page list lives inside the tree document. Only if an older copy wiped it, read the items one by one.
        if (Array.isArray(t.P)) { if (unItems) { unItems(); unItems = null; } cb('pubItems', t.P.filter(p => p.d >= since)); }
        else if (!unItems) unItems = onSnapshot(query(C('pubItems'), where('d', '>=', since)), q => cb('pubItems', q.docs.map(d => ({ id: d.id, ...d.data() }))), e => cb('err', e));
      }, e => cb('err', e)),
      onSnapshot(R('pub', 'vase'), s => cb('vase', s.exists() ? s.data() : { n: 0 }), e => cb('err', e)),
    ];
    let unItems = null;
    return () => { un.forEach(f => f()); if (unItems) unItems(); };
  }
  function watchMe(cb) {
    // Skip the copy the phone shows before the server has accepted it, so lists start only once the rules agree.
    return onSnapshot(R('members', uid()), { includeMetadataChanges: true }, s => { if (!s.metadata.hasPendingWrites) cb(s.exists() ? s.data() : null); }, () => cb(null));
  }
  function watchMember(me, today, cb) {
    const since = L.addD(today, -L.WIN);
    const list = (name, q) => live((okd, bad) => onSnapshot(q, s => { okd(); cb(name, s.docs.map(d => ({ id: d.id, ...d.data() }))); }, bad), e => cb('err', e));
    const un = [
      list('reps', C('reps')),
      list('admins', C('admins')),
      list('sessions', query(C('sessions'), where('d', '>=', since))),
      live((okd, bad) => onSnapshot(query(C('entries'), where('d', '>=', since)), s => { okd(); cb('entries', L.liveEntries(s.docs.map(d => ({ id: d.id, ...d.data() })))); }, bad), e => cb('err', e)),
      list('lms', query(C('lms'), where('d', '>=', since))),
      list('dec', C('dec')),
      list('att', query(C('att'), where('d', '>=', L.addD(today, -1)))),
    ];
    // Rep codes for admins with the reps switch, admin codes for the owner only.
    const cs = { rcodes: {}, acodes: {} };
    const codes = col => live((okd, bad) => onSnapshot(C(col), s => { okd(); cs[col] = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); cb('codes', { ...cs.rcodes, ...cs.acodes }); }, bad));
    if (me.role === 'rep' && me.id) un.push(list('msgs', query(C('msgs'), where('to', '==', me.id))));
    if (me.role === 'owner') un.push(codes('rcodes'), codes('acodes'));
    else if (me.role === 'admin') un.push(codes('rcodes'));
    return () => un.forEach(f => f());
  }

  // ---------- sign-in ----------
  const signInKey = (key, code) => signInWithEmailAndPassword(auth, L.emailOf(key), L.pw(code, key));
  const out = () => signOut(auth);

  async function setupOwner({ name, user, code }) {
    const own = await getDoc(R('meta', 'owner'));
    if (own.exists()) throw new Error('owner-exists');
    const key = user + '-' + L.randKey(4);
    const cred = await createUserWithEmailAndPassword(auth, L.emailOf(key), L.pw(code, key));
    const me = cred.user.uid, aid = 'a_owner';
    const b1 = writeBatch(db);
    b1.set(R('meta', 'owner'), { uid: me, at: serverTimestamp() });
    b1.set(R('members', me), { role: 'owner', id: aid });
    b1.set(R('admins', aid), { name, user, uid: me, owner: true, perms: {} });
    await b1.commit();
    const b2 = writeBatch(db);
    b2.set(R('meta', 'cfg'), { ...L.DEFCFG });
    b2.set(R('pub', 'login'), { g: {}, a: { [user]: key } });
    b2.set(R('pub', 'tree'), { L: [] });
    b2.set(R('acodes', aid), { code, key });
    L.SEED_GROUPS.forEach((g, i) => b2.set(R('reps', 'r_' + (i + 1)), { name: L.DEFCFG.rep + ' ' + (i + 1), g, f: 0, off: 0, flowers: 0, uid: null, key: null }));
    L.seedSessions().forEach(s => { const { id, ...rest } = s; b2.set(R('sessions', id), rest); });
    await b2.commit();
  }

  // ---------- sync status: is this phone talking to the server, and is anything still waiting to upload? ----------
  let syncCb = () => {}, cache = true, pend = false, gen = 0;
  const syncState = () => ({ online: (typeof navigator === 'undefined' || navigator.onLine !== false) && !cache, pending: pend });
  function setCache(v) { if (v !== cache) { cache = v; syncCb(); } }
  function bump() {
    // Only show "uploading" if the writes take a moment, so a quick save doesn't flicker.
    const my = ++gen; let done = false;
    const t = setTimeout(() => { if (!done && my === gen && !pend) { pend = true; syncCb(); } }, 400);
    waitForPendingWrites(db).then(() => { done = true; clearTimeout(t); if (my === gen && pend) { pend = false; syncCb(); } }).catch(() => {});
  }
  const onSync = cb => { syncCb = cb; cb(); };

  // ---------- 9 PM reminder: this phone's notification address ----------
  const pushReady = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  async function enablePush(vapidKey) {
    const { getMessaging, getToken, isSupported } = await import('firebase/messaging');
    if (!(await isSupported())) throw Object.assign(new Error('push'), { code: 'push/unsupported' });
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw Object.assign(new Error('push'), { code: 'push/denied' });
    const reg = await navigator.serviceWorker.ready;
    const t = await getToken(getMessaging(app), { vapidKey, serviceWorkerRegistration: reg });
    await setDoc(R('push', uid()), { t, on: true, at: serverTimestamp() });
    return t;
  }
  // Anyone on the open batch page can ask for a note when a change for their group goes out. No sign-in:
  // the phone keeps the id of its own entry, and only the notification job reads the list.
  async function subGroup(vapidKey, g, sid) {
    const { getMessaging, getToken, isSupported } = await import('firebase/messaging');
    if (!(await isSupported())) throw Object.assign(new Error('push'), { code: 'push/unsupported' });
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw Object.assign(new Error('push'), { code: 'push/denied' });
    const t = await getToken(getMessaging(app), { vapidKey, serviceWorkerRegistration: await navigator.serviceWorker.ready });
    const id = sid || newId('subs');
    await setDoc(R('subs', id), { t, g, at: serverTimestamp() });
    return id;
  }
  const unsubGroup = sid => deleteDoc(R('subs', sid));
  async function refreshPush(vapidKey, known) {
    // On each open, if the phone already allowed notifications, keep the saved address current.
    if (!pushReady() || Notification.permission !== 'granted' || !uid()) return null;
    const { getMessaging, getToken, isSupported } = await import('firebase/messaging');
    if (!(await isSupported())) return null;
    const t = await getToken(getMessaging(app), { vapidKey, serviceWorkerRegistration: await navigator.serviceWorker.ready });
    if (t && t !== known) await setDoc(R('push', uid()), { t, on: true, at: serverTimestamp() });
    return t;
  }
  const disablePush = () => deleteDoc(R('push', uid()));

  // ---------- rep actions ----------
  const stamp = () => ({ at: serverTimestamp() });
  function logEntry(e) { const id = newId('entries'); return { id, done: setDoc(R('entries', id), { ...e, by: uid(), ...stamp() }) }; }
  function reportLms(l) { const id = newId('lms'); return { id, done: setDoc(R('lms', id), { ...l, st: 'new', by: uid(), ...stamp() }) }; }
  const setAtt = (rid, d, v) => setDoc(R('att', rid + '_' + d), { r: rid, d, v });

  // Big files go to the batch's Google Drive through a small script; Firestore keeps only a note of where.
  const DRIVE = () => opts.driveUrl || (typeof window !== 'undefined' && window.TIB_CONFIG && window.TIB_CONFIG.driveUrl) || '';
  const toB64 = u8 => { if (typeof Buffer !== 'undefined') return Buffer.from(u8).toString('base64'); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const fromB64 = b => { if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(b, 'base64')); const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  // A plain POST with a text body, so the browser sends it straight (no preflight, which Apps Script can't answer). No upload progress for the same reason.
  const post = (url, body) => fetch(url, { method: 'POST', body }).then(r => r.json());
  async function driveUp(blob, name, onProgress) {
    const token = await auth.currentUser.getIdToken();
    const data = toB64(new Uint8Array(await blob.arrayBuffer()));
    const j = await post(DRIVE(), JSON.stringify({ token, name, type: blob.type || '', data }));
    if (!j || !j.ok || !j.id) throw new Error('drive: ' + ((j && j.err) || 'failed'));
    return j.id;
  }
  const driveOn = () => !!DRIVE();
  const maxBytes = () => driveOn() ? 25e6 : 10e6;
  async function uploadFile(blob, k, name, onProgress) {
    const fid = newId('files');
    const online = typeof navigator === 'undefined' || navigator.onLine !== false;
    if (driveOn() && online) {
      try {
        const did = await driveUp(blob, name, onProgress);
        onProgress && onProgress(1);
        // size 0: nothing of the file itself is kept in Firestore.
        return { id: fid, k, name, done: setDoc(R('files', fid), { k, name, type: blob.type || '', size: 0, bytes: blob.size, n: 0, drive: did, by: uid(), pub: false, at: serverTimestamp() }) };
      } catch (x) { if (blob.size > 10e6) throw x; console.warn(x); }
    }
    const buf = new Uint8Array(await blob.arrayBuffer());
    const n = Math.max(1, Math.ceil(buf.length / CH));
    // Not awaited one by one: Firestore keeps the pieces on the phone and sends them in order, now or when the net comes back.
    const ws = [setDoc(R('files', fid), { k, name, type: blob.type || '', size: buf.length, n, by: uid(), pub: false, at: serverTimestamp() })];
    for (let i = 0; i < n; i++) {
      ws.push(setDoc(R('files', fid, 'c', String(i).padStart(3, '0')), { b: Bytes.fromUint8Array(buf.subarray(i * CH, (i + 1) * CH)) }));
      onProgress && onProgress((i + 1) / n);
    }
    return { id: fid, k, name, done: Promise.all(ws) };
  }
  async function getFileBlob(fid) {
    const m = await getDoc(R('files', fid));
    if (!m.exists()) return null;
    const meta = m.data();
    const type = meta.type || (meta.k === 'pdf' ? 'application/pdf' : '');
    if (meta.drive) {
      const j = await fetch(DRIVE() + '?id=' + encodeURIComponent(meta.drive)).then(r => r.json());
      if (!j || !j.ok) throw new Error('drive: ' + ((j && j.err) || 'failed'));
      return new Blob([fromB64(j.data)], { type: type || j.type || '' });
    }
    const cs = await getDocs(query(C('files', fid, 'c'), orderBy(documentId())));
    const parts = cs.docs.map(d => d.data().b.toUint8Array());
    return new Blob(parts, { type });
  }

  // ---------- admin board ----------
  const decide = (sid, v) => setDoc(R('dec', sid), { ...v, by: uid(), ...stamp() });
  const undecide = sid => deleteDoc(R('dec', sid));
  const setLms = (lid, st) => updateDoc(R('lms', lid), { st });
  const editLms = (lid, patch) => updateDoc(R('lms', lid), patch);
  function sendMsg(m) { const id = newId('msgs'); return { id, done: setDoc(R('msgs', id), { ...m, seen: false, by: uid(), ...stamp() }) }; }
  const seenMsg = mid => updateDoc(R('msgs', mid), { seen: true });
  // Owner (or an admin given the right): tell every phone there's a new version.
  const announceUpd = n => setDoc(R('meta', 'upd'), { n: n || '', by: uid(), at: serverTimestamp() });
  const addSession = s => setDoc(R('sessions', newId('sessions', 'n_')), s);
  async function addSessions(list) { const b = writeBatch(db); list.forEach(s => b.set(R('sessions', newId('sessions', 'n_')), s)); await b.commit(); }
  const delSession = sid => deleteDoc(R('sessions', sid));
  // Owner (or an admin with the switch): remove what someone sent, for good.
  const delEntries = ids => { const b = writeBatch(db); ids.forEach(id => b.delete(R('entries', id))); return b.commit(); };
  const delLms = lid => deleteDoc(R('lms', lid));
  // A leader saves only their own pet. The rules allow just this one field, from the list in logic.js.
  const setPet = (rid, pet) => updateDoc(R('reps', rid), { pet });
  const flower = rid => updateDoc(R('reps', rid), { flowers: increment(1) });
  const unflower = async rid => { const r = await getDoc(R('reps', rid)); if ((r.data().flowers || 0) > 0) await updateDoc(R('reps', rid), { flowers: increment(-1) }); };
  const setCfg = patch => updateDoc(R('meta', 'cfg'), patch);
  // A thank-you flower for the batch's vase, from anyone on the open batch page. The rules let the count go up by one at a
  // time, at most once a second for everyone together and a few hundred times a day, so a retry or two may be needed.
  async function thank() {
    const day = d => d.toISOString().slice(0, 10);
    for (let i = 0; ; i++) {
      try {
        return await runTransaction(db, async tx => {
          const v = await tx.get(R('pub', 'vase'));
          if (!v.exists()) { tx.set(R('pub', 'vase'), { n: 1, dn: 1, at: serverTimestamp() }); return 1; }
          const d = v.data(), at = d.at && d.at.toDate ? d.at.toDate() : new Date(0), same = day(at) === day(new Date());
          tx.update(R('pub', 'vase'), { n: (d.n || 0) + 1, dn: same ? (d.dn || 0) + 1 : 1, at: serverTimestamp() });
          return (d.n || 0) + 1;
        });
      } catch (e) { if (i >= 3) throw e; await new Promise(ok => setTimeout(ok, 1100 + Math.random() * 900)); }
    }
  }

  // ---------- reps (needs the reps switch) ----------
  async function addRep({ name, g, f }) {
    const rid = newId('reps', 'r_');
    await setDoc(R('reps', rid), { name, g, f: f ? 1 : 0, off: 0, flowers: 0, uid: null, key: null });
    return rid;
  }
  const renameRep = (rid, name) => updateDoc(R('reps', rid), { name });
  const setSex = (rid, f) => updateDoc(R('reps', rid), { f: f ? 1 : 0 });
  async function issueRepCode(r) {
    const code = L.randDigits(4), key = 'r' + L.randKey(7);
    const nu = await createAccount(key, code);
    const b = writeBatch(db);
    b.update(R('reps', r.id), { uid: nu, key });
    b.set(R('members', nu), { role: 'rep', id: r.id });
    if (r.uid) b.delete(R('members', r.uid));
    b.update(R('pub', 'login'), { ['g.' + r.g]: key });
    b.set(R('rcodes', r.id), { code, key });
    await b.commit();
    return code;
  }
  async function removeRep(r) {
    const b = writeBatch(db);
    b.update(R('reps', r.id), { off: 1, uid: null, key: null });
    if (r.uid) b.delete(R('members', r.uid));
    if (r.key) b.update(R('pub', 'login'), { ['g.' + r.g]: deleteField() });
    b.delete(R('rcodes', r.id));
    await b.commit();
  }
  // Move a rep to a subgroup; whoever holds it swaps to the old one.
  async function moveRep(r, g, other) {
    const b = writeBatch(db), lg = {};
    b.update(R('reps', r.id), { g });
    lg['g.' + r.g] = other && other.key ? other.key : deleteField();
    if (other) b.update(R('reps', other.id), { g: r.g });
    lg['g.' + g] = r.key ? r.key : deleteField();
    b.update(R('pub', 'login'), lg);
    await b.commit();
  }

  // ---------- admins (owner only, names switch for renames) ----------
  async function addAdmin({ name, user }) {
    const aid = newId('admins', 'a_'), code = L.randDigits(6), key = user + '-' + L.randKey(4);
    const nu = await createAccount(key, code);
    const b = writeBatch(db);
    b.set(R('admins', aid), { name, user, uid: nu, owner: false, perms: { reps: false, app: false, names: false } });
    b.set(R('members', nu), { role: 'admin', id: aid });
    b.update(R('pub', 'login'), { ['a.' + user]: key });
    b.set(R('acodes', aid), { code, key });
    await b.commit();
    return code;
  }
  async function issueAdminCode(a) {
    const code = L.randDigits(6), key = a.user + '-' + L.randKey(4);
    const nu = await createAccount(key, code);
    const b = writeBatch(db);
    b.update(R('admins', a.id), { uid: nu });
    b.set(R('members', nu), { role: a.owner ? 'owner' : 'admin', id: a.id });
    if (a.uid && !a.owner) b.delete(R('members', a.uid));
    b.update(R('pub', 'login'), { ['a.' + a.user]: key });
    b.set(R('acodes', a.id), { code, key });
    await b.commit();
    return code;
  }
  async function removeAdmin(a) {
    const b = writeBatch(db);
    b.delete(R('admins', a.id));
    if (a.uid) b.delete(R('members', a.uid));
    b.update(R('pub', 'login'), { ['a.' + a.user]: deleteField() });
    b.delete(R('acodes', a.id));
    await b.commit();
  }
  // An admin who still has the older 'names' switch gets it split into its three parts first.
  const setPerm = (a, k, v) => {
    const pm = a.perms || {};
    const patch = pm.names ? { 'perms.names': deleteField(), 'perms.roles': true, 'perms.anames': true, 'perms.tan': true } : {};
    return updateDoc(R('admins', a.id), { ...patch, ['perms.' + k]: v });
  };
  const renameAdmin = (aid, name) => updateDoc(R('admins', aid), { name });

  // ---------- keep the open batch page in step ----------
  const marked = new Set();
  let lastTree = 0;
  async function reconcile(S, today, opts = {}) {
    const live = S.reps.filter(r => !r.off);
    const have = Object.fromEntries((Array.isArray(S.tree && S.tree.P) ? S.tree.P : S.pubItems).map(p => [p.id, p]));
    const want = {};
    S.sessions.forEach(s => {
      const es = S.entries.filter(e => e.s === s.id), dec = S.dec[s.id];
      if (L.status(s, es, dec, today, L.assigned(s, live).map(x => x.id)) === 'pub') want['s_' + s.id] = L.pubSession(s, es, dec);
    });
    S.lms.filter(l => l.st === 'pub').forEach(l => { want['l_' + l.id] = L.pubLms(l); });
    const since = L.addD(today, -L.WIN);
    for (const id of Object.keys(want)) if (want[id].d < since) delete want[id];
    const jobs = [];
    for (const [id, p] of Object.entries(want))
      if (!L.sameShown(p, have[id])) for (const f of L.pubFiles(p)) if (!marked.has(f.id)) { marked.add(f.id); jobs.push(updateDoc(R('files', f.id), { pub: true }).catch(() => marked.delete(f.id))); }
    const P = L.pageList(want);
    const leaves = live.slice().sort((a, b) => a.g.localeCompare(b.g, 'en', { numeric: true }))
      .map(r => ({ n: (r.name || '').trim().split(/\s+/)[0] || '', t: L.taOf(r.g), l: L.growth(r, S.entries, S.lms), f: Math.min(20, r.flowers || 0), ...(L.PETS[r.pet] ? { p: r.pet } : {}) }));
    const tr = S.tree || {};
    const ms = (S.cfg && S.cfg.ms) || L.DEFCFG.ms;
    const ml = L.moduleLists(P, tr, since, ms), N = L.nextList(S.sessions, today);
    const moved = L.canon(ml.R) !== L.canon(tr.R || null) || L.canon(ml.F) !== L.canon(tr.F || null) || L.canon(N) !== L.canon(tr.N || null);
    if (moved || L.canon(leaves) !== L.canon(tr.L || []) || !Array.isArray(tr.P) || L.canon(P.map(p => { const { at, ...r } = p; return r; })) !== L.canon(tr.P.map(p => { const { at, ...r } = p; return r; }))) {
      // At most one page write per phone every 2 minutes, so phones that see things a little differently can't keep rewriting it.
      const wait = lastTree + 120000 - Date.now();
      if (wait > 0 && !opts.force) { await Promise.allSettled(jobs); return { n: jobs.length, retry: wait + 500 }; }
      lastTree = Date.now();
      jobs.push(setDoc(R('pub', 'tree'), { L: leaves, P, R: ml.R, F: ml.F, N, at: serverTimestamp() }));
    }
    await Promise.allSettled(jobs);
    return { n: jobs.length };
  }

  return {
    auth, db, onAuth: cb => onAuthStateChanged(auth, cb), uid, onSync, syncState, bump, pushReady, enablePush, refreshPush, disablePush,
    watchPublic, watchMe, watchMember, subGroup, unsubGroup, signInKey, out, setupOwner,
    logEntry, reportLms, setAtt, uploadFile, getFileBlob, maxBytes,
    decide, undecide, setLms, editLms, sendMsg, seenMsg, announceUpd, addSession, addSessions, delSession, delEntries, delLms, flower, unflower, setPet, setCfg, thank,
    addRep, renameRep, setSex, issueRepCode, removeRep, moveRep,
    addAdmin, issueAdminCode, removeAdmin, setPerm, renameAdmin, reconcile,
  };
}
