"""Seed the database with starter content and generate embeddings.

Run:  python -m app.seed

Idempotent: skips any row whose slug already exists. Mirrors the data the
frontend currently ships hardcoded, so the API returns real content from day 1.
"""
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.core import SessionLocal, init_db
from app.models.tables import Blog, Experience, Work
from app.services.embedding_service import sync_embeddings
from app.services.content_text import blog_text, experience_text, work_text

EXPERIENCES = [
    {
        "slug": "ai-engineer",
        "year": "2023–24",
        "title": "AI Engineer",
        "role": "Tech Startup",
        "description": "Built and shipped production AI features at an early-stage startup — "
        "from LLM-powered workflows to retrieval-augmented pipelines that cut manual ops by 60%.",
        "projects": [
            {"name": "AI Chat Assistant", "description": "Context-aware chatbot with tool-use and memory for 10k+ users."},
            {"name": "RAG Document Pipeline", "description": "Retrieval-augmented generation over internal knowledge bases, -40% support tickets."},
        ],
        "sort_order": 0,
    },
    {
        "slug": "full-stack-dev",
        "year": "2022–23",
        "title": "Full Stack Dev",
        "role": "Digital Agency",
        "description": "Delivered end-to-end web products for agency clients in fast-turnaround sprints.",
        "projects": [
            {"name": "E-commerce Replatform", "description": "Next.js + Shopify Storefront API; 3× faster, +18% conversion."},
        ],
        "sort_order": 1,
    },
]

WORKS = [
    {
        "slug": "ai-product-builder",
        "title": "AI Product Builder",
        "role": "Startup Labs",
        "description": "Led ML pipeline development and deployed production AI systems serving real-time inference at scale.",
        "bullets": [
            "Built and deployed production ML pipelines end-to-end",
            "Designed RAG systems with LangChain and vector databases",
        ],
        "tags": ["Python", "TensorFlow", "FastAPI"],
        "sort_order": 0,
    },
    {
        "slug": "full-stack-dashboard",
        "title": "Full Stack Dashboard",
        "role": "Digital Agency",
        "description": "Built responsive web applications and optimized backend services for high-traffic products.",
        "bullets": [
            "Developed React-based dashboards with real-time data",
            "Implemented REST APIs and database optimization",
        ],
        "tags": ["React", "Node.js", "PostgreSQL"],
        "sort_order": 1,
    },
]

BLOGS = [
    {
        "slug": "building-ai-systems-at-scale",
        "title": "Building AI Systems at Scale",
        "excerpt": "Architectural patterns and infrastructure choices that make production AI reliable.",
        "tags": ["AI", "Engineering"],
        "reading": "8 min",
        "category": "AI/ML",
        "content": "Production AI is a different beast from research AI. Treat your model as a "
        "dependency, not a feature: version it, shadow-evaluate it, and keep rollbacks ready. "
        "Latency budgets matter, observability is non-negotiable, and you should write evals "
        "before you ship.",
        "published": True,
    },
]


def _upsert(db: Session, model, rows, text_fn, source_type):
    created = 0
    for data in rows:
        exists = db.scalar(select(model).where(model.slug == data["slug"]))
        if exists:
            continue
        obj = model(**data)
        db.add(obj)
        db.flush()
        sync_embeddings(db, source_type=source_type, source_id=obj.id, text=text_fn(obj))
        created += 1
    db.commit()
    return created


def main() -> None:
    init_db()
    db = SessionLocal()
    try:
        e = _upsert(db, Experience, EXPERIENCES, experience_text, "experience")
        w = _upsert(db, Work, WORKS, work_text, "work")
        b = _upsert(db, Blog, BLOGS, blog_text, "blog")
        print(f"Seeded: {e} experiences, {w} works, {b} blogs (existing rows skipped).")
    finally:
        db.close()


if __name__ == "__main__":
    main()
