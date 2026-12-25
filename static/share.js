// Golf Buddy — coach view encryption.
// The summary is encrypted with a random key that only appears in the link after "#", which browsers never send to a
// server. The server stores ciphertext it cannot read; anyone with the full link can read it until you switch it off.
(function (root) {
  const subtle = globalThis.crypto.subtle;
  const te = new TextEncoder(), td = new TextDecoder();
  const AAD = te.encode("gb-coach-v1");
  const rnd = n => globalThis.crypto.getRandomValues(new Uint8Array(n));
  const b64 = u8 => { let s = ""; for (const c of u8) s += String.fromCharCode(c); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const b64url = u8 => b64(u8).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const unb64url = s => { s = String(s).replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return unb64(s); };
  const ID_RE = /^[A-Za-z0-9_-]{22}$/, KEY_RE = /^[A-Za-z0-9_-]{43}$/;

  const newShare = () => ({ id: b64url(rnd(16)), key: b64url(rnd(32)) });
  const imp = (k, use) => subtle.importKey("raw", unb64url(k), { name: "AES-GCM" }, false, [use]);
  async function encrypt(obj, key) {
    const iv = rnd(12);
    const ct = await subtle.encrypt({ name: "AES-GCM", iv, additionalData: AAD }, await imp(key, "encrypt"), te.encode(JSON.stringify(obj)));
    return { iv: b64(iv), ciphertext: b64(new Uint8Array(ct)) };
  }
  async function decrypt(box, key) {
    const pt = await subtle.decrypt({ name: "AES-GCM", iv: unb64(box.iv), additionalData: AAD }, await imp(key, "decrypt"), unb64(box.ciphertext));
    return JSON.parse(td.decode(pt));
  }
  const link = (origin, sh) => `${origin}/coach#${sh.id}.${sh.key}`;
  function parse(hash) {
    const [id, key] = String(hash || "").replace(/^#/, "").split(".");
    return ID_RE.test(id || "") && KEY_RE.test(key || "") ? { id, key } : null;
  }

  const api = { newShare, encrypt, decrypt, link, parse };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.GBShare = api;
})(typeof window !== "undefined" ? window : globalThis);
