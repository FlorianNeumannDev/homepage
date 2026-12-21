/* Backend-Abgleich (Supabase) für die verschlüsselte App.
   Wird von tools/build-vault.mjs verschlüsselt in die Seite eingebettet.
   Greift auf die globalen Variablen der App zu: items, save, render, $ */
(() => {
  const CFG = window.__SB;
  if (!CFG || !CFG.url) return;
  const SS = "vault-sb-session";
  const ST = "entruempeln-sync-v1";
  const store = () => (localStorage.getItem(SS) ? localStorage : sessionStorage);
  let sess = null;
  try { sess = JSON.parse(store().getItem(SS) || "null"); } catch (_) {}

  // --- Status-Anzeige --------------------------------------------------------
  let pill = document.getElementById("syncStatus");
  if (!pill) {
    pill = document.createElement("div");
    pill.setAttribute("role", "status");
    pill.style.cssText = "position:fixed;left:12px;bottom:12px;z-index:9999;font:13px system-ui,sans-serif;padding:6px 12px;border-radius:999px;border:1px solid currentColor;background:rgba(127,127,127,.15);opacity:.85";
    document.body.appendChild(pill);
  }
  const status = (t) => { pill.textContent = "Sync: " + t; pill.dataset.state = /aktuell/.test(t) ? "ok" : /läuft/.test(t) ? "busy" : "warn"; };

  // --- Zustand ---------------------------------------------------------------
  const hash = (s) => { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36); };
  let state = { last: "1970-01-01T00:00:00Z", known: {} };
  try { const s = JSON.parse(localStorage.getItem(ST) || "null"); if (s && s.known) state = s; } catch (_) {}
  const saveState = () => { try { localStorage.setItem(ST, JSON.stringify(state)); } catch (_) {} };

  // --- Auth / API ------------------------------------------------------------
  async function ensureToken() {
    if (!sess) throw new Error("nosession");
    if (Date.now() / 1000 < (sess.expires_at || 0) - 60) return;
    const r = await fetch(CFG.url + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST", headers: { apikey: CFG.key, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: sess.refresh_token }) });
    if (!r.ok) {
      if (r.status >= 400 && r.status < 500) { sess = null; localStorage.removeItem(SS); sessionStorage.removeItem(SS); }
      throw new Error(sess ? "net" : "nosession");
    }
    const st = store();
    sess = await r.json();
    if (!sess.expires_at) sess.expires_at = Math.floor(Date.now() / 1000) + (sess.expires_in || 3600);
    st.setItem(SS, JSON.stringify(sess));
  }
  async function api(path, opt = {}, retry = true) {
    await ensureToken();
    const r = await fetch(CFG.url + path, { ...opt, headers: { apikey: CFG.key, Authorization: "Bearer " + sess.access_token, "Content-Type": "application/json", ...(opt.headers || {}) } });
    if (r.status === 401 && retry) { sess.expires_at = 0; return api(path, opt, false); }
    if (!r.ok) throw new Error("http " + r.status);
    const t = await r.text();
    return t ? JSON.parse(t) : null;
  }

  // --- Hochladen -------------------------------------------------------------
  async function push() {
    const now = Date.now();
    const cur = new Set();
    const rows = [];
    let bumped = false;
    for (const it of items) {
      cur.add(it.id);
      const k = state.known[it.id];
      let h = hash(JSON.stringify(it));
      if (k && k.h === h) continue;
      if (k && (it.updated || 0) <= (k.u || 0)) { it.updated = now; bumped = true; h = hash(JSON.stringify(it)); }
      rows.push({ row: { id: it.id, data: it, updated: it.updated || it.created || now, deleted: false }, h });
    }
    for (const id of Object.keys(state.known)) if (!cur.has(id)) rows.push({ row: { id, data: {}, updated: now, deleted: true }, h: null });
    if (bumped) origSave();
    if (!rows.length) return;
    const batches = []; let cur2 = [], sz = 0;
    for (const r of rows) { const l = JSON.stringify(r.row).length; if (cur2.length && (sz + l > 900000 || cur2.length >= 50)) { batches.push(cur2); cur2 = []; sz = 0; } cur2.push(r); sz += l; }
    if (cur2.length) batches.push(cur2);
    for (const batch of batches) {
      await api("/rest/v1/items?on_conflict=id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(batch.map((b) => b.row)) });
      for (const b of batch) { if (b.row.deleted) delete state.known[b.row.id]; else state.known[b.row.id] = { h: b.h, u: b.row.data.updated || 0 }; }
      saveState();
    }
  }

  // --- Herunterladen ---------------------------------------------------------
  async function pull() {
    const dlg = document.getElementById("dlg");
    if (dlg && dlg.open) return; // nicht mitten im Bearbeiten umbauen
    const rows = await api(`/rest/v1/items?select=id,data,updated,deleted,server_ts&server_ts=gt.${encodeURIComponent(state.last)}&order=server_ts.asc&limit=5000`);
    if (!rows || !rows.length) return;
    const map = new Map(items.map((i) => [i.id, i]));
    let changed = false;
    for (const r of rows) {
      const loc = map.get(r.id);
      const lu = loc ? (loc.updated || loc.created || 0) : 0;
      if (r.deleted) {
        if (loc && lu <= r.updated) { map.delete(r.id); changed = true; }
        delete state.known[r.id];
      } else if (!loc || lu < r.updated) {
        const s = JSON.stringify(r.data);
        if (!loc || JSON.stringify(loc) !== s) { map.set(r.id, r.data); changed = true; }
        state.known[r.id] = { h: hash(s), u: r.data.updated || 0 };
      }
      state.last = r.server_ts;
    }
    saveState();
    if (changed) { items = [...map.values()]; origSave(); render(); }
  }

  // --- Abgleich mit dem Server: fehlende Einträge erneut hochladen ----------
  // Falls Zeilen am Server fehlen (z. B. versehentlich gelöscht), lädt das Gerät
  // seine lokale Kopie wieder hoch.
  let lastRecon = 0;
  async function reconcile() {
    if (Date.now() - lastRecon < 5 * 60 * 1000) return;
    const rows = await api("/rest/v1/items?select=id,updated,deleted&limit=10000");
    lastRecon = Date.now();
    const srv = new Map((rows || []).map((r) => [r.id, r]));
    let n = 0;
    for (const it of items) {
      const r = srv.get(it.id);
      const lu = it.updated || it.created || 0;
      if (!r || (!r.deleted && r.updated < lu)) { if (state.known[it.id]) { delete state.known[it.id]; n++; } }
    }
    for (const id of Object.keys(state.known)) if (!srv.has(id) && !items.some((i) => i.id === id)) delete state.known[id];
    if (n) { saveState(); window.__restored = (window.__restored || 0) + n; }
  }

  // --- Ablauf ----------------------------------------------------------------
  let running = false, again = false, timer = null;
  async function sync() {
    if (running) { again = true; return; }
    running = true;
    try {
      status("läuft …");
      await reconcile();
      await push();
      await pull();
      await push(); // falls beim Abgleich etwas angepasst wurde
      if (window.__restored) { const n = window.__restored; window.__restored = 0; try { toast(n + (n === 1 ? " Eintrag" : " Einträge") + " wieder zum Server hochgeladen"); } catch (_) {} window.dispatchEvent(new Event("sb-restored")); }
      const t = new Date();
      status("aktuell (" + t.toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" }) + ")");
    } catch (e) {
      if (e.message === "nosession") status("nicht angemeldet – bitte abmelden und neu anmelden");
      else status(navigator.onLine ? "Fehler, neuer Versuch gleich" : "offline – wird später nachgeholt");
    } finally {
      running = false;
      if (again) { again = false; setTimeout(sync, 300); }
    }
  }
  // Für Foto-/Video-Uploads der App
  window.__sb = { url: CFG.url, key: CFG.key, hasSession: () => !!sess, token: async () => { await ensureToken(); return sess.access_token; } };
  const origSave = save;
  save = function () { origSave(); clearTimeout(timer); timer = setTimeout(sync, 800); };

  if (!sess) { status("nicht angemeldet – bitte abmelden und neu anmelden"); return; }
  sync();
  window.dispatchEvent(new Event("sb-ready"));
  setInterval(() => { if (document.visibilityState === "visible") sync(); }, 15000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") sync(); });
  window.addEventListener("online", sync);
})();
