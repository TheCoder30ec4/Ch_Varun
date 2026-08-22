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
  { slug: 'ai-product-builder', title: 'AI Product Builder', role: 'Startup Labs', desc: 'Led ML pipeline development and deployed production AI systems serving real-time inference at scale.', bullets: ['Built and deployed production ML pipelines end-to-end', 'Designed RAG systems with LangChain and vector databases'], tags: ['Python', 'TensorFlow', 'FastAPI'] },
  { slug: 'full-stack-dashboard', title: 'Full Stack Dashboard', role: 'Digital Agency', desc: 'Built responsive web applications and optimized backend services for high-traffic products.', bullets: ['Developed React-based dashboards with real-time data', 'Implemented REST APIs and database optimization'], tags: ['React', 'Node.js', 'PostgreSQL'] },
  { slug: 'modernizing-legacy-systems', title: 'Modernizing Legacy Systems', role: 'Web Solutions Inc', desc: 'Developed frontend features and contributed to legacy system modernization efforts.', bullets: ['Built reusable component libraries in React', 'Migrated legacy jQuery codebases to modern stack'], tags: ['JavaScript', 'React', 'CSS'] },
  { slug: 'open-source-ui-kit', title: 'Open Source UI Kit', role: 'Personal Project', desc: 'A comprehensive, accessible UI component library built for modern React applications.', bullets: ['Designed over 40+ reusable accessible components', 'Implemented strict TypeScript types and comprehensive documentation'], tags: ['TypeScript', 'React', 'Tailwind', 'Framer Motion'] },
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
