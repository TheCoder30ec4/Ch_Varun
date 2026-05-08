import type { CSSProperties } from 'react';
import { motion } from 'framer-motion';

interface Testimonial {
  text: string;
  image: string;
  name: string;
  role: string;
}

const testimonials: Testimonial[] = [
  {
    text: "Varun built our LLM-powered search in record time. His understanding of RAG pipelines and production constraints is genuinely rare for someone his age.",
    image: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=150&h=150",
    name: "Priya Sharma",
    role: "CTO, DataStack AI",
  },
  {
    text: "One of the sharpest engineers I've worked with. Varun shipped a full-stack dashboard in two weeks that would have taken our team a month.",
    image: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&q=80&w=150&h=150",
    name: "Arjun Mehta",
    role: "Engineering Lead, Nexus Labs",
  },
  {
    text: "He doesn't just write code — he thinks about systems. Our backend latency dropped 40% after Varun refactored the inference pipeline.",
    image: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=150&h=150",
    name: "Sara Qureshi",
    role: "Head of Product, Finly",
  },
  {
    text: "Varun's work on our React frontend was clean, performant, and fully accessible. He takes ownership like a founding engineer.",
    image: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=150&h=150",
    name: "Rohan Kapoor",
    role: "Founder, Buildfast",
  },
  {
    text: "We brought Varun in as a freelancer and ended up extending the contract three times. Reliable, fast, and excellent communicator.",
    image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150&h=150",
    name: "Nadia Islam",
    role: "Project Manager, CloudOps",
  },
  {
    text: "The ML pipeline he built processes 10M events/day without breaking a sweat. Well-architected and thoroughly documented.",
    image: "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&q=80&w=150&h=150",
    name: "Kavya Reddy",
    role: "Data Lead, Sightline",
  },
  {
    text: "Varun helped us go from prototype to production in 6 weeks. His full-stack breadth — React, FastAPI, Docker — saved us from hiring three people.",
    image: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=150&h=150",
    name: "Farhan Siddiqui",
    role: "CEO, Loopback Tech",
  },
  {
    text: "Great instincts for user experience on top of solid engineering. Our users noticed the difference immediately after his UI overhaul.",
    image: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=150&h=150",
    name: "Sneha Bose",
    role: "Design Lead, Pixel Studio",
  },
  {
    text: "Varun integrated three third-party APIs in a day that our previous contractor couldn't finish in a sprint. Highly recommend.",
    image: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&q=80&w=150&h=150",
    name: "Hassan Ali",
    role: "CTO, Mergekit",
  },
];

const firstColumn = testimonials.slice(0, 3);
const secondColumn = testimonials.slice(3, 6);
const thirdColumn = testimonials.slice(6, 9);

function TestimonialsColumn({ testimonials, duration = 10, className, style }: { testimonials: Testimonial[]; duration?: number; className?: string; style?: CSSProperties }) {
  return (
    <div className={className} style={{ overflow: 'hidden', ...style }}>
      <motion.ul
        animate={{ translateY: '-50%' }}
        transition={{ duration, repeat: Infinity, ease: 'linear', repeatType: 'loop' }}
        style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingBottom: 20, listStyle: 'none', margin: 0, padding: 0 }}
      >
        {[0, 1].map(idx => (
          testimonials.map(({ text, image, name, role }, i) => (
            <motion.li
              key={`${idx}-${i}`}
              aria-hidden={idx === 1 ? 'true' : 'false'}
              whileHover={{ scale: 1.03, y: -6, transition: { type: 'spring', stiffness: 400, damping: 17 } }}
              style={{
                padding: '24px',
                borderRadius: 20,
                border: '1px solid rgba(255,255,255,0.07)',
                background: 'rgba(255,255,255,0.03)',
                backdropFilter: 'blur(8px)',
                maxWidth: 300,
                width: '100%',
                cursor: 'default',
                userSelect: 'none',
              }}
            >
              <blockquote style={{ margin: 0, padding: 0 }}>
                <p style={{ color: 'rgba(255,255,255,0.5)', lineHeight: 1.7, fontSize: 13, margin: 0 }}>
                  "{text}"
                </p>
                <footer style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 18 }}>
                  <img
                    width={36} height={36}
                    src={image} alt={`Photo of ${name}`}
                    style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover', border: '1px solid rgba(212,175,55,0.3)' }}
                  />
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <cite style={{ fontWeight: 600, fontStyle: 'normal', color: '#fff', fontSize: 13, lineHeight: 1.3 }}>{name}</cite>
                    <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', marginTop: 2 }}>{role}</span>
                  </div>
                </footer>
              </blockquote>
            </motion.li>
          ))
        ))}
      </motion.ul>
    </div>
  );
}

export default function TestimonialsSection() {
  return (
    <section style={{ padding: '80px 0', position: 'relative', overflow: 'hidden' }}>
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        style={{ maxWidth: 1100, margin: '0 auto', padding: '0 24px' }}
      >
        {/* Header */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 56 }}>
          <span style={{
            border: '1px solid rgba(212,175,55,0.3)',
            padding: '4px 16px', borderRadius: 100,
            fontSize: 11, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase',
            color: 'var(--color-accent)', background: 'rgba(212,175,55,0.06)',
          }}>
            Testimonials
          </span>
          <h2 style={{
            fontSize: 'clamp(2rem, 5vw, 3rem)',
            fontWeight: 700, letterSpacing: '-0.03em',
            color: '#fff', margin: '20px 0 12px', textAlign: 'center',
          }}>
            What people say
          </h2>
          <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: 15, textAlign: 'center', maxWidth: 400, lineHeight: 1.6, margin: 0 }}>
            Feedback from engineers, founders, and teams I've worked with.
          </p>
        </div>

        {/* Columns */}
        <div
          style={{
            display: 'flex', justifyContent: 'center', gap: 20,
            maxHeight: 700, overflow: 'hidden',
            maskImage: 'linear-gradient(to bottom, transparent, black 10%, black 90%, transparent)',
            WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 10%, black 90%, transparent)',
          }}
        >
          <TestimonialsColumn testimonials={firstColumn} duration={18} />
          <TestimonialsColumn testimonials={secondColumn} duration={22} style={{ display: 'none' }} className="md-col" />
          <TestimonialsColumn testimonials={thirdColumn} duration={20} style={{ display: 'none' }} className="lg-col" />
        </div>

        <style>{`
          @media (min-width: 768px) { .md-col { display: block !important; } }
          @media (min-width: 1024px) { .lg-col { display: block !important; } }
        `}</style>
      </motion.div>
    </section>
  );
}
