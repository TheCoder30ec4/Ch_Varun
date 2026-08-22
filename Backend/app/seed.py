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
        "slug": "software-engineer-hashedin",
        "year": "2025–Present",
        "title": "Software Engineer",
        "role": "HashedIn by Deloitte",
        "description": "Building production-grade AI agent systems and LLM infrastructure for Fortune 500 "
        "clients — from enterprise auth gateways to multi-agent content generation systems.",
        "projects": [
            {"name": "Agent Assist", "description": "Enterprise OAuth2 + LLM gateway serving 5,000+ developers; observability pipeline at 1M+ weekly logs, <50ms overhead."},
            {"name": "Enterprise Marketing Agent", "description": "3-agent distributed content system; -80% content creation time, 500+ campaign assets/week."},
        ],
        "sort_order": 0,
    },
    {
        "slug": "intern-hashedin",
        "year": "2025",
        "title": "Intern",
        "role": "HashedIn by Deloitte",
        "description": "Multi-stack engineering bootcamp across Java/Spring, Angular, Python/GenAI, and C#/.NET, "
        "then led a 5-engineer team building a full-stack RAG legal document platform.",
        "projects": [
            {"name": "Legal Document Intelligence Platform", "description": "LangGraph-based RAG platform ingesting websites, PDFs, and structured docs; delivered end-to-end in 2 months."},
        ],
        "sort_order": 1,
    },
    {
        "slug": "swe-intern-deepdive",
        "year": "2024–25",
        "title": "Software Engineer Intern",
        "role": "DeepDive Labs",
        "description": "Resolved production issues on a Python microservices backend for a regulatory "
        "compliance document-review platform on AWS.",
        "projects": [
            {"name": "Compliance Platform Reliability", "description": "Fixed 30+ production issues via root-cause analysis; -40% recurring failure rate."},
        ],
        "sort_order": 2,
    },
    {
        "slug": "fullstack-dev-deepdive",
        "year": "2024",
        "title": "Full Stack Developer",
        "role": "DeepDive Labs (Singapore, Remote)",
        "description": "Built Reg Admin Hub, a regulatory document management platform on AWS serverless architecture.",
        "projects": [
            {"name": "Reg Admin Hub", "description": "AWS Lambda + OpenAI API document summarization engine; eliminated 15+ hrs/week manual review."},
        ],
        "sort_order": 3,
    },
]

WORKS = [
    {
        "slug": "agent-assist-copilot",
        "title": "Agent Assist — Enterprise AI Copilot",
        "role": "HashedIn by Deloitte",
        "description": "Engineered enterprise OAuth2 + LLM gateway infrastructure and an observability pipeline serving thousands of developers on a Fortune 500 client platform.",
        "bullets": [
            "Built org-wide OAuth2 auth and a secure LLM gateway routing layer under strict enterprise/financial compliance",
            "Architected an observability pipeline processing 1M+ weekly logs at <50ms overhead",
        ],
        "tags": ["Python", "TypeScript", "LangGraph", "MCP", "OAuth2"],
        "sort_order": 0,
    },
    {
        "slug": "enterprise-marketing-agent",
        "title": "Enterprise Marketing Agent",
        "role": "HashedIn by Deloitte",
        "description": "Built a distributed multi-agent content generation system for enterprise marketing teams, cutting content creation time dramatically.",
        "bullets": [
            "Designed a 3-agent distributed system reducing content creation time by 80%",
            "Powers 500+ multi-channel campaign assets generated weekly at scale",
        ],
        "tags": ["GCP", "LangChain", "FastAPI", "Distributed Systems"],
        "sort_order": 1,
    },
    {
        "slug": "agentv2-framework",
        "title": "AgentV2 — Autonomous Agent Framework",
        "role": "Open Source Project",
        "description": "A stateful multi-step reasoning agent framework with a reflection loop, published to PyPI with an active developer community.",
        "bullets": [
            "Cut task-completion failures by 45% via reflection-loop reasoning",
            "Reduced end-to-end latency by 35% through parallel sub-agent execution",
        ],
        "tags": ["Python", "LangGraph", "PyPI", "Agent Systems"],
        "sort_order": 2,
    },
    {
        "slug": "oneforall-mcp-server",
        "title": "OneForAll MCP Server",
        "role": "Open Source Project (GPL v3)",
        "description": "A per-user MCP server architecture with a modular plugin registry, supporting isolated concurrent sessions at scale.",
        "bullets": [
            "Architected support for 100+ concurrent isolated user sessions",
            "Built a modular plugin registry for extensible tool integration",
        ],
        "tags": ["Python", "MCP", "Docker", "Open Source"],
        "sort_order": 3,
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
