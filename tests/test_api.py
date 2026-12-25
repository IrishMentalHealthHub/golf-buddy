"""Login + encrypted sync API, run against a throwaway SQLite database."""
import importlib
import os

import pytest

H = {"X-GB": "1"}
SALT = "ab" * 16
KEY = "cd" * 32


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'test.db'}")
    monkeypatch.setenv("ALLOWED_EMAILS", "ctm@example.com")
    monkeypatch.delenv("RENDER", raising=False)
    import app as appmod
    appmod = importlib.reload(appmod)
    appmod.app.config.update(TESTING=True)
    return appmod.app.test_client()


def signup(c, email="ctm@example.com", key=KEY):
    return c.post("/api/signup", json={"email": email, "salt": SALT, "iters": 600000, "auth_key": key}, headers=H)


def test_signup_is_invite_only(client):
    r = signup(client, "stranger@example.com")
    assert r.status_code == 403
    assert signup(client).status_code == 201
    assert signup(client).status_code == 409  # already exists


def test_prelogin_salt_real_and_fake(client):
    signup(client)
    real = client.post("/api/prelogin", json={"email": "CTM@example.com "}, headers=H).get_json()
    assert real == {"salt": SALT, "iters": 600000}
    a = client.post("/api/prelogin", json={"email": "nobody@example.com"}, headers=H).get_json()
    b = client.post("/api/prelogin", json={"email": "nobody@example.com"}, headers=H).get_json()
    assert a == b and len(a["salt"]) == 32  # unknown emails look the same as real ones


def test_login_logout_and_me(client):
    signup(client)
    client.post("/api/logout", json={}, headers=H)
    assert client.get("/api/me").status_code == 401
    assert client.post("/api/login", json={"email": "ctm@example.com", "auth_key": "ee" * 32}, headers=H).status_code == 401
    r = client.post("/api/login", json={"email": "ctm@example.com", "auth_key": KEY}, headers=H)
    assert r.status_code == 200
    assert client.get("/api/me").get_json() == {"email": "ctm@example.com"}


def test_login_rate_limit(client):
    signup(client)
    for _ in range(8):
        client.post("/api/login", json={"email": "ctm@example.com", "auth_key": "ee" * 32}, headers=H)
    r = client.post("/api/login", json={"email": "ctm@example.com", "auth_key": KEY}, headers=H)
    assert r.status_code == 429


def test_vault_needs_login(client):
    assert client.get("/api/vault").status_code == 401
    assert client.put("/api/vault", json={"base_version": 0, "iv": "AAAAAAAAAAAAAAAA", "ciphertext": "QUJD"}, headers=H).status_code == 401


def test_vault_versions_and_conflict(client):
    signup(client)
    assert client.get("/api/vault").get_json()["version"] == 0
    r = client.put("/api/vault", json={"base_version": 0, "iv": "AAAAAAAAAAAAAAAA", "ciphertext": "QUJD"}, headers=H)
    assert r.get_json() == {"version": 1}
    # a second device still thinks it's on version 0 → conflict with the latest copy
    r = client.put("/api/vault", json={"base_version": 0, "iv": "BBBBBBBBBBBBBBBB", "ciphertext": "REVG"}, headers=H)
    assert r.status_code == 409
    assert r.get_json()["version"] == 1 and r.get_json()["ciphertext"] == "QUJD"
    v = client.get("/api/vault").get_json()
    assert v["version"] == 1 and v["iv"] == "AAAAAAAAAAAAAAAA"


def test_writes_need_app_header(client):
    r = client.post("/api/signup", json={"email": "ctm@example.com", "salt": SALT, "iters": 600000, "auth_key": KEY})
    assert r.status_code == 403


def test_bad_input_rejected(client):
    assert client.post("/api/signup", json={"email": "not-an-email"}, headers=H).status_code == 400
    assert client.post("/api/signup", json={"email": "ctm@example.com", "salt": "zz", "iters": 1, "auth_key": "x"}, headers=H).status_code == 400
    signup(client)
    assert client.put("/api/vault", json={"base_version": "0", "iv": "<script>", "ciphertext": "!"}, headers=H).status_code == 400


def test_server_never_sees_password(client):
    # The API only accepts a 64-hex login key (derived on the device), never a plain password.
    r = client.post("/api/signup", json={"email": "ctm@example.com", "salt": SALT, "iters": 600000, "auth_key": "hunter2hunter2"}, headers=H)
    assert r.status_code == 400


# ---------------------------------------------------------------- coach view (v0.13)
SID = "AbCdEfGhIjKlMnOpQrStUv"


def test_share_publish_read_off(client):
    assert client.put("/api/share", json={"id": SID, "iv": "AAAAAAAAAAAAAAAA", "ciphertext": "QUJD"}, headers=H).status_code == 401
    signup(client)
    assert client.put("/api/share", json={"id": SID, "iv": "AAAAAAAAAAAAAAAA", "ciphertext": "QUJD"}, headers=H).status_code == 200
    anon = client.application.test_client()
    g = anon.get(f"/api/share/{SID}")
    assert g.status_code == 200 and g.json["ciphertext"] == "QUJD" and g.headers["Cache-Control"] == "no-store"
    assert anon.get("/coach").status_code == 200
    assert client.delete("/api/share", json={}, headers=H).status_code == 200
    assert anon.get(f"/api/share/{SID}").status_code == 404


def test_share_validation_and_one_per_account(client):
    signup(client)
    assert client.put("/api/share", json={"id": "short", "iv": "AAAAAAAAAAAAAAAA", "ciphertext": "QUJD"}, headers=H).status_code == 400
    assert client.put("/api/share", json={"id": SID, "iv": "AAAAAAAAAAAAAAAA", "ciphertext": "QUJD"}).status_code == 403  # no X-GB
    client.put("/api/share", json={"id": SID, "iv": "AAAAAAAAAAAAAAAA", "ciphertext": "QUJD"}, headers=H)
    new = "ZyXwVuTsRqPoNmLkJiHgFe"
    client.put("/api/share", json={"id": new, "iv": "AAAAAAAAAAAAAAAA", "ciphertext": "QUJD"}, headers=H)
    anon = client.application.test_client()
    assert anon.get(f"/api/share/{SID}").status_code == 404 and anon.get(f"/api/share/{new}").status_code == 200
    assert anon.get("/api/share/not-valid").status_code == 404
