// Public-site content loaders. Each hook fetches live data from the API and
// falls back to the bundled static data if the backend is unreachable, so the
// public site renders even when the API is down.
import { useEffect, useState } from 'react';
import { api, type Blog as ApiBlog, type Experience as ApiExperience, type Work as ApiWork } from './api';
import { blogs as staticBlogs, type Blog as PublicBlog } from '../data/blogs';
import { experiences as staticExperiences } from '../data/experiences';
import type { ExperienceItem } from '../components/ui/horizontal-experience';

// ── Mappers: API shape → the shape the public components already expect ──

function mapBlog(b: ApiBlog): PublicBlog {
  const iso = b.date_published ?? b.created_at;
  return {
    slug: b.slug,
    title: b.title,
    excerpt: b.excerpt ?? '',
    tags: b.tags,
    reading: b.reading ?? '',
    date: iso ? new Date(iso).toLocaleString('en-US', { month: 'short', year: 'numeric' }) : '',
    datePublished: iso ? iso.slice(0, 10) : '',
    category: b.category ?? 'General',
    image: b.image ?? '',
    content: b.content,
  };
}

function mapExperience(e: ApiExperience): ExperienceItem {
  return {
    slug: e.slug,
    year: e.year,
    title: e.title,
    role: e.role,
    logo: e.logo ?? '',
    image: e.image ?? undefined,
    description: e.description ?? undefined,
    projects: e.projects,
  };
}

export interface WorkItem {
  slug: string;
  title: string;
  role: string;
  desc: string;
  bullets: string[];
  tags: string[];
  link?: string;
}
function mapWork(w: ApiWork): WorkItem {
  return {
    slug: w.slug,
    title: w.title,
    role: w.role,
    desc: w.description ?? '',
    bullets: w.bullets,
    tags: w.tags,
    link: w.link ?? undefined,
  };
}

// ── Hooks ──

export function useBlogs() {
  const [blogs, setBlogs] = useState<PublicBlog[]>(staticBlogs);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    api.blogs.list()
      .then(rows => { if (alive && rows.length) setBlogs(rows.filter(r => r.published).map(mapBlog)); })
      .catch(() => { /* keep static fallback */ })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);
  return { blogs, loading };
}

export function useBlog(slug: string | undefined) {
  const fallback = staticBlogs.find(blog => blog.slug === slug);
  const [blog, setBlog] = useState<PublicBlog | undefined>(fallback);
  const [loading, setLoading] = useState(Boolean(slug));

  useEffect(() => {
    if (!slug) {
      setLoading(false);
      return;
    }

    let alive = true;
    setLoading(true);
    api.blogs.get(slug)
      .then(row => { if (alive && row.published) setBlog(mapBlog(row)); })
      .catch(() => { /* keep bundled fallback */ })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [slug]);

  return { blog, loading };
}

export function useExperiences() {
  const [experiences, setExperiences] = useState<ExperienceItem[]>(staticExperiences);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    api.experiences.list()
      .then(rows => { if (alive && rows.length) setExperiences(rows.map(mapExperience)); })
      .catch(() => { /* keep static fallback */ })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);
  return { experiences, loading };
}

export function useExperience(slug: string | undefined) {
  const fallback = staticExperiences.find(experience => experience.slug === slug);
  const [experience, setExperience] = useState<ExperienceItem | undefined>(fallback);
  const [loading, setLoading] = useState(Boolean(slug));

  useEffect(() => {
    if (!slug) {
      setLoading(false);
      return;
    }

    let alive = true;
    setLoading(true);
    api.experiences.get(slug)
      .then(row => { if (alive) setExperience(mapExperience(row)); })
      .catch(() => { /* keep bundled fallback */ })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [slug]);

  return { experience, loading };
}

const STATIC_WORKS: WorkItem[] = [
  {
    slug: 'agent-assist-copilot',
    title: 'Agent Assist — Enterprise AI Copilot',
    role: 'HashedIn by Deloitte',
    desc: 'Engineered enterprise OAuth2 + LLM gateway infrastructure and an observability pipeline serving thousands of developers on a Fortune 500 client platform.',
    bullets: [
      'Built org-wide OAuth2 auth and a secure LLM gateway routing layer under strict enterprise/financial compliance',
      'Architected an observability pipeline processing 1M+ weekly logs at <50ms overhead',
      'Deployed MCP servers to auto-generate architecture diagrams, docs, and test plans',
    ],
    tags: ['Python', 'TypeScript', 'LangGraph', 'MCP', 'OAuth2'],
  },
  {
    slug: 'enterprise-marketing-agent',
    title: 'Enterprise Marketing Agent',
    role: 'HashedIn by Deloitte',
    desc: 'Built a distributed multi-agent content generation system for enterprise marketing teams, cutting content creation time dramatically.',
    bullets: [
      'Designed a 3-agent distributed system reducing content creation time by 80%',
      'Powers 500+ multi-channel campaign assets generated weekly at scale',
    ],
    tags: ['GCP', 'LangChain', 'FastAPI', 'Distributed Systems'],
  },
  {
    slug: 'agentv2-framework',
    title: 'AgentV2 — Autonomous Agent Framework',
    role: 'Open Source Project',
    desc: 'A stateful multi-step reasoning agent framework with a reflection loop, published to PyPI with an active developer community.',
    bullets: [
      'Cut task-completion failures by 45% via reflection-loop reasoning',
      'Reduced end-to-end latency by 35% through parallel sub-agent execution',
    ],
    tags: ['Python', 'LangGraph', 'PyPI', 'Agent Systems'],
  },
  {
    slug: 'oneforall-mcp-server',
    title: 'OneForAll MCP Server',
    role: 'Open Source Project (GPL v3)',
    desc: 'A per-user MCP server architecture with a modular plugin registry, supporting isolated concurrent sessions at scale.',
    bullets: [
      'Architected support for 100+ concurrent isolated user sessions',
      'Built a modular plugin registry for extensible tool integration',
    ],
    tags: ['Python', 'MCP', 'Docker', 'Open Source'],
  },
];

export function useWorks() {
  const [works, setWorks] = useState<WorkItem[]>(STATIC_WORKS);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    api.works.list()
      .then(rows => { if (alive && rows.length) setWorks(rows.map(mapWork)); })
      .catch(() => { /* keep static fallback */ })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);
  return { works, loading };
}
