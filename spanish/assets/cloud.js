/* Español A1 — optional cloud sync: sign in with Google (Firebase Auth), progress in Firestore.
   Nothing is loaded from Firebase unless the reader signs in. Data: users/{uid} → { s: JSON, at }. */
(function () {
  'use strict';

  // ---------- merge two saved states (pure; also used by tools/test-merge.js) ----------
  const tEx = (e) => (e && (e.t || e.at)) || 0;
  const pick = (x, y, tf) => (!x ? y : !y ? x : tf(y) > tf(x) ? y : x); // tie → x (local)
  function merge(a, b) {
    a = a || {}; b = b || {};
    const R = Math.max(a.resetAt || 0, b.resetAt || 0); // "reset all" wipes anything older
    const out = Object.assign({}, b, a);
    const bNewerPrefs = (b.prefsAt || 0) > (a.prefsAt || 0);
    out.prefs = (bNewerPrefs ? b.prefs : a.prefs) || b.prefs || {};
    out.prefsAt = Math.max(a.prefsAt || 0, b.prefsAt || 0) || undefined;
    if (R) out.resetAt = R;
    out.ex = {};
    for (const id of new Set([...Object.keys(a.ex || {}), ...Object.keys(b.ex || {})])) {
      const e = pick((a.ex || {})[id], (b.ex || {})[id], tEx);
      if (!R || tEx(e) >= R) out.ex[id] = e;
    }
    out.seen = {};
    for (const u of new Set([...Object.keys(a.seen || {}), ...Object.keys(b.seen || {})])) {
      const v = Math.max((a.seen || {})[u] || 0, (b.seen || {})[u] || 0);
      if (!R || v >= R) out.seen[u] = v;
    }
    const last = pick(a.last, b.last, (l) => l.ts || 0);
    if (last && (!R || (last.ts || 0) >= R)) out.last = last; else delete out.last;
    const an = a.nouns || {}, bn = b.nouns || {};
    out.nouns = {};
    for (const mode of new Set([...Object.keys(an), ...Object.keys(bn)])) {
      if (mode === 'prefs') { out.nouns.prefs = an.prefs || bn.prefs; continue; }
      const am = an[mode] || {}, bm = bn[mode] || {}, om = {};
      for (const id of new Set([...Object.keys(am), ...Object.keys(bm)])) {
        const e = pick(am[id], bm[id], (x) => x[3] || 0);
        if (!R || (e[3] || 0) >= R) om[id] = e;
      }
      out.nouns[mode] = om;
    }
    out.cloud = a.cloud;
    return out;
  }
  if (typeof module !== 'undefined') { module.exports = { merge }; return; }

  // ---------- browser ----------
  const API = window.ESA1;
  if (!API) return;
  const d = document;
  const CFG = {
    apiKey: 'AIzaSyA6CKsECief6NXVKiwgNIsdqxFxvHOEVDQ',
    authDomain: 'espanol-con-adi.firebaseapp.com',
    projectId: 'espanol-con-adi',
    storageBucket: 'espanol-con-adi.firebasestorage.app',
    messagingSenderId: '736793296443',
    appId: '1:736793296443:web:01a9c979b0901e0a5c261e',
  };
  const SDK = 'https://www.gstatic.com/firebasejs/11.10.0/';
  let fb = null, user = null, status = 'idle', lastSync = 0, errMsg = '', pushT = null, applying = false, firstDone = false;
  const esc = (s) => String(s).replace(/[<&"]/g, (c) => ({ '<': '&lt;', '&': '&amp;', '"': '&quot;' }[c]));

  async function loadFb() {
    if (fb) return fb;
    const [appM, A, F] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')]);
    const app = appM.initializeApp(CFG);
    fb = { A, F, auth: A.getAuth(app), db: F.getFirestore(app) };
    return fb;
  }

  const relevantNow = (s) => {
    const ids = [...d.querySelectorAll('section.ex')].map((x) => x.dataset.ex);
    return JSON.stringify([s.prefs, ids.map((i) => (s.ex || {})[i] || null),
      d.getElementById('progress-root') || d.getElementById('trainer') ? [s.ex, s.seen, s.nouns] : 0]);
  };

  async function sync() {
    if (!user || !fb) return;
    const { F, db } = fb;
    setStatus('syncing');
    try {
      const ref = F.doc(db, 'users', user.uid);
      let merged = null;
      await F.runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        const remoteS = snap.exists() ? snap.data().s : null;
        merged = merge(API.state(), remoteS ? JSON.parse(remoteS) : {});
        const out = Object.assign({}, merged); delete out.cloud;
        const outS = JSON.stringify(out);
        if (outS !== remoteS) tx.set(ref, { s: outS, at: F.serverTimestamp() });
      });
      // Bring other devices' progress into this one. Only on the first sync of a page: later in
      // the page the drills hold live references to their saved answers.
      if (!firstDone) {
        firstDone = true;
        const before = relevantNow(API.state());
        if (JSON.stringify(merged) !== JSON.stringify(API.state())) {
          applying = true; API.replace(merged); applying = false;
          const again = Number(sessionStorage.getItem('esA1-cloud-reload') || 0);
          if (relevantNow(merged) !== before && Date.now() - again > 15000) {
            sessionStorage.setItem('esA1-cloud-reload', Date.now());
            location.reload();
            return;
          }
        }
      }
      lastSync = Date.now(); errMsg = '';
      setStatus('ok');
    } catch (e) {
      errMsg = (e && (e.code || e.message)) || 'error';
      setStatus(navigator.onLine === false ? 'offline' : 'error');
    }
  }
  const schedule = (ms) => { clearTimeout(pushT); pushT = setTimeout(sync, ms); };
  API.onSave(() => { if (!applying && user) schedule(3000); });
  d.addEventListener('visibilitychange', () => { if (d.visibilityState === 'hidden' && pushT && user) { clearTimeout(pushT); pushT = null; sync(); } });
  addEventListener('online', () => { if (user) sync(); });

  async function start() {
    await loadFb();
    fb.A.onAuthStateChanged(fb.auth, (u) => {
      user = u;
      const st = API.state();
      if (u) {
        st.cloud = { uid: u.uid, email: u.email || '', name: u.displayName || '' };
        applying = true; API.save(true); applying = false;
        sync();
      } else if (st.cloud) {
        delete st.cloud; applying = true; API.save(true); applying = false;
        setStatus('idle');
      } else setStatus('idle');
    });
  }

  async function signIn() {
    setStatus('signing');
    try {
      await loadFb();
      const { A, auth } = fb;
      const provider = new A.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      try { await A.signInWithPopup(auth, provider); }
      catch (e) {
        if (/popup-blocked|operation-not-supported/.test(e.code || '')) { await A.signInWithRedirect(auth, provider); return; }
        throw e;
      }
      API.toast('Sesión iniciada · Signed in — tu progreso se sincroniza · your progress now syncs.');
    } catch (e) {
      errMsg = (e && (e.code || e.message)) || 'error';
      setStatus(/popup-closed|cancelled-popup/.test(errMsg) ? 'idle' : 'error');
    }
  }
  async function signOut() {
    if (!fb) return;
    if (pushT) { clearTimeout(pushT); pushT = null; await sync(); }
    await fb.A.signOut(fb.auth);
    API.toast('Sesión cerrada · Signed out. Your progress stays on this device.');
  }

  // ---------- account box on the preferences page ----------
  const box = d.getElementById('cloud-root');
  function setStatus(s) { status = s; render(); }
  function render() {
    if (!box) return;
    const st = API.state();
    const time = lastSync ? new Date(lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
    const line = {
      syncing: '⟳ Sincronizando… · Syncing…',
      ok: `✓ Sincronizado · Synced ${time}`,
      offline: '⚠ Sin conexión · Offline — will sync when you are back online.',
      error: `⚠ Error de sincronización · Sync problem (${esc(errMsg)}). Your progress is still saved on this device.`,
      signing: '⟳ Abriendo Google… · Opening Google…',
      idle: '',
    }[status];
    if (user || (st.cloud && status !== 'idle')) {
      const who = user ? (user.displayName ? esc(user.displayName) + ' · ' : '') + esc(user.email || '') : esc((st.cloud || {}).email || '');
      box.innerHTML = `<div class="pref-list"><div class="pref"><div class="pref-txt"><b>Conectado</b> · Signed in<small>${who}</small><small class="cloud-st">${line}</small></div>
        <div class="seg"><button class="js-cloud-sync">⟳ Sincronizar<small>Sync now</small></button><button class="js-cloud-out">Salir<small>Sign out</small></button></div></div></div>`;
      box.querySelector('.js-cloud-sync').onclick = sync;
      box.querySelector('.js-cloud-out').onclick = signOut;
    } else {
      box.innerHTML = `<div class="pref-list"><div class="pref"><div class="pref-txt"><b>Sincronizar con Google</b> · Sync with Google<small>Sign in to keep your answers, scores, reading position, gender-trainer progress and settings in the cloud, and use them on all your devices. Optional — without it everything stays in this browser.</small>${line ? `<small class="cloud-st">${line}</small>` : ''}</div>
        <div class="seg"><button class="js-cloud-in">Iniciar sesión<small>Sign in with Google</small></button></div></div></div>`;
      box.querySelector('.js-cloud-in').onclick = signIn;
    }
  }

  if (API.state().cloud) start().catch(() => setStatus('error'));
  else if (box) { render(); loadFb().then(start).catch(() => {}); } // finishes a redirect sign-in, if any
})();
