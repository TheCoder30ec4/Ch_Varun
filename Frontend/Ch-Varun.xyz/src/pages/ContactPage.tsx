import { useState, type FormEvent } from 'react';
import { ApiError, api } from '../lib/api';

type FormState = {
  name: string;
  email: string;
  message: string;
};

export default function ContactPage() {
  const [form, setForm] = useState<FormState>({ name: '', email: '', message: '' });
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');

  const isSending = status === 'sending';

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    if (status !== 'sending') {
      setStatus('idle');
      setFeedback('');
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus('sending');
    setFeedback('');

    try {
      await api.contact.send({
        name: form.name.trim(),
        email: form.email.trim(),
        message: form.message.trim(),
      });
      setForm({ name: '', email: '', message: '' });
      setStatus('sent');
      setFeedback("Thanks for reaching out. I've sent you a confirmation email.");
    } catch (err) {
      setStatus('error');
      setFeedback(
        err instanceof ApiError && err.status === 422
          ? 'Please check your name, email, and message before sending.'
          : 'Could not send your message right now. Please email me directly.',
      );
    }
  }

  return (
    <div className="contact">
      <div className="contact-wrap">
        {/* Left — headline + direct links */}
        <div className="contact-left">
          <h2>
            Let's build
            <br />
            something <em>good.</em>
          </h2>
          <p className="lead">
            Have a project in mind, want to collaborate, or just want to say hi?
            I'd love to hear from you.
          </p>

          <a
            href="mailto:varun30ec4@gmail.com"
            className="email"
          >
            varun30ec4@gmail.com
            <span className="arrow">↗</span>
          </a>

          <div className="contact-channels">
            <a
              href="https://github.com/TheCoder30ec4"
              target="_blank"
              rel="noreferrer"
              className="channel"
            >
              <span className="k">GitHub</span>
              <span className="v">@TheCoder30ec4</span>
            </a>
            <a
              href="https://www.linkedin.com/in/ch-varun/"
              target="_blank"
              rel="noreferrer"
              className="channel"
            >
              <span className="k">LinkedIn</span>
              <span className="v">in/chvarun</span>
            </a>
            <a
              href="https://twitter.com/chvarun"
              target="_blank"
              rel="noreferrer"
              className="channel"
            >
              <span className="k">X / Twitter</span>
              <span className="v">@chvarun</span>
            </a>
          </div>
        </div>

        {/* Right — form */}
        <form
          className="contact-form"
          onSubmit={handleSubmit}
        >
          <h3>Send a message</h3>

          <div className="field">
            <label htmlFor="contact-name">Name</label>
            <input
              id="contact-name"
              type="text"
              placeholder="Your name"
              value={form.name}
              onChange={(event) => updateField('name', event.target.value)}
              required
              minLength={2}
              maxLength={120}
              disabled={isSending}
            />
          </div>

          <div className="field">
            <label htmlFor="contact-email">Email</label>
            <input
              id="contact-email"
              type="email"
              placeholder="your@email.com"
              value={form.email}
              onChange={(event) => updateField('email', event.target.value)}
              required
              disabled={isSending}
            />
          </div>

          <div className="field">
            <label htmlFor="contact-message">Message</label>
            <textarea
              id="contact-message"
              placeholder="Tell me about your project..."
              rows={4}
              value={form.message}
              onChange={(event) => updateField('message', event.target.value)}
              required
              minLength={10}
              maxLength={4000}
              disabled={isSending}
            />
          </div>

          {feedback && (
            <p className={`form-status ${status === 'error' ? 'error' : 'success'}`} role="status">
              {feedback}
            </p>
          )}

          <button className="submit" type="submit" disabled={isSending}>
            {isSending ? 'Sending...' : 'Send Message'}
            <span className="arrow">→</span>
          </button>
        </form>
      </div>
    </div>
  );
}
