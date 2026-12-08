"""Regression tests: rate-limit pruning, client IP trust, slugs, sitemap, empty env, chat profile."""
from types import SimpleNamespace

import pytest


def _req(headers=None, host="10.0.0.1"):
    return SimpleNamespace(
        headers={k.lower(): v for k, v in (headers or {}).items()},
        client=SimpleNamespace(host=host) if host else None,
    )


def test_rate_limit_prunes_idle_keys(monkeypatch):
    from app.services import rate_limit

    monkeypatch.setattr(rate_limit, "PRUNE_EVERY", 5)
    clock = [1000.0]
    monkeypatch.setattr(rate_limit.time, "monotonic", lambda: clock[0])
    dep = rate_limit.rate_limit("t", 10, 60)
    for i in range(4):
        dep(_req(host=f"1.1.1.{i}"))
    assert len(rate_limit._hits) == 4
    clock[0] += 120  # all four are now idle
    dep(_req(host="2.2.2.2"))  # 5th call triggers the prune
    assert list(rate_limit._hits) == [("t", "2.2.2.2")]


def test_client_ip_trusts_cf_header_never_xff():
    from app.services.analytics_service import client_ip

    assert client_ip(_req({"CF-Connecting-IP": "9.9.9.9", "X-Forwarded-For": "6.6.6.6"})) == "9.9.9.9"
    assert client_ip(_req({"X-Forwarded-For": "6.6.6.6"})) == "10.0.0.1"
    assert client_ip(_req(host=None)) is None


@pytest.mark.parametrize("slug", ["Bad Slug", "a_b", "-a", "a--b", "a/b", "A"])
def test_bad_slugs_rejected(client, auth_headers, slug):
    blog = {"slug": slug, "title": "t", "excerpt": "e", "tags": [], "content": "c", "published": True}
    assert client.post("/blogs", json=blog, headers=auth_headers).status_code == 422
    work = {"slug": slug, "title": "t", "role": "r"}
    assert client.post("/works", json=work, headers=auth_headers).status_code == 422
    exp = {"slug": slug, "year": "2024", "title": "t", "role": "r"}
    assert client.post("/experiences", json=exp, headers=auth_headers).status_code == 422


def test_bad_slug_rejected_on_update(client, auth_headers):
    blog = {"slug": "ok-slug", "title": "t", "excerpt": "e", "tags": [], "content": "c", "published": True}
    assert client.post("/blogs", json=blog, headers=auth_headers).status_code == 201
    assert client.put("/blogs/ok-slug", json={"slug": "Not Ok"}, headers=auth_headers).status_code == 422


def test_seed_slugs_match_pattern():
    import re

    from app import seed

    pat = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
    slugs = re.findall(r'"slug":\s*"([^"]+)"', open(seed.__file__).read())
    assert slugs and all(pat.match(s) for s in slugs)


def test_sitemap_percent_encodes_and_index_lastmod(client):
    from datetime import datetime, timezone

    from app.database.core import SessionLocal
    from app.models.tables import Blog

    stamp = datetime(2024, 3, 5, tzinfo=timezone.utc)
    with SessionLocal() as db:  # bypass the API: legacy rows may hold odd slugs
        db.add(Blog(slug="café x", title="t", excerpt="e", content="c", tags=[],
                    published=True, created_at=stamp, updated_at=stamp))
        db.commit()
    assert "/blog/caf%C3%A9%20x</loc>" in client.get("/sitemaps/blogs.xml").text
    index = client.get("/sitemap.xml").text
    blogs_entry = index.split("/sitemaps/blogs.xml</loc>")[1].split("</sitemap>")[0]
    assert "<lastmod>2024-03-05</lastmod>" in blogs_entry


def test_empty_env_values_use_defaults(monkeypatch):
    from app.config import Settings

    for k in ("SMTP_PORT", "SMTP_USE_TLS", "SMTP_USE_SSL"):
        monkeypatch.setenv(k, "")
    s = Settings(_env_file=None)
    assert (s.smtp_port, s.smtp_use_tls, s.smtp_use_ssl) == (587, True, False)


def test_agent_prompt_has_profile_through_guard(client, monkeypatch):
    from app.agent import agent as agent_mod
    from app.database.core import SessionLocal
    from app.models.tables import Experience

    with SessionLocal() as db:
        db.add_all([
            Experience(slug="now", year="2024 - Present", title="AI Engineer", role="Acme",
                       location="Hyderabad"),
            Experience(slug="old", year="2020 - 2021", title="Intern", role="OldCo"),
        ])
        db.commit()
    captured = {}
    monkeypatch.setattr(agent_mod, "get_chat_model", lambda *a, **k: object())
    monkeypatch.setattr(agent_mod, "create_deep_agent", lambda **kw: captured.update(kw))
    agent_mod.build_agent()
    guard = captured["middleware"][0]
    for prompt in (captured["system_prompt"], guard.system_prompt):
        assert "AI Engineer @ Acme" in prompt and "Hyderabad" in prompt
        assert "OldCo" not in prompt
    assert len(agent_mod.profile_block()) <= 400


def test_agent_survives_profile_db_failure(monkeypatch):
    from app.agent import agent as agent_mod

    def boom():
        raise RuntimeError("db down")

    monkeypatch.setattr(agent_mod, "SessionLocal", boom)
    assert agent_mod.profile_block() == ""
    captured = {}
    monkeypatch.setattr(agent_mod, "get_chat_model", lambda *a, **k: object())
    monkeypatch.setattr(agent_mod, "create_deep_agent", lambda **kw: captured.update(kw))
    agent_mod.build_agent()
    assert captured["system_prompt"] == agent_mod.SYSTEM_PROMPT
