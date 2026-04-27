import { useRef, useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';

const navItems = [
  { label: 'Home',                     id: 'home' },
  { label: 'Chat with my Assistant',   id: 'chat' },
  { label: 'About Me',                 id: 'about' },
  { label: 'Blogs',                    id: 'blogs' },
  { label: 'Experience',               id: 'works' },
  { label: 'Contact Me',               id: 'contact' },
];

interface SiteLayoutProps {
  children: React.ReactNode;
}

export default function SiteLayout({ children }: SiteLayoutProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [isNavRailVisible, setIsNavRailVisible] = useState(true);
  const lastScrollRef = useRef(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleScroll = () => {
      const scrollTop = container.scrollTop;

      // Show nav rail on scroll up, hide on scroll down
      if (scrollTop < lastScrollRef.current) {
        setIsNavRailVisible(true);
      } else if (scrollTop > lastScrollRef.current && scrollTop > 100) {
        setIsNavRailVisible(false);
      }
      lastScrollRef.current = scrollTop;

      // Detect active page via viewport position
      const pages = container.querySelectorAll('[data-page-id]');
      pages.forEach((page, idx) => {
        const rect = page.getBoundingClientRect();
        if (rect.top <= window.innerHeight / 2 && rect.bottom >= window.innerHeight / 2) {
          setActiveIdx(idx);
        }
      });
    };

    container.addEventListener('scroll', handleScroll);
    return () => container.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToPage = (idx: number) => {
    if (!containerRef.current) return;
    const pages = containerRef.current.querySelectorAll('[data-page-id]');
    const page = pages[idx] as HTMLElement;
    if (page) {
      page.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="scroll-snap-container" ref={containerRef}>
      {children}

      {/* Right-side navigation rail */}
      <nav className={`nav-rail ${isNavRailVisible ? 'visible' : 'hidden'}`}>
        {navItems.map((item, i) => (
          <button
            key={item.id}
            className={`nav-rail-item ${i === activeIdx ? 'active' : ''}`}
            onClick={() => scrollToPage(i)}
            aria-label={item.label}
            title={item.label}
          />
        ))}
      </nav>
    </div>
  );
}
