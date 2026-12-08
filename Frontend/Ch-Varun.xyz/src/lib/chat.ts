import { sessionId } from './analytics';
import { BASE as API_BASE } from './api';

// The chat backend streams its answer over SSE. Separate from the main API
// base only when VITE_CHAT_URL is set, so the assistant can be deployed on its own.
const CHAT_URL =
  (import.meta.env.VITE_CHAT_URL ?? '').trim().replace(/\/+$/, '') || `${API_BASE}/chat`;

export type ChatTurn = { role: 'user' | 'assistant'; content: string };

/** An `error` event sent by the server. Its message is safe to show to visitors. */
export class ChatServerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ChatServerError';
  }
}

type ChatEvent = { type?: string; text?: string; message?: string };

function parseDataLine(line: string): ChatEvent | null {
  if (!line.startsWith('data:')) return null;
  try {
    return JSON.parse(line.slice(5).trim()) as ChatEvent;
  } catch {
    return null;
  }
}

/** Returns true when the event is the terminal `done`. */
function handleEvent(raw: string, opts: StreamOptions): boolean {
  let done = false;
  for (const line of raw.split('\n')) {
    const ev = parseDataLine(line);
    if (!ev) continue;
    switch (ev.type) {
      case 'delta':
        if (ev.text) opts.onDelta(ev.text);
        break;
      case 'status':
        if (ev.text) opts.onStatus?.(ev.text);
        break;
      case 'error':
        throw new ChatServerError(ev.message || 'The assistant hit an error.');
      case 'done':
        done = true;
        break;
    }
  }
  return done;
}

interface StreamOptions {
  onDelta: (text: string) => void;
  onStatus?: (text: string) => void;
  signal?: AbortSignal;
}

export async function streamChat(history: ChatTurn[], opts: StreamOptions): Promise<void> {
  const res = await fetch(CHAT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sessionId(), messages: history }),
    signal: opts.signal,
  });
  if (!res.ok || !res.body) throw new Error(`Chat request failed (${res.status})`);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    // Keep any unfinished tail in the buffer until its blank-line terminator arrives.
    let sep = buffer.indexOf('\n\n');
    while (sep !== -1) {
      const event = buffer.slice(0, sep);
      buffer = buffer.slice(sep + 2);
      if (handleEvent(event, opts)) return;
      sep = buffer.indexOf('\n\n');
    }
  }

  // Stream closed: process a final event that had no trailing blank line.
  buffer += decoder.decode();
  if (buffer.trim()) handleEvent(buffer, opts);
}
