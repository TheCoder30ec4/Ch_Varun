// Renders blog markdown: GFM (tables, strikethrough, task lists), raw HTML
// (run through rehype-sanitize), images/GIFs, and video embeds (YouTube / Vimeo / direct .mp4).
//
// Video embedding rule: authors never upload video files. They paste a link.
// A link on its own line/paragraph whose URL is a known video provider is
// turned into an embedded player; everything else renders as a normal link.
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import rehypeSlug from 'rehype-slug';
import rehypeSanitize, { defaultSchema, type Options } from 'rehype-sanitize';
import { resolveUrl } from '../../lib/api';

// Allowlist for raw HTML in blog bodies. Starts from the GitHub-style default
// (keeps code `language-*` classes, heading ids, tables) and adds only what
// posts need: img sizing/lazy-loading and trusted video iframes.
const schema: Options = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), 'iframe'],
  protocols: { ...defaultSchema.protocols, href: ['http', 'https', 'mailto'], src: ['http', 'https'] },
  attributes: {
    ...defaultSchema.attributes,
    img: [...(defaultSchema.attributes?.img ?? []), 'width', 'height', 'loading'],
    iframe: [
      ['src', /^https:\/\/(www\.youtube-nocookie\.com|player\.vimeo\.com)\//],
      'title', 'width', 'height', 'allowFullScreen',
    ],
  },
};

// ── Video URL detection ──

function youtubeId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}
function vimeoId(url: string): string | null {
  const m = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return m ? m[1] : null;
}
function isDirectVideo(url: string): boolean {
  return /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url);
}

function VideoEmbed({ url }: { url: string }) {
  const wrap: React.CSSProperties = {
    position: 'relative', width: '100%', aspectRatio: '16 / 9',
    margin: '1.75rem 0', borderRadius: 12, overflow: 'hidden',
    background: '#000', border: '1px solid rgba(255,255,255,0.1)',
  };
  const fill: React.CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 };

  const yt = youtubeId(url);
  if (yt) {
    return (
      <div style={wrap}>
        <iframe style={fill} src={`https://www.youtube-nocookie.com/embed/${yt}`} title="YouTube video"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
      </div>
    );
  }
  const vm = vimeoId(url);
  if (vm) {
    return (
      <div style={wrap}>
        <iframe style={fill} src={`https://player.vimeo.com/video/${vm}`} title="Vimeo video"
          allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
      </div>
    );
  }
  // Direct file
  return (
    <div style={wrap}>
      <video style={fill} src={resolveUrl(url) ?? url} controls preload="metadata" />
    </div>
  );
}

function isVideoUrl(url: string): boolean {
  return !!youtubeId(url) || !!vimeoId(url) || isDirectVideo(url);
}

/** A paragraph whose only child is a single video link becomes an embed. */
function extractSoleVideoUrl(children: React.ReactNode): string | null {
  const arr = Array.isArray(children) ? children : [children];
  const real = arr.filter(c => !(typeof c === 'string' && c.trim() === ''));
  if (real.length !== 1) return null;
  const only = real[0] as { type?: string; props?: { href?: string; children?: unknown } };
  // Markdown autolink/link → <a href>
  if (only && typeof only === 'object' && only.props?.href && isVideoUrl(only.props.href)) {
    return only.props.href;
  }
  // Bare URL text
  if (typeof real[0] === 'string' && isVideoUrl(real[0].trim())) return real[0].trim();
  return null;
}

export default function MarkdownContent({ content }: { content: string }) {
  return (
    <div className="md-content">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw, rehypeSlug, [rehypeSanitize, schema]]}
        components={{
          img: ({ src, alt }) => (
            <img
              src={typeof src === 'string' ? src : ''}
              alt={alt ?? ''}
              loading="lazy"
              style={{ maxWidth: '100%', height: 'auto', borderRadius: 12, margin: '1.5rem 0', display: 'block' }}
            />
          ),
          a: ({ href, children }) => {
            if (href && isVideoUrl(href)) return <VideoEmbed url={href} />;
            // rehype-sanitize prefixes every id with "user-content-" (anti-clobbering),
            // so in-page links must point at the prefixed id. Same tab, no new window.
            if (href?.startsWith('#') && href.length > 1) {
              let id = href.slice(1);
              try { id = decodeURIComponent(id); } catch { /* keep raw */ }
              return <a href={`#${id.startsWith('user-content-') ? id : `user-content-${id}`}`}>{children}</a>;
            }
            return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
          },
          p: ({ children }) => {
            const videoUrl = extractSoleVideoUrl(children);
            if (videoUrl) return <VideoEmbed url={videoUrl} />;
            return <p>{children}</p>;
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
