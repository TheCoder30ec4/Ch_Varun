"""MCP endpoint: admin key management, API-key gate, and tool calls over HTTP."""
from __future__ import annotations

import json

import pyotp

from app.tests.conftest import TEST_TOTP_SECRET

MCP_HEADERS = {"Accept": "application/json, text/event-stream", "Content-Type": "application/json"}


def _totp(auth_headers):
    from app.services import auth_service

    auth_service.reset_totp_replay()  # the login just used this timestep's code
    return {**auth_headers, "X-TOTP-Code": pyotp.TOTP(TEST_TOTP_SECRET).now()}


def _new_key(client, auth_headers, name="claude") -> str:
    r = client.post("/admin/mcp/keys", json={"name": name}, headers=_totp(auth_headers))
    assert r.status_code == 201, r.text
    return r.json()["key"]


def _rpc(client, key, method, params=None, rid=1):
    headers = {**MCP_HEADERS, "Authorization": f"Bearer {key}", "MCP-Protocol-Version": "2025-06-18"}
    body = {"jsonrpc": "2.0", "id": rid, "method": method, "params": params or {}}
    return client.post("/mcp", headers=headers, content=json.dumps(body))


def _call(client, key, tool, args):
    r = _rpc(client, key, "tools/call", {"name": tool, "arguments": args})
    assert r.status_code == 200, r.text
    return r.json()["result"]


def _data(result):
    assert not result.get("isError"), result
    if result.get("structuredContent") is not None:
        sc = result["structuredContent"]
        return sc.get("result", sc) if isinstance(sc, dict) and set(sc) == {"result"} else sc
    return json.loads(result["content"][0]["text"])


def test_key_creation_needs_totp_and_is_shown_once(client, auth_headers):
    assert client.post("/admin/mcp/keys", json={"name": "x"}, headers=auth_headers).status_code == 401
    key = _new_key(client, auth_headers)
    assert key.startswith("chv_")
    status = client.get("/admin/mcp", headers=auth_headers).json()
    assert status["enabled"] is True
    assert status["endpoint"].endswith("/mcp")
    assert [k["name"] for k in status["keys"]] == ["claude"]
    assert "key" not in status["keys"][0] and "key_hash" not in status["keys"][0]
    assert key.startswith(status["keys"][0]["prefix"])


def test_admin_endpoints_need_admin(client):
    assert client.get("/admin/mcp").status_code in (401, 403)
    assert client.post("/admin/mcp/keys", json={"name": "x"}).status_code in (401, 403)


def test_mcp_rejects_missing_wrong_and_revoked_keys(client, auth_headers):
    assert _rpc(client, "", "tools/list").status_code == 401
    assert _rpc(client, "chv_wrong", "tools/list").status_code == 401
    key = _new_key(client, auth_headers)
    assert _rpc(client, key, "tools/list").status_code == 200
    key_id = client.get("/admin/mcp", headers=auth_headers).json()["keys"][0]["id"]
    assert client.delete(f"/admin/mcp/keys/{key_id}", headers=auth_headers).status_code == 204
    assert _rpc(client, key, "tools/list").status_code == 401


def test_turning_mcp_off_blocks_keys_and_on_needs_totp(client, auth_headers):
    key = _new_key(client, auth_headers)
    assert client.put("/admin/mcp/enabled", json={"enabled": False}, headers=auth_headers).status_code == 200
    assert _rpc(client, key, "tools/list").status_code == 401
    assert client.post("/admin/mcp/enable", headers=auth_headers).status_code == 401
    assert client.post("/admin/mcp/enable", headers=_totp(auth_headers)).json()["enabled"] is True
    assert _rpc(client, key, "tools/list").status_code == 200


def test_tools_listed(client, auth_headers):
    key = _new_key(client, auth_headers)
    names = {t["name"] for t in _rpc(client, key, "tools/list").json()["result"]["tools"]}
    assert {"create_blog", "publish_blog", "update_about", "update_settings", "refresh_sitemap",
            "get_sitemap", "delete_item", "create_experience", "create_work"} <= names


def test_blog_created_as_draft_then_published_and_in_sitemap(client, auth_headers):
    key = _new_key(client, auth_headers)
    blog = _data(_call(client, key, "create_blog", {"blog": {
        "slug": "mcp-post", "title": "Written by an agent", "content": "# Hi\n\nBody.",
    }}))
    assert blog["published"] is False
    assert client.get("/blogs/mcp-post").status_code == 404  # drafts stay hidden
    assert all("mcp-post" not in u for u in _data(_call(client, key, "get_sitemap", {}))["urls"])

    live = _data(_call(client, key, "publish_blog", {"ref": "mcp-post"}))
    assert live["published"] is True and live["date_published"]
    assert client.get("/blogs/mcp-post").status_code == 200
    assert any(u.endswith("/blog/mcp-post") for u in _data(_call(client, key, "get_sitemap", {}))["urls"])

    edited = _data(_call(client, key, "update_blog", {"ref": blog["id"], "changes": {"title": "Edited"}}))
    assert edited["title"] == "Edited" and edited["content"] == "# Hi\n\nBody."

    assert "Deleted" in str(_data(_call(client, key, "delete_item", {"kind": "blogs", "ref": "mcp-post"})))
    assert client.get("/blogs/mcp-post").status_code == 404


def test_validation_and_unknown_items_are_tool_errors(client, auth_headers):
    key = _new_key(client, auth_headers)
    assert _call(client, key, "create_blog", {"blog": {"slug": "Bad Slug!", "title": "x"}})["isError"]
    assert _call(client, key, "get_item", {"kind": "works", "ref": "nope"})["isError"]
    _call(client, key, "create_work", {"work": {"slug": "w1", "title": "W", "role": "Dev"}})
    assert _call(client, key, "create_work", {"work": {"slug": "w1", "title": "W", "role": "Dev"}})["isError"]


def test_about_settings_and_testimonial_patch(client, auth_headers):
    key = _new_key(client, auth_headers)
    assert _data(_call(client, key, "update_about", {"content": "Hello from MCP"}))["content"] == "Hello from MCP"
    assert client.get("/about").json()["content"] == "Hello from MCP"
    assert _data(_call(client, key, "update_settings", {"changes": {"tagline": "Agentic"}}))["tagline"] == "Agentic"
    t = _data(_call(client, key, "create_testimonial", {"testimonial": {"name": "A", "quote": "Great"}}))
    t2 = _data(_call(client, key, "update_testimonial", {"ref": t["id"], "changes": {"published": True}}))
    assert t2["published"] is True and t2["quote"] == "Great"
