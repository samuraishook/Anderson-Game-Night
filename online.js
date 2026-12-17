/* Online play for the GitHub Pages / installed app version of Anderson's Game Night.

   Inside Claude, the games use Claude's built-in online services (window.claude).
   Outside Claude those don't exist, so this file provides the same thing on top of
   Firebase (free Google service):
     use("db")   -> Firestore: game saves, lobbies, scoreboard, chat settings, names
     use("user") -> anonymous sign-in per device + the first name saved on the device
     use("room") -> Realtime Database: instant moves and live presence for fast games

   Everything for one family is stored under a family code ("f/<code>/..."), which each
   device enters once. People without the code can't see or join your games.

   Setup steps are in README.md. Until firebase-config.js is filled in, this file does
   nothing and the games stay in "play on this phone" / "vs computer" mode. */
(function () {
  "use strict";
  if (window.claude) return; // running inside Claude: use Claude's own services
  if (/(^|\.)claude(usercontent)?\.(ai|com)$/.test(location.hostname)) return;
  var CFG = window.GN_FIREBASE;
  if (!CFG || !CFG.apiKey || !CFG.projectId) return;

  var FAM_KEY = "gn_family";
  function cleanFam(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40); }
  function getFam() { try { return cleanFam(localStorage.getItem(FAM_KEY)); } catch (e) { return ""; } }

  // ---- family code screen
  function famUi(onSaved) {
    var was = document.getElementById("gnFamOv"); if (was) was.parentNode.removeChild(was);
    var ov = document.createElement("div");
    ov.id = "gnFamOv";
    ov.style.cssText = "position:fixed;inset:0;z-index:10002;display:flex;align-items:center;justify-content:center;background:rgba(10,10,25,.78);padding:16px";
    ov.innerHTML =
      '<form autocomplete="off" style="background:#fffaf0;color:#1b1d26;border-radius:20px;padding:20px;width:min(92vw,400px);text-align:center;font-family:Nunito,system-ui,sans-serif;box-shadow:0 10px 0 rgba(0,0,0,.3)">' +
      '<h2 style="margin:0;font:800 28px/1.1 \'Baloo 2\',Nunito,sans-serif">Family code</h2>' +
      '<p style="margin:8px 0 12px;font-weight:700;color:#6b6f7c">Enter your family\'s code to play online together. Everyone you play with uses the same code, spelled exactly the same.</p>' +
      (getFam() ? '<p style="margin:0 0 10px;font-weight:800">This phone is using: <span class="gnFamCur"></span></p>' : "") +
      '<input name="c" maxlength="40" placeholder="family code" autocapitalize="none" spellcheck="false" style="width:100%;min-height:48px;border:2px solid #d9d2c2;border-radius:12px;padding:0 12px;font:700 18px Nunito,sans-serif">' +
      '<p class="gnFamErr" style="display:none;margin:8px 0 0;color:#b3261e;font-weight:800">Use at least 6 letters or numbers.</p>' +
      '<button type="submit" style="display:block;width:100%;margin-top:10px;min-height:50px;border:0;border-radius:14px;background:#2a9d55;color:#fff;font:800 18px Nunito,sans-serif;cursor:pointer">Play online</button>' +
      '<button type="button" class="gnFamNo" style="display:block;width:100%;margin-top:8px;min-height:46px;border:0;border-radius:14px;background:#8a8f9c;color:#fff;font:800 16px Nunito,sans-serif;cursor:pointer">Not now</button>' +
      "</form>";
    document.body.appendChild(ov);
    var form = ov.querySelector("form"), input = form.querySelector("input"), curEl = form.querySelector(".gnFamCur");
    if (curEl) { curEl.textContent = getFam(); input.value = getFam(); }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var c = cleanFam(input.value);
      if (c.length < 6) { form.querySelector(".gnFamErr").style.display = "block"; return; }
      if (c === getFam()) { ov.style.display = "none"; return; }
      try { localStorage.setItem(FAM_KEY, c); } catch (er) {}
      ov.style.display = "none";
      onSaved(c);
    });
    form.querySelector(".gnFamNo").addEventListener("click", function () {
      ov.style.display = "none";
      try { sessionStorage.setItem("gn_family_later", "1"); } catch (er) {}
    });
    setTimeout(function () { input.focus(); }, 50);
  }
  window.gnFamilyCode = function () { famUi(function () { location.reload(); }); };
  window.gnFamily = getFam; // the games show this so people can compare codes

  var fam = getFam();
  if (!fam) {
    var later = false; try { later = sessionStorage.getItem("gn_family_later") === "1"; } catch (e) {}
    var showWhenReady = function () { if (!later && window.parent === window) famUi(function () { location.reload(); }); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", showWhenReady); else showWhenReady();
    return;
  }

  // ---- load the Firebase SDK (bundled in vendor/, so it is cached for offline too)
  var base = (document.currentScript && document.currentScript.src) ? document.currentScript.src.replace(/[^/]*$/, "") : "";
  function load(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement("script"); s.src = base + src; s.onload = res; s.onerror = rej; document.head.appendChild(s);
    });
  }
  var useRoom = !!CFG.databaseURL;
  var sdk = load("vendor/firebase/firebase-app-compat.js").then(function () {
    return Promise.all([
      load("vendor/firebase/firebase-auth-compat.js"),
      load("vendor/firebase/firebase-firestore-compat.js"),
      useRoom ? load("vendor/firebase/firebase-database-compat.js") : null
    ]);
  });

  var ready = sdk.then(function () {
    var fb = window.firebase;
    var app = fb.initializeApp({
      apiKey: CFG.apiKey, authDomain: CFG.authDomain, projectId: CFG.projectId,
      databaseURL: CFG.databaseURL, appId: CFG.appId
    });
    var fs = app.firestore();
    fs.settings({ ignoreUndefinedProperties: true, merge: true });
    var auth = app.auth();
    var rtdb = useRoom ? app.database() : null;
    if (CFG.emulator) { // local testing only
      auth.useEmulator("http://" + CFG.emulator + ":9099", { disableWarnings: true });
      fs.useEmulator(CFG.emulator, 8080);
      if (rtdb) rtdb.useEmulator(CFG.emulator, 9000);
    }
    return new Promise(function (res, rej) {
      var off = auth.onAuthStateChanged(function (u) {
        if (u) { off(); res({ fb: fb, fs: fs, rtdb: rtdb, uid: u.uid }); }
      });
      auth.signInAnonymously().catch(rej);
    });
  });
  ready.catch(function (e) { try { console.warn("Online play unavailable:", e && e.message); } catch (er) {} });

  var PRE = "f/" + fam + "/";

  // A mistyped code quietly puts a phone in a group of its own, so say who else is on this code.
  window.gnFamilyPeople = function () {
    return ready.then(function (c) { return c.fs.collection(PRE + "names").get().then(function (qs) {
      var out = []; qs.docs.forEach(function (d) { var n = (d.data() || {}).n; if (d.id !== c.uid && n) out.push(String(n).slice(0, 20)); }); return out;
    }); });
  };

  // ---- db: Firestore, with every path kept inside this family's space
  /* Free-plan guard: a few fast games (Longshot) save and re-read many times a second as a
     backup to the live rooms. Firebase's free plan counts every read and write, so:
     - saves to the same document are combined to at most one per SET_GAP ms (latest wins),
     - the same list query is re-read at most once per GET_GAP ms (callers share the answer).
     Turn-based games save far less often than this, so they are not slowed down. */
  var SET_GAP = 700, GET_GAP = 1000;
  var lastSet = {}, queued = {};
  function guardedSet(ref, data, opts) {
    var k = ref.path, now = Date.now(), q = queued[k];
    if (q) { q.data = data; q.opts = opts; return q.p; }
    var wait = (lastSet[k] || 0) + SET_GAP - now;
    if (wait <= 0) { lastSet[k] = now; return opts ? ref.set(data, opts) : ref.set(data); }
    q = queued[k] = { data: data, opts: opts };
    q.p = new Promise(function (res, rej) {
      setTimeout(function () {
        delete queued[k]; lastSet[k] = Date.now();
        (q.opts ? ref.set(q.data, q.opts) : ref.set(q.data)).then(res, rej);
      }, wait);
    });
    return q.p;
  }
  /* Claude's database allows lists inside lists (game boards, positions); Firestore doesn't.
     Inner lists are saved as {_gnA: [...]} and turned back into lists when read. */
  function enc(v, inArr) {
    if (Array.isArray(v)) { var a = v.map(function (x) { return enc(x, true); }); return inArr ? { _gnA: a } : a; }
    if (v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype) {
      var o = {}; Object.keys(v).forEach(function (k) { o[k] = enc(v[k], false); }); return o;
    }
    return v;
  }
  function dec(v) {
    if (Array.isArray(v)) return v.map(dec);
    if (v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype) {
      var ks = Object.keys(v);
      if (ks.length === 1 && ks[0] === "_gnA" && Array.isArray(v._gnA)) return v._gnA.map(dec);
      var o = {}; ks.forEach(function (k) { o[k] = dec(v[k]); }); return o;
    }
    return v;
  }
  function wrapSnap(s) {
    if (!s) return s;
    var w = Object.create(s);
    w.data = function () { var d = s.data.apply(s, arguments); return d === undefined ? d : dec(d); };
    return w;
  }
  function wrapQSnap(qs) {
    if (!qs) return qs;
    var w = Object.create(qs), docs = qs.docs.map(wrapSnap);
    Object.defineProperty(w, "docs", { value: docs });
    w.forEach = function (fn, th) { docs.forEach(fn, th); };
    return w;
  }
  function wrapListener(args, wrap) {
    args = Array.prototype.slice.call(args);
    var i = typeof args[0] === "function" ? 0 : 1; // onSnapshot(cb, err) or onSnapshot(options, cb, err)
    var cb = args[i];
    if (typeof cb === "function") args[i] = function (s) { return cb(wrap(s)); };
    else if (cb && typeof cb.next === "function") { var nx = cb.next; args[i] = Object.assign({}, cb, { next: function (s) { return nx.call(cb, wrap(s)); } }); }
    return args;
  }
  function wrapDoc(ref) {
    var w = Object.create(ref);
    w.set = function (data, opts) { return guardedSet(ref, enc(data, false), opts); };
    w.update = function (data) { return ref.update(enc(data, false)); };
    w.get = function (o) { return ref.get(o).then(wrapSnap); };
    w.onSnapshot = function () { return ref.onSnapshot.apply(ref, wrapListener(arguments, wrapSnap)); };
    return w;
  }
  var lastGet = {};
  function wrapQuery(q, key) {
    var w = Object.create(q);
    w.where = function (a, op, b) { return wrapQuery(q.where(a, op, b), key + "|w:" + a + op + JSON.stringify(b)); };
    w.orderBy = function (a, d) { return wrapQuery(q.orderBy(a, d), key + "|o:" + a + ":" + (d || "")); };
    w.limit = function (n) { return wrapQuery(q.limit(n), key + "|l:" + n); };
    w.get = function () {
      var hit = lastGet[key];
      if (hit && Date.now() - hit.t < GET_GAP) return hit.p;
      var p = q.get().then(wrapQSnap);
      lastGet[key] = { t: Date.now(), p: p };
      p.catch(function () { if (lastGet[key] && lastGet[key].p === p) delete lastGet[key]; });
      return p;
    };
    if (q.doc) w.doc = function (id) { return wrapDoc(id === undefined ? q.doc() : q.doc(id)); };
    w.onSnapshot = function () { return q.onSnapshot.apply(q, wrapListener(arguments, wrapQSnap)); };
    if (q.add) w.add = function (data) { return q.add(enc(data, false)).then(wrapDoc); };
    return w;
  }
  function makeDb(c) {
    return {
      doc: function (p) { return wrapDoc(c.fs.doc(PRE + String(p).replace(/^\/+/, ""))); },
      collection: function (p) { var path = PRE + String(p).replace(/^\/+/, ""); return wrapQuery(c.fs.collection(path), path); }
    };
  }

  // ---- user: one anonymous id per device, name from this device or the shared names list
  function myName() { try { return localStorage.getItem("gn_name") || ""; } catch (e) { return ""; } }
  function makeUser(c) {
    return {
      me: function () { return Promise.resolve({ id: c.uid, name: myName() }); },
      profiles: function (ids) {
        ids = (ids || []).filter(function (x) { return typeof x === "string" && x && x.indexOf("/") < 0; });
        return Promise.all(ids.map(function (id) {
          return c.fs.doc(PRE + "names/" + id).get().then(function (s) { return [id, s.exists ? s.data().n : ""]; }, function () { return [id, ""]; });
        })).then(function (rows) {
          var out = {}; rows.forEach(function (r) { if (r[1]) out[r[0]] = { name: r[1] }; }); return out;
        });
      }
    };
  }

  // ---- room: Realtime Database for instant messages ("emit"/"on") and live presence
  var TAB = Math.random().toString(36).slice(2, 10);
  function safeKey(s) { return String(s || "lobby").replace(/[.#$\[\]\/]/g, "_").slice(0, 80) || "lobby"; }
  function makeRoom(c, name) {
    var ref = c.rtdb.ref(PRE + "rooms/" + safeKey(name));
    var peer = c.uid.slice(0, 12) + "_" + TAB;
    var handlers = {}, evRef = null, peersRef = null, peerList = [], peerCbs = [], mine = {}, pushT = 0, pending = null, alive = true;
    var meRef = ref.child("p/" + peer);
    function listenEvents() {
      if (evRef) return;
      var startKey = ref.child("ev").push().key; // only messages sent after joining
      evRef = ref.child("ev").orderByKey().startAfter(startKey);
      evRef.on("child_added", function (s) {
        var m = s.val(); if (!m || m.fr === peer) return;
        var d; try { d = JSON.parse(m.d); } catch (e) { return; }
        (handlers[m.tp] || []).slice().forEach(function (fn) { try { fn(d); } catch (e) {} });
      });
    }
    function listenPeers() {
      if (peersRef) return;
      peersRef = ref.child("p");
      peersRef.on("value", function (s) {
        var v = s.val() || {}, out = [];
        Object.keys(v).forEach(function (k) {
          var pr = {}; try { pr = JSON.parse(v[k].pr || "{}"); } catch (e) {}
          out.push({ peer: k, isMe: k === peer, sameTab: k === peer, kind: "viewer", presence: pr });
        });
        peerList = out;
        peerCbs.slice().forEach(function (fn) { try { fn(out); } catch (e) {} });
      });
    }
    function writePresence() {
      pending = null; pushT = Date.now();
      return meRef.set({ pr: JSON.stringify(mine), ts: c.fb.database.ServerValue.TIMESTAMP });
    }
    meRef.onDisconnect().remove();
    var room = {
      on: function (topic, fn) { listenEvents(); (handlers[topic] = handlers[topic] || []).push(fn); return function () { handlers[topic] = (handlers[topic] || []).filter(function (f) { return f !== fn; }); }; },
      off: function (topic, fn) { handlers[topic] = (handlers[topic] || []).filter(function (f) { return f !== fn; }); },
      emit: function (topic, data) {
        if (!alive) return;
        var r = ref.child("ev").push({ tp: String(topic), fr: peer, d: JSON.stringify(data === undefined ? null : data) });
        setTimeout(function () { r.remove().catch(function () {}); }, 20000);
      },
      presence: function (patch) {
        listenPeers();
        mine = Object.assign({}, mine, patch || {});
        if (Date.now() - pushT >= 30) return writePresence();
        if (!pending) pending = new Promise(function (res) { setTimeout(function () { writePresence().then(res, res); }, 30); });
        return pending;
      },
      peers: function () { listenPeers(); return peerList.length ? peerList : [{ peer: peer, isMe: true, sameTab: true, kind: "viewer", presence: mine }]; },
      peerList: function () { listenPeers(); return Promise.resolve(room.peers()); },
      onPeers: function (fn) { listenPeers(); peerCbs.push(fn); return function () { peerCbs = peerCbs.filter(function (f) { return f !== fn; }); }; },
      leave: function () {
        alive = false;
        try { if (evRef) evRef.off(); if (peersRef) peersRef.off(); } catch (e) {}
        evRef = peersRef = null; handlers = {}; peerCbs = [];
        return meRef.remove().catch(function () {});
      }
    };
    return room;
  }
  function makeRoomNs(c) {
    var ns = makeRoom(c, "lobby"); // the whole family's shared room (chat, "who's online")
    ns.join = function (name) { return Promise.resolve(makeRoom(c, name)); };
    return ns;
  }

  var cache = {};
  window.claude = {
    offPlatform: true,
    use: function (kind) {
      if (cache[kind]) return cache[kind];
      cache[kind] = ready.then(function (c) {
        if (kind === "db") return makeDb(c);
        if (kind === "user") return makeUser(c);
        if (kind === "room") return c.rtdb ? makeRoomNs(c) : null;
        return null;
      }, function () { return null; });
      return cache[kind];
    }
  };
})();
