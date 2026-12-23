/* Golf Buddy — end-to-end encryption + account API.
 *
 * Your password → PBKDF2-SHA256 (600k rounds, per-account salt) → 512 bits:
 *   first 256 bits  = AES-GCM key that encrypts your training data (never leaves this device)
 *   last 256 bits   = login key sent to the server (stored there only as a hash)
 * The server cannot decrypt your training data, and cannot work out the encryption key from the login key.
 */
(function (root) {
  "use strict";
  const te = new TextEncoder(), td = new TextDecoder();

  const toHex = b => [...b].map(x => x.toString(16).padStart(2, "0")).join("");
  const fromHex = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)));
  function toB64(bytes) { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); }
  const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  async function deriveKeys(password, saltHex, iters) {
    const base = await crypto.subtle.importKey("raw", te.encode(password.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: fromHex(saltHex), iterations: iters }, base, 512));
    // non-extractable: scripts can use the key but can't read it out
    const encKey = await crypto.subtle.importKey("raw", bits.slice(0, 32), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
    const authKey = toHex(bits.slice(32));
    bits.fill(0);
    return { encKey, authKey };
  }

  async function encrypt(obj, key) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, te.encode(JSON.stringify(obj))));
    return { iv: toB64(iv), ciphertext: toB64(ct) };
  }
  async function decrypt({ iv, ciphertext }, key) {
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(iv) }, key, fromB64(ciphertext));
    return JSON.parse(td.decode(pt));
  }
  const newSalt = () => toHex(crypto.getRandomValues(new Uint8Array(16)));

  // ---- keep the encryption key on this device between visits (IndexedDB keeps CryptoKeys non-extractable) ----
  function idb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open("golfbuddy", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("keys");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function idbDo(mode, fn) {
    const d = await idb();
    return new Promise((res, rej) => {
      const tx = d.transaction("keys", mode), st = tx.objectStore("keys");
      const req = fn(st);
      tx.oncomplete = () => { d.close(); res(req && req.result); };
      tx.onerror = () => { d.close(); rej(tx.error); };
    });
  }
  const saveKey = key => idbDo("readwrite", st => st.put(key, "enc"));
  const loadKey = () => idbDo("readonly", st => st.get("enc")).catch(() => null);
  const forgetKey = () => idbDo("readwrite", st => st.delete("enc")).catch(() => {});

  // ---- API ----
  async function api(path, method = "GET", body) {
    let r;
    try {
      r = await fetch(path, {
        method, credentials: "same-origin", cache: "no-store",
        headers: body ? { "Content-Type": "application/json", "X-GB": "1" } : { "X-GB": "1" },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      return { ok: false, status: 0, data: { error: "You're offline. Changes are saved here and will sync when you're back online." } };
    }
    let data = {};
    try { data = await r.json(); } catch {}
    return { ok: r.ok, status: r.status, data };
  }

  const ITERS = 600000;

  async function signup(email, password) {
    const salt = newSalt();
    const { encKey, authKey } = await deriveKeys(password, salt, ITERS);
    const r = await api("/api/signup", "POST", { email, salt, iters: ITERS, auth_key: authKey });
    if (!r.ok) throw new Error(r.data.error || "Couldn't create the account. Try again.");
    await saveKey(encKey);
    return { email: r.data.email, key: encKey };
  }

  async function login(email, password) {
    const pre = await api("/api/prelogin", "POST", { email });
    if (!pre.ok) throw new Error(pre.data.error || "Couldn't reach the server. Check your connection.");
    const { encKey, authKey } = await deriveKeys(password, pre.data.salt, pre.data.iters);
    const r = await api("/api/login", "POST", { email, auth_key: authKey });
    if (!r.ok) throw new Error(r.data.error || "Couldn't log in. Try again.");
    await saveKey(encKey);
    return { email: r.data.email, key: encKey };
  }

  async function logout() { await api("/api/logout", "POST", {}); await forgetKey(); }

  root.GBSync = { deriveKeys, encrypt, decrypt, loadKey, forgetKey, api, signup, login, logout };
})(globalThis);
