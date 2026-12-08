import { Suspense, lazy, useRef, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CircleMenu } from './circle-menu';
import { resolveUrl } from '../../lib/api';
import { useSiteSettings, useTaglines } from '../../lib/content';
import { trackPageView } from '../../lib/analytics';

const PixelStory = lazy(() => import('./pixel-story'));

// Load the pixel story only once the browser is idle, so it never competes with first paint.
function useIdle() {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(() => setIdle(true), { timeout: 2500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(() => setIdle(true), 1200);
    return () => window.clearTimeout(id);
  }, []);
  return idle;
}

const allNavItems = [
  { label: 'Home',       id: 'home',    icon: null },
  { label: 'About Me',   id: 'about',   icon: null },
  { label: 'Experience', id: 'experience', icon: null },
  { label: 'Projects',   id: 'works',   icon: null },
  { label: 'Testimonials', id: 'testimonials', icon: null },
  { label: 'Blogs',      id: 'blogs',   icon: null },
  { label: 'Contact Me', id: 'contact', icon: null },
];

// Fallback invitations, used until the Worker's AI-written ones arrive (or if
// generation fails). Deliberately vague about volume — the live copy is
// generated from the actual content so it can't claim projects that aren't
// there. Keyed by data-page-id so panels outside navItems are covered too.
const FALLBACK_PROMPTS: Record<string, string> = {
  home: "Hey! I'm Varun's AI. Ask me anything about his work.",
  about: "That's Varun's background. Want the short version, or the detail?",
  experience: 'Ask me what he actually did in any of these roles.',
  works: 'Ask me what he has been building lately.',
  testimonials: 'Ask me what people say about working with him.',
  blogs: 'Ask me what he has been writing about.',
  contact: 'Want to chat with me?',
};

interface SiteLayoutProps {
  children: React.ReactNode;
  onChatOpen?: () => void;
  hasTestimonials?: boolean;
}

export default function SiteLayout({ children, onChatOpen, hasTestimonials = false }: SiteLayoutProps) {
  const navItems = allNavItems.filter((n) => n.id !== 'testimonials' || hasTestimonials);
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [activeSection, setActiveSection] = useState('home');
  const { pathname } = useLocation();
  // Assistant nudge: the pixel character speaks a one-line invitation a few seconds
  // in. Dismissed for the session once the visitor engages, so it invites
  // rather than nags.
  const [showBubble, setShowBubble] = useState(false);
  const [nudgeDone, setNudgeDone] = useState(() => {
    try {
      return sessionStorage.getItem('chat_nudge_seen') === '1';
    } catch {
      return false; // private mode / storage blocked
    }
  });

  const idle = useIdle();
  const navigate = useNavigate();
  const [clock, setClock] = useState('');
  const { settings: site } = useSiteSettings();
  const taglines = useTaglines();
  const isNavigatingRef = useRef(false);

  // Live clock
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClock(now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Kolkata' }));
    };
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleScroll = () => {
      const pages = container.querySelectorAll('[data-page-id]');
      pages.forEach((page, idx) => {
        const rect = page.getBoundingClientRect();
        if (rect.top <= window.innerHeight / 2 && rect.bottom >= window.innerHeight / 2) {
          setActiveIdx(idx);
          // Sections live on one route, so record each as its own virtual page
          // view — otherwise every visit would only ever log "/".
          const id = page.getAttribute('data-page-id');
          if (id) {
            setActiveSection(id);
            trackPageView(id === 'home' ? '/' : `/${id}`);
          }
        }
      });
      isNavigatingRef.current = false;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isNavigatingRef.current) return;

      const pages = container.querySelectorAll('[data-page-id]');
      let nextIdx = activeIdx;

      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        nextIdx = Math.min(activeIdx + 1, pages.length - 1);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        nextIdx = Math.max(activeIdx - 1, 0);
      } else {
        return;
      }

      if (nextIdx !== activeIdx) {
        isNavigatingRef.current = true;
        const page = pages[nextIdx] as HTMLElement;
        if (page) page.scrollIntoView({ behavior: 'smooth' });
      }
    };

    // Run once on mount so a visitor who never scrolls is still recorded.
    handleScroll();
    container.addEventListener('scroll', handleScroll);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      container.removeEventListener('scroll', handleScroll);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeIdx]);

  // Sections are panels on "/", but /about, /works etc. are real routes so they
  // can be linked, shared and indexed. On load, jump to the panel named by the
  // URL instead of always starting at the top.
  useEffect(() => {
    const id = pathname.replace(/^\//, '') || 'home';
    const container = containerRef.current;
    if (!container) return;
    const target = container.querySelector(`[data-page-id="${id}"]`) as HTMLElement | null;
    if (!target || id === 'home') return;
    // Wait a frame so layout has settled before measuring.
    const t = requestAnimationFrame(() => target.scrollIntoView({ behavior: 'auto' }));
    return () => cancelAnimationFrame(t);
  }, [pathname]);

  // Offer a line about whatever section the visitor is reading. Re-runs on
  // each section change so the message stays relevant, but goes quiet for good
  // once they engage or dismiss it.
  useEffect(() => {
    if (nudgeDone) return;
    // Longer pause on first load — let them look before interrupting.
    const delay = activeSection === 'home' ? 6000 : 2500;
    const bubbleAt = setTimeout(() => setShowBubble(true), delay + 400);
    // Retract on its own; the wiggle keeps cycling quietly.
    const hideAt = setTimeout(() => setShowBubble(false), delay + 9000);
    return () => {
      clearTimeout(bubbleAt);
      clearTimeout(hideAt);
    };
  }, [nudgeDone, activeSection]);

  const dismissNudge = () => {
    setShowBubble(false);
    setNudgeDone(true);
    try {
      sessionStorage.setItem('chat_nudge_seen', '1');
    } catch { /* storage blocked — it just re-nudges next load */ }
  };

  const openChat = () => {
    dismissNudge();
    onChatOpen?.();
  };

  const scrollToPage = (idx: number) => {
    if (!containerRef.current) return;
    const pages = containerRef.current.querySelectorAll('[data-page-id]');
    const page = pages[idx] as HTMLElement;
    if (!page) return;
    page.scrollIntoView({ behavior: 'smooth' });
    // Keep the URL in step so the section stays shareable and the back button
    // works. replace: the deep-link effect would otherwise re-scroll us.
    const id = page.getAttribute('data-page-id');
    if (id) navigate(id === 'home' ? '/' : `/${id}`, { replace: true });
  };

  return (
    <div className="scroll-snap-container" ref={containerRef}>
      {/* Global topbar — brand, location, clock, status */}
      <div className="topbar" role="banner">
        <div className="brand">
          <span className="dot" />
          <span style={{ fontWeight: 700, color: 'var(--color-text)' }}>CH&nbsp;VARUN</span>
        </div>
        <div className="meta">
          <span>{site?.location?.toUpperCase() || 'HYDERABAD, IN'}</span>
          <span className="sep" />
          <span className="clock">{clock}</span>
          <span className="sep" />
          {site?.resume_url ? (
            <a
              href={resolveUrl(site.resume_url) ?? '#'}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--color-accent)', textDecoration: 'none', fontWeight: 600 }}
            >
              ↓ RESUME
            </a>
          ) : (site?.open_to_work ?? true) ? (
            <span style={{ color: '#22c55e' }}>● AVAILABLE</span>
          ) : null}
        </div>
      </div>

      {/* Keyboard hint */}
      <div className="cmd-hint">
        <kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd>&nbsp;Pages
      </div>

      {children}

      {/* Circle Menu — animated navigation index. Active item auto-syncs with current page on scroll. */}
      <div
        className="circle-menu-wrapper"
        style={{
          position: 'fixed',
          right: '3rem',
          top: '22%',
          transform: 'translateY(-50%)',
          zIndex: 50,
          pointerEvents: 'auto',
        }}
      >
        <CircleMenu
          items={navItems.map((n, i) => ({ label: n.label, icon: String(i + 1).padStart(2, '0'), href: '#' + n.id }))}
          activeIndex={activeIdx}
          onItemClick={(idx) => scrollToPage(idx)}
        />
      </div>

      {/* Varun's AI: the pixel character is the way into the chat. Its bubble
          carries the section's prompt; on Contact it always asks. */}
      {idle && (
        <Suspense fallback={null}>
          <PixelStory
            prompt={
              activeSection === 'contact'
                ? FALLBACK_PROMPTS.contact
                : showBubble && !nudgeDone
                  ? taglines?.[activeSection] ?? FALLBACK_PROMPTS[activeSection] ?? FALLBACK_PROMPTS.home
                  : null
            }
            onOpen={openChat}
            onDismiss={activeSection === 'contact' ? undefined : dismissNudge}
          />
        </Suspense>
      )}
    </div>
  );
}
