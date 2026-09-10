import { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { sessionId } from '../../lib/analytics';

// The chat Worker holds the API key, so the browser never sees it. Separate
// from the snapshot Worker so the assistant can be deployed independently.
const CHAT_URL = (import.meta.env.VITE_CHAT_URL ?? '').trim().replace(/\/+$/, '') || '/chat';

interface Message {
  role: 'user' | 'bot';
  text: string;
}

const suggestions = [
  'What do you do?',
  'Tell me about your projects',
  'How can I reach you?',
];

export default function ChatPopup({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'bot',
      text: "Hey! I'm Varun's AI assistant. Ask me anything about his work, skills, or experience.",
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleSend = async (text?: string) => {
    const msg = text || input.trim();
    if (!msg || isTyping) return;

    const next: Message[] = [...messages, { role: 'user', text: msg }];
    setMessages(next);
    setInput('');
    setIsTyping(true);

    try {
      const res = await fetch(CHAT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Send recent turns so follow-up questions keep their context. The
        // greeting is UI-only, so it is not part of the model's history.
        body: JSON.stringify({
          session_id: sessionId(),
          messages: next.slice(1).map((m) => ({
            role: m.role === 'bot' ? 'assistant' : 'user',
            content: m.text,
          })),
        }),
      });

      const data = await res.json().catch(() => ({}));
      const reply = res.ok && data.reply
        ? data.reply
        : data.error ||
          "I couldn't reach the assistant just now — you can email Varun at varun30ec4@gmail.com.";
      setMessages((prev) => [...prev, { role: 'bot', text: reply }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'bot', text: "I'm having trouble connecting. Try again shortly, or email varun30ec4@gmail.com." },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="chat-popup-overlay" onClick={onClose}>
      <div
        className="chat-popup"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="chat-popup-header">
          <div className="chat-popup-title">
            <span className="eyebrow">
              <span className="live-dot" />
              AI Assistant
            </span>
          </div>
          <button
            className="chat-popup-close"
            onClick={onClose}
            aria-label="Close chat"
          >
            ✕
          </button>
        </div>

        {/* Messages */}
        <div className="chat-popup-messages">
          {messages.map((msg, i) => (
            <div key={i} className={`bubble ${msg.role}`}>
              {msg.role === 'bot' ? (
                // Only the assistant's text is markdown. User input stays
                // literal so typing **hi** shows as typed.
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    a: ({ href, children }) => (
                      <a href={href} target="_blank" rel="noopener noreferrer">
                        {children}
                      </a>
                    ),
                  }}
                >
                  {msg.text}
                </ReactMarkdown>
              ) : (
                msg.text
              )}
            </div>
          ))}
          {isTyping && (
            <div className="bubble bot">
              <span className="typing">
                <span /><span /><span />
              </span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Suggestions */}
        {messages.length <= 2 && (
          <div className="suggestions">
            {suggestions.map((s) => (
              <button key={s} onClick={() => handleSend(s)}>
                {s}
              </button>
            ))}
          </div>
        )}

        {/* Input */}
        <div className="chat-input">
          <input
            type="text"
            placeholder="Type a message..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          />
          <button className="send" onClick={() => handleSend()}>
            Send
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
