import { useState } from 'react';

const allBlogs = [
  {
    title: 'Building AI Systems at Scale',
    excerpt:
      'A deep dive into the architectural patterns and infrastructure choices that make production AI systems reliable and performant.',
    tags: ['AI', 'Engineering'],
    reading: '8 min',
    date: 'Dec 2024',
    category: 'AI/ML',
  },
  {
    title: 'The Future of Automation',
    excerpt:
      'Exploring how intelligent automation is reshaping industries — from DevOps pipelines to creative workflows.',
    tags: ['Automation', 'Tech'],
    reading: '6 min',
    date: 'Nov 2024',
    category: 'Tech',
  },
  {
    title: 'Cloud Architecture Best Practices',
    excerpt:
      'Key design principles for building resilient, cost-effective cloud infrastructure on AWS and GCP.',
    tags: ['Cloud', 'DevOps'],
    reading: '10 min',
    date: 'Oct 2024',
    category: 'DevOps',
  },
  {
    title: 'Deep Dive: LangChain Fundamentals',
    excerpt:
      'Everything you need to know to get started with LangChain — from chains and agents to memory and retrieval.',
    tags: ['AI', 'LangChain'],
    reading: '12 min',
    date: 'Sep 2024',
    category: 'AI/ML',
  },
  {
    title: 'RAG Systems in Production',
    excerpt:
      'Lessons learned from deploying Retrieval-Augmented Generation systems at scale — chunking, embedding, and retrieval strategies.',
    tags: ['AI', 'RAG'],
    reading: '9 min',
    date: 'Aug 2024',
    category: 'AI/ML',
  },
  {
    title: 'Modern React Patterns',
    excerpt:
      'Server components, suspense, and the evolution of React architecture for 2025 and beyond.',
    tags: ['React', 'Frontend'],
    reading: '7 min',
    date: 'Jul 2024',
    category: 'Tech',
  },
];

const categories = ['All', 'AI/ML', 'Tech', 'DevOps'];

export default function BlogsPage() {
  const [active, setActive] = useState('All');

  const filtered =
    active === 'All'
      ? allBlogs
      : allBlogs.filter((b) => b.category === active);

  return (
    <div className="blogs">
      {/* Header */}
      <div className="head">
        <h2>
          <span className="num">{allBlogs.length} articles</span>
          Latest Articles
        </h2>
        <div className="filters">
          {categories.map((c) => (
            <button
              key={c}
              className={c === active ? 'active' : ''}
              onClick={() => setActive(c)}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* 3-column card grid */}
      <div className="blog-grid">
        {filtered.map((blog) => (
          <article className="blog-card" key={blog.title}>
            <div className="img" />
            <div className="row">
              {blog.tags.map((t) => (
                <span className="tag" key={t}>
                  {t}
                </span>
              ))}
              <span>{blog.reading}</span>
            </div>
            <h4>{blog.title}</h4>
            <p>{blog.excerpt}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
