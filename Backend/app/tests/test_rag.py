"""RAG store tests — embeddings written on write, pgvector search retrieves them."""
from app.database.core import SessionLocal
from app.models.tables import Embedding
from app.services import embedding_service


def test_create_writes_embeddings(client, auth_headers):
    client.post(
        "/blogs",
        json={
            "slug": "vector-db",
            "title": "Vector Databases Explained",
            "content": "pgvector stores embeddings for semantic search in Postgres.",
            "published": True,
        },
        headers=auth_headers,
    )
    db = SessionLocal()
    try:
        rows = db.query(Embedding).filter(Embedding.source_type == "blog").all()
        assert len(rows) >= 1
        from app.config import get_settings
        assert len(rows[0].embedding) == get_settings().embedding_dim
    finally:
        db.close()


def test_semantic_search_finds_relevant_source(client, auth_headers):
    client.post(
        "/blogs",
        json={"slug": "cooking", "title": "Italian Cooking", "content": "How to make fresh pasta and sauce.", "published": True},
        headers=auth_headers,
    )
    client.post(
        "/works",
        json={"slug": "ml-platform", "title": "ML Platform", "role": "Eng", "description": "Built a machine learning model training and inference platform.", "tags": []},
        headers=auth_headers,
    )

    db = SessionLocal()
    try:
        results = embedding_service.search(db, "neural network model training", limit=1)
        assert results, "expected at least one match"
        top_embedding, distance = results[0]
        # The ML work should rank above the cooking blog for an ML query.
        assert top_embedding.source_type == "work"
        assert 0.0 <= distance <= 2.0
    finally:
        db.close()


def test_delete_removes_embeddings(client, auth_headers):
    created = client.post(
        "/works",
        json={"slug": "temp", "title": "Temp", "role": "R", "description": "deletable", "tags": []},
        headers=auth_headers,
    ).json()
    client.delete(f"/works/{created['id']}", headers=auth_headers)

    db = SessionLocal()
    try:
        import uuid
        rows = db.query(Embedding).filter(Embedding.source_id == uuid.UUID(created["id"])).all()
        assert rows == []
    finally:
        db.close()
