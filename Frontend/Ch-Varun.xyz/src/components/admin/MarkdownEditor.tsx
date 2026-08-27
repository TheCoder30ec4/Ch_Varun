// Controlled markdown editor for the blog form. Toolbar to upload images/GIFs
// (uploaded to the backend, inserts ![alt](url)) and to insert a video embed
// link (YouTube/Vimeo/direct — no file upload). Write/Preview tabs.
import { useRef, useState } from 'react';
import { Image as ImageIcon, Film, Eye, Pencil, Loader2 } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import MarkdownContent from '../ui/MarkdownContent';

const ACCEPTED_IMAGE = 'image/png,image/jpeg,image/gif,image/webp,image/svg+xml,image/avif';

const ta: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box', minHeight: 280,
  padding: '12px 14px', background: 'rgba(255,255,255,0.05)',
  border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10,
  color: '#fff', fontSize: 13, outline: 'none', resize: 'vertical',
  fontFamily: 'var(--font-mono, monospace)', lineHeight: 1.6,
};
const toolBtn: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px',
  borderRadius: 8, background: 'rgba(255,255,255,0.06)',
  border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.7)',
  fontSize: 12, cursor: 'pointer',
};

export default function MarkdownEditor({
  value, onChange, name,
}: { value: string; onChange: (v: string) => void; name?: string }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const [tab, setTab] = useState<'write' | 'preview'>('write');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);

  // Insert text at the caret (or replace selection).
  const insertAtCursor = (snippet: string) => {
    const el = textRef.current;
    if (!el) { onChange(value + snippet); return; }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const next = value.slice(0, start) + snippet + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const uploadFiles = async (files: FileList | File[]) => {
    setError('');
    const list = Array.from(files);
    for (const file of list) {
      if (file.type.startsWith('video/')) {
        setError('Video files cannot be uploaded. Use "Embed video" to paste a YouTube/Vimeo/video link.');
        continue;
      }
      if (!file.type.startsWith('image/')) {
        setError(`"${file.name}" is not an image.`);
        continue;
      }
      setUploading(true);
      try {
        const { url } = await api.blogs.uploadMarkdownImage(file);
        const alt = file.name.replace(/\.[^.]+$/, '');
        insertAtCursor(`\n\n![${alt}](${url})\n\n`);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Image upload failed.');
      } finally {
        setUploading(false);
      }
    }
  };

  const onFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) uploadFiles(e.target.files);
    e.target.value = '';
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) uploadFiles(e.dataTransfer.files);
  };

  const insertVideo = () => {
    const url = window.prompt('Paste a YouTube, Vimeo, or direct video (.mp4/.webm) link.\nIt will render as an embedded player on its own line:');
    if (!url) return;
    const trimmed = url.trim();
    const ok = /youtube\.com|youtu\.be|vimeo\.com/.test(trimmed) || /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(trimmed);
    if (!ok) { setError('That doesn’t look like a YouTube, Vimeo, or direct video link.'); return; }
    insertAtCursor(`\n\n${trimmed}\n\n`);
  };

  return (
    <div>
      {/* Tabs + toolbar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 4, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 9, padding: 3 }}>
          {(['write', 'preview'] as const).map(t => (
            <button key={t} type="button" onClick={() => setTab(t)} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 12px', borderRadius: 6, border: 'none', background: tab === t ? 'rgba(255,255,255,0.1)' : 'transparent', color: tab === t ? '#fff' : 'rgba(255,255,255,0.45)', fontSize: 12, fontWeight: tab === t ? 600 : 400, cursor: 'pointer', textTransform: 'capitalize' }}>
              {t === 'write' ? <Pencil style={{ width: 12, height: 12 }} /> : <Eye style={{ width: 12, height: 12 }} />}
              {t}
            </button>
          ))}
        </div>
        {tab === 'write' && (
          <div style={{ display: 'flex', gap: 8 }}>
            <input ref={fileRef} type="file" accept={ACCEPTED_IMAGE} multiple onChange={onFilePick} style={{ display: 'none' }} />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} style={toolBtn}>
              {uploading ? <Loader2 style={{ width: 13, height: 13, animation: 'spin 0.8s linear infinite' }} /> : <ImageIcon style={{ width: 13, height: 13 }} />}
              Image / GIF
            </button>
            <button type="button" onClick={insertVideo} style={toolBtn}>
              <Film style={{ width: 13, height: 13 }} /> Embed video
            </button>
          </div>
        )}
      </div>

      {error && (
        <div style={{ padding: '8px 12px', marginBottom: 8, borderRadius: 8, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#f87171', fontSize: 12 }}>{error}</div>
      )}

      {tab === 'write' ? (
        <div
          onDragOver={e => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          style={{ position: 'relative' }}
        >
          <textarea
            ref={textRef}
            name={name}
            value={value}
            onChange={e => onChange(e.target.value)}
            placeholder={'# Heading\n\nWrite **markdown**. Drag an image in, or use the toolbar.\n\nPaste a YouTube link on its own line to embed it.'}
            style={{ ...ta, borderColor: dragging ? 'var(--color-accent)' : 'rgba(255,255,255,0.1)' }}
          />
          {dragging && (
            <div style={{ position: 'absolute', inset: 0, borderRadius: 10, background: 'rgba(212,175,55,0.08)', border: '2px dashed var(--color-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-accent)', fontSize: 13, fontWeight: 600, pointerEvents: 'none' }}>
              Drop image to upload
            </div>
          )}
        </div>
      ) : (
        <div style={{ minHeight: 280, padding: '16px 18px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, maxHeight: 460, overflowY: 'auto' }}>
          {value.trim()
            ? <MarkdownContent content={value} />
            : <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: 13, margin: 0 }}>Nothing to preview yet.</p>}
        </div>
      )}
      <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', margin: '8px 0 0' }}>
        Markdown supported. Images upload to your server; video is embed-link only (no file uploads).
      </p>
    </div>
  );
}
