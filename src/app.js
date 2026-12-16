// طب: screens. State comes from Firestore listeners in data.js.
import { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, connectAuthEmulator } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator, memoryLocalCache } from 'firebase/firestore';
import * as L from './logic.js';
import { makeApi } from './data.js';
import { render as renderUI, setup as setupUI } from './ui.js';

const cfg = window.TIB_CONFIG;
const app = document.getElementById('app');
if (!cfg || !cfg.apiKey) {
  app.innerHTML = '<h1>الموقع لسه بيتجهز</h1><p class="mute">مستنيين نربطه بقاعدة البيانات. ارجع بعد شوية.</p>';
} else {
  const fb = initializeApp(cfg);
  const emu = window.TIB_EMU;
  const auth = initializeAuth(fb, { persistence: emu ? undefined : [indexedDBLocalPersistence, browserLocalPersistence] });
  let db;
  try {
    db = initializeFirestore(fb, { ignoreUndefinedProperties: true, localCache: emu ? memoryLocalCache() : persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch (e) {
    db = initializeFirestore(fb, { ignoreUndefinedProperties: true, localCache: memoryLocalCache() });
  }
  if (emu) { connectAuthEmulator(auth, emu.auth, { disableWarnings: true }); connectFirestoreEmulator(db, emu.host, emu.port); }
  const api = makeApi(fb, auth, db, { authEmu: emu && emu.auth });
  setupUI(api);
  if ('serviceWorker' in navigator && !emu && location.protocol === 'https:') {
    // A new version takes over the worker; tell the page so it can offer a refresh.
    // Opened from the owner's "there's an update" notification: fetch the new version and switch to it straight away.
    const fresh = /[?&]fresh=/.test(location.search);
    if (fresh) history.replaceState(null, '', location.pathname + location.hash);
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had) return; if (fresh) location.reload(); else dispatchEvent(new Event('tib-update')); });
    navigator.serviceWorker.register('sw.js').then(reg => {
      const chk = () => reg.update().catch(() => {});
      if (fresh) chk();
      document.addEventListener('visibilitychange', () => { if (!document.hidden) chk(); });
      setInterval(chk, 20 * 60 * 1000);
    }).catch(() => {});
  }
}
