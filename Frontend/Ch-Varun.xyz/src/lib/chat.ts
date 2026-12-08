import { sessionId } from './analytics';

// The chat Worker holds the API key, so the browser never sees it. Separate
// from the snapshot Worker so the assistant can be deployed independently.
const CHAT_URL = (import.meta.env.VITE_CHAT_URL ?? '').trim().replace(/\/+$/, '') || '/chat';

export type ChatTurn = { role: 'user' | 'assistant'; content: string };

export async function sendChat(history: ChatTurn[]): Promise<string> {
  try {
    const res = await fetch(CHAT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session_id: sessionId(), messages: history }),
    });
    const data = await res.json().catch(() => ({}));
    return res.ok && data.reply
      ? data.reply
      : data.error ||
          "I couldn't reach the assistant just now — you can email Varun at varun30ec4@gmail.com.";
  } catch {
    return "I'm having trouble connecting. Try again shortly, or email varun30ec4@gmail.com.";
  }
}
