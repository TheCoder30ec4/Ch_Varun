import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import PixelChat from './pixel-chat'

/*
 * Pixel story behind (and on top of) the home scroll.
 *
 * Back layer: Hyderabad drawn at a coarse pixel grid, lit for the hour on the topbar clock (IST),
 * with the sky blended continuously between keyframes so the change through the day is smooth.
 * Front layer: Varun's AI, a small sprite that stands on the real page elements — the roof of a
 * tower on the landing, the portrait and the GitHub calendar in About, the top edge of each
 * experience card, the empty preview boxes in Projects, the street in Blogs, the contact form.
 * Clicking it opens the chat; the bubble above it carries the section's chat prompt.
 */

type Ctx = CanvasRenderingContext2D
type RGB = [number, number, number]
type Act = 'idle' | 'walk' | 'train' | 'fight' | 'craft' | 'share' | 'wave' | 'jump'
type Target = { key: string; x: number; y: number; act: Act; face?: 1 | -1; swing?: number }
type Rect = DOMRect

const IST_OFFSET = 5.5
const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
const ease = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k) }
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
const hex = (s: string): RGB => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)]
const mix = (a: RGB, b: RGB, k: number): RGB => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]
const rgb = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`
const seeded = (n: number) => { let s = n; return () => (s = (s * 16807) % 2147483647) / 2147483647 }

/* ---------------------------------------------------------------- palette */

const PAL: Record<string, string> = {
  k: '#101014', h: '#24160f', s: '#c98b5e', c: '#3ee6d6', r: '#ff6b4a', g: '#d4af37', G: '#8f6d1a',
  p: '#2c3d4f', b: '#151515', w: '#f4efe6', y: '#f2c14e', e: '#d8433a', o: '#7a2a20', n: '#5c6670',
  m: '#39d353', t: '#2a9d8f', a: '#e07a5f',
}
const GEMS = ['#3ee6d6', '#f2c14e', '#ff6b4a', '#7ee081', '#f4efe6']

/* -------------------------------------------------------------- sky by hour */

// [hour, sky top, sky bottom, daylight 0..1, warm low-sun glow 0..1]
const SKY: [number, string, string, number, number][] = [
  [0, '#05080d', '#0f1a22', 0, 0],
  [4.6, '#070b12', '#16202a', 0, 0],
  [5.6, '#1c2a3a', '#7a4a3a', 0.2, 0.4],
  [6.5, '#4f7a96', '#ffb070', 0.6, 0.9],
  [8, '#78b4d6', '#ffd9a0', 0.9, 0.3],
  [12, '#8fc7e8', '#e9f2f2', 1, 0],
  [15.5, '#7fb6d6', '#f3dcae', 0.95, 0.15],
  [17.4, '#6a8fb0', '#ffb066', 0.8, 0.7],
  [18.3, '#3e5a72', '#ff7a3a', 0.55, 1],
  [19.1, '#1f2d3d', '#c2512e', 0.25, 0.6],
  [19.9, '#0c1520', '#3a2a26', 0.04, 0.1],
  [24, '#05080d', '#0f1a22', 0, 0],
]
function skyAt(h: number) {
  let i = 0
  while (i < SKY.length - 2 && SKY[i + 1][0] <= h) i++
  const [h0, t0, b0, d0, g0] = SKY[i], [h1, t1, b1, d1, g1] = SKY[i + 1]
  const k = ease((h - h0) / (h1 - h0))
  return { top: mix(hex(t0), hex(t1), k), bot: mix(hex(b0), hex(b1), k), day: lerp(d0, d1, k), glow: lerp(g0, g1, k) }
}
function hourNow() {
  const forced = Number(new URLSearchParams(window.location.search).get('hour'))
  if (Number.isFinite(forced) && forced > 0 && forced < 24) return forced
  const d = new Date()
  return (d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600 + IST_OFFSET) % 24
}

/* ---------------------------------------------------------------- sprites */

const BODY = [
  '....hhhh....',
  '...hhhhhh...',
  '...hssssh...',
  '...hcccch...',
  '....ssss....',
  '...rrrrrr...',
  '...gggggg...',
  '...gGggGg...',
  '...gggggg...',
  '...GGGGGG...',
]
const LEGS: Record<string, string[]> = {
  stand: ['...pp..pp...', '...pp..pp...', '...pp..pp...', '..bbb..bbb..'],
  walk: ['...pp..pp...', '..pp....pp..', '..pp....pp..', '.bbb....bbb.'],
  jump: ['...pppppp...', '..pp....pp..', '..bb....bb..', '............'],
}
const BUG = [
  ['.o...o.', '..eee..', '.ewewe.', 'eeeeeee', '.o.o.o.'],
  ['.o...o.', '..eee..', '.ewewe.', 'eeeeeee', 'o.o.o.o'],
]
const GEM = ['..x..', '.xwx.', 'xxxxx', '.xxx.', '..x..']
const ANVIL = ['nnnnnnnn', '.nnnnnn.', '..nnnn..', '.nnnnnn.']
const ITEMS = [
  // sword
  ['..w..', '.wcw.', '.wcw.', '.wcw.', '.wcw.', '.wcw.', '.wcw.', '.wcw.', 'yyyyy', '..G..', '..G..', '..G..', '.yyy.'],
  // robot
  ['....c.....', '....n.....', '..nnnnnn..', '.nkkkkkkn.', '.nkckkckn.', '.nkkkkkkn.', '..nnnnnn..', '.gggggggg.', 'gg.gyyg.gg', 'g..gggg..g', '...g..g...', '..nn..nn..'],
  // helper drone (drawn three times)
  ['y.....y', 'kknnnkk', '..ncn..', '...k...'],
]
const PERSON = ['..hh..', '.hssh.', '.hssh.', '..ss..', '.XXXX.', 'XXXXXX', 'sXXXXs', '.XXXX.', '.pppp.', '.p..p.', '.b..b.']
const CHEST = ['.GGGGGG.', 'GyyyyyyG', 'GGGGGGGG', 'GGGyyGGG', 'GGGGGGGG']

function spr(g: Ctx, rows: string[], x: number, y: number, S: number, flip = false, sub: Record<string, string> = {}) {
  if (!rows.length) return
  const w = rows[0].length
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r]
    for (let c = 0; c < w; c++) {
      const ch = row[c]
      if (ch === '.') continue
      g.fillStyle = sub[ch] ?? PAL[ch] ?? ch
      g.fillRect(Math.round(x + (flip ? w - 1 - c : c) * S), Math.round(y + r * S), S, S)
    }
  }
}

/* ------------------------------------------------------------- the city */

type Bld = { x: number; w: number; h: number; tone: number; lit: number[]; tank: boolean; dish: boolean; sign: number }
type City = { mw: number; blds: Bld[]; stars: [number, number, number][]; hills: number[]; char: number; cyber: number; lakeA: number; lakeB: number; hero: number }

function makeCity(bw: number, bh: number): City {
  const rnd = seeded(7)
  const mw = Math.round(bw * 2.2) + 120
  const char = Math.round(bw * 0.12), cyber = Math.round(mw * 0.5), lakeA = Math.round(mw * 0.66), lakeB = Math.round(mw * 0.84)
  const hero = Math.round(bw * 0.8)
  const blds: Bld[] = []
  const busy = (x: number, w: number) =>
    (x + w > char - 4 && x < char + 40) || (x + w > cyber - 4 && x < cyber + 38) || (x + w > lakeA - 2 && x < lakeB + 2) || (x + w > hero - 12 && x < hero + 12)
  for (let x = 0; x < mw;) {
    const w = 7 + Math.floor(rnd() * 12)
    if (busy(x, w)) { x += 3; continue }
    const h = Math.round(bh * (0.1 + rnd() * rnd() * 0.32))
    const lit: number[] = []
    for (let i = 0; i < 80; i++) lit.push(rnd())
    blds.push({ x, w, h, tone: Math.floor(rnd() * 3), lit, tank: rnd() < 0.55, dish: rnd() < 0.2, sign: rnd() < 0.22 ? Math.floor(rnd() * 3) : -1 })
    x += w + (rnd() < 0.3 ? 1 + Math.floor(rnd() * 3) : 0)
  }
  const stars: [number, number, number][] = Array.from({ length: 90 }, () => [rnd(), rnd() * 0.55, rnd() * 6.3])
  const hills: number[] = []
  for (let x = 0; x < mw; x++) hills.push(Math.sin(x / 37) * 4 + Math.sin(x / 13 + 1) * 2 + (x > mw * 0.25 && x < mw * 0.36 ? 7 : 0))
  return { mw, blds, stars, hills, char, cyber, lakeA, lakeB, hero }
}

function drawCity(b: Ctx, bw: number, bh: number, city: City, cam: number, t: number, hour: number) {
  const { top, bot, day, glow } = skyAt(hour)
  const night = 1 - day
  const gy = bh - 7 // street top
  const warm = hex('#ff9a50')
  const tint = (c: RGB): RGB => (glow > 0 ? mix(c, warm, 0.35 * glow) : c)
  // 1-cell orange rim on the side facing the sun: east (left) before noon, west (right) after
  const rim = (x: number, w: number, y: number, h: number) => {
    if (glow <= 0.02) return
    b.fillStyle = `rgba(255,154,80,${0.85 * glow})`
    b.fillRect(hour < 12 ? x : x + w - 1, y, 1, h)
  }
  // sky
  const grad = b.createLinearGradient(0, 0, 0, gy)
  grad.addColorStop(0, rgb(top))
  grad.addColorStop(1, rgb(bot))
  b.fillStyle = grad
  b.fillRect(0, 0, bw, bh)
  // stars, sun, moon
  if (night > 0.2) {
    for (const [sx, sy, ph] of city.stars) {
      const a = (night - 0.2) * (0.45 + 0.55 * Math.abs(Math.sin(t / 900 + ph)))
      b.fillStyle = `rgba(244,239,230,${a * 0.8})`
      b.fillRect(Math.round(sx * bw), Math.round(sy * bh), 1, 1)
    }
  }
  const sunK = (hour - 6) / 12
  if (sunK > -0.05 && sunK < 1.05) {
    const sx = Math.round(lerp(bw * 0.08, bw * 0.92, sunK)), sy = Math.round(gy - Math.sin(clamp(sunK) * Math.PI) * bh * 0.78 - 2)
    const sun = mix(hex('#fff4c8'), hex('#ff8a3a'), clamp(glow * 1.1))
    b.fillStyle = rgb(sun, 0.12); b.fillRect(sx - 10, sy - 10, 21, 21)
    b.fillStyle = rgb(sun, 0.22); b.fillRect(sx - 8, sy - 8, 17, 17); b.fillRect(sx - 9, sy - 6, 19, 13)
    b.fillStyle = rgb(sun, 0.4); b.fillRect(sx - 6, sy - 6, 13, 13)
    b.fillStyle = rgb(sun); b.fillRect(sx - 3, sy - 5, 7, 11); b.fillRect(sx - 5, sy - 3, 11, 7); b.fillRect(sx - 4, sy - 4, 9, 9)
  }
  const moonK = ((hour + 24 - 19) % 24) / 10
  if (moonK >= 0 && moonK <= 1 && night > 0.3) {
    const mx = Math.round(lerp(bw * 0.1, bw * 0.9, moonK)), my = Math.round(bh * 0.07 + (1 - Math.sin(moonK * Math.PI)) * bh * 0.06)
    b.fillStyle = 'rgba(232,226,207,0.08)'; b.fillRect(mx - 7, my - 7, 15, 15)
    b.fillStyle = '#e8e2cf'; b.fillRect(mx - 3, my - 4, 7, 9); b.fillRect(mx - 4, my - 3, 9, 7)
    b.fillStyle = 'rgba(160,150,130,0.6)'; b.fillRect(mx - 1, my - 1, 2, 2); b.fillRect(mx + 2, my + 2, 1, 1)
  }
  // kites over the old city in daylight
  if (day > 0.3) {
    for (let i = 0; i < 3; i++) {
      const kx = Math.round(bw * (0.2 + i * 0.27) + Math.sin(t / 2100 + i * 2) * 6), ky = Math.round(bh * (0.16 + i * 0.07) + Math.sin(t / 1300 + i) * 3)
      b.fillStyle = i === 1 ? PAL.r : i === 2 ? PAL.t : PAL.y
      b.fillRect(kx, ky - 1, 1, 3); b.fillRect(kx - 1, ky, 3, 1)
      b.fillStyle = `rgba(244,239,230,${0.25 * day})`
      for (let s = 1; s < 10; s++) b.fillRect(kx + s, ky + 1 + s, 1, 1)
    }
  }
  // far: the rock ridge, with the old fort's wall on it
  const offFar = cam * (city.mw - bw) * 0.35
  const ridge = rgb(tint(mix(mix(hex('#141d24'), hex('#b09c80'), day), bot, 0.45)))
  b.fillStyle = ridge
  for (let x = 0; x < bw; x++) {
    const wx = Math.floor(x + offFar) % city.mw
    const hh = Math.round(gy - bh * 0.26 - city.hills[wx])
    b.fillRect(x, hh, 1, gy - hh)
    if (city.hills[wx] > 7 && wx % 4 < 2) b.fillRect(x, hh - 2, 1, 2)
  }
  // mid: buildings, landmarks, the lake and its bridge
  const off = Math.round(cam * (city.mw - bw))
  const bodyN = [hex('#121c24'), hex('#16222b'), hex('#1b2830')], bodyD = [hex('#c9ad86'), hex('#b8a68c'), hex('#d6c19c')]
  for (const bl of city.blds) {
    const x = bl.x - off
    if (x > bw || x + bl.w < 0) continue
    const y = gy - bl.h
    b.fillStyle = rgb(tint(mix(bodyN[bl.tone], bodyD[bl.tone], day)))
    b.fillRect(x, y, bl.w, bl.h)
    rim(x, bl.w, y, bl.h)
    let i = 0
    for (let wy = y + 2; wy < gy - 2; wy += 3) for (let wx = x + 1; wx < x + bl.w - 1; wx += 2) {
      const l = bl.lit[i++ % bl.lit.length]
      if (night > 0.25 && l < 0.38) { b.fillStyle = l < 0.08 ? `rgba(127,233,224,${night})` : `rgba(255,207,122,${night * (0.6 + l)})`; b.fillRect(wx, wy, 1, 1) }
      else if (day > 0.4 && l < 0.5) { b.fillStyle = 'rgba(60,85,95,0.55)'; b.fillRect(wx, wy, 1, 1) }
    }
    if (bl.tank) { b.fillStyle = '#0b0d10'; b.fillRect(x + 1, y - 2, 3, 2) }
    if (bl.dish) { b.fillStyle = rgb(mix(hex('#3a444c'), hex('#d8d2c4'), day)); b.fillRect(x + bl.w - 3, y - 1, 2, 1) }
    if (bl.sign >= 0 && night > 0.3) {
      const on = Math.sin(t / 700 + bl.x) > -0.6
      b.fillStyle = [PAL.c, PAL.r, PAL.y][bl.sign]
      b.globalAlpha = on ? night : night * 0.3
      b.fillRect(x + 1, y + 1, Math.max(2, bl.w - 3), 1)
      b.globalAlpha = 1
    }
  }
  // Charminar: four minarets, the arch, floodlit amber at night
  {
    const x = city.char - off
    if (x < bw && x + 39 > 0) {
      const stone = rgb(tint(mix(mix(hex('#1a2630'), hex('#d9b88c'), day), hex('#d9a75a'), night * 0.55)))
      const deep = rgb(mix(hex('#0a0f14'), hex('#6e5640'), day))
      b.fillStyle = stone
      b.fillRect(x + 5, gy - 23, 27, 23)
      b.fillRect(x + 3, gy - 27, 30, 5)
      for (const mx of [x + 2, x + 30]) {
        b.fillRect(mx, gy - 45, 5, 45)
        b.fillRect(mx - 2, gy - 33, 8, 2); b.fillRect(mx - 2, gy - 41, 8, 2)
        b.fillRect(mx, gy - 48, 5, 3); b.fillRect(mx + 2, gy - 51, 2, 3)
      }
      b.fillStyle = deep
      b.fillRect(x + 14, gy - 15, 9, 15); b.fillRect(x + 15, gy - 17, 6, 2)
      for (let i = 0; i < 5; i++) b.fillRect(x + 6 + i * 6, gy - 26, 3, 2)
      rim(x + 2, 5, gy - 45, 45); rim(x + 30, 5, gy - 45, 45)
    }
  }
  // Cyber Towers: the stepped glass curve of HITEC City
  {
    const x = city.cyber - off
    if (x < bw && x + 36 > 0) {
      const glass = mix(hex('#10262c'), hex('#6e9aa6'), day)
      for (let i = 0; i < 34; i++) {
        const hh = Math.round(bh * 0.42 * Math.sqrt(1 - ((i - 17) / 18) ** 2))
        b.fillStyle = rgb(mix(glass, hex('#0b1418'), (i % 4 === 0 ? 0.25 : 0) * (1 - day)))
        b.fillRect(x + i, gy - hh, 1, hh)
        for (let wy = gy - hh + 2; wy < gy - 1; wy += 2) {
          if (night > 0.3) { b.fillStyle = `rgba(62,230,214,${night * 0.55})`; b.fillRect(x + i, wy, 1, 1) }
          else if (i % 2) { b.fillStyle = 'rgba(232,240,236,0.25)'; b.fillRect(x + i, wy, 1, 1) }
        }
      }
    }
  }
  // the lake and the cable-stayed bridge, lit in shifting colour at night
  {
    const a = city.lakeA - off, z = city.lakeB - off
    if (a < bw && z > 0) {
      b.fillStyle = rgb(mix(hex('#0b1c24'), hex('#5f8f98'), day))
      b.fillRect(a, gy - 4, z - a, 4)
      const deck = gy - 7, py1 = Math.round(lerp(a, z, 0.3)), py2 = Math.round(lerp(a, z, 0.7))
      const lamp = [PAL.c, PAL.y, PAL.r, PAL.m][Math.floor(t / 2500) % 4]
      b.fillStyle = rgb(mix(hex('#2a343c'), hex('#d8d2c4'), day))
      b.fillRect(a, deck, z - a, 1)
      for (const px of [py1, py2]) {
        b.fillRect(px, deck - 20, 2, 20)
        for (let s = 2; s < 20; s += 3) {
          const reach = s * 1.6
          for (let k = 0; k < reach; k += 1) {
            const yy = Math.round(deck - 20 + s + (k / reach) * (20 - s))
            b.fillRect(Math.round(px - k), yy, 1, 1); b.fillRect(Math.round(px + 1 + k), yy, 1, 1)
          }
        }
      }
      if (night > 0.3) {
        b.fillStyle = lamp; b.globalAlpha = night
        for (let x = a; x < z; x += 3) b.fillRect(x, deck, 1, 1)
        b.globalAlpha = night * 0.45
        for (let x = a; x < z; x += 2) if (Math.sin(x * 1.7 + t / 300) > 0.3) b.fillRect(x, gy - 3 + ((x >> 1) % 3), 1, 1)
        b.globalAlpha = 1
      } else if (day > 0.4) {
        b.fillStyle = 'rgba(255,255,255,0.35)'
        for (let x = a; x < z; x += 2) if (Math.sin(x * 1.3 + t / 500) > 0.7) b.fillRect(x, gy - 2, 1, 1)
      }
    }
  }
  // the tower the story starts on
  const heroX = city.hero - off, heroTop = Math.round(bh * 0.5)
  if (heroX < bw + 10 && heroX > -20) {
    b.fillStyle = rgb(tint(mix(hex('#0f181e'), hex('#8fa4aa'), day)))
    b.fillRect(heroX - 8, heroTop, 16, gy - heroTop)
    b.fillRect(heroX - 9, heroTop, 18, 1)
    rim(heroX - 8, 16, heroTop, gy - heroTop)
    for (let wy = heroTop + 3; wy < gy - 2; wy += 3) for (let wx = heroX - 7; wx < heroX + 7; wx += 2) {
      if (night > 0.3 && ((wx * 7 + wy * 13) % 5) < 2) { b.fillStyle = `rgba(255,207,122,${night * 0.8})`; b.fillRect(wx, wy, 1, 1) }
      else if (day > 0.4) { b.fillStyle = 'rgba(40,60,70,0.5)'; b.fillRect(wx, wy, 1, 1) }
    }
    b.fillStyle = '#0b0d10'; b.fillRect(heroX + 5, heroTop - 6, 1, 6)
    if (Math.floor(t / 900) % 2 === 0) { b.fillStyle = '#ff4a3a'; b.fillRect(heroX + 5, heroTop - 7, 1, 1) }
  }
  // near: metro viaduct and a train
  const offNear = Math.round(cam * (city.mw - bw) * 1.4)
  const track = gy - 13
  b.fillStyle = rgb(mix(hex('#1c2329'), hex('#b8b0a2'), day))
  b.fillRect(0, track, bw, 2)
  for (let x = -((offNear % 34) + 34) % 34; x < bw; x += 34) b.fillRect(x + 10, track + 2, 3, gy - track - 2)
  const trainX = Math.round(((t * 0.02) % (bw + 160)) - 80)
  b.fillStyle = rgb(mix(hex('#c9ccc8'), hex('#eceae4'), day))
  b.fillRect(trainX, track - 4, 40, 4)
  b.fillStyle = PAL.t; b.fillRect(trainX, track - 2, 40, 1)
  b.fillStyle = night > 0.3 ? `rgba(255,236,190,${night})` : 'rgba(40,60,70,0.7)'
  for (let k = 2; k < 38; k += 3) b.fillRect(trainX + k, track - 4 + 1, 2, 1)
  // street, autos, sodium lamps
  b.fillStyle = rgb(mix(hex('#121416'), hex('#5a5550'), day))
  b.fillRect(0, gy, bw, bh - gy)
  b.fillStyle = 'rgba(230,220,190,0.35)'
  for (let x = -(offNear % 8); x < bw; x += 8) b.fillRect(x, gy + 3, 3, 1)
  for (let x = -((offNear % 40) + 40) % 40; x < bw; x += 40) {
    b.fillStyle = '#20262b'; b.fillRect(x + 5, gy - 9, 1, 9); b.fillRect(x + 5, gy - 9, 3, 1)
    if (night > 0.3) { b.fillStyle = `rgba(255,179,71,${night * 0.9})`; b.fillRect(x + 7, gy - 8, 1, 1); b.fillStyle = `rgba(255,179,71,${night * 0.12})`; b.fillRect(x + 4, gy - 7, 7, 7) }
  }
  for (let i = 0; i < 4; i++) {
    const dir = i % 2 ? -1 : 1, sp = 0.012 + i * 0.003
    const ax = Math.round((((dir * t * sp + i * 97) % (bw + 20)) + bw + 20) % (bw + 20)) - 10
    const ay = gy + (dir > 0 ? 1 : 4) - 3
    b.fillStyle = PAL.y; b.fillRect(ax + 1, ay, 5, 1)
    b.fillStyle = '#3b8a4a'; b.fillRect(ax, ay + 1, 7, 2)
    b.fillStyle = '#0b0d10'; b.fillRect(ax + 1, ay + 3, 1, 1); b.fillRect(ax + 5, ay + 3, 1, 1)
    if (night > 0.3) { b.fillStyle = '#ffe9a8'; b.fillRect(dir > 0 ? ax + 7 : ax - 1, ay + 1, 1, 1) }
  }
  // horizon glow band just above the skyline
  if (glow > 0) {
    const bandH = Math.round(bh * 0.22)
    const hg = b.createLinearGradient(0, gy - bandH - 14, 0, gy - 6)
    hg.addColorStop(0, 'rgba(255,138,58,0)')
    hg.addColorStop(1, `rgba(255,138,58,${0.32 * glow})`)
    b.fillStyle = hg
    b.fillRect(0, gy - bandH - 14, bw, bandH + 8)
  }
  return { day, glow, heroX, heroTop }
}

/* --------------------------------------------------------- the character */

function drawHero(g: Ctx, x: number, y: number, S: number, face: 1 | -1, act: Act, t: number, swing: number, gems: string[]) {
  const left = Math.round(x - 6 * S), top = Math.round(y - 14 * S), flip = face < 0
  const P = (c: number, r: number, col: string) => {
    g.fillStyle = PAL[col] ?? col
    g.fillRect(left + (flip ? 11 - c : c) * S, top + r * S, S, S)
  }
  // scarf tail streaming behind
  const flap = Math.sin(t / 140)
  for (let i = 1; i <= 3; i++) P(2 - i, 5 + (i > 1 && flap > 0 ? 1 : 0) + (i === 3 && flap < -0.5 ? -1 : 0), 'r')
  const legs = act === 'jump' ? LEGS.jump : act === 'walk' && Math.floor(t / 130) % 2 ? LEGS.walk : act === 'share' || act === 'craft' ? LEGS.stand : LEGS.stand
  spr(g, [...BODY, ...legs], left, top, S, flip, Math.floor(t / 2600) % 7 === 0 && t % 2600 < 140 ? { c: PAL.w } : {})
  // back arm
  P(2, 6, 'g'); P(2, 7, 'g'); P(2, 8, 'g'); P(2, 9, 's')
  // front arm + tool
  const phase = swing % 1
  if (act === 'fight' || act === 'train') {
    if (phase < 0.45) {
      P(9, 5, 'g'); P(9, 4, 'g'); P(9, 3, 's')
      for (let r = 2; r >= -3; r--) P(9, r, 'w')
      P(8, 2, 'y'); P(10, 2, 'y')
    } else {
      P(9, 6, 'g'); P(10, 6, 'g'); P(11, 6, 's')
      P(12, 5, 'y'); P(12, 7, 'y')
      for (let c = 12; c <= 17; c++) P(c, 6, 'w')
      if (phase < 0.7) for (let k = 0; k < 6; k++) P(12 + k, 6 - Math.round(Math.sqrt(36 - (k - 0) * (k - 0)) * 0.6), 'c')
    }
  } else if (act === 'craft') {
    if (phase < 0.5) { P(9, 5, 'g'); P(9, 4, 'g'); P(9, 3, 's'); P(9, 2, 'G'); P(8, 1, 'n'); P(9, 1, 'n'); P(10, 1, 'n') }
    else { P(9, 6, 'g'); P(10, 7, 'g'); P(11, 8, 's'); P(12, 8, 'G'); P(13, 7, 'n'); P(13, 8, 'n'); P(13, 9, 'n') }
  } else if (act === 'share') {
    P(9, 6, 'g'); P(10, 6, 'g'); P(11, 6, 's'); P(12, 5, 'y'); P(13, 5, 'y'); P(12, 4, 'y'); P(13, 4, 'y')
  } else if (act === 'wave') {
    const up = Math.floor(t / 220) % 2
    P(9, 5, 'g'); P(9 + up, 4, 'g'); P(9 + up, 3, 's')
  } else {
    P(9, 6, 'g'); P(9, 7, 'g'); P(9, 8, 'g'); P(9, 9, 's')
  }
  // collected stones orbit as power
  gems.forEach((col, i) => {
    const a = t / 700 + (i / gems.length) * Math.PI * 2
    const gx = x + Math.cos(a) * 11 * S, gy = y - 8 * S + Math.sin(a) * 3 * S
    g.fillStyle = col
    g.fillRect(Math.round(gx - S / 2), Math.round(gy - S), S, S * 2)
    g.fillRect(Math.round(gx - S), Math.round(gy - S / 2), S * 2, S)
  })
}

function pop(g: Ctx, x: number, y: number, S: number, u: number, cols = [PAL.e, PAL.y, PAL.w]) {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, d = u * 9 * S
    g.fillStyle = cols[i % cols.length]
    g.globalAlpha = 1 - u
    g.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d + u * u * 6 * S), S, S)
  }
  g.globalAlpha = 1
}

/* --------------------------------------------------------------- the component */

export interface PixelStoryProps {
  containerSelector?: string
  prompt: string | null
  onOpen: () => void
  onDismiss?: () => void
}

export default function PixelStory({ containerSelector = '.scroll-snap-container', prompt, onOpen, onDismiss }: PixelStoryProps) {
  const bgRef = useRef<HTMLCanvasElement>(null)
  const fgRef = useRef<HTMLCanvasElement>(null)
  const hitRef = useRef<HTMLButtonElement>(null)
  const bubbleRef = useRef<HTMLDivElement>(null)
  const chatRef = useRef<HTMLDivElement>(null)
  const hover = useRef(false)
  const [chatOpen, setChatOpen] = useState(false)
  const chatOn = useRef(false)
  useEffect(() => { chatOn.current = chatOpen }, [chatOpen])
  const toggleChat = () => { setChatOpen((v) => !v); onOpen() }

  useEffect(() => {
    const bg = bgRef.current, fg = fgRef.current, hit = hitRef.current
    const container = document.querySelector<HTMLElement>(containerSelector)
    if (!bg || !fg || !hit || !container) return
    const g = fg.getContext('2d'), out = bg.getContext('2d')
    const buf = document.createElement('canvas'), b = buf.getContext('2d')
    if (!g || !out || !b) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)')
    const PX = 4
    let W = 0, H = 0, S = 3, bw = 0, bh = 0, city = makeCity(10, 10), raf = 0, lastFrame = 0
    let hour = hourNow(), hourAt = 0

    // character state
    const me = { x: 0, y: 0, key: '', face: 1 as 1 | -1, jump: null as null | { x0: number; y0: number; t0: number; dur: number } }
    const seen = new Map<string, number>()
    const since = (k: string, now: number) => { if (!seen.has(k)) seen.set(k, now); return now - (seen.get(k) ?? now) }
    const crossed = new Map<string, number>()
    const gems: string[] = []
    const gemOf = new Set<number>()

    const resize = () => {
      W = window.innerWidth; H = window.innerHeight
      S = W < 700 ? 3 : W < 1100 ? 4 : 5
      bw = Math.ceil(W / PX); bh = Math.ceil(H / PX)
      buf.width = bw; buf.height = bh
      bg.width = W; bg.height = H; fg.width = W; fg.height = H
      out.imageSmoothingEnabled = false
      city = makeCity(bw, bh)
    }

    const rects = (sel: string) => Array.from(container.querySelectorAll<HTMLElement>(sel)).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0)
    const visible = (r: Rect) => r.bottom > 0 && r.top < H
    const section = () => {
      const panels = Array.from(container.querySelectorAll<HTMLElement>('[data-page-id]'))
      let id = 'home', frac = 0
      for (let i = 0; i < panels.length; i++) {
        const r = panels[i].getBoundingClientRect()
        if (r.top <= H * 0.5 && r.bottom > H * 0.5) { id = panels[i].dataset.pageId ?? 'home'; frac = i / Math.max(1, panels.length - 1) }
      }
      const total = Math.max(1, container.scrollHeight - container.clientHeight)
      return { id, frac, cam: clamp(container.scrollTop / total) }
    }

    // where the character should be, and what it does there; also draws the scene's props
    const direct = (id: string, now: number, t: number, hero: { heroX: number; heroTop: number }): Target => {
      const quick = still.matches
      if (id === 'about') {
        const cal = rects('.github-calendar-container')[0], pic = rects('.portrait')[0]
        if (cal && visible(cal) && (cal.top < H * 0.78 || !pic || pic.bottom < H * 0.3)) {
          // bugs crawl out of the contribution grid; each one squashed lights a square green
          const cx = cal.left + cal.width * (0.5 + 0.18 * Math.sin(t / 5200)), fy = cal.top + 2
          const P = 1500, n = Math.floor(t / P), u = (t % P) / P, side = n % 2 ? 1 : -1
          for (let j = 0; j < 4; j++) {
            const gx = cal.left + ((n * 37 + j * 113) % Math.max(1, cal.width - 20)) + 10
            g.fillStyle = `rgba(57,211,83,${0.5 * (1 - (u + j) / 4)})`
            g.fillRect(gx, cal.top + 16 + j * 9, 10, 10)
          }
          const reach = 70 + S * 10, bx = cx + side * lerp(reach, 8 * S, clamp(u / 0.55))
          if (u < 0.6) spr(g, BUG[Math.floor(t / 120) % 2], bx - 3.5 * S, fy - 5 * S, S, side > 0)
          else pop(g, bx, fy - 3 * S, S, (u - 0.6) / 0.4, [PAL.e, PAL.m, PAL.w])
          const wait = cx - side * (reach + 30)
          spr(g, BUG[Math.floor(t / 150) % 2], wait - 3.5 * S, fy - 5 * S, S, side < 0)
          return { key: 'cal', x: cx, y: fy, act: 'fight', face: side > 0 ? 1 : -1, swing: clamp((u - 0.35) / 0.4) * 0.99 + (u < 0.35 ? 0.1 : 0) }
        }
        if (pic) {
          // training on top of the photo: shadow drills against a straw post
          const fy = Math.max(40, pic.top + 1), x = pic.left + pic.width * 0.32
          const post = x + 22 * S
          g.fillStyle = '#7a5a2a'; g.fillRect(post, fy - 12 * S, 2 * S, 12 * S)
          g.fillStyle = '#c9a24a'; g.fillRect(post - S, fy - 10 * S, 4 * S, 5 * S)
          const sw = (t / 700) % 1
          if (sw > 0.5 && sw < 0.62) pop(g, post + S, fy - 8 * S, S, (sw - 0.5) / 0.12, [PAL.y, '#c9a24a'])
          const hop = sw > 0.85 ? Math.sin((sw - 0.85) / 0.15 * Math.PI) * 3 * S : 0
          return { key: 'pic', x, y: fy - hop, act: 'train', face: 1, swing: sw }
        }
      }
      if (id === 'experience') {
        const cards = rects('.xp-row')
        // stand on the first card edge that is below the topbar and in the upper part of the screen
        let i = cards.findIndex((r) => r.top >= 72 && r.top < H * 0.6)
        if (i < 0) i = cards.findIndex((r) => r.top <= H * 0.45 && r.bottom > H * 0.45)
        const r = cards[i]
        if (r) {
          const scrollP = clamp((H * 0.45 - r.top) / (r.height * 0.85))
          const p = quick ? 1 : Math.max(scrollP, since(`xp${i}`, now) / 7000)
          const x0 = r.left + 24, x1 = r.right - 60, fy = r.top + 1
          const x = lerp(x0, x1, clamp(p / 0.95))
          let act: Act = p < 0.95 ? 'walk' : 'idle', swing = 0
          for (const [j, bp] of [0.36, 0.66].entries()) {
            const k = `${i}-${j}`, bx = lerp(x0, x1, bp / 0.95) + 10 * S
            if (p >= bp && !crossed.has(k)) crossed.set(k, now)
            const dead = crossed.get(k)
            if (dead === undefined) spr(g, BUG[Math.floor(t / 140) % 2], bx - 3.5 * S + Math.sin(t / 300) * S, fy - 5 * S, S)
            else if (now - dead < 450) pop(g, bx, fy - 3 * S, S, (now - dead) / 450)
            if (Math.abs(p - bp) < 0.05) { act = 'fight'; swing = clamp((p - bp + 0.05) / 0.1) }
          }
          // the stone waiting at the end of the card
          const col = GEMS[i % GEMS.length]
          const gx = r.right - 40, gyy = fy - 9 * S + Math.sin(t / 300) * S
          if (p >= 0.95 && !gemOf.has(i)) { gemOf.add(i); gems.push(col); crossed.set(`gem${i}`, now) }
          const got = crossed.get(`gem${i}`)
          if (got === undefined) {
            g.fillStyle = col; g.globalAlpha = 0.25; g.fillRect(gx - 4 * S, gyy - 4 * S, 8 * S, 8 * S); g.globalAlpha = 1
            spr(g, GEM, gx - 2.5 * S, gyy - 2.5 * S, S, false, { x: col })
          } else if (now - got < 700) {
            const u = (now - got) / 700
            g.strokeStyle = col; g.lineWidth = S; g.globalAlpha = 1 - u
            g.strokeRect(x - u * 20 * S, fy - 7 * S - u * 20 * S, u * 40 * S, u * 40 * S)
            g.globalAlpha = 1
          }
          return { key: `xp${i}`, x, y: fy, act, face: 1, swing }
        }
      }
      if (id === 'works') {
        const vis = rects('.timeline .visual')
        const boxes = vis.length ? vis : rects('.timeline .entry')
        let i = boxes.findIndex((r) => r.top <= H * 0.55 && r.bottom > H * 0.45)
        if (i < 0) i = boxes.findIndex((r) => visible(r))
        const r = boxes[i]
        if (r) {
          // in the preview box when there is one; on narrow layouts, on the entry's bottom edge, right of the text
          const fy = vis.length ? Math.min(r.bottom - 14, H - 20) : Math.min(r.bottom - 2, H - 20)
          const x = vis.length ? r.left + Math.min(r.width * 0.28, 140) : r.left + r.width * 0.45
          const c = quick ? 1 : clamp(since(`w${i}`, now) / 3600)
          const ax = x + 9 * S
          spr(g, ANVIL, ax, fy - 4 * S, S)
          const kind = i % 3, item = ITEMS[kind], IS = S * 2
          const ix = Math.min(r.right - 40, x + 30 * S), rows = Math.ceil(item.length * c)
          const bob = c >= 1 ? Math.round(Math.sin(t / 400) * S) : 0
          if (kind === 2) {
            for (let d = 0; d < 3; d++) {
              const a = t / 900 + d * 2.1, dx = ix + Math.cos(a) * 18 * S * c, dy = fy - 26 * S + Math.sin(a * 1.3) * 6 * S
              spr(g, item.slice(item.length - Math.max(1, rows)), dx, dy, IS * 0.75, false, Math.floor(t / 90) % 2 ? { y: PAL.c } : {})
            }
          } else {
            const visibleRows = item.slice(item.length - rows)
            spr(g, visibleRows, ix, fy - visibleRows.length * IS + bob, IS, false, kind === 1 && Math.floor(t / 1800) % 5 === 0 ? { c: PAL.w } : {})
            if (c >= 1 && kind === 0 && Math.floor(t / 1500) % 3 === 0) { g.fillStyle = PAL.w; g.fillRect(ix + 2 * IS, fy - item.length * IS + ((t % 1500) / 1500) * 8 * IS, IS, IS) }
          }
          const ph = (t / 520) % 1
          if (c < 1 && ph > 0.5 && ph < 0.75) pop(g, ax + 4 * S, fy - 4 * S, S, (ph - 0.5) / 0.25, [PAL.y, PAL.r, PAL.w])
          return { key: `w${i}`, x, y: fy, act: c < 1 ? 'craft' : 'idle', face: 1, swing: ph }
        }
      }
      if (id === 'blogs' || id === 'testimonials') {
        // the street: hand the treasure out, one neighbour at a time
        const n = W < 700 ? 3 : 5, fy = H - 7 * PX + 1
        const cols = [PAL.t, PAL.a, PAL.y, '#7ee081', PAL.r]
        const per = 1700, el = quick ? 1e9 : since(id, now)
        const reached = id === 'testimonials' ? n : Math.min(n, Math.floor(el / per))
        const chestX = W * 0.06
        spr(g, CHEST, chestX, fy - 5 * S, S)
        if (Math.floor(t / 300) % 2) { g.fillStyle = PAL.w; g.fillRect(chestX + 2 * S + ((t / 300) % 5) * S, fy - 6 * S, S, S) }
        const xs = Array.from({ length: n }, (_, k) => W * (0.18 + k * (0.74 / n)))
        xs.forEach((px, k) => {
          const happy = k < reached
          const jump = happy ? Math.abs(Math.sin(t / 260 + k)) * 3 * S : 0
          spr(g, PERSON, px - 3 * S, fy - 11 * S - jump, S, k % 2 === 1, { X: cols[k % cols.length], h: k % 3 === 1 ? PAL.r : PAL.h })
          if (happy) { g.fillStyle = PAL.y; g.fillRect(px - S, fy - 14 * S - jump, 2 * S, 2 * S) }
        })
        if (id === 'testimonials') return { key: id, x: W * 0.5, y: fy, act: 'wave', face: 1 }
        const k = Math.min(n - 1, reached), local = (el % per) / per
        const from = k === 0 ? chestX + 10 * S : xs[k - 1] - 8 * S, to = xs[k] - 8 * S
        if (reached >= n) return { key: id, x: xs[n - 1] - 8 * S, y: fy, act: 'wave', face: -1 }
        if (local < 0.65) return { key: id, x: lerp(from, to, ease(local / 0.65)), y: fy, act: 'walk', face: 1 }
        if (local > 0.75) pop(g, xs[k], fy - 12 * S, S, (local - 0.75) / 0.25, [PAL.y, PAL.w])
        return { key: id, x: to, y: fy, act: 'share', face: 1 }
      }
      if (id === 'contact') {
        const f = rects('.contact-form')[0]
        if (f && visible(f)) return { key: 'contact', x: f.left + 36, y: Math.max(60, f.top + 1), act: 'wave', face: 1 }
        return { key: 'contact', x: W * 0.5, y: H - 30, act: 'wave', face: 1 }
      }
      // landing: on the roof of the tower, looking over the city
      const lookBack = Math.floor(t / 4200) % 3 === 2
      return { key: 'home', x: hero.heroX * PX, y: hero.heroTop * PX, act: Math.floor(t / 9000) % 4 === 3 ? 'wave' : 'idle', face: lookBack ? -1 : 1 }
    }

    const draw = (now: number) => {
      const t = still.matches ? 2000 : now
      if (now - hourAt > 30000) { hour = hourNow(); hourAt = now }
      const { id, cam } = section()
      const scene = drawCity(b, bw, bh, city, cam, t, hour)
      out.clearRect(0, 0, W, H)
      out.drawImage(buf, 0, 0, bw, bh, 0, 0, bw * PX, bh * PX)
      // keep the copy readable: a heavier veil wherever text sits, lighter over the street
      const home = id === 'home' ? 1 : 0
      const topA = home ? 0.22 : 0.42, botA = home ? 0.04 : 0.28
      const veil = out.createLinearGradient(0, 0, 0, H)
      veil.addColorStop(0, `rgba(10,10,10,${topA})`)
      veil.addColorStop(0.55, `rgba(10,10,10,${topA})`)
      veil.addColorStop(1, `rgba(10,10,10,${botA})`)
      out.fillStyle = veil
      out.fillRect(0, 0, W, H)

      g.clearRect(0, 0, W, H)
      const tgt = direct(id, now, t, scene)
      if (!me.key) { me.key = tgt.key; me.x = tgt.x; me.y = tgt.y }
      let act = tgt.act, face = tgt.face ?? me.face
      if (tgt.key !== me.key && !still.matches) {
        if (!me.jump) me.jump = { x0: me.x, y0: Math.min(Math.max(me.y, -40), H + 40), t0: now, dur: clamp(Math.hypot(tgt.x - me.x, tgt.y - me.y) * 1.1, 420, 900) }
        const u = clamp((now - me.jump.t0) / me.jump.dur)
        const k = ease(u)
        me.x = lerp(me.jump.x0, tgt.x, k)
        me.y = lerp(me.jump.y0, tgt.y, k) - Math.sin(u * Math.PI) * (60 + Math.abs(tgt.x - me.jump.x0) * 0.2)
        face = tgt.x >= me.jump.x0 ? 1 : -1
        act = 'jump'
        if (u >= 1) { me.key = tgt.key; me.jump = null; me.x = tgt.x; me.y = tgt.y; pop(g, me.x, me.y, S, 0.4, [PAL.w, PAL.n]) }
      } else {
        me.key = tgt.key; me.jump = null; me.x = tgt.x; me.y = tgt.y
      }
      if ((hover.current || chatOn.current) && act !== 'jump') act = 'wave'
      me.face = face
      drawHero(g, me.x, me.y, S, face, act, t, tgt.swing ?? 0, gems)

      // the click target and the bubble ride along with the sprite
      hit.style.transform = `translate(${Math.round(me.x - 8 * S)}px, ${Math.round(me.y - 16 * S)}px)`
      hit.style.width = `${16 * S}px`; hit.style.height = `${17 * S}px`
      const bub = bubbleRef.current
      if (bub) {
        const bx = clamp(me.x, 130, W - 130)
        bub.style.transform = `translate(${Math.round(bx)}px, ${Math.round(me.y - 17 * S)}px) translate(-50%, -100%)`
        bub.style.setProperty('--tail', `${Math.round(me.x - bx)}px`)
      }
      const chat = chatRef.current
      if (chat) {
        const cx = W < 700 ? W / 2 : clamp(me.x, 170, W - 170)
        const above = me.y > H * 0.45
        chat.style.transform = above
          ? `translate(${Math.round(cx)}px, ${Math.round(me.y - 17 * S)}px) translate(-50%, -100%)`
          : `translate(${Math.round(cx)}px, ${Math.round(me.y + 10)}px) translate(-50%, 0)`
        chat.style.setProperty('--tail', `${Math.round(me.x - cx)}px`)
        // room between the bubble's anchor and the screen edge (64px clears the top bar)
        const room = above ? me.y - 17 * S - 64 : H - me.y - 26
        chat.style.setProperty('--room', `${Math.round(room)}px`)
        chat.dataset.side = above ? 'above' : 'below'
      }
    }

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (document.hidden || now - lastFrame < 33) return
      lastFrame = now
      draw(now)
    }
    const redraw = () => draw(performance.now())

    resize()
    window.addEventListener('resize', resize)
    if (still.matches) {
      redraw()
      container.addEventListener('scroll', redraw, { passive: true })
      window.addEventListener('resize', redraw)
    } else {
      raf = requestAnimationFrame(loop)
    }
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('resize', redraw)
      container.removeEventListener('scroll', redraw)
    }
  }, [containerSelector])

  // portalled to <body>: the city must sit under the scroll container, the character over it
  return createPortal(
    <>
      <canvas ref={bgRef} aria-hidden="true" className="pixel-city" />
      <canvas ref={fgRef} aria-hidden="true" className="pixel-hero" />
      <button
        ref={hitRef}
        type="button"
        className="pixel-hit"
        aria-label="Chat with Varun's AI"
        onClick={toggleChat}
        onMouseEnter={() => (hover.current = true)}
        onMouseLeave={() => (hover.current = false)}
        onFocus={() => (hover.current = true)}
        onBlur={() => (hover.current = false)}
      />
      <div ref={bubbleRef} className={`pixel-bubble${prompt && !chatOpen ? ' on' : ''}`} role="status" aria-live="polite">
        {prompt && (
          <>
            <button type="button" className="pixel-bubble-text" onClick={onOpen}>{prompt}</button>
            {onDismiss && (
              <button type="button" className="pixel-bubble-x" aria-label="Dismiss" onClick={onDismiss}>×</button>
            )}
          </>
        )}
      </div>
      <div ref={chatRef} className="pixel-chat-wrap">
        <PixelChat open={chatOpen} onClose={() => setChatOpen(false)} />
      </div>
    </>,
    document.body,
  )
}
