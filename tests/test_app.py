import pytest

from app import app, __version__


@pytest.fixture
def client():
    app.config.update(TESTING=True)
    return app.test_client()


def test_home_page_loads(client):
    r = client.get("/")
    assert r.status_code == 200
    assert b"Golf Buddy" in r.data
    assert b'id="view-today"' in r.data


def test_static_assets(client):
    for path in ("/static/app.css", "/static/app.js", "/static/data.js", "/static/plan.js", "/static/sync.js", "/static/roster.js", "/static/weather.js", "/static/videos.js", "/static/share.js", "/static/coach.js", "/static/icon.svg", "/static/icon-192.png"):
        assert client.get(path).status_code == 200, path


def test_service_worker_served_from_root(client):
    r = client.get("/sw.js")
    assert r.status_code == 200
    assert "javascript" in r.content_type


def test_manifest(client):
    data = client.get("/manifest.webmanifest").get_json()
    assert data["name"] == "Golf Buddy"
    assert data["display"] == "standalone"


def test_healthz(client):
    assert client.get("/healthz").get_json() == {"ok": True, "version": __version__}


def test_security_headers(client):
    r = client.get("/")
    assert r.headers["X-Frame-Options"] == "DENY"
    assert "default-src 'self'" in r.headers["Content-Security-Policy"]


def test_no_inline_styles_or_scripts(client):
    html = client.get("/").data.decode()
    assert 'style="' not in html
    assert "<script>" not in html


def test_csp_allows_reading_roster_buddy_only(client):
    csp = client.get("/").headers["Content-Security-Policy"]
    assert "connect-src 'self' https://*.onrender.com https://api.open-meteo.com https://geocoding-api.open-meteo.com;" in csp
    assert "script-src 'self';" in csp
    assert "media-src 'self' blob:;" in csp


def test_manifest_shortcuts(client):
    m = client.get("/manifest.webmanifest").json
    assert [s["url"] for s in m["shortcuts"]] == ["/?go=round", "/?go=video", "/?go=breathe", "/?go=yards"]
