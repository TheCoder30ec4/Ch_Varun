def test_contact_submit_sends_emails(client, monkeypatch):
    sent = []

    def fake_send(body):
        sent.append(body)

    monkeypatch.setattr("app.controllers.contact_controller.send_contact_emails", fake_send)

    resp = client.post(
        "/contact",
        json={
            "name": "Ada Lovelace",
            "email": "ada@example.com",
            "message": "I would like to discuss a new project.",
        },
    )

    assert resp.status_code == 200
    assert resp.json() == {"ok": True, "message": "Message sent."}
    assert len(sent) == 1
    assert sent[0].name == "Ada Lovelace"
    assert str(sent[0].email) == "ada@example.com"
    assert sent[0].message == "I would like to discuss a new project."


def test_contact_returns_ok_even_if_delivery_fails(client, monkeypatch, caplog):
    """The visitor is told 'sent' as soon as it's queued; SMTP runs after."""
    from app.services.contact_service import ContactEmailError

    def boom(body):
        raise ContactEmailError("Could not send contact email.")

    monkeypatch.setattr("app.controllers.contact_controller.send_contact_emails", boom)

    resp = client.post(
        "/contact",
        json={
            "name": "Ada Lovelace",
            "email": "ada@example.com",
            "message": "I would like to discuss a new project.",
        },
    )

    assert resp.status_code == 200
    assert resp.json() == {"ok": True, "message": "Message sent."}
    # A swallowed failure must still be visible to the operator.
    assert "contact email delivery failed" in caplog.text


def test_contact_rejects_when_email_unconfigured(client, monkeypatch):
    """Misconfigured SMTP is refused up front, not silently swallowed."""
    monkeypatch.setattr("app.services.contact_service.settings.smtp_host", "")

    resp = client.post(
        "/contact",
        json={
            "name": "Ada Lovelace",
            "email": "ada@example.com",
            "message": "I would like to discuss a new project.",
        },
    )

    assert resp.status_code == 503
