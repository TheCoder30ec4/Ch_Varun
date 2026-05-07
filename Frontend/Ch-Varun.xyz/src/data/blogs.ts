export interface Blog {
  slug: string;
  title: string;
  excerpt: string;
  tags: string[];
  reading: string;
  date: string;
  datePublished: string; // ISO 8601 for schema.org
  category: string;
  image: string;        // 1280×720 (16:9, ≥300k px) for Discover og:image
  content: string;
}

export const blogs: Blog[] = [
  {
    slug: 'building-ai-systems-at-scale',
    title: 'Building AI Systems at Scale',
    excerpt: 'A deep dive into the architectural patterns and infrastructure choices that make production AI systems reliable and performant.',
    tags: ['AI', 'Engineering'],
    reading: '8 min',
    date: 'Dec 2024',
    datePublished: '2024-12-10',
    category: 'AI/ML',
    image: 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=1280&h=720&fit=crop&q=80',
    content: `Production AI is a different beast from research AI. You can fine-tune a model to 94% accuracy on a benchmark and then watch it fall apart on real user inputs within a week of launch. The gap between prototype and production is where most AI projects die.

The first principle I've learned is: treat your model as a dependency, not a feature. Just like you'd pin a library version and monitor its behaviour, you need versioning, shadow evaluation, and rollback for your models. A sudden upstream provider update can shift your output distribution overnight.

Latency budgets matter more than you think. Users notice anything above 2 seconds. For inference, that usually means you need a dedicated GPU endpoint — not serverless cold-starts — with connection pooling and request batching. Even with streaming responses, the time-to-first-token needs to be under 800ms or users assume it's broken.

Observability is non-negotiable. Instrument every LLM call with: prompt tokens, completion tokens, latency, model version, user segment, and a hash of the prompt template. Log outputs to a datastore you can query. Within a month you'll use it to catch regressions, debug edge cases, and justify the compute bill.

Data flywheel thinking from day one. Every inference is a potential training signal. Build pipelines to capture user feedback — thumbs up/down, corrections, abandonment signals — and funnel them into a labelling queue. The teams that win long-term are the ones that compound on their own usage data.

Finally: eval before you ship. Write evals the way you write tests — before the feature, not after. A minimum viable eval suite is 50–100 curated examples covering your golden path, known failure modes, and edge cases. Run it on every prompt change. It's the only thing that keeps you sane as models and prompts evolve.`,
  },
  {
    slug: 'the-future-of-automation',
    title: 'The Future of Automation',
    excerpt: 'Exploring how intelligent automation is reshaping industries — from DevOps pipelines to creative workflows.',
    tags: ['Automation', 'Tech'],
    reading: '6 min',
    date: 'Nov 2024',
    datePublished: '2024-11-18',
    category: 'Tech',
    image: 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=1280&h=720&fit=crop&q=80',
    content: `Automation used to mean replacing repetitive physical labour. Now it means replacing repetitive cognitive labour — and that shift changes everything.

The first wave of software automation (scripts, cron jobs, CI/CD) was deterministic. You wrote rules, the machine followed them. The new wave is probabilistic: you describe intent, and a model figures out how to execute it. That's a fundamentally different engineering contract.

DevOps is the clearest example. Five years ago "automated deployment" meant a bash script running tests and pushing a Docker image. Today it means an agent that reads your Jira ticket, writes the PR, runs the tests, interprets the failures, fixes them, and posts a summary to Slack. Each step introduces probability — and your job as the engineer shifts from writing the automation to supervising it.

Creative workflows are even more interesting. Designers are using AI to generate 40 variants of a component in the time it used to take to make one. Writers are using it to draft, restructure, and localise content. The human in the loop moves from creator to curator — which requires a completely different skill set and completely different tooling.

The risk nobody talks about: automation debt. When a manual process breaks, a human notices immediately. When an automated process breaks, it often fails silently for days. The answer isn't to automate less — it's to instrument more. Every automated workflow needs failure alerts, audit trails, and a clear off-ramp back to manual for when things go wrong.

What I'm watching in 2025: multi-agent coordination. Single-agent automations are already deployed widely. The next frontier is orchestrating networks of agents with different specialisations, shared memory, and defined escalation paths. It's going to make today's automation look like writing a for-loop.`,
  },
  {
    slug: 'cloud-architecture-best-practices',
    title: 'Cloud Architecture Best Practices',
    excerpt: 'Key design principles for building resilient, cost-effective cloud infrastructure on AWS and GCP.',
    tags: ['Cloud', 'DevOps'],
    reading: '10 min',
    date: 'Oct 2024',
    datePublished: '2024-10-22',
    category: 'DevOps',
    image: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1280&h=720&fit=crop&q=80',
    content: `Cloud architecture is mostly about tradeoffs — resilience vs cost, flexibility vs simplicity, speed vs safety. The teams that do it well aren't the ones with the most sophisticated setups; they're the ones who are honest about which tradeoffs they're making and why.

Start with the failure modes, not the happy path. For every component in your architecture, ask: what happens if this fails? If the answer is "everything goes down," that's a single point of failure. SPOFs are fine if you're aware of them — they become problems when they're invisible.

Multi-AZ by default, multi-region on purpose. Running across availability zones should be table stakes for anything production. Multi-region is a different conversation — the operational complexity is significant, and unless your SLA requires sub-50ms global latency or zero-downtime regional failover, active-passive in one region is probably the right call.

Autoscaling is not a silver bullet. I've seen teams set up autoscaling and assume they've solved capacity planning. You still need to know your baseline, your burst ceiling, and your scale-in behaviour. Scaling out too slowly causes outages. Scaling in too aggressively causes thrashing. Spend time on your scaling policies.

Cost optimisation: the three biggest levers are compute rightsizing, storage class selection, and data transfer. In that order. A t3.large running at 8% CPU is a waste. S3 Intelligent-Tiering costs you almost nothing for infrequently accessed data. And data transfer — especially egress — will surprise you on the bill every time if you haven't planned for it.

On IaC: Terraform or Pulumi, commit it, review it like application code. The number of production incidents caused by console-click infrastructure is staggering. If it's not in version control, it doesn't exist.

Security last — or first? Neither. Security is a continuous thread, not a phase. IAM least-privilege, secrets management via Vault or AWS Secrets Manager, VPC isolation, and CloudTrail/Cloud Audit Logs on everything. Treat every breach as a when, not an if, and design for detection and containment.`,
  },
  {
    slug: 'deep-dive-langchain-fundamentals',
    title: 'Deep Dive: LangChain Fundamentals',
    excerpt: 'Everything you need to know to get started with LangChain — from chains and agents to memory and retrieval.',
    tags: ['AI', 'LangChain'],
    reading: '12 min',
    date: 'Sep 2024',
    datePublished: '2024-09-14',
    category: 'AI/ML',
    image: 'https://images.unsplash.com/photo-1677442135703-1787eea5ce01?w=1280&h=720&fit=crop&q=80',
    content: `LangChain is one of those frameworks that polarises engineers. Half the people who've used it love the abstraction; the other half have fought its magic and lost. Both camps are right, depending on what they're building.

The core primitive is the chain: a sequence of steps where the output of one step feeds the input of the next. At its simplest, a chain is: format a prompt → call an LLM → parse the output. That's it. Everything else is composition.

LCEL (LangChain Expression Language) is the modern way to build chains. The pipe operator syntax is elegant: prompt | llm | output_parser. Each component is a Runnable, which means it has a consistent interface for sync/async/streaming/batch execution. Once you understand Runnables, the whole framework clicks.

Agents are where things get exciting and also where things fall apart. An agent lets the LLM decide what action to take next — calling a tool, looking something up, asking for clarification. The ReAct pattern (Reason + Act) is the most common: the model reasons about what to do, does it, observes the result, and repeats. The failure mode is loops and hallucinated tool arguments. Production agents need hard iteration limits and output validation on every tool call.

Memory is trickier than it looks. Conversation buffer memory (just appending messages) works until your context window fills up. Summary memory is better for long conversations but introduces lossy compression. For anything serious, you want external memory: a vector store for semantic retrieval, a key-value store for factual state, and explicit control over what goes in and what comes out.

RAG integration is where most teams spend most time. LangChain's retriever interface is clean — plug in Pinecone, Chroma, Weaviate, whatever. The hard part is not the plumbing; it's the chunking strategy, the embedding model choice, and the retrieval scoring. Naive chunking at 1000 tokens will give you mediocre results. Hierarchical chunking with parent-document retrieval is almost always better.

My honest take: use LangChain for prototyping and for teams that want structure. For production systems where you need fine-grained control, you'll often end up wrapping the LLM directly and only pulling in specific LangChain utilities. That's fine — it's not all-or-nothing.`,
  },
  {
    slug: 'rag-systems-in-production',
    title: 'RAG Systems in Production',
    excerpt: 'Lessons learned from deploying Retrieval-Augmented Generation systems at scale — chunking, embedding, and retrieval strategies.',
    tags: ['AI', 'RAG'],
    reading: '9 min',
    date: 'Aug 2024',
    datePublished: '2024-08-05',
    category: 'AI/ML',
    image: 'https://images.unsplash.com/photo-1555949963-aa79dcee981c?w=1280&h=720&fit=crop&q=80',
    content: `RAG is the most reliable way to give an LLM access to knowledge it wasn't trained on. The concept is simple: retrieve relevant documents, stuff them in the prompt, get a grounded answer. The execution is where the devil lives.

Chunking is the decision that affects everything downstream. Fixed-size chunking (e.g. 512 tokens, 64 overlap) is the default and it's often wrong. A paragraph mid-sentence loses context. A section header without its body is useless. Sentence-based chunking preserves grammatical units. Document-based chunking (one chunk per document) works well when documents are naturally atomic — think FAQs or product descriptions.

The approach I've had the most success with: hierarchical chunking. Store full sections as parent chunks, but index sentence-level child chunks. At retrieval time, find the relevant child chunks and return their parent context. You get precision in matching and richness in the retrieved text.

Embedding model choice matters more than people think. OpenAI's ada-002 is the default — it's good. But if your domain has specific vocabulary (legal, medical, code), a domain-fine-tuned model will outperform it. Run a benchmark on your actual data before committing.

Retrieval quality is about more than cosine similarity. Pure semantic search misses exact phrase matches that keyword search catches. Hybrid retrieval — BM25 + dense vectors, combined with RRF (Reciprocal Rank Fusion) — consistently beats either alone. Weaviate and Elasticsearch both support this natively.

Re-ranking is your last mile quality boost. After retrieving the top-20 candidates, run a cross-encoder re-ranker to score true relevance and take the top-5. The latency cost is worth it — re-ranking meaningfully improves answer quality.

Eval, eval, eval. Your retrieval and generation pipelines need separate evals. For retrieval: recall@k, MRR, NDCG against a golden set of (query, relevant_doc) pairs. For generation: faithfulness (is the answer grounded in the context?) and answer relevance (does it actually answer the question?). RAGAS is a good framework for this if you don't want to roll your own.`,
  },
  {
    slug: 'modern-react-patterns',
    title: 'Modern React Patterns',
    excerpt: 'Server components, suspense, and the evolution of React architecture for 2025 and beyond.',
    tags: ['React', 'Frontend'],
    reading: '7 min',
    date: 'Jul 2024',
    datePublished: '2024-07-19',
    category: 'Tech',
    image: 'https://images.unsplash.com/photo-1633356122544-f134324a6cee?w=1280&h=720&fit=crop&q=80',
    content: `React in 2024 is almost unrecognisable compared to React in 2018. Class components are gone. Hooks changed how we think about state. And now server components are changing how we think about the boundary between client and server.

Server components are the biggest shift. The idea: components that run only on the server, never ship their JavaScript to the client, and can directly access databases and file systems. The result is smaller bundles, faster loads, and cleaner data fetching. The mental model shift: your component tree now spans the server-client boundary, and you need to be deliberate about which side each component lives on.

The "use client" / "use server" directives feel awkward at first. Here's the heuristic that helped me: start every component as a server component by default. Only reach for "use client" when you need interactivity, browser APIs, or hooks. Most of your UI — layouts, static content, data display — can stay on the server.

Suspense has finally matured. With server components, Suspense wraps async data fetching naturally. On the client, React 18's concurrent features mean Suspense transitions don't block interaction. The pattern: wrap slow or lazy subtrees in Suspense with a fallback skeleton, let fast content render immediately. Combine with useTransition to keep the UI responsive during navigation.

State management has settled. For server state: React Query or SWR (or now the built-in fetch caching in Next.js). For client state: useState/useReducer for local state, Zustand or Jotai for cross-component state, and Context only for slow-changing values like theme and locale. The era of Redux for everything is over.

What I'm excited about for 2025: React compiler. It automatically memoises your components — no more manual useMemo and useCallback littered everywhere. The compiler understands the React model well enough to insert the right optimisations automatically. In practice, it means you write simpler code and get better performance.`,
  },
  {
    slug: 'vector-databases-explained',
    title: 'Vector Databases Explained',
    excerpt: 'What they are, why they matter, and how to choose between Pinecone, Weaviate, Chroma, and pgvector.',
    tags: ['AI', 'Database'],
    reading: '8 min',
    date: 'Jun 2024',
    datePublished: '2024-06-03',
    category: 'AI/ML',
    image: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1280&h=720&fit=crop&q=80',
    content: `A vector database stores and searches high-dimensional vectors — the numerical representations of meaning that embedding models produce. When an LLM needs to find "documents similar to this query," it converts the query to a vector and asks the vector DB for the nearest neighbours. That's the whole idea.

Why not just use Postgres with a vector column? For small datasets (under a million vectors), pgvector is excellent. It integrates with your existing stack, you don't need a new service, and the query planner can combine vector search with regular SQL filters. The performance is good enough for most applications.

For larger scale — tens of millions of vectors, sub-100ms SLA at high QPS — you need an approximate nearest neighbour (ANN) index: HNSW or IVF. That's where dedicated vector databases earn their place.

Pinecone is the managed option with the least operational overhead. You push vectors, you query vectors, Pinecone handles the rest. The tradeoff: it's expensive at scale and you give up flexibility. Good for teams that want to move fast and don't need hybrid search.

Weaviate is my current favourite for production. Open-source, self-hostable or managed, built-in hybrid search (BM25 + vector), strong filtering, and a well-designed schema model. The GraphQL API took some getting used to but it's expressive.

Chroma is the right answer for local development and small projects. Zero config, runs in-process, Python and JavaScript clients. Not for production, but brilliant for prototyping.

The most important thing nobody tells you: the embedding model matters more than the vector database. Two databases running HNSW will have nearly identical query performance. The quality of your search results is almost entirely determined by the quality of your embeddings. Choose your embedding model first, then choose your database based on operational requirements.`,
  },
  {
    slug: 'typescript-tips-for-large-codebases',
    title: 'TypeScript Tips for Large Codebases',
    excerpt: 'Practical patterns for keeping TypeScript maintainable as your codebase grows — generics, discriminated unions, and module boundaries.',
    tags: ['TypeScript', 'Engineering'],
    reading: '9 min',
    date: 'May 2024',
    datePublished: '2024-05-14',
    category: 'Tech',
    image: 'https://images.unsplash.com/photo-1516116216624-53e697fedbea?w=1280&h=720&fit=crop&q=80',
    content: `TypeScript's value compounds with codebase size. In a 500-line script it's overhead. In a 200k-line monorepo with 20 engineers it's load-bearing. These are the patterns that actually matter at scale.

Discriminated unions over boolean flags. Instead of \`{ isLoading: boolean; error: Error | null; data: T | null }\`, model your states explicitly: \`{ status: 'loading' } | { status: 'error'; error: Error } | { status: 'success'; data: T }\`. TypeScript narrows correctly in each branch, and you can't accidentally access \`data\` in the error state.

Branded types for domain primitives. A \`UserId\` and an \`OrderId\` are both strings, but they shouldn't be interchangeable. Branded types (also called opaque types) let you create distinct types that are structurally identical but nominally different. They catch bugs at compile time that would otherwise surface as runtime bugs in production.

Use \`satisfies\` for config objects. When you have a large config object, \`satisfies\` lets you get type checking without widening the inferred type. You keep autocomplete and narrowing on the literal values, while still validating against a schema.

Module boundaries as type contracts. In a large codebase, every module should have an explicit public API — types and functions that are intentionally exported. Everything else is implementation detail. TypeScript's \`@internal\` tag plus ESLint rules can enforce this. When a module's internals are hidden, you can refactor them without ripple effects.

Avoid type assertions (\`as\`). Every \`as SomeType\` is a place where you've told TypeScript to trust you instead of verify you. In a large codebase, these accumulate and become the source of runtime errors. Use type guards, discriminated unions, or zod/valibot parsing at your system boundaries instead.

Finally: enable \`strict\` mode from day one. Retrofitting \`strict\` onto an existing codebase is genuinely painful. If you're starting a new project, there is no reason not to turn it on immediately.`,
  },
  {
    slug: 'designing-for-dark-mode',
    title: 'Designing for Dark Mode',
    excerpt: 'Beyond flipping colours — the principles and CSS techniques behind dark mode that actually looks good.',
    tags: ['Design', 'Frontend'],
    reading: '6 min',
    date: 'Apr 2024',
    datePublished: '2024-04-08',
    category: 'Tech',
    image: 'https://images.unsplash.com/photo-1618477388954-7852f32655ec?w=1280&h=720&fit=crop&q=80',
    content: `Dark mode done wrong is just white UI with the colours inverted. Dark mode done right is a completely different visual language — and the difference is noticeable.

The first mistake: pure black backgrounds. \`#000000\` creates harsh contrast that makes text feel like it's floating. Dark UI backgrounds should sit in the \`#0a0a0a\` to \`#141414\` range — dark enough to feel dark, with just enough lightness to add depth and prevent eye strain.

Elevation through lightness. In light mode, shadows create elevation. In dark mode, shadows disappear against dark backgrounds — so elevation is communicated by making higher surfaces lighter. A card that's \`#1a1a1a\` on a \`#0f0f0f\` background reads as elevated without a visible shadow.

Reduce saturation. Saturated colours on dark backgrounds are aggressive — they bleed and vibrate. In dark mode, reduce the saturation of your accent colours by 15–25% and increase lightness slightly. The colour still reads clearly but without the visual aggression.

CSS custom properties are the only sane way to implement theming. Define your semantic tokens (--color-bg, --color-surface, --color-text, --color-accent) and swap their values under a prefers-color-scheme media query or a [data-theme] attribute. Never hardcode a colour value in a component.

Typography changes too. Font weight that reads well at 400 on a white background often reads too thin on dark. Bump your body weight to 400–450 and your headings to 350–400. Anti-aliasing also shifts — \`-webkit-font-smoothing: antialiased\` typically looks better on dark backgrounds.

Test with real content, not placeholder text. Dark mode reveals contrast problems that light mode hides. Run your UI against WCAG AA contrast ratios (4.5:1 for normal text, 3:1 for large) and check every text/background combination in both themes before shipping.`,
  },
];
