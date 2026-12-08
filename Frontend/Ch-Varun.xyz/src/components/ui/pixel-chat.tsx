import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { sendChat, type ChatTurn } from '../../lib/chat';

const GREETING = "Hey! I'm Varun's AI. Ask me anything about his work.";
const suggestions = ['What do you do?', 'Tell me about your projects', 'How can I reach you?'];

export default function PixelChat({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [waiting, setWaiting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [turns, waiting, open]);

  const send = async (text?: string) => {
    const msg = (text ?? input).trim();
    if (!msg || waiting) return;
    const next: ChatTurn[] = [...turns, { role: 'user', content: msg }];
    setTurns(next);
    setInput('');
    setWaiting(true);
    const reply = await sendChat(next);
    setTurns((prev) => [...prev, { role: 'assistant', content: reply }]);
    setWaiting(false);
  };

  const bot = (content: string, key: string | number) => (
    <div key={key} className="pixel-chat-msg bot">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );

  return (
    <div
      className="pixel-chat"
      role="dialog"
      aria-label="Chat with Varun's AI"
      hidden={!open}
      onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}
    >
      <div className="pixel-chat-head">
        <span>VARUN'S AI</span>
        <button type="button" className="pixel-chat-x" aria-label="Close chat" onClick={onClose}>×</button>
      </div>
      <div className="pixel-chat-log">
        {bot(GREETING, 'hi')}
        {turns.map((t, i) =>
          t.role === 'assistant' ? bot(t.content, i) : (
            <div key={i} className="pixel-chat-msg user">{t.content}</div>
          ),
        )}
        {waiting && <div className="pixel-chat-msg bot"><span className="pixel-chat-dots" aria-label="Thinking">…</span></div>}
        <div ref={endRef} />
      </div>
      {turns.length === 0 && (
        <div className="pixel-chat-chips">
          {suggestions.map((s) => (
            <button key={s} type="button" onClick={() => send(s)}>{s}</button>
          ))}
        </div>
      )}
      <form className="pixel-chat-form" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input
          ref={inputRef}
          type="text"
          value={input}
          placeholder="Type a message..."
          aria-label="Message"
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" aria-label="Send">&gt;</button>
      </form>
    </div>
  );
}
