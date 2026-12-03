// Sync layer. Same API for Firebase (live game) and local mode (tabs in one browser).
// Row data lives at rows/<rowId>; game-wide host controls live at game.
(function () {
  const clone = o => JSON.parse(JSON.stringify(o ?? null));

  function setPath(obj, path, val) {
    const parts = path.split('/');
    let o = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      if (typeof o[parts[i]] !== 'object' || o[parts[i]] === null) o[parts[i]] = {};
      o = o[parts[i]];
    }
    if (val === null) delete o[parts[parts.length - 1]];
    else o[parts[parts.length - 1]] = val;
  }
  function getPath(obj, path) {
    return path.split('/').reduce((o, k) => (o == null ? undefined : o[k]), obj);
  }

  // ---------- Local mode ----------
  function localSync() {
    const KEY = 'aa-flight-db';
    const ch = 'BroadcastChannel' in window ? new BroadcastChannel('aa-flight') : null;
    const subs = new Set();
    let mem = {}, ok = true;
    const read = () => { if (!ok) return mem; try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { ok = false; return mem; } };
    const write = db => { mem = db; try { if (ok) localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { ok = false; } ch && ch.postMessage('x'); fire(); };
    const fire = () => { const db = read(); subs.forEach(s => s.cb(clone(getPath(db, s.path)))); };
    ch && (ch.onmessage = fire);
    window.addEventListener('storage', e => { if (e.key === KEY) fire(); });
    const uid = (() => { let u; try { u = sessionStorage.getItem('aa-uid'); } catch (e) {} if (!u) { u = 'p' + Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem('aa-uid', u); } catch (e) {} } return u; })();
    return {
      mode: 'local', uid,
      now: () => Date.now(),
      on(path, cb) { const s = { path, cb }; subs.add(s); setTimeout(() => cb(clone(getPath(read(), path))), 0); return () => subs.delete(s); },
      async update(base, patch) { const db = read(); for (const k in patch) setPath(db, base ? base + '/' + k : k, patch[k]); write(db); },
      async transact(path, fn) { const db = read(); const cur = clone(getPath(db, path)); const next = fn(cur); if (next === undefined) return false; setPath(db, path, next); write(db); return true; },
      async presence(path, val) { await this.update('', { [path]: val }); },
      reset() { try { localStorage.removeItem(KEY); } catch (e) {} ch && ch.postMessage('x'); fire(); }
    };
  }

  // ---------- Firebase mode ----------
  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('load ' + src)); document.head.appendChild(s); });
  }
  async function firebaseSync(cfg) {
    const V = '10.12.2', base = `https://www.gstatic.com/firebasejs/${V}/`;
    await loadScript(base + 'firebase-app-compat.js');
    await Promise.all([loadScript(base + 'firebase-auth-compat.js'), loadScript(base + 'firebase-database-compat.js')]);
    const app = firebase.initializeApp(cfg);
    const cred = await firebase.auth().signInAnonymously();
    const db = firebase.database();
    let offset = 0;
    db.ref('.info/serverTimeOffset').on('value', s => { offset = s.val() || 0; });
    return {
      mode: 'firebase', uid: cred.user.uid,
      now: () => Date.now() + offset,
      on(path, cb) { const r = db.ref(path); const h = r.on('value', s => cb(s.val())); return () => r.off('value', h); },
      update(base, patch) { return db.ref(base || '/').update(patch); },
      async transact(path, fn) { const res = await db.ref(path).transaction(cur => { const n = fn(cur); return n === undefined ? undefined : n; }); return res.committed; },
      async presence(path, val) { const r = db.ref(path); await r.set(val); r.onDisconnect().update({ online: false }); },
      reset() {}
    };
  }

  window.AA_SYNC = async function () {
    if (window.AA_FIREBASE) {
      try { return await firebaseSync(window.AA_FIREBASE); }
      catch (e) { console.error('Firebase failed, using local mode', e); }
    }
    return localSync();
  };
})();
