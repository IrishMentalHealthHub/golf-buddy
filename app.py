"""Golf Buddy — a private, phone-first golf training programme (D1 + tour pro model).

Optional login with end-to-end encryption (same system as Task Buddy).
- Your password never leaves the device. The browser turns it into two keys:
  an encryption key (stays on the device) and a login key (sent here, stored hashed).
- Your training data is encrypted on the device before upload; the server and Neon only store ciphertext.
- Without logging in, everything still works on the device only.

Database: Neon Postgres when DATABASE_URL is set (Render), otherwise a local SQLite file.
"""
import hashlib
import hmac
import os
import re
import secrets
import sqlite3
import threading
import time
from contextlib import contextmanager
from datetime import timedelta

from flask import Flask, abort, jsonify, make_response, request, send_from_directory, session
from werkzeug.security import check_password_hash, generate_password_hash

__version__ = "0.16.0"

# Where Roster Buddy may live: any Render app by default, plus ROSTER_ORIGIN if you host it elsewhere.
# Golf Buddy only reads Roster Buddy's encrypted shift feed from here; nothing is sent to it.
_ro = os.environ.get("ROSTER_ORIGIN", "").strip().rstrip("/")
ROSTER_ORIGINS = "https://*.onrender.com" + (f" {_ro}" if re.fullmatch(r"https?://[A-Za-z0-9.-]+(:\d{1,5})?", _ro) else "")

BASE = os.path.dirname(os.path.abspath(__file__))
STATIC = os.path.join(BASE, "static")

IS_PROD = bool(os.environ.get("RENDER"))
DATABASE_URL = os.environ.get("DATABASE_URL", "")
SECRET_KEY = os.environ.get("SECRET_KEY") or ("dev-only-" + hashlib.sha256(BASE.encode()).hexdigest())
if IS_PROD and not os.environ.get("SECRET_KEY"):
    raise RuntimeError("SECRET_KEY must be set in production")

# Invite-only: comma-separated emails allowed to create an account.
ALLOWED_EMAILS = {e.strip().lower() for e in os.environ.get("ALLOWED_EMAILS", "").split(",") if e.strip()}

KDF_ITERS = 600_000          # PBKDF2-SHA256 rounds the browser uses for new accounts
MAX_VAULT_BYTES = 4_000_000  # encrypted blob cap (years of training logs)

app = Flask(__name__, static_folder=STATIC, static_url_path="/static")
app.config.update(
    SECRET_KEY=SECRET_KEY,
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=IS_PROD,
    SESSION_COOKIE_NAME="gb_session",
    PERMANENT_SESSION_LIFETIME=timedelta(days=60),
    MAX_CONTENT_LENGTH=MAX_VAULT_BYTES + 100_000,
)


# ======================= database =======================
class DB:
    """Tiny wrapper so the same SQL runs on SQLite (local/tests) and Postgres (Neon)."""

    def __init__(self, url: str):
        self.pg = url.startswith(("postgres://", "postgresql://"))
        self.url = url
        self.path = url[len("sqlite:///"):] if url.startswith("sqlite:///") else os.path.join(BASE, "golf_buddy.db")
        self._ready = False
        self._lock = threading.Lock()

    def _connect(self):
        if self.pg:
            import psycopg  # only needed in production
            return psycopg.connect(self.url, connect_timeout=10)
        conn = sqlite3.connect(self.path, timeout=10)
        conn.execute("PRAGMA foreign_keys = ON")
        return conn

    def sql(self, q: str) -> str:
        return q.replace("?", "%s") if self.pg else q

    @contextmanager
    def tx(self):
        self.ensure_schema()
        conn = self._connect()
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def ensure_schema(self):
        if self._ready:
            return
        with self._lock:
            if self._ready:
                return
            conn = self._connect()
            try:
                cur = conn.cursor()
                cur.execute("""CREATE TABLE IF NOT EXISTS users (
                    id TEXT PRIMARY KEY,
                    email TEXT UNIQUE NOT NULL,
                    kdf_salt TEXT NOT NULL,
                    kdf_iters INTEGER NOT NULL,
                    auth_hash TEXT NOT NULL,
                    created_at BIGINT NOT NULL)""")
                cur.execute("""CREATE TABLE IF NOT EXISTS shares (
                    id TEXT PRIMARY KEY,
                    user_id TEXT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    iv TEXT NOT NULL,
                    ciphertext TEXT NOT NULL,
                    updated_at BIGINT NOT NULL)""")
                cur.execute("""CREATE TABLE IF NOT EXISTS vaults (
                    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
                    version INTEGER NOT NULL,
                    iv TEXT,
                    ciphertext TEXT,
                    updated_at BIGINT NOT NULL)""")
                conn.commit()
            finally:
                conn.close()
            self._ready = True

    def one(self, q, args=()):
        with self.tx() as c:
            cur = c.cursor()
            cur.execute(self.sql(q), args)
            return cur.fetchone()

    def run(self, q, args=()):
        with self.tx() as c:
            cur = c.cursor()
            cur.execute(self.sql(q), args)
            return cur.rowcount


db = DB(DATABASE_URL)


# ======================= helpers =======================
EMAIL_RE = re.compile(r"^[^@\s]{1,64}@[^@\s]{1,190}\.[^@\s]{2,}$")
HEX_RE = re.compile(r"^[0-9a-f]+$")
B64_RE = re.compile(r"^[A-Za-z0-9+/]+={0,2}$")


def now_ms() -> int:
    return int(time.time() * 1000)


def bad(msg, code=400):
    return jsonify(error=msg), code


def fail(msg, code=400):
    abort(make_response(jsonify(error=msg), code))


def body() -> dict:
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        fail("Send JSON.")
    return data


def clean_email(v) -> str:
    e = str(v or "").strip().lower()
    if not EMAIL_RE.match(e):
        fail("Enter a valid email address.")
    return e


def is_hex(v, n) -> bool:
    return isinstance(v, str) and len(v) == n and bool(HEX_RE.match(v))


def signup_allowed(email: str) -> bool:
    if ALLOWED_EMAILS:
        return email in ALLOWED_EMAILS
    return not IS_PROD  # locally anyone can sign up; in production the list is required


def fake_salt(email: str) -> str:
    # Same answer every time for an unknown email, so the login screen can't be used to test who has an account.
    return hmac.new(SECRET_KEY.encode(), b"salt:" + email.encode(), hashlib.sha256).hexdigest()[:32]


# Simple in-memory limiter for failed logins (Render free = one instance).
_fails: dict = {}
_fails_lock = threading.Lock()
FAIL_LIMIT, FAIL_WINDOW = 8, 15 * 60


def _fail_key(email):
    return f"{request.headers.get('X-Forwarded-For', request.remote_addr or '').split(',')[0].strip()}|{email}"


def too_many(email) -> bool:
    cutoff = time.time() - FAIL_WINDOW
    with _fails_lock:
        hits = [t for t in _fails.get(_fail_key(email), []) if t > cutoff]
        _fails[_fail_key(email)] = hits
        return len(hits) >= FAIL_LIMIT


def note_fail(email):
    with _fails_lock:
        _fails.setdefault(_fail_key(email), []).append(time.time())


def clear_fails(email):
    with _fails_lock:
        _fails.pop(_fail_key(email), None)


def current_user():
    uid = session.get("uid")
    if not uid:
        return None
    row = db.one("SELECT id, email FROM users WHERE id = ?", (uid,))
    if not row:
        session.clear()
        return None
    return {"id": row[0], "email": row[1]}


def require_user():
    u = current_user()
    if not u:
        fail("Log in to sync.", 401)
    return u


def start_session(uid):
    session.clear()
    session.permanent = True
    session["uid"] = uid


@app.before_request
def csrf_guard():
    # API writes must come from our own page: JSON + a custom header (cross-site forms can't send either).
    if request.path.startswith("/api/") and request.method in ("POST", "PUT", "DELETE"):
        if request.headers.get("X-GB") != "1" or not request.is_json:
            return bad("Bad request.", 403)


# ======================= API =======================
@app.post("/api/prelogin")
def prelogin():
    email = clean_email(body().get("email"))
    row = db.one("SELECT kdf_salt, kdf_iters FROM users WHERE email = ?", (email,))
    if row:
        return jsonify(salt=row[0], iters=row[1])
    return jsonify(salt=fake_salt(email), iters=KDF_ITERS)


@app.post("/api/signup")
def signup():
    d = body()
    email = clean_email(d.get("email"))
    if not signup_allowed(email):
        return bad("Golf Buddy is invite-only right now, and this email isn't on the list.", 403)
    salt, iters, auth_key = d.get("salt"), d.get("iters"), d.get("auth_key")
    if not is_hex(salt, 32) or not isinstance(iters, int) or not (200_000 <= iters <= 5_000_000) or not is_hex(auth_key, 64):
        return bad("Something went wrong preparing your account. Refresh and try again.")
    if db.one("SELECT 1 FROM users WHERE email = ?", (email,)):
        return bad("There's already an account for this email. Log in instead.", 409)
    uid = secrets.token_hex(12)
    with db.tx() as c:
        cur = c.cursor()
        cur.execute(db.sql("INSERT INTO users (id, email, kdf_salt, kdf_iters, auth_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)"),
                    (uid, email, salt, iters, generate_password_hash(auth_key), now_ms()))
        cur.execute(db.sql("INSERT INTO vaults (user_id, version, iv, ciphertext, updated_at) VALUES (?, 0, NULL, NULL, ?)"),
                    (uid, now_ms()))
    start_session(uid)
    return jsonify(email=email), 201


@app.post("/api/login")
def login():
    d = body()
    email = clean_email(d.get("email"))
    if too_many(email):
        return bad("Too many tries. Wait 15 minutes and try again.", 429)
    auth_key = d.get("auth_key")
    row = db.one("SELECT id, auth_hash FROM users WHERE email = ?", (email,))
    ok = bool(row) and is_hex(auth_key, 64) and check_password_hash(row[1], auth_key)
    if not ok:
        note_fail(email)
        return bad("Email or password is wrong.", 401)
    clear_fails(email)
    start_session(row[0])
    return jsonify(email=email)


@app.post("/api/logout")
def logout():
    session.clear()
    return jsonify(ok=True)


@app.get("/api/me")
def me():
    u = current_user()
    if not u:
        return bad("Not logged in.", 401)
    return jsonify(email=u["email"])


def vault_json(uid):
    row = db.one("SELECT version, iv, ciphertext, updated_at FROM vaults WHERE user_id = ?", (uid,))
    if not row:
        return {"version": 0, "iv": None, "ciphertext": None, "updated_at": None}
    return {"version": row[0], "iv": row[1], "ciphertext": row[2], "updated_at": row[3]}


@app.get("/api/vault")
def get_vault():
    u = require_user()
    resp = jsonify(vault_json(u["id"]))
    resp.headers["Cache-Control"] = "no-store"
    return resp


@app.put("/api/vault")
def put_vault():
    u = require_user()
    d = body()
    base, iv, ct = d.get("base_version"), d.get("iv"), d.get("ciphertext")
    if not isinstance(base, int) or not isinstance(iv, str) or not isinstance(ct, str) \
            or not (12 <= len(iv) <= 32) or not B64_RE.match(iv) or not ct or not B64_RE.match(ct):
        return bad("Bad sync data.")
    if len(ct) > MAX_VAULT_BYTES:
        return bad("Your training log is too big to sync. Make a back-up and contact support.", 413)
    changed = db.run("UPDATE vaults SET version = version + 1, iv = ?, ciphertext = ?, updated_at = ? WHERE user_id = ? AND version = ?",
                     (iv, ct, now_ms(), u["id"], base))
    if not changed:
        # Another device saved first: send back the latest so this device can merge and retry.
        return jsonify(conflict=True, **vault_json(u["id"])), 409
    return jsonify(version=base + 1)


# ======================= coach view =======================
# A read-only summary you choose to share. Your device encrypts it with a key that lives only in the link's #fragment
# (browsers never send that part to the server), so the server stores ciphertext it can't read.
SHARE_ID_RE = re.compile(r"^[A-Za-z0-9_-]{22}$")
MAX_SHARE_BYTES = 256 * 1024
_share_hits: dict = {}
_share_lock = threading.Lock()


def share_rate_ok(ip: str, limit=120, window=600) -> bool:
    t = time.time()
    with _share_lock:
        hits = [x for x in _share_hits.get(ip, []) if t - x < window]
        hits.append(t)
        _share_hits[ip] = hits
        if len(_share_hits) > 5000:
            _share_hits.clear()
        return len(hits) <= limit


@app.put("/api/share")
def put_share():
    u = require_user()
    d = body()
    sid, iv, ct = d.get("id"), d.get("iv"), d.get("ciphertext")
    if not isinstance(sid, str) or not SHARE_ID_RE.match(sid) or not isinstance(iv, str) or not (12 <= len(iv) <= 32) \
            or not B64_RE.match(iv) or not isinstance(ct, str) or not ct or not B64_RE.match(ct):
        return bad("Bad share data.")
    if len(ct) > MAX_SHARE_BYTES:
        return bad("Summary too big to share.", 413)
    other = db.one("SELECT user_id FROM shares WHERE id = ?", (sid,))
    if other and other[0] != u["id"]:
        return bad("Share link taken.", 409)
    db.run("DELETE FROM shares WHERE user_id = ?", (u["id"],))
    db.run("INSERT INTO shares (id, user_id, iv, ciphertext, updated_at) VALUES (?, ?, ?, ?, ?)", (sid, u["id"], iv, ct, now_ms()))
    return jsonify(ok=True)


@app.delete("/api/share")
def delete_share():
    u = require_user()
    db.run("DELETE FROM shares WHERE user_id = ?", (u["id"],))
    return jsonify(ok=True)


@app.get("/api/share/<sid>")
def get_share(sid):
    if not SHARE_ID_RE.match(sid):
        return bad("Not found.", 404)
    if not share_rate_ok(request.remote_addr or "?"):
        return bad("Too many requests.", 429)
    row = db.one("SELECT iv, ciphertext, updated_at FROM shares WHERE id = ?", (sid,))
    if not row:
        return bad("This coach link has been switched off.", 404)
    resp = jsonify(iv=row[0], ciphertext=row[1], updated_at=row[2])
    resp.headers["Cache-Control"] = "no-store"
    return resp


@app.get("/coach")
def coach_page():
    resp = send_from_directory(STATIC, "coach.html")
    resp.headers["Cache-Control"] = "no-cache"
    return resp


# ======================= pages =======================
@app.after_request
def security_headers(resp):
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["X-Frame-Options"] = "DENY"
    resp.headers["Referrer-Policy"] = "no-referrer"
    resp.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    resp.headers["Content-Security-Policy"] = (
        "default-src 'self'; "
        "style-src 'self' https://fonts.googleapis.com; "
        "font-src https://fonts.gstatic.com; "
        "img-src 'self' data:; "
        "media-src 'self' blob:; "
        "script-src 'self'; "
        f"connect-src 'self' {ROSTER_ORIGINS} https://api.open-meteo.com https://geocoding-api.open-meteo.com; "
        "frame-ancestors 'none'; "
        "form-action 'self'; base-uri 'none'"
    )
    if IS_PROD:
        resp.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return resp


@app.get("/")
def index():
    resp = send_from_directory(STATIC, "index.html")
    resp.headers["Cache-Control"] = "no-cache"
    return resp


@app.get("/sw.js")
def service_worker():
    # Served from the root so it can cache the whole app for offline use.
    resp = send_from_directory(STATIC, "sw.js", mimetype="application/javascript")
    resp.headers["Cache-Control"] = "no-cache"
    return resp


@app.get("/manifest.webmanifest")
def manifest():
    return jsonify(
        name="Golf Buddy",
        short_name="Golf Buddy",
        start_url="/",
        display="standalone",
        background_color="#e7ece3",
        theme_color="#e7ece3",
        icons=[
            {"src": "/static/icon-192.png", "sizes": "192x192", "type": "image/png"},
            {"src": "/static/icon-512.png", "sizes": "512x512", "type": "image/png"},
            {"src": "/static/icon.svg", "sizes": "any", "type": "image/svg+xml"},
        ],
        shortcuts=[
            {"name": "Log a round", "short_name": "Log round", "url": "/?go=round", "icons": [{"src": "/static/icon-192.png", "sizes": "192x192"}]},
            {"name": "Record a swing", "short_name": "Record", "url": "/?go=video", "icons": [{"src": "/static/icon-192.png", "sizes": "192x192"}]},
            {"name": "Breathing", "url": "/?go=breathe", "icons": [{"src": "/static/icon-192.png", "sizes": "192x192"}]},
            {"name": "Club picker", "url": "/?go=yards", "icons": [{"src": "/static/icon-192.png", "sizes": "192x192"}]},
        ],
    )


@app.get("/healthz")
def healthz():
    return jsonify(ok=True, version=__version__)


if __name__ == "__main__":
    # 5000-5003 are taken by your other Buddy apps.
    port = int(os.environ.get("PORT", 5007))
    app.run(host="127.0.0.1", port=port, debug=True)
