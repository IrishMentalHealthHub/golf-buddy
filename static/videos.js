// Golf Buddy — swing videos.
// Clips stay on this device (IndexedDB). They are never uploaded or synced, so they use no server space.
// Pure helpers (timing, sync at impact, line maths) are Node-testable.
(function (root) {
  const FPS = 30;                                   // frame step when the clip's real rate isn't known

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  // One frame forward or back, kept inside the clip.
  const stepTime = (t, dir, dur, fps = FPS) => clamp(Math.round((t + dir / fps) * 1000) / 1000, 0, Math.max(0, dur || 0));
  // Start times so two clips reach their impact marks together: both start `lead` seconds before impact
  // (or as close as the shorter run-up allows).
  function syncStarts(a, b, lead = 1.5) {
    if (a.impact == null || b.impact == null) return null;
    const l = Math.min(lead, a.impact, b.impact);
    return { a: Math.round((a.impact - l) * 1000) / 1000, b: Math.round((b.impact - l) * 1000) / 1000, lead: l };
  }
  // Lines are stored as fractions of the frame so they stay put at any screen size.
  const toFrac = (x, y, w, h) => ({ x: clamp(x / w, 0, 1), y: clamp(y / h, 0, 1) });
  const fromFrac = (p, w, h) => ({ x: p.x * w, y: p.y * h });
  function angleDeg(l) {
    const dx = l.b.x - l.a.x, dy = l.a.y - l.b.y;   // screen y runs down
    return Math.round(Math.atan2(dy, dx) * 180 / Math.PI);
  }
  const ANGLES = { face: "Face-on", dtl: "Down the line", other: "Other" };
  function label(c) { return [c.club || "", ANGLES[c.angle] || ""].filter(Boolean).join(", ") || "Swing"; }
  function grouped(list) {
    const g = {};
    for (const c of list.slice().sort((x, y) => y.created - x.created)) (g[c.club || "Other"] = g[c.club || "Other"] || []).push(c);
    return g;
  }

  // ---- browser storage ----
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open("golfbuddy-videos", 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        d.createObjectStore("clips", { keyPath: "id" });     // metadata (small, listed often)
        d.createObjectStore("blobs");                        // the video files, keyed by clip id
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => { dbp = null; rej(r.error); };
    });
    return dbp;
  }
  async function tx(stores, mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction(stores, mode);
      let out;
      Promise.resolve(fn(...stores.map(s => t.objectStore(s)))).then(v => { out = v; });
      t.oncomplete = () => res(out);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error || new Error("aborted"));
    });
  }
  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  async function list() { return tx(["clips"], "readonly", st => req(st.getAll())); }
  async function get(id) { return tx(["clips"], "readonly", st => req(st.get(id))); }
  async function blob(id) { return tx(["blobs"], "readonly", st => req(st.get(id))); }
  async function put(meta, file) {
    return tx(["clips", "blobs"], "readwrite", (c, b) => { c.put(meta); if (file) b.put(file, meta.id); return meta; });
  }
  async function update(id, patch) {
    const m = await get(id); if (!m) return null;
    const n = { ...m, ...patch };
    await tx(["clips"], "readwrite", st => { st.put(n); });
    return n;
  }
  async function remove(id) { return tx(["clips", "blobs"], "readwrite", (c, b) => { c.delete(id); b.delete(id); }); }

  // Small still from about a third of the way in, for the list.
  function thumbnail(file) {
    return new Promise(res => {
      const v = document.createElement("video");
      v.muted = true; v.playsInline = true; v.preload = "metadata";
      const url = URL.createObjectURL(file);
      const done = (t, dur) => { URL.revokeObjectURL(url); res({ thumb: t, duration: dur || 0 }); };
      v.onloadedmetadata = () => { v.currentTime = Math.min(1, (v.duration || 0) / 3); };
      v.onseeked = () => {
        try {
          const w = 160, h = Math.round(160 * (v.videoHeight || 9) / (v.videoWidth || 16));
          const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
          cv.getContext("2d").drawImage(v, 0, 0, w, h);
          done(cv.toDataURL("image/jpeg", 0.7), v.duration);
        } catch (e) { done("", v.duration); }
      };
      v.onerror = () => done("", 0);
      setTimeout(() => done("", v.duration || 0), 8000);
      v.src = url;
    });
  }
  async function usage() {
    try {
      const e = await navigator.storage.estimate();
      return { used: e.usage || 0, quota: e.quota || 0 };
    } catch (e) { return null; }
  }
  async function keep() { try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch (e) { return false; } }

  const api = { FPS, stepTime, syncStarts, toFrac, fromFrac, angleDeg, ANGLES, label, grouped, list, get, blob, put, update, remove, thumbnail, usage, keep };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.GBVideos = api;
})(typeof window !== "undefined" ? window : globalThis);
