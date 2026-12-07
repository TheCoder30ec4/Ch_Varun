# Design audit (T6)

Scope: public pages only (home sections, /blogs, /blog/:slug, /experience/:slug, /testimonials, 404). Admin and `src/lib/**` untouched. Method: hallmark audit scoped to targeted fixes, antislop and antislop-ui checklists, `sloplint` on `src/index.css`. The `antialgorithm` skill was not available in this environment (no Skill tool, no local copy), so the font choice below was reasoned by hand instead.

Direction kept: near-black `#0a0a0a`, warm white text, old-gold `#d4af37`, Cormorant Garamond display, mono for labels, Pong-canvas hero, corner ticks, rabbit pet. Layout, sections and content are unchanged.

## Findings and fixes

| # | Finding | Fix / decision | Why |
|---|---------|----------------|-----|
| 1 | Neither named font loaded. No `@font-face`, only a Google preconnect. Cormorant and PPSupplyMono silently fell back to `serif` and `monospace`. | Self-hosted Cormorant Garamond (latin; 400, 500, 600, 400 italic) and IBM Plex Mono (latin; 400, 500) as woff2 in `public/fonts/`, `@font-face` with `font-display: swap` in `index.css`. Stacks: `"PPSupplyMono", "IBM Plex Mono", ui-monospace…` and `"Cormorant Garamond", "Iowan Old Style", Georgia, serif`. | The type personality never rendered. Swap paints text at once. Weights match what the CSS uses (display 400/500/600 and the italic hero title). |
| 2 | PPSupplyMono is a commercial Pangram Pangram face. | Not downloaded. Kept first in the stack (renders only if the owner licenses and adds it). Fallback is IBM Plex Mono (OFL). | No free licence is clear. Plex Mono over JetBrains/Space/Geist Mono: the slab terminals sit well beside a Garamond serif, it reads as editorial rather than "developer tool", and it is not the usual AI default mono. Two weights only. |
| 3 | Blanket glassmorphism: 31 `backdrop-filter` / `backdrop-blur` declarations across ~25 classes (buttons, chips, cards, portrait labels, form, inputs, circle-menu items, timeline cards, dialog). | Down to 4: the three sticky headers of /blogs, /blog/:slug and /experience/:slug (they overlay scrolling text, so blur helps legibility) and the chat modal scrim. Everything else is a solid or hairline-bordered surface. Chat popup card (already 97% opaque) lost its 20px blur. | Glass is an accent, not a character (R-10). Over a solid ink ground blur on small chips did nothing but add GPU cost. |
| 4 | Three.js "liquid gradient" fixed behind every public page (copied-looking component, custom cursor ring, 480 kB three chunk, always running). | Removed from `App.tsx`. Public pages sit on the solid ink ground. Component file left in place because `AdminLogin.tsx` (out of scope) imports it. | Template tell, constant GPU load, no reduced-motion handling, and it hid the actual hero (Pong canvas). Note: the three chunk still ships for the admin login route only (lazy). |
| 5 | `demo.tsx` is the shadcn demo name for the real site layout, with lucide icons in the nav. | File name kept (renaming touches imports for no visitor benefit). Lucide imports removed from it and from the circle menu; items now show mono numerals `01`..`07`. | Same thin-stroke icon set as every AI site (R-04). Numerals match the mono voice and the numbered `.num` headings already in the site. |
| 6 | Circle menu: pill bubble with glass, emoji, joke copy ("zero bugs* (*allegedly)", "words words words"), copy keyed by array index (shifted wrong once testimonials appeared). | Kept the radial menu (a real, working, distinctive interaction; keyboard reachable). Bubble is now a solid 4px-radius label whose text comes from each item (`hint`), so it follows the item whatever the list is. Closed-state items are `tabIndex=-1`. | Emoji and jokes read as generated. Index-keyed copy was a latent bug. Hidden items were reachable by Tab while invisible. |
| 7 | Lottie trigger loops forever. | Kept (identity). Loop and autoplay off under `prefers-reduced-motion`. | Honour the preference. |
| 8 | Contrast: text tokens `--color-text-35/40/50` were 0.35/0.40/0.50 alpha white (about 3.3, 3.8, 5.3:1 on `#0a0a0a`); many hard-coded `color: rgba(255,255,255,0.2-0.45)` in detail pages and CSS. | Tokens raised to 0.55 / 0.60 / 0.68 (all above 5:1). Hard-coded low-alpha text colours rewritten to 0.60. Gold `#d4af37` on `#0a0a0a` is about 9:1, kept. | WCAG AA 4.5:1 for normal text. |
| 9 | Focus: several inputs set `outline: none` and relied on a border-colour change. No global focus ring. | One `:focus-visible` rule: 2px gold outline, 3px offset, on links, buttons, fields, summaries, tabindex and role=button. | Keyboard users need a visible indicator (R-32). |
| 10 | Tap targets under 44px (socials, bubble dismiss, topbar resume link, CTA buttons). | `@media (pointer: coarse)` sets 44px minimum on those. Circle menu items are 46px. Detail "View original" link gets vertical padding. | R-03. |
| 11 | Reduced motion: only a CSS blanket rule. Pong loop, rabbit hops, Lottie and three.js ignored it. | Pong paints one static frame (and repaints on resize). Rabbit pet does not start. Lottie does not loop. Topbar pulse removed. Smooth scroll off. Three.js gone from public pages. | R-39. |
| 12 | `src/styles/tailwind.css` used Tailwind v3 `@tailwind` directives. `index.css` already has `@import "tailwindcss"` (v4). | File deleted and its import removed from `main.tsx`. Build passes. | Dead and wrong for v4; double-processing. |
| 13 | Topbar brand dot pulsed forever and marked nothing. | Static gold dot, no glow, no loop. The "AVAILABLE" dot stays, it marks a real setting (`open_to_work`). | Decorative status dot (antislop-ui). |
| 14 | 404 page: remote Lottie, cursive title in a font that is not loaded, "Page Not Found / Go Home". | Serif 404 numeral in gold, plain heading "Nothing at this address", one sentence, one button "Back to the homepage". Now a `<main>` with an `h1`. No remote asset. | Brought in line with the display serif and ink/gold palette. |
| 15 | Testimonials page: 16px-radius translucent cards, small sans quote, "What people say about working with me". | Solid `#111113` cards with hairline border and `--radius-md`, quote in the display serif, sub "In their words", role/company joined with a comma not a middle dot, link has a taller hit area. | Matches the rest of the site. Content still comes from the API; nothing invented. |
| 16 | `transition: all` (3 rules), `overflow-x: hidden` on html/body (breaks sticky), pure `#fff` headings. | Explicit transition lists, `overflow-x: clip`, text token. | Hallmark floor items. |
| 17 | Copy: em dashes in visible text (hero h1, About seed, Privacy list), "scroll · explore", emoji and jokes in the menu bubble. | Replaced with commas/colons, "Scroll to explore", plain hints. `document.title` strings with em dashes left: they belong to the SEO owner. | antislop R-02, middle-dot rule. |
| 18 | `::selection` unthemed, wrapped heads unbalanced. | Gold selection on ink, `text-wrap: balance` on h1-h3. | Finish details. |
| 19 | Favicon: `public/favicon.svg` (gold "vc" monogram in a ink rounded square, from a recent master commit) is already specific to the owner. | Kept unchanged. | Not generic. |

## Deliberate keeps

- Radial circle menu: working, keyboard reachable, ties to the site's character. Now plain and honest, not removed.
- Uppercase tracked mono labels (nav, topbar, tags): this is the site's identity motif. Hallmark flags 34 selectors for it. Kept; the contrast fix makes them legible.
- Pong hero, corner ticks, rabbit pet, centred hero: identity, per brief.
- 404 numeral in gold at display size: single use of the accent at the key moment.

## Not done (needs a larger pass)

- `sloplint` still reports 59 literal colours outside `:root` (floor rule 1), 34 tracked-caps labels, and the stamp format on line 1 of `index.css`. These are a token refactor of a ~3300 line stylesheet, not a targeted fix.
- Detail pages carry inline `<style>` blocks with the same literal colours.
- `.nav-rail` CSS is unused (no component renders it); safe to delete later.
- `flow-gradient-hero-section.tsx` stays until the admin login stops importing it.
- No visual regression run (no Playwright in this environment); changes verified by lint and build only.

## Counts

- `backdrop-filter` / `backdrop-blur` declarations: 31 before, 4 after (3 sticky headers, 1 modal scrim).
- Font files: 6 woff2, about 122 kB total, none preloaded (see report: `index.html` is not ours).
