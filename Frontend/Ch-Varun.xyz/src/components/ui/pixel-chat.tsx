import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ChatServerError, streamChat, type ChatTurn } from '../../lib/chat';

const GREETING = "Hey! I'm Varun's AI. Ask me anything about his work.";
const FALLBACK = "I'm having trouble connecting. Try again shortly, or email varun30ec4@gmail.com.";
const suggestions = ['What do you do?', 'Tell me about your projects', 'How can I reach you?'];

export default function PixelChat({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [status, setStatus] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  // Closing the chat stops any answer still streaming in.
  useEffect(() => {
    if (!open) abortRef.current?.abort();
  }, [open]);

  // Stop the stream when the chat unmounts.
  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [turns, waiting, open]);

  const send = async (text?: string) => {
    const msg = (text ?? input).trim();
    if (!msg || waiting) return;
    const next: ChatTurn[] = [...turns, { role: 'user', content: msg }];
    setTurns([...next, { role: 'assistant', content: '' }]);
    setInput('');
    setStatus('');
    setWaiting(true);

    const controller = new AbortController();
    abortRef.current = controller;
    let received = '';

    // Appends text to the bot message that is currently last in the log.
    const append = (text: string) => {
      received += text;
      setTurns((prev) => prev.map((t, i) => (i === prev.length - 1 ? { ...t, content: t.content + text } : t)));
    };

    try {
      await streamChat(next, { onDelta: append, onStatus: setStatus, signal: controller.signal });
      if (!received) append(FALLBACK);
    } catch (err) {
      if (controller.signal.aborted) {
        // Drop the empty placeholder so no dots are left behind.
        if (!received) setTurns((prev) => prev.slice(0, -1));
        return;
      }
      if (err instanceof ChatServerError) {
        append(received ? `\n\n${err.message}` : err.message);
      } else {
        append(received ? `\n\n${FALLBACK}` : FALLBACK);
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setStatus('');
      setWaiting(false);
    }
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
        {turns.map((t, i) => {
          if (t.role === 'user') return <div key={i} className="pixel-chat-msg user">{t.content}</div>;
          // Empty bot message = reply not started yet: show the thinking dots and latest status.
          if (!t.content) {
            return (
              <div key={i} className="pixel-chat-msg bot">
                <span className="pixel-chat-dots" aria-label="Thinking">…</span>
                {status && <span style={{ opacity: 0.6, fontSize: '0.85em', marginLeft: 8 }}>{status}</span>}
              </div>
            );
          }
          return bot(t.content, i);
        })}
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
