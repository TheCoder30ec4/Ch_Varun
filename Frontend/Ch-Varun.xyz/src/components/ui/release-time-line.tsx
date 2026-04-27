"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Package, Calendar, Sparkles, Zap } from "lucide-react";
import { Button } from "./button";
import { motion, AnimatePresence } from "framer-motion";

export type TimeLine_01Entry = {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
  description: string;
  items?: string[];
  image?: string;
  button?: {
    url: string;
    text: string;
  };
};

export interface TimeLine_01Props {
  title?: string;
  description?: string;
  entries?: TimeLine_01Entry[];
  className?: string;
}

export const defaultEntries: TimeLine_01Entry[] = [
  {
    icon: Package,
    title: "Advanced Component Pack",
    subtitle: "Version 2.1.0 • Feb 2025",
    description:
      "Ruixen UI now ships with an advanced component pack including complex layouts, enterprise-ready data tables, and animated navigation menus.",
    items: [
      "New Data Grid with sorting, filtering, and pagination",
      "Kanban board with drag-and-drop support",
      "Animated mega menu component",
      "Masonry grid layout for galleries and portfolios",
      "Extended accessibility support across all components",
    ],
    image:
      "https://pub-940ccf6255b54fa799a9b01050e6c227.r2.dev/dashboard-gradient.png",
    button: {
      url: "https://ruixenui.com",
      text: "Explore Components",
    },
  },
  {
    icon: Sparkles,
    title: "Theme Builder & Design Tokens",
    subtitle: "Version 2.0.0 • Jan 2025",
    description:
      "We've introduced a fully customizable theme builder powered by design tokens so you can tailor Ruixen UI to match any brand identity.",
    items: [
      "Real-time theme preview in the dashboard",
      "Customizable color palettes, typography, and spacing",
      "Preset themes for quick project setup",
      "Export tokens to CSS variables or JSON",
    ],
    image:
      "https://pub-940ccf6255b54fa799a9b01050e6c227.r2.dev/featured-01.png",
  },
  {
    icon: Zap,
    title: "Motion & Interaction Update",
    subtitle: "Version 1.8.0 • Dec 2024",
    description:
      "Micro-interactions across Ruixen UI have been enhanced with Framer Motion, delivering a smoother and more engaging user experience.",
    items: [
      "Animated dropdown menus and modals",
      "Smooth transitions between pages",
      "Custom easing curves for a premium feel",
      "Reduced layout shift for better stability",
    ],
    image:
      "https://pub-940ccf6255b54fa799a9b01050e6c227.r2.dev/dashboard-02.png",
  },
  {
    icon: Calendar,
    title: "Initial Pro Release",
    subtitle: "Version 1.5.0 • Oct 2024",
    description:
      "Ruixen UI Pro is here — a premium set of components, templates, and utilities designed for production-grade applications.",
    items: [
      "Full Figma design kit",
      "Extended form components with validation",
      "Chart components with Recharts integration",
      "Ready-to-use dashboard layouts",
    ],
    image:
      "https://pub-940ccf6255b54fa799a9b01050e6c227.r2.dev/featured-06.png",
    button: {
      url: "https://ruixenui.com/pro",
      text: "View Ruixen UI Pro",
    },
  },
];

export default function TimeLine_01({
  title = "Ruixen UI Release Notes",
  description = "Stay up to date with the latest components, features, and performance enhancements in Ruixen UI — built to help you design and ship faster.",
  entries = defaultEntries,
}: TimeLine_01Props) {
  const [activeIndex, setActiveIndex] = useState(0);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const sentinelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const articleRefs = useRef<(HTMLElement | null)[]>([]);

  const setArticleRef = (el: HTMLElement | null, i: number) => {
    articleRefs.current[i] = el;
  };

  // stable setters for refs inside map
  const setItemRef = (el: HTMLDivElement | null, i: number) => {
    itemRefs.current[i] = el;
  };
  const setSentinelRef = (el: HTMLDivElement | null, i: number) => {
    sentinelRefs.current[i] = el;
  };

  useEffect(() => {
    if (!sentinelRefs.current.length) return;

    let frame = 0;
    // Add simple stabilization: a candidate index must remain best for
    // several consecutive frames before we change activeIndex. This avoids
    // flicker when two sentinels alternate near the center.
    const CANDIDATE_STABLE_FRAMES = 8;
    const candidateRef = { current: activeIndex } as { current: number };
    let stableCount = 0;

    const updateActiveByProximity = () => {
      frame = requestAnimationFrame(updateActiveByProximity);
      const centerY = window.innerHeight / 3;
      let bestIndex = 0;
      let bestDist = Infinity;
      sentinelRefs.current.forEach((node, i) => {
        if (!node) return;
        const rect = node.getBoundingClientRect();
        const mid = rect.top + rect.height / 2;
        const dist = Math.abs(mid - centerY);
        if (dist < bestDist) {
          bestDist = dist;
          bestIndex = i;
        }
      });

      if (bestIndex === candidateRef.current) {
        stableCount += 1;
      } else {
        candidateRef.current = bestIndex;
        stableCount = 1;
      }

      if (stableCount >= CANDIDATE_STABLE_FRAMES && candidateRef.current !== activeIndex) {
        setActiveIndex(candidateRef.current);
      }
    };

    frame = requestAnimationFrame(updateActiveByProximity);
    return () => cancelAnimationFrame(frame);
  }, [activeIndex]);

  useEffect(() => {
    setActiveIndex(0);
  }, []);

  // When activeIndex changes, pin the active article to the right of the viewport
  useEffect(() => {
    let mounted = true;

    const adjustPinned = () => {
      if (!mounted) return;
      const nav = document.querySelector('.bottom-nav') as HTMLElement | null;
      const navHeight = nav ? nav.getBoundingClientRect().height : 0;
      const topOffset = 120; // px from top for pinned card
      articleRefs.current.forEach((art, i) => {
        const wrap = itemRefs.current[i];
        if (!art || !wrap) return;
      if (i === activeIndex) {
        // apply smooth transitions for pinned card (avoids flicker)
        art.style.transition =
          "top 300ms ease, right 300ms ease, width 300ms ease, max-height 300ms ease, opacity 200ms ease";
        art.style.willChange = "top, right, width, max-height";

        // fix to right side and constrain height so it doesn't overlap the nav
        art.style.position = "fixed";
        art.style.right = "2rem";
        art.style.top = `${topOffset}px`;
        art.style.width = "40rem";
        art.style.zIndex = "60";
        const maxH = window.innerHeight - topOffset - navHeight - 24; // 24px margin
        art.style.maxHeight = `${Math.max(200, maxH)}px`;
        art.style.overflow = "auto";

        // preserve layout space (calculate after paint)
        requestAnimationFrame(() => {
          const h = art.getBoundingClientRect().height;
          wrap.style.minHeight = `${h}px`;
        });
      } else {
        // smooth reset back into the flow
        art.style.transition =
          "top 300ms ease, right 300ms ease, width 300ms ease, max-height 300ms ease, opacity 200ms ease";
        art.style.willChange = "";

        art.style.position = "";
        art.style.right = "";
        art.style.top = "";
        art.style.width = "";
        art.style.zIndex = "";
        art.style.maxHeight = "";
        art.style.overflow = "";
        wrap.style.minHeight = "";
      }
      });
    };

    adjustPinned();
    window.addEventListener('resize', adjustPinned);
    window.addEventListener('scroll', adjustPinned, { passive: true });

    return () => {
      mounted = false;
      window.removeEventListener('resize', adjustPinned);
      window.removeEventListener('scroll', adjustPinned);
      articleRefs.current.forEach((art, i) => {
        const wrap = itemRefs.current[i];
        if (!art || !wrap) return;
        art.style.position = "";
        art.style.right = "";
        art.style.top = "";
        art.style.width = "";
        art.style.zIndex = "";
        art.style.maxHeight = "";
        art.style.overflow = "";
        wrap.style.minHeight = "";
      });
    };
  }, [activeIndex]);

 
  // removed programmatic wheel snapping in favor of CSS scroll-snap

  return (
    <section className="py-40 font-cursive">
      <div className="container">
        <div className="mx-auto max-w-3xl">
          <h1 className="chat-page__title mb-4">
            {title}
          </h1>
          <p className="mb-6 text-base text-muted-foreground md:text-lg">
            {description}
          </p>
        </div>

        <div className="mx-auto mt-16 max-w-7xl space-y-20 md:mt-24 md:space-y-28">
          {entries.map((entry, index) => {
            const isActive = index === activeIndex;

            return (
              <div
                key={index}
                className="timeline-entry relative flex flex-col gap-6 md:grid md:grid-cols-[20rem_1fr] md:gap-20"
                ref={(el) => setItemRef(el, index)}
                aria-current={isActive ? "true" : "false"}
              >
                <section className="top-8 flex h-min w-80 shrink-0 items-center gap-4 md:sticky md:col-start-1">
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-2 rounded-lg ${
                        isActive ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                      }`}
                    >
                      <entry.icon className="h-4 w-4" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">
                        {entry.title}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {entry.subtitle}
                      </span>
                    </div>
                  </div>
                </section>

                <div
                  ref={(el) => setSentinelRef(el, index)}
                  aria-hidden
                  className="absolute -top-24 left-0 h-12 w-12 opacity-0"
                />

                <section
                  aria-current={isActive ? "true" : "false"}
                  className={
                    "flex flex-col rounded-2xl border p-6 transition-all duration-300 md:col-start-2 w-full " +
                    (isActive
                      ? "shadow-lg bg-[rgba(255,255,255,0.08)] dark:bg-[rgba(255,255,255,0.06)] backdrop-blur-md border border-[rgba(255,255,255,0.1)]"
                      : "shadow-sm bg-[rgba(255,255,255,0.03)] dark:bg-[rgba(255,255,255,0.02)] backdrop-blur-sm border border-[rgba(255,255,255,0.04)]")
                  }
                  ref={(el) => setArticleRef(el, index)}
                >
                  {entry.image && (
                    <img
                      src={entry.image}
                      alt={`${entry.title} visual`}
                      className="mb-6 w-full h-96 rounded-lg object-cover"
                      loading="lazy"
                    />
                  )}
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <h2
                        className={
                          "text-lg font-medium leading-tight tracking-tight md:text-2xl transition-colors duration-200 " +
                          (isActive ? "text-foreground" : "text-foreground/70")
                        }
                        style={{ lineHeight: 1.05 }}
                      >
                        {entry.title}
                      </h2>
                      <p
                        className={
                          "text-sm leading-relaxed md:text-base transition-all duration-300 " +
                          (isActive
                            ? "text-muted-foreground line-clamp-none"
                            : "text-muted-foreground/80 line-clamp-2")
                        }
                        style={{ marginTop: 4 }}
                      >
                        {entry.description}
                      </p>
                    </div>

                    <AnimatePresence initial={false}>
                      {isActive && (
                        <motion.div
                          key="expanded"
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.45, ease: "easeInOut" }}
                          style={{ overflow: "hidden" }}
                        >
                          <div className="space-y-4 pt-2">
                            {entry.items && entry.items.length > 0 && (
                              <div
                                className="rounded-lg p-4"
                                style={{
                                  background: "rgba(255,255,255,0.14)",
                                  border: "1px solid rgba(255,255,255,0.14)",
                                  backdropFilter: "blur(12px)",
                                  boxShadow: "0 10px 30px rgba(0,0,0,0.4)",
                                }}
                              >
                                <ul className="space-y-2">
                                  {entry.items.map((item, itemIndex) => (
                                  <li
                                    key={itemIndex}
                                    className="flex items-start gap-3 text-base text-muted-foreground"
                                  >
                                    <div className="mt-1.5 h-2 w-2 rounded-full bg-primary/60 flex-shrink-0" />
                                      <span className="leading-relaxed">{item}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {entry.button && (
                              <div className="flex justify-end">
                                <Button
                                  variant="default"
                                  size="sm"
                                  className="group hover:bg-primary hover:text-primary-foreground font-normal transition-all duration-200"
                                  asChild
                                >
                                  <a href={entry.button.url} target="_blank" rel="noreferrer">
                                    {entry.button.text}
                                    <ArrowUpRight className="ml-1.5 h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                  </a>
                                </Button>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </section>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

