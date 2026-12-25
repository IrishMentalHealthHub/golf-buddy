// Golf Buddy — Roster Buddy link.
// Roster Buddy publishes your shifts encrypted with a key that only your devices hold. The link code you paste
// here carries where to fetch (Roster Buddy's address), which feed, and that key. The server never sees the key.
(function (root) {
  const subtle = globalThis.crypto.subtle;
  const te = new TextEncoder(), td = new TextDecoder();
  const AAD = te.encode("rb-feed-v1");
  const ID_RE = /^[A-Za-z0-9_-]{22}$/, KEY_RE = /^[A-Za-z0-9_-]{43}$/;

  function fromB64(s) {
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function fromB64url(s) {
    s = String(s).replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    return fromB64(s);
  }
  function okOrigin(o) {
    try {
      const u = new URL(o);
      if (u.origin !== o) return false;
      if (u.protocol === "https:") return true;
      return u.protocol === "http:" && (u.hostname === "localhost" || u.hostname === "127.0.0.1");  // local testing
    } catch (e) { return false; }
  }

  // "RBF1.<base64url JSON {o, i, k}>" → {origin, id, key}, or null if it isn't a valid code.
  function parseCode(code) {
    const c = String(code || "").replace(/\s+/g, "");
    if (!c.startsWith("RBF1.")) return null;
    let j;
    try { j = JSON.parse(td.decode(fromB64url(c.slice(5)))); } catch (e) { return null; }
    if (!j || typeof j !== "object" || !okOrigin(j.o) || !ID_RE.test(j.i) || !KEY_RE.test(j.k)) return null;
    return { origin: j.o, id: j.i, key: j.k };
  }

  async function decrypt(box, keyB64url) {
    const key = await subtle.importKey("raw", fromB64url(keyB64url), { name: "AES-GCM" }, false, ["decrypt"]);
    const pt = await subtle.decrypt({ name: "AES-GCM", iv: fromB64(box.iv), additionalData: AAD }, key, fromB64(box.ct));
    return JSON.parse(td.decode(pt));
  }

  // Fetches and opens the feed. Roster Buddy on Render's free plan can take about a minute to wake up.
  async function fetchFeed(link, timeoutMs) {
    if (!link || !okOrigin(link.origin) || !ID_RE.test(link.id)) throw Object.assign(new Error("Bad link"), { kind: "bad" });
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs || 75000);
    let r;
    try {
      r = await fetch(`${link.origin}/api/feed/${link.id}`, { mode: "cors", credentials: "omit", cache: "no-store", signal: ctl.signal });
    } catch (e) {
      throw Object.assign(new Error("offline"), { kind: ctl.signal.aborted ? "timeout" : "offline" });
    } finally { clearTimeout(timer); }
    if (r.status === 404) throw Object.assign(new Error("No feed"), { kind: "gone" });
    if (!r.ok) throw Object.assign(new Error(`Error ${r.status}`), { kind: "server" });
    const box = await r.json();
    let payload;
    try { payload = await decrypt(box, link.key); } catch (e) { throw Object.assign(new Error("Can't open"), { kind: "key" }); }
    return { payload, updatedAt: box.updatedAt || null };
  }

  const api = { parseCode, fetchFeed, decrypt, okOrigin };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.GBRoster = api;
})(typeof window !== "undefined" ? window : globalThis);
