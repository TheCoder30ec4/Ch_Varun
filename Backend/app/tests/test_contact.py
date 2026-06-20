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
