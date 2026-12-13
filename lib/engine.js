/* visiontheweb atölyesi: ekranda etkileşim için Konva, çizim için tek bir yerel 2D çizici.
   Aynı çizici indirmeyi, önizlemeyi ve tabaka küçük resimlerini üretir. */
import Konva from 'konva/lib/index.js';
import { jsPDF } from 'jspdf';
import { icon } from './icons';
import { STR } from './strings';
import * as CLOUD from './cloud';

/* ---------------- yardımcılar ---------------- */
const uid = () => 'n' + Math.random().toString(36).slice(2, 10);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const newSeed = () => Math.floor(Math.random() * 1e9);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// telefonda kısa titreşim (destekleyen tarayıcılarda; iPhone Safari desteklemez)
const buzz = (ms = 12) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* */ } };
// pencere açıkken telefonun geri tuşu sayfadan çıkmak yerine pencereyi kapatsın
const BK = { armed: false, switching: false };
/* ---------------- dışarıdan gelen veriyi denetleme ---------------- */
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const okId = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(s) && !BAD_KEYS.has(s);
const safeCol = (c, d = '#6F55E8') => (typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c) ? c : d);
const safeName = (s) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 24) : '');
const ITEM_TYPES = new Set(['photo', 'text', 'sticker', 'note']);
const isNumArr = (a, max) => Array.isArray(a) && a.length <= max && a.every((x) => Number.isFinite(x));
function cleanItem(it) {
  if (!it || typeof it !== 'object' || Array.isArray(it) || !ITEM_TYPES.has(it.type) || !okId(it.id)) return null;
  const o = {};
  for (const [k, v] of Object.entries(it)) {
    if (BAD_KEYS.has(k) || k.length > 32) continue;
    if (typeof v === 'number') { if (Number.isFinite(v)) o[k] = v; }
    else if (typeof v === 'string') o[k] = v.slice(0, k === 'text' ? 4000 : 400);
    else if (typeof v === 'boolean' || v === null) o[k] = v;
    else if (Array.isArray(v)) {
      if (v.length > 60000) continue;
      if (v.every((x) => Number.isFinite(x) || (typeof x === 'string' && x.length < 200) || isNumArr(x, 16))) o[k] = v.map((x) => (Array.isArray(x) ? x.slice() : x));
    } else if (typeof v === 'object') {
      const c = {}; for (const [a, b] of Object.entries(v)) if (!BAD_KEYS.has(a) && (Number.isFinite(b) || (typeof b === 'string' && b.length < 200))) c[a] = b;
      o[k] = c;
    }
  }
  // süsler yalnızca sitenin kendi sticker klasöründen yüklenebilir; fotoğraflar yalnızca paylaşılan kimlikle
  if (o.src != null && !(typeof o.src === 'string' && /^\/stickers\/[\w./-]+$/.test(o.src) && !o.src.includes('..'))) delete o.src;
  if (o.asset != null && !okId(o.asset)) delete o.asset;
  return o;
}
function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function isDark(hex) {
  const h = String(hex).replace('#', '');
  if (h.length < 6) return false;
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}

/* ---------------- dünya renkleri ---------------- */
const NAVY = '#2A1659', STAMP = '#FFF6E4', WHITE = '#FFFFFF', ULTRA = '#6F55E8', VERM = '#FF5A36', SAFF = '#FFE27A', EMER = '#1E8C5A';
const LILAC = '#B9A6FF', PINK = '#FFA8D2', MINT = '#A3E9C8', SKY = '#9DD7FF';
const HL = { yellow: '#FFF033', pink: '#FF70B8', green: '#7DF36B', orange: '#FFA640', blue: '#5ED3FF', lilac: '#C39BFF', coral: '#FF7A6B' };
const PALETTE = [NAVY, WHITE, STAMP, ULTRA, VERM, SAFF, EMER, PINK, MINT, SKY, LILAC];

const FORMATS = {
  wide: { r: '16:9', w: 1920, h: 1080 },
  phone: { r: '9:19.5', w: 1170, h: 2532, m: 'iPhone 12 · 13 · 14' },
  ip11: { r: '9:19.5', w: 828, h: 1792, m: 'iPhone 11 · XR' },
  ipx: { r: '9:19.5', w: 1125, h: 2436, m: 'iPhone X · XS · 11 Pro' },
  ipmini: { r: '9:19.5', w: 1080, h: 2340, m: 'iPhone 12 mini · 13 mini' },
  ip13max: { r: '9:19.5', w: 1284, h: 2778, m: 'iPhone 12 Pro Max · 13 Pro Max · 14 Plus' },
  ip15: { r: '9:19.5', w: 1179, h: 2556, m: 'iPhone 14 Pro · 15 · 15 Pro · 16' },
  ip15max: { r: '9:19.5', w: 1290, h: 2796, m: 'iPhone 14 Pro Max · 15 Plus · 15 Pro Max · 16 Plus' },
  ip17: { r: '9:19.5', w: 1206, h: 2622, m: 'iPhone 16 Pro · 17 · 17 Pro' },
  ip17max: { r: '9:19.5', w: 1320, h: 2868, m: 'iPhone 16 Pro Max · 17 Pro Max' },
  ipse: { r: '9:16', w: 750, h: 1334, m: 'iPhone SE · 8' },
  galaxy: { r: '9:19.5', w: 1080, h: 2340, m: 'Samsung Galaxy S23 · S24 · S25' },
  android: { r: '9:20', w: 1080, h: 2400, m: 'Pixel · Xiaomi · Redmi · Galaxy A' },
  pura70: { r: '9:19.8', w: 1256, h: 2760, m: 'Huawei Pura 70' },
  pura70pro: { r: '9:20.3', w: 1260, h: 2844, m: 'Huawei Pura 70 Pro · Pura 70 Ultra' },
  mate60pro: { r: '9:19.4', w: 1260, h: 2720, m: 'Huawei Mate 60 Pro' },
  p60pro: { r: '9:19.9', w: 1220, h: 2700, m: 'Huawei P60 Pro' },
  nova12: { r: '9:20', w: 1084, h: 2412, m: 'Huawei nova 11 · nova 12' },
  nova12pro: { r: '9:20.4', w: 1224, h: 2776, m: 'Huawei nova 12 Pro' },
  post: { r: '4:5', w: 1080, h: 1350 },
  square: { r: '1:1', w: 1080, h: 1080 },
  a4: { r: '297×210', w: 1754, h: 1240 },
};
const isPhone = (f) => !!(FORMATS[f] && FORMATS[f].m);
// telefondan açılınca ekranın gerçek çözünürlüğüne uyan modeli seç
function guessPhone() {
  try {
    const d = window.devicePixelRatio || 1, a = Math.round(Math.min(screen.width, screen.height) * d), b = Math.round(Math.max(screen.width, screen.height) * d);
    const hit = Object.keys(FORMATS).find((k) => FORMATS[k].m && Math.abs(FORMATS[k].w - a) <= 2 && Math.abs(FORMATS[k].h - b) <= 2);
    return hit || 'phone';
  } catch { return 'phone'; }
}
const FONTS = {
  grotesk: { fam: 'Familjen Grotesk', w: '700', st: 'normal' },
  poster: { fam: 'Big Shoulders Display', w: '900', st: 'normal' },
  serif: { fam: 'Bodoni Moda', w: '600', st: 'normal' },
  italic: { fam: 'Bodoni Moda', w: '500', st: 'italic' },
  mono: { fam: 'Courier Prime', w: '700', st: 'normal' },
  hand: { fam: 'Caveat', w: '700', st: 'normal' },
  // estetik yazılar: yalnızca seçilince yüklenir
  pacifico: { fam: 'Pacifico', w: '400', st: 'normal', lazy: true },
  dancing: { fam: 'Dancing Script', w: '700', st: 'normal', lazy: true },
  greatvibes: { fam: 'Great Vibes', w: '400', st: 'normal', lazy: true },
  sacramento: { fam: 'Sacramento', w: '400', st: 'normal', lazy: true },
  lobster: { fam: 'Lobster', w: '400', st: 'normal', lazy: true },
  youngserif: { fam: 'Young Serif', w: '400', st: 'normal', lazy: true },
  cormorant: { fam: 'Cormorant Garamond', w: '600', st: 'italic', lazy: true },
  abril: { fam: 'Abril Fatface', w: '400', st: 'normal', lazy: true },
  patrick: { fam: 'Patrick Hand', w: '400', st: 'normal', lazy: true },
  caveatbrush: { fam: 'Caveat Brush', w: '400', st: 'normal', lazy: true },
  fredoka: { fam: 'Fredoka', w: '600', st: 'normal', lazy: true },
  cherrybomb: { fam: 'Cherry Bomb One', w: '400', st: 'normal', lazy: true },
  righteous: { fam: 'Righteous', w: '400', st: 'normal', lazy: true },
  bungee: { fam: 'Bungee', w: '400', st: 'normal', lazy: true },
  monoton: { fam: 'Monoton', w: '400', st: 'normal', lazy: true },
  silkscreen: { fam: 'Silkscreen', w: '400', st: 'normal', lazy: true },
};
const fontStr = (id, size) => { const f = FONTS[id] || FONTS.grotesk; return `${f.st} ${f.w} ${size}px "${f.fam}"`; };
const POSTER = (s) => `900 ${s}px "Big Shoulders Display"`;

const BGS = {
  lilac: { base: LILAC, tex: 'grain' },
  pink: { base: PINK, tex: 'grain' },
  mint: { base: MINT, tex: 'grain' },
  butter: { base: SAFF, tex: 'grain' },
  sky: { base: SKY, tex: 'grain' },
  stamp: { base: STAMP, tex: 'grain' },
  paper: { base: '#F3E7D3', tex: 'fiber' },
  grid: { base: '#FBF6EC', tex: 'grid' },
  kraft: { base: '#C49A6C', tex: 'fiber' },
  cork: { base: '#B78657', tex: 'cork' },
  violet: { base: ULTRA, tex: 'grain', dark: true },
  night: { base: NAVY, tex: 'grain', dark: true },
  blush: { base: '#E9C6C4', tex: 'fiber' },
  moss: { base: '#B7C29C', tex: 'fiber' },
  linen: { base: '#EEE8DE', tex: 'linen' },
  ballet: { base: '#F6DADB', tex: 'grain' },
  y2k: { base: '#0A1A52', tex: 'y2k', dark: true },
  academia: { base: '#35261C', tex: 'fiber', dark: true },
  gingham: { base: '#FBEFE8', tex: 'gingham' },
  newsprint: { base: '#E7E2D6', tex: 'newsprint' },
  racing: { base: '#1F3A2E', tex: 'linen', dark: true },
  topo: { base: '#F1E6CF', tex: 'topo' },
  // düz renkler
  white: { base: '#FBFAF7', tex: 'grain' },
  cream: { base: '#FFF6E6', tex: 'grain' },
  sand: { base: '#E8D7B8', tex: 'grain' },
  peach: { base: '#FFD3B5', tex: 'grain' },
  coral: { base: '#FF8A73', tex: 'grain' },
  cherry: { base: '#D93A4A', tex: 'grain', dark: true },
  terracotta: { base: '#C8684A', tex: 'grain', dark: true },
  lemon: { base: '#FFF2A1', tex: 'grain' },
  matcha: { base: '#C9DDA0', tex: 'grain' },
  sage: { base: '#A9BFA3', tex: 'grain' },
  teal: { base: '#3E9A92', tex: 'grain', dark: true },
  babyblue: { base: '#D4E9FF', tex: 'grain' },
  ocean: { base: '#2F6FD6', tex: 'grain', dark: true },
  lavender: { base: '#E1D8FF', tex: 'grain' },
  plum: { base: '#6E3A64', tex: 'grain', dark: true },
  choco: { base: '#5A3A2A', tex: 'grain', dark: true },
  charcoal: { base: '#2A2A30', tex: 'grain', dark: true },
  // dokular ve desenler
  lined: { base: '#FDFBF5', tex: 'lined' },
  dotgrid: { base: '#FBF8F1', tex: 'dotgrid' },
  crumpled: { base: '#F1ECE3', tex: 'crumpled' },
  washi: { base: '#F7F1E4', tex: 'washi' },
  recycled: { base: '#E6DECD', tex: 'flecks' },
  watercolor: { base: '#F6F1FB', tex: 'watercolor' },
  clouds: { base: '#BFE0FF', tex: 'clouds' },
  polka: { base: '#FFE9EF', tex: 'dots' },
  hearts: { base: '#FFF0F4', tex: 'hearts' },
  stripes: { base: '#FFF7E8', tex: 'stripes' },
  check: { base: '#FFFFFF', tex: 'check' },
  tartan: { base: '#B83B3B', tex: 'tartan', dark: true },
  confetti: { base: '#FFFBF2', tex: 'confetti' },
  stars: { base: '#18204A', tex: 'stars', dark: true },
};
const GLITTER = { gold: ['#E2AE2A', '#FFF3B8', '#A8780F'], silver: ['#C3C9D4', '#FFFFFF', '#7E8696'], pink: ['#FF5FA6', '#FFD0E5', '#C92F78'], holo: null, blue: ['#3B9BFF', '#D2ECFF', '#1C56B8'], lilac: ['#9F82FF', '#E6DDFF', '#5F43CC'], mint: ['#33CF98', '#C9F6E5', '#178A62'], red: ['#E5293F', '#FFB0B9', '#9C1527'] };
// Kendi rengin: 'c:#rrggbb'
const lum = (hex) => { const v = parseInt(hex.slice(1), 16); return (0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255; };
function bgOf(id) {
  if (typeof id === 'string' && /^c:#[0-9a-f]{6}$/i.test(id)) { const base = id.slice(2); return { base, tex: 'grain', dark: lum(base) < 0.45 }; }
  return BGS[id] || BGS.lilac;
}
const MASKS = ['rect', 'round', 'circle', 'arch', 'torn', 'stamp', 'ticket', 'heart', 'star', 'flower', 'scallop', 'cloud', 'blob', 'hex', 'bubble'];
const FRAMES = ['none', 'border', 'double', 'gold', 'polaroid', 'slide', 'film'];
const DECOS = ['none', 'tape', 'corners', 'pin'];
const FILTERS = {
  none: 'none', bw: 'grayscale(1) contrast(1.12)', warm: 'sepia(.32) saturate(1.25) contrast(1.04)',
  faded: 'contrast(.82) brightness(1.08) saturate(.75)', cool: 'saturate(.9) hue-rotate(-12deg) brightness(1.03)', vivid: 'saturate(1.5) contrast(1.1)',
};
const STICKERS = [
  { kind: 'postmark', color: VERM, w: 380, h: 160 },
  { kind: 'stamp', color: VERM, w: 220, h: 220, label: '2027' },
  { kind: 'tape', color: SAFF, w: 260, h: 64 },
  { kind: 'tape', color: '#F2B5C4', w: 260, h: 64 },
  { kind: 'tape', color: '#9DB48A', w: 220, h: 56 },
  { kind: 'star', color: SAFF, w: 140, h: 140 },
  { kind: 'sparkle', color: VERM, w: 120, h: 120 },
  { kind: 'heart', color: VERM, w: 130, h: 120 },
  { kind: 'burst', color: SAFF, w: 200, h: 200, label: '2027' },
  { kind: 'arrow', color: NAVY, w: 260, h: 140 },
  { kind: 'scribble', color: VERM, w: 300, h: 200 },
  { kind: 'squiggle', color: ULTRA, w: 280, h: 60 },
  { kind: 'sun', color: SAFF, w: 180, h: 180 },
  { kind: 'flower', color: '#F2B5C4', w: 160, h: 160 },
  { kind: 'check', color: EMER, w: 140, h: 120 },
  { kind: 'pin', color: VERM, w: 70, h: 70 },
  { kind: 'bow', color: '#F2A7B8', w: 200, h: 170 },
  { kind: 'butterfly', color: '#F4B183', w: 200, h: 170 },
  { kind: 'mushroom', color: '#E07A5F', w: 160, h: 170 },
  { kind: 'fern', color: '#5F7F45', w: 150, h: 320 },
  { kind: 'window', color: '#1E5BFF', w: 380, h: 220, label: '2027.exe' },
  { kind: 'pearls', color: '#F4ECE2', w: 340, h: 120 },
  { kind: 'moon', color: SAFF, w: 150, h: 150 },
  { kind: 'lace', color: WHITE, w: 220, h: 220 },
  { kind: 'clip', color: '#B8BEC9', w: 70, h: 200 },
  { kind: 'cherry', color: '#D7263D', w: 170, h: 190 },
  { kind: 'plane', color: NAVY, w: 260, h: 140 },
  { kind: 'wax', color: '#9E1B32', w: 150, h: 150, label: 'Y' },
  { kind: 'cd', color: '#C9D6F2', w: 200, h: 200 },
  { kind: 'paper', color: WHITE, w: 200, h: 280 },
  { kind: 'swatch', color: '#D98E73', w: 160, h: 220, label: 'terracotta' },
  { kind: 'cassette', color: '#F4EDE0', w: 400, h: 260, label: '2027 · A' },
  { kind: 'cloud', color: '#D6E6FF', w: 220, h: 150 },
  { kind: 'kstar', color: '#FFD84D', w: 170, h: 170 },
  { kind: 'strawberry', color: '#F0525F', w: 150, h: 175 },
  { kind: 'cat', color: '#F6C89F', w: 180, h: 165 },
  { kind: 'bunny', color: '#FBE3EA', w: 160, h: 200 },
  { kind: 'rainbow', color: '#FF9AA2', w: 240, h: 150 },
  { kind: 'boba', color: '#E9C7A5', w: 150, h: 210 },
  { kind: 'ghost', color: '#F7F4FF', w: 160, h: 190 },
  { kind: 'frog', color: '#8FD17E', w: 190, h: 160 },
  { kind: 'bubble', color: '#FFFFFF', w: 260, h: 170 },
  { kind: 'balloon', color: '#FF6B8A', w: 150, h: 220 },
  { kind: 'locket', color: '#D9B36C', w: 160, h: 200 },
  { kind: 'perfume', color: '#F6B6CB', w: 160, h: 210 },
  { kind: 'flipphone', color: '#F7A1C4', w: 130, h: 240 },
  { kind: 'chromeheart', color: '#C9D2E3', w: 180, h: 160 },
  { kind: 'smiley', color: '#FFE14D', w: 160, h: 160 },
  { kind: 'cursor', color: '#FFFFFF', w: 120, h: 170 },
  { kind: 'loading', color: '#FF8BD1', w: 320, h: 110 },
  { kind: 'daisy', color: '#FFFFFF', w: 160, h: 160 },
  { kind: 'tulip', color: '#F27BA0', w: 120, h: 220 },
  { kind: 'bee', color: '#FFD23F', w: 190, h: 150 },
  { kind: 'teacup', color: '#F7D6E0', w: 210, h: 160 },
  { kind: 'clover', color: '#5FA052', w: 170, h: 190 },
  { kind: 'disco', color: '#C9D2E3', w: 170, h: 190 },
  { kind: 'record', color: '#F27BA0', w: 180, h: 180 },
  { kind: 'books', color: '#7A2E3A', w: 200, h: 170 },
  { kind: 'feather', color: '#F4ECDC', w: 120, h: 230 },
  { kind: 'candle', color: '#F4ECDC', w: 120, h: 220 },
  { kind: 'key', color: '#C9A45C', w: 230, h: 110 },
  { kind: 'coffee', color: '#F2E6D8', w: 190, h: 170 },
  { kind: 'lemon', color: '#FFD23F', w: 170, h: 170 },
  { kind: 'dumbbell', color: '#7C6BEA', w: 240, h: 110 },
  { kind: 'suitcase', color: '#D98E73', w: 200, h: 180 },
  { kind: 'palm', color: '#5F9E5A', w: 200, h: 230 },
  { kind: 'camera', color: '#2B2622', w: 220, h: 160 },
  { kind: 'nazar', color: '#1E4FA0', w: 170, h: 170 },
  { kind: 'strawcat', color: '#EE6F73', w: 180, h: 200 },
  { kind: 'teacat', color: '#F7C6D0', w: 220, h: 200 },
  { kind: 'cloudcat', color: '#DDEBFF', w: 240, h: 170 },
  { kind: 'fairycat', color: '#C9DDA6', w: 220, h: 220 },
  { kind: 'frogcat', color: '#9CCB86', w: 190, h: 190 },
  { kind: 'boxcat', color: '#D9A86C', w: 200, h: 200, label: 'MEOW' },
  { kind: 'lotusfrog', color: '#F4B6C2', w: 220, h: 190 },
  { kind: 'breadcat', color: '#D99A5B', w: 210, h: 170 },
  { kind: 'paw', color: '#F7A8B8', w: 160, h: 160 },
  { kind: 'icedcoffee', color: '#B07A4F', w: 140, h: 230 },
  { kind: 'matcha', color: '#A8C98A', w: 190, h: 170 },
  { kind: 'pretzel', color: '#B9773F', w: 190, h: 170 },
  { kind: 'cinnamon', color: '#D9A066', w: 170, h: 170 },
  { kind: 'cakeslice', color: '#F7DDA8', w: 200, h: 170 },
  { kind: 'jamjar', color: '#E04F5F', w: 170, h: 210 },
  { kind: 'cookie', color: '#D9A35F', w: 170, h: 170 },
  { kind: 'croissant', color: '#E3A35A', w: 220, h: 150 },
  { kind: 'pancakes', color: '#E8B36A', w: 190, h: 190 },
  { kind: 'pie', color: '#E2A65E', w: 200, h: 170 },
  { kind: 'eightball', color: '#1F1D24', w: 160, h: 160 },
  { kind: 'gingheart', color: '#E7737F', w: 180, h: 160 },
  { kind: 'tote', color: '#F4EDE0', w: 190, h: 220 },
  { kind: 'envelope', color: '#F7E8D3', w: 220, h: 160 },
  { kind: 'arttag', color: '#F4EDE0', w: 280, h: 90 },
  { kind: 'heartlabel', color: '#1E1B1E', w: 220, h: 190 },
  { kind: 'plaid', color: '#B5485A', w: 190, h: 190 },
  { kind: 'button', color: '#F4A7B9', w: 150, h: 150 },
  { kind: 'moth', color: '#E8B68A', w: 240, h: 190 },
  { kind: 'flowerstamp', color: '#9EC5E8', w: 170, h: 210 },
];
const STK_CATS = {
  kitty: ['strawcat', 'teacat', 'cloudcat', 'fairycat', 'frogcat', 'boxcat', 'lotusfrog', 'breadcat', 'paw'],
  cafe: ['icedcoffee', 'matcha', 'pretzel', 'cinnamon', 'cakeslice', 'jamjar', 'cookie', 'croissant', 'pancakes', 'pie'],
  scrap: ['eightball', 'gingheart', 'tote', 'envelope', 'arttag', 'heartlabel', 'plaid', 'button', 'moth', 'flowerstamp'],
  basic: ['postmark', 'stamp', 'tape', 'star', 'sparkle', 'heart', 'burst', 'arrow', 'scribble', 'squiggle', 'sun', 'check', 'pin', 'paper', 'clip', 'swatch'],
  cute: ['cloud', 'kstar', 'strawberry', 'cat', 'bunny', 'rainbow', 'boba', 'ghost', 'frog', 'bubble', 'balloon'],
  coquette: ['bow', 'pearls', 'lace', 'cherry', 'locket', 'perfume', 'wax'],
  y2k: ['window', 'cd', 'flipphone', 'chromeheart', 'smiley', 'cursor', 'loading', 'butterfly'],
  cottage: ['flower', 'daisy', 'tulip', 'bee', 'mushroom', 'fern', 'teacup', 'clover'],
  retro: ['disco', 'record', 'cassette'],
  academia: ['books', 'feather', 'candle', 'key', 'coffee', 'moon'],
  travel: ['plane', 'suitcase', 'palm', 'camera', 'lemon', 'dumbbell', 'nazar'],
};
const stkCat = (kind) => Object.keys(STK_CATS).find((c) => STK_CATS[c].includes(kind)) || 'basic';
// Microsoft Fluent Emoji 3D (MIT) — public/stickers/fluent
const FLUENT = {"planner":["spiral_calendar","tear-off_calendar","memo","pencil","fountain_pen","paperclip","pushpin","round_pushpin","alarm_clock","hourglass_not_done","spiral_notepad","notebook_with_decorative_cover","bookmark","clipboard","scissors","light_bulb","check_mark_button","envelope"],"love":["red_heart","pink_heart","sparkling_heart","heart_with_ribbon","two_hearts","revolving_hearts","love_letter","growing_heart","heart_with_arrow","purple_heart","kiss_mark"],"food":["hot_beverage","teacup_without_handle","bubble_tea","birthday_cake","shortcake","cupcake","doughnut","cookie","croissant","strawberry","cherries","peach","avocado","watermelon","soft_ice_cream","tropical_drink","lemon","pancakes","sushi"],"nature":["cherry_blossom","tulip","sunflower","rose","hibiscus","blossom","bouquet","four_leaf_clover","seedling","potted_plant","mushroom","herb","cactus"],"sky":["sun_with_face","sun_behind_cloud","cloud","rainbow","crescent_moon","star","glowing_star","sparkles","snowflake","umbrella_with_rain_drops","shooting_star","full_moon_face"],"animals":["cat_face","dog_face","rabbit_face","bear","panda","hamster","frog","baby_chick","unicorn","butterfly","honeybee","lady_beetle","turtle","penguin","teddy_bear","fox"],"goals":["books","open_book","graduation_cap","laptop","money_bag","trophy","1st_place_medal","gem_stone","crown","running_shoe","tennis","bicycle","droplet","airplane","luggage","camera_with_flash","beach_with_umbrella","world_map","admission_tickets","camping","house_with_garden"],"fun":["party_popper","balloon","wrapped_gift","ribbon","confetti_ball","magic_wand","crystal_ball","candle","musical_notes","headphone","artist_palette","lipstick","shopping_bags","mirror_ball"]};
const FLUENT_CATS = Object.keys(FLUENT);
const IMG_CATS = [...FLUENT_CATS];
const PACK_CREDIT = { [FLUENT_CATS[FLUENT_CATS.length - 1]]: ['fluentCredit', 'fluent'] };
Object.keys(FLUENT).forEach((cat) => FLUENT[cat].forEach((name) => STICKERS.push({ kind: 'img', src: `/stickers/fluent/${name}.png`, name, cat, color: WHITE, w: 200, h: 200 })));
const IMGS = {};
function stkImg(src, onload) {
  let im = IMGS[src];
  if (!im) { im = new Image(); im.decoding = 'async'; im.src = src; IMGS[src] = im; }
  if (!(im.complete && im.naturalWidth) && onload) im.addEventListener('load', onload, { once: true });
  return im.complete && im.naturalWidth ? im : null;
}
const NOTE_DEFS = [
  { kind: 'sticky', color: SAFF, w: 300, h: 300 },
  { kind: 'sticky', color: '#F2B5C4', w: 300, h: 300 },
  { kind: 'card', color: WHITE, w: 420, h: 280 },
  { kind: 'ticket', color: SAFF, w: 380, h: 150 },
  { kind: 'ticket', color: '#9DB48A', w: 380, h: 150 },
  { kind: 'sticky', color: '#9DB48A', w: 300, h: 300 },
  { kind: 'receipt', color: WHITE, w: 300, h: 460 },
  { kind: 'clipping', color: '#EDE7DA', w: 420, h: 220 },
];

/* ---------------- depolama ---------------- */
const DB = (() => {
  let p;
  const open = () => p || (p = new Promise((res, rej) => {
    const r = indexedDB.open('visiontheweb-2027', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  const tx = async (mode, fn) => {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction('kv', mode); const req = fn(t.objectStore('kv'));
      t.oncomplete = () => res(req && req.result); t.onerror = () => rej(t.error);
    });
  };
  return { get: (k) => tx('readonly', (s) => s.get(k)), set: (k, v) => tx('readwrite', (s) => s.put(v, k)), del: (k) => tx('readwrite', (s) => s.delete(k)) };
})();

/* ---------------- dokular ---------------- */
const texCache = {};
function texture(kind) {
  if (texCache[kind]) return texCache[kind];
  const S = ['crumpled', 'watercolor', 'clouds', 'washi'].includes(kind) ? 512 : 256, c = document.createElement('canvas'); c.width = c.height = S;
  const n = c.getContext('2d'); const R = rng(kind.length * 977 + 13);
  const noise = (amt) => {
    const d = n.createImageData(S, S);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = R();
      if (v < 0.5) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 20; d.data[i + 3] = R() * amt; }
      else { d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = R() * amt * 0.7; }
    }
    n.putImageData(d, 0, 0);
  };
  if (kind === 'grain') noise(22);
  if (kind === 'fiber') {
    noise(26);
    for (let i = 0; i < 140; i++) {
      n.strokeStyle = R() < 0.5 ? 'rgba(60,35,10,.12)' : 'rgba(255,240,215,.15)';
      const x = R() * S, y = R() * S, a = R() * Math.PI, l = 4 + R() * 14;
      n.beginPath(); n.moveTo(x, y); n.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); n.stroke();
    }
  }
  if (kind === 'cork') {
    noise(20);
    for (let i = 0; i < 2200; i++) {
      const x = R() * S, y = R() * S, r = 0.6 + R() * 2.2;
      n.fillStyle = R() < 0.55 ? `rgba(80,45,15,${0.15 + R() * 0.3})` : `rgba(240,205,150,${0.12 + R() * 0.25})`;
      n.beginPath(); n.ellipse(x, y, r, r * (0.6 + R() * 0.5), R() * 3, 0, Math.PI * 2); n.fill();
    }
  }
  if (kind === 'grid') {
    noise(12);
    for (let i = 0; i <= S; i += 32) { n.fillStyle = 'rgba(111,85,232,.2)'; n.fillRect(i, 0, 1, S); n.fillRect(0, i, S, 1); }
  }
  if (kind === 'linen') {
    noise(12);
    for (let i = 0; i < S; i += 3) {
      n.fillStyle = `rgba(90,70,50,${0.03 + R() * 0.05})`; n.fillRect(0, i, S, 1);
      n.fillStyle = `rgba(90,70,50,${0.02 + R() * 0.04})`; n.fillRect(i, 0, 1, S);
    }
  }
  if (kind === 'topo') {
    noise(10);
    n.strokeStyle = 'rgba(120,95,60,.22)'; n.lineWidth = 1.2;
    for (let y0 = 8; y0 < S; y0 += 16) {
      n.beginPath();
      for (let x = 0; x <= S; x += 4) {
        const y = y0 + 6 * Math.sin((Math.PI * 2 * x * 2) / S + y0 * 0.09) + 3 * Math.sin((Math.PI * 2 * x * 3) / S + y0 * 0.05);
        x ? n.lineTo(x, y) : n.moveTo(x, y);
      }
      n.stroke();
    }
  }
  if (kind === 'gingham') {
    noise(10);
    n.fillStyle = 'rgba(216,58,74,.22)';
    for (let i = 0; i < S; i += 64) { n.fillRect(i, 0, 32, S); n.fillRect(0, i, S, 32); }
  }
  if (kind === 'newsprint') {
    noise(18);
    for (let col = 0; col < 2; col++) for (let y = 10; y < S; y += 9) {
      const x0 = col * 128 + 10, len = 90 + R() * 22 - (R() < 0.12 ? 50 : 0);
      n.fillStyle = `rgba(40,36,30,${0.05 + R() * 0.04})`; n.fillRect(x0, y, len, 3);
    }
  }
  if (kind === 'y2k') {
    noise(16);
    for (let i = 0; i <= S; i += 32) { n.fillStyle = 'rgba(110,170,255,.22)'; n.fillRect(i, 0, 1, S); n.fillRect(0, i, S, 1); }
    for (let i = 0; i < 18; i++) { n.fillStyle = `rgba(200,225,255,${0.3 + R() * 0.5})`; n.fillRect(R() * S, R() * S, 1.5, 1.5); }
  }
  // döşenince dikiş görünmesin diye kenara taşan şekiller karşı kenarda da çizilir
  const wrap = (fn) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { n.save(); n.translate(dx, dy); fn(); n.restore(); } };
  const heart = (x, y, r) => { n.beginPath(); n.moveTo(x, y + r * 0.35); n.bezierCurveTo(x, y - r * 0.2, x - r, y - r * 0.2, x - r, y + r * 0.25); n.bezierCurveTo(x - r, y + r * 0.7, x - r * 0.2, y + r, x, y + r * 1.25); n.bezierCurveTo(x + r * 0.2, y + r, x + r, y + r * 0.7, x + r, y + r * 0.25); n.bezierCurveTo(x + r, y - r * 0.2, x, y - r * 0.2, x, y + r * 0.35); n.fill(); };
  const star = (x, y, r) => { n.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.42 : r; n.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } n.closePath(); n.fill(); };
  if (kind === 'lined') {
    noise(10);
    for (let y = 0; y < S; y += 32) { n.fillStyle = 'rgba(80,130,210,.28)'; n.fillRect(0, y + 31, S, 1.2); }
  }
  if (kind === 'dotgrid') {
    noise(10);
    n.fillStyle = 'rgba(60,50,90,.28)';
    for (let x = 16; x < S; x += 32) for (let y = 16; y < S; y += 32) { n.beginPath(); n.arc(x, y, 1.6, 0, Math.PI * 2); n.fill(); }
  }
  if (kind === 'crumpled') {
    noise(14);
    for (let i = 0; i < 70; i++) {
      const x = R() * S, y = R() * S, a = R() * Math.PI, l = 60 + R() * 160, dark = R() < 0.5;
      wrap(() => {
        const g = n.createLinearGradient(x, y, x + Math.cos(a + Math.PI / 2) * 26, y + Math.sin(a + Math.PI / 2) * 26);
        g.addColorStop(0, dark ? 'rgba(60,45,30,.07)' : 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        n.fillStyle = g; n.beginPath(); n.moveTo(x - Math.cos(a) * l / 2, y - Math.sin(a) * l / 2); n.lineTo(x + Math.cos(a) * l / 2, y + Math.sin(a) * l / 2);
        n.lineTo(x + Math.cos(a) * l / 2 + Math.cos(a + Math.PI / 2) * 26, y + Math.sin(a) * l / 2 + Math.sin(a + Math.PI / 2) * 26);
        n.lineTo(x - Math.cos(a) * l / 2 + Math.cos(a + Math.PI / 2) * 26, y - Math.sin(a) * l / 2 + Math.sin(a + Math.PI / 2) * 26); n.fill();
        n.strokeStyle = dark ? 'rgba(70,50,30,.12)' : 'rgba(255,255,255,.5)'; n.lineWidth = 1; n.beginPath(); n.moveTo(x - Math.cos(a) * l / 2, y - Math.sin(a) * l / 2); n.lineTo(x + Math.cos(a) * l / 2, y + Math.sin(a) * l / 2); n.stroke();
      });
    }
  }
  if (kind === 'washi') {
    noise(12);
    for (let i = 0; i < 260; i++) {
      const x = R() * S, y = R() * S, a = R() * Math.PI * 2, l = 10 + R() * 40;
      wrap(() => { n.strokeStyle = R() < 0.7 ? 'rgba(255,255,255,.55)' : 'rgba(120,100,70,.12)'; n.lineWidth = 0.6 + R() * 0.8; n.beginPath(); n.moveTo(x, y); n.quadraticCurveTo(x + Math.cos(a + 0.6) * l / 2, y + Math.sin(a + 0.6) * l / 2, x + Math.cos(a) * l, y + Math.sin(a) * l); n.stroke(); });
    }
  }
  if (kind === 'flecks') {
    noise(22);
    for (let i = 0; i < 900; i++) {
      const x = R() * S, y = R() * S, r = 0.4 + R() * 1.4, t = R();
      n.fillStyle = t < 0.5 ? `rgba(70,55,40,${0.2 + R() * 0.3})` : t < 0.8 ? `rgba(255,255,255,${0.4 + R() * 0.4})` : `rgba(${R() < 0.5 ? '200,90,90' : '90,120,200'},.35)`;
      n.beginPath(); n.ellipse(x, y, r * 2, r, R() * 3, 0, Math.PI * 2); n.fill();
    }
  }
  if (kind === 'watercolor') {
    noise(10);
    const cols = ['255,170,200', '180,160,255', '150,210,255', '255,215,150', '170,230,200'];
    for (let i = 0; i < 26; i++) {
      const x = R() * S, y = R() * S, r = 60 + R() * 120, col = cols[(R() * cols.length) | 0];
      wrap(() => { const g = n.createRadialGradient(x, y, r * 0.2, x, y, r); g.addColorStop(0, `rgba(${col},.22)`); g.addColorStop(0.85, `rgba(${col},.12)`); g.addColorStop(1, `rgba(${col},0)`); n.fillStyle = g; n.beginPath(); n.arc(x, y, r, 0, Math.PI * 2); n.fill(); });
    }
  }
  if (kind === 'clouds') {
    noise(8);
    for (let i = 0; i < 22; i++) {
      const x = R() * S, y = R() * S, r = 14 + R() * 16;
      wrap(() => { n.fillStyle = 'rgba(255,255,255,.85)'; [[0, 0, 1], [-1.1, 0.3, 0.75], [1.1, 0.3, 0.8], [-0.5, -0.45, 0.8], [0.55, -0.35, 0.7]].forEach(([dx, dy, k]) => { n.beginPath(); n.arc(x + dx * r, y + dy * r, r * k, 0, Math.PI * 2); n.fill(); }); n.fillRect(x - r * 1.8, y + r * 0.3, r * 3.6, r * 0.75); });
    }
  }
  if (kind === 'dots') {
    noise(8);
    n.fillStyle = 'rgba(255,120,160,.5)';
    for (let y = 0; y < S; y += 32) for (let x = (y / 32) % 2 ? 16 : 0; x < S; x += 32) wrap(() => { n.beginPath(); n.arc(x, y, 5, 0, Math.PI * 2); n.fill(); });
  }
  if (kind === 'hearts') {
    noise(8);
    for (let y = 0; y < S; y += 64) for (let x = (y / 64) % 2 ? 32 : 0; x < S; x += 64) wrap(() => { n.fillStyle = (x + y) % 128 ? 'rgba(255,110,150,.45)' : 'rgba(255,160,190,.55)'; heart(x, y - 8, 9); });
  }
  if (kind === 'stripes') {
    noise(8);
    n.fillStyle = 'rgba(185,166,255,.38)';
    for (let x = 0; x < S; x += 32) n.fillRect(x, 0, 14, S);
  }
  if (kind === 'check') {
    noise(6);
    n.fillStyle = 'rgba(255,168,210,.45)';
    for (let y = 0; y < S; y += 32) for (let x = (y / 32) % 2 ? 32 : 0; x < S; x += 64) n.fillRect(x, y, 32, 32);
  }
  if (kind === 'tartan') {
    noise(12);
    n.fillStyle = 'rgba(30,20,40,.28)';
    for (let i = 0; i < S; i += 64) { n.fillRect(i + 8, 0, 22, S); n.fillRect(0, i + 8, S, 22); }
    n.fillStyle = 'rgba(30,60,50,.22)';
    for (let i = 0; i < S; i += 64) { n.fillRect(i + 40, 0, 8, S); n.fillRect(0, i + 40, S, 8); }
    n.fillStyle = 'rgba(255,230,150,.35)';
    for (let i = 0; i < S; i += 64) { n.fillRect(i + 54, 0, 2, S); n.fillRect(0, i + 54, S, 2); }
  }
  if (kind === 'confetti') {
    noise(8);
    const cols = ['#FF5A36', '#FFC93C', '#6F55E8', '#1E8C5A', '#FFA8D2', '#5AB6FF'];
    for (let i = 0; i < 70; i++) {
      const x = R() * S, y = R() * S, a = R() * Math.PI, col = cols[(R() * cols.length) | 0], t = R();
      wrap(() => { n.save(); n.translate(x, y); n.rotate(a); n.globalAlpha = 0.75; n.fillStyle = col; if (t < 0.5) n.fillRect(-5, -2, 10, 4); else { n.beginPath(); n.arc(0, 0, 3, 0, Math.PI * 2); n.fill(); } n.restore(); });
    }
  }
  if (kind === 'stars') {
    noise(14);
    for (let i = 0; i < 120; i++) { n.fillStyle = `rgba(255,255,255,${0.3 + R() * 0.6})`; n.fillRect(R() * S, R() * S, 1.4, 1.4); }
    for (let i = 0; i < 9; i++) { const x = R() * S, y = R() * S, r = 4 + R() * 5; wrap(() => { n.fillStyle = R() < 0.5 ? 'rgba(255,226,122,.9)' : 'rgba(255,255,255,.85)'; star(x, y, r); }); }
  }
  texCache[kind] = c;
  return c;
}
function drawBg(n, bgId, W, H) {
  const bg = bgOf(bgId);
  n.save();
  n.fillStyle = bg.base; n.fillRect(0, 0, W, H);
  n.fillStyle = n.createPattern(texture(bg.tex), 'repeat'); n.fillRect(0, 0, W, H);
  n.restore();
}

/* ---------------- biçim yolları ---------------- */
function roundRectPath(n, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  n.moveTo(x + r, y); n.lineTo(x + w - r, y); n.quadraticCurveTo(x + w, y, x + w, y + r);
  n.lineTo(x + w, y + h - r); n.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  n.lineTo(x + r, y + h); n.quadraticCurveTo(x, y + h, x, y + h - r);
  n.lineTo(x, y + r); n.quadraticCurveTo(x, y, x + r, y); n.closePath();
}
function maskPath(n, mask, w, h, seed) {
  const PI = Math.PI;
  switch (mask) {
    case 'round': roundRectPath(n, 0, 0, w, h, Math.min(w, h) * 0.1); break;
    case 'circle': n.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, PI * 2); n.closePath(); break;
    case 'arch':
      if (h >= w / 2) { n.moveTo(0, h); n.lineTo(0, w / 2); n.arc(w / 2, w / 2, w / 2, PI, 0); n.lineTo(w, h); n.closePath(); }
      else { n.moveTo(0, h); n.ellipse(w / 2, h, w / 2, h, 0, PI, 0); n.closePath(); }
      break;
    case 'torn': {
      const R = rng(seed || 1), step = Math.max(9, Math.min(w, h) / 16), j = step * 0.45;
      n.moveTo(R() * j, R() * j);
      for (let x = step; x < w - step / 2; x += step) n.lineTo(x, R() * j);
      n.lineTo(w - R() * j, R() * j);
      for (let y = step; y < h - step / 2; y += step) n.lineTo(w - R() * j, y);
      n.lineTo(w - R() * j, h - R() * j);
      for (let x = w - step; x > step / 2; x -= step) n.lineTo(x, h - R() * j);
      n.lineTo(R() * j, h - R() * j);
      for (let y = h - step; y > step / 2; y -= step) n.lineTo(R() * j, y);
      n.closePath(); break;
    }
    case 'stamp': {
      const r = Math.max(5, Math.min(w, h) / 30);
      const nx = Math.max(2, Math.round(w / (r * 2.7))), ny = Math.max(2, Math.round(h / (r * 2.7)));
      const sx = w / nx, sy = h / ny;
      n.moveTo(0, 0);
      for (let i = 0; i < nx; i++) { const cx = sx * i + sx / 2; n.lineTo(cx - r, 0); n.arc(cx, 0, r, PI, 0, true); }
      n.lineTo(w, 0);
      for (let i = 0; i < ny; i++) { const cy = sy * i + sy / 2; n.lineTo(w, cy - r); n.arc(w, cy, r, -PI / 2, PI / 2, true); }
      n.lineTo(w, h);
      for (let i = nx - 1; i >= 0; i--) { const cx = sx * i + sx / 2; n.lineTo(cx + r, h); n.arc(cx, h, r, 0, PI, true); }
      n.lineTo(0, h);
      for (let i = ny - 1; i >= 0; i--) { const cy = sy * i + sy / 2; n.lineTo(0, cy + r); n.arc(0, cy, r, PI / 2, -PI / 2, true); }
      n.closePath(); break;
    }
    case 'ticket': {
      const r = Math.min(w, h) * 0.1;
      n.moveTo(0, 0); n.lineTo(w, 0); n.lineTo(w, h / 2 - r); n.arc(w, h / 2, r, -PI / 2, PI / 2, true);
      n.lineTo(w, h); n.lineTo(0, h); n.lineTo(0, h / 2 + r); n.arc(0, h / 2, r, PI / 2, -PI / 2, true);
      n.closePath(); break;
    }
    case 'heart':
      n.moveTo(w / 2, h * 0.27);
      n.bezierCurveTo(w * 0.5, h * 0.02, w * 0.02, h * -0.02, w * 0.01, h * 0.32);
      n.bezierCurveTo(w * 0.0, h * 0.6, w * 0.36, h * 0.78, w * 0.5, h);
      n.bezierCurveTo(w * 0.64, h * 0.78, w * 1.0, h * 0.6, w * 0.99, h * 0.32);
      n.bezierCurveTo(w * 0.98, h * -0.02, w * 0.5, h * 0.02, w * 0.5, h * 0.27);
      n.closePath(); break;
    case 'star': {
      for (let i = 0; i < 10; i++) {
        const t = -PI / 2 + (i * PI) / 5, q = i % 2 ? 0.48 : 1;
        n[i ? 'lineTo' : 'moveTo'](w / 2 + Math.cos(t) * q * w / 2, h * 0.53 + Math.sin(t) * q * h * 0.53);
      }
      n.closePath(); break;
    }
    case 'flower': case 'blob': {
      const R = rng(seed || 3), a = R() * 6.28, b = R() * 6.28, c = R() * 6.28;
      for (let i = 0; i <= 180; i++) {
        const t = (i / 180) * PI * 2;
        const r = mask === 'flower' ? 0.72 + 0.28 * Math.abs(Math.cos(4 * t))
          : 0.88 + 0.06 * Math.sin(2 * t + a) + 0.04 * Math.sin(3 * t + b) + 0.02 * Math.sin(5 * t + c);
        n[i ? 'lineTo' : 'moveTo'](w / 2 + Math.cos(t) * r * w / 2, h / 2 + Math.sin(t) * r * h / 2);
      }
      n.closePath(); break;
    }
    case 'scallop': {
      const b = Math.max(6, Math.min(w, h) / 14);
      const nx = Math.max(3, Math.round((w - 2 * b) / (2 * b))), ny = Math.max(3, Math.round((h - 2 * b) / (2 * b)));
      const sx = (w - 2 * b) / nx, sy = (h - 2 * b) / ny;
      n.moveTo(b, b);
      for (let i = 0; i < nx; i++) n.arc(b + sx * i + sx / 2, b, sx / 2, PI, 0);
      for (let i = 0; i < ny; i++) n.arc(w - b, b + sy * i + sy / 2, sy / 2, -PI / 2, PI / 2);
      for (let i = nx - 1; i >= 0; i--) n.arc(b + sx * i + sx / 2, h - b, sx / 2, 0, PI);
      for (let i = ny - 1; i >= 0; i--) n.arc(b, b + sy * i + sy / 2, sy / 2, PI / 2, PI * 1.5);
      n.closePath(); break;
    }
    case 'cloud':
      n.moveTo(w * 0.22, h * 0.97);
      n.bezierCurveTo(w * -0.02, h * 0.97, w * -0.02, h * 0.56, w * 0.17, h * 0.5);
      n.bezierCurveTo(w * 0.1, h * 0.16, w * 0.42, h * 0.02, w * 0.5, h * 0.22);
      n.bezierCurveTo(w * 0.6, h * -0.04, w * 0.96, h * 0.06, w * 0.85, h * 0.43);
      n.bezierCurveTo(w * 1.03, h * 0.47, w * 1.03, h * 0.97, w * 0.8, h * 0.97);
      n.closePath(); break;
    case 'hex':
      n.moveTo(w * 0.25, 0); n.lineTo(w * 0.75, 0); n.lineTo(w, h / 2); n.lineTo(w * 0.75, h); n.lineTo(w * 0.25, h); n.lineTo(0, h / 2);
      n.closePath(); break;
    case 'bubble': {
      const bh = h * 0.84, r = Math.min(w, bh) * 0.16;
      n.moveTo(r, 0); n.lineTo(w - r, 0); n.quadraticCurveTo(w, 0, w, r);
      n.lineTo(w, bh - r); n.quadraticCurveTo(w, bh, w - r, bh);
      n.lineTo(w * 0.36, bh); n.lineTo(w * 0.16, h); n.lineTo(w * 0.2, bh);
      n.lineTo(r, bh); n.quadraticCurveTo(0, bh, 0, bh - r);
      n.lineTo(0, r); n.quadraticCurveTo(0, 0, r, 0); n.closePath(); break;
    }
    default: n.rect(0, 0, w, h);
  }
}
function inkPath(n, pts, w, h) {
  // yumuşak çizgi: noktaların ortalarından geçen eğriler
  const X = (i) => pts[i] * w, Y = (i) => pts[i + 1] * h, L = pts.length;
  n.moveTo(X(0), Y(0));
  if (L === 4) { n.lineTo(X(2), Y(2)); return; }
  for (let i = 2; i < L - 2; i += 2) n.quadraticCurveTo(X(i), Y(i), (X(i) + X(i + 2)) / 2, (Y(i) + Y(i + 2)) / 2);
  n.lineTo(X(L - 2), Y(L - 2));
}
function maskPathScaled(n, mask, x, y, w, h, bw, bh, seed) {
  n.save(); n.translate(x, y); n.scale(w / bw, h / bh); maskPath(n, mask, bw, bh, seed); n.restore();
}

/* ---------------- küçük çizimler ---------------- */
function drawTape(n, cx, cy, len, th, ang, color, seed) {
  const R = rng(seed || 7);
  n.save(); n.translate(cx, cy); n.rotate(ang);
  const x0 = -len / 2, x1 = len / 2, y0 = -th / 2;
  const teeth = Math.max(4, Math.round(th / 7));
  n.beginPath(); n.moveTo(x0, y0); n.lineTo(x1, y0);
  for (let i = 1; i <= teeth; i++) n.lineTo(x1 - (i % 2 ? th * 0.07 + R() * th * 0.07 : 0), y0 + (th * i) / teeth);
  n.lineTo(x0, y0 + th);
  for (let i = teeth - 1; i >= 0; i--) n.lineTo(x0 + (i % 2 ? th * 0.07 + R() * th * 0.07 : 0), y0 + (th * i) / teeth);
  n.closePath();
  n.globalAlpha *= 0.84; n.fillStyle = color; n.fill();
  n.clip();
  n.globalAlpha *= 0.35; n.fillStyle = WHITE;
  n.fillRect(x0, y0 + th * 0.14, len, th * 0.1);
  n.fillRect(x0, y0 + th * 0.72, len, th * 0.06);
  n.restore();
}
function drawPin(n, x, y, r, color, k) {
  n.save();
  n.shadowColor = 'rgba(10,15,40,.45)'; n.shadowBlur = r * 0.8 * k; n.shadowOffsetX = r * 0.35 * k; n.shadowOffsetY = r * 0.5 * k;
  n.fillStyle = color || VERM; n.beginPath(); n.arc(x, y, r, 0, Math.PI * 2); n.fill();
  n.shadowColor = 'transparent';
  n.fillStyle = 'rgba(0,0,0,.18)'; n.beginPath(); n.arc(x + r * 0.15, y + r * 0.18, r * 0.78, 0, Math.PI * 2); n.fill();
  n.fillStyle = color || VERM; n.beginPath(); n.arc(x - r * 0.05, y - r * 0.05, r * 0.72, 0, Math.PI * 2); n.fill();
  n.fillStyle = 'rgba(255,255,255,.6)'; n.beginPath(); n.arc(x - r * 0.3, y - r * 0.32, r * 0.2, 0, Math.PI * 2); n.fill();
  n.restore();
}
function starPath(n, cx, cy, spikes, outer, inner) {
  let rot = -Math.PI / 2; const step = Math.PI / spikes;
  n.beginPath(); n.moveTo(cx + Math.cos(rot) * outer, cy + Math.sin(rot) * outer);
  for (let i = 0; i < spikes; i++) {
    rot += step; n.lineTo(cx + Math.cos(rot) * inner, cy + Math.sin(rot) * inner);
    rot += step; n.lineTo(cx + Math.cos(rot) * outer, cy + Math.sin(rot) * outer);
  }
  n.closePath();
}
function wrapLines(n, text, maxW) {
  const out = [];
  String(text).split('\n').forEach((para) => {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) { out.push(''); return; }
    let cur = words[0];
    for (let i = 1; i < words.length; i++) {
      const t = cur + ' ' + words[i];
      if (n.measureText(t).width > maxW) { out.push(cur); cur = words[i]; } else cur = t;
    }
    out.push(cur);
  });
  return out;
}
function setShadow(n, k, blur, oy, alpha) {
  n.shadowColor = `rgba(10,14,40,${alpha == null ? 0.32 : alpha})`;
  n.shadowBlur = blur * k; n.shadowOffsetY = oy * k; n.shadowOffsetX = oy * 0.25 * k;
}
const noShadow = (n) => { n.shadowColor = 'transparent'; n.shadowBlur = 0; n.shadowOffsetX = 0; n.shadowOffsetY = 0; };
function circleText(n, text, cx, cy, r, startAng) {
  const total = n.measureText(text).width; let ang = startAng - (total / r) / 2;
  for (const ch of text) {
    const cw = n.measureText(ch).width; ang += cw / r / 2;
    n.save(); n.translate(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r); n.rotate(ang + Math.PI / 2); n.fillText(ch, 0, 0); n.restore();
    ang += cw / r / 2;
  }
}

/* ======================================================================= */
export function mountEditor(root, lang) {
  const S = STR[lang] || STR.tr;
  const upper = (s) => String(s).toLocaleUpperCase(lang === 'tr' ? 'tr' : 'en');
  const $ = (s) => root.querySelector(s);
  const $$ = (s) => Array.from(root.querySelectorAll(s));
  const listeners = [];
  const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); listeners.push(() => el.removeEventListener(ev, fn, opt)); };

  /* ---------- DOM ---------- */
  root.innerHTML = `
  <div class="ws-bar">
    <div class="ws-group" role="radiogroup" aria-label="${S.sizes}" data-formats></div>
    <label class="phone-pick" data-phonewrap hidden><select data-phone aria-label="${S.phoneModel}"></select></label>
    <div class="ws-group">
      ${CLOUD.cloudEnabled ? `<div class="co-wrap acct-wrap"><button class="ws-tool acct-btn" data-acctbtn aria-expanded="false" aria-haspopup="dialog">${icon('user', 17)}<span data-acctlabel>${S.acct.signIn}</span><i class="acct-dot" data-acctdot aria-hidden="true"></i></button><div class="co-pop acct-pop" data-acctpop role="dialog" aria-label="${S.acct.title}" hidden></div></div>` : ''}
      <div class="co-wrap"><button class="ws-tool co-btn" data-cobtn aria-expanded="false" aria-haspopup="dialog">${icon('users', 17)}<span>${S.co.button}</span><b data-cocount></b></button><div class="co-pop" data-copop role="dialog" aria-label="${S.co.title}" hidden></div></div>
      <button class="ws-tool" data-glitbtn aria-pressed="false" title="${S.glitTip}">${icon('sparkles', 17)}<span>${S.glitter}</span></button>
      <button class="ws-tool" data-hlbtn aria-pressed="false" title="${S.hlTip}">${icon('highlighter', 17)}<span>${S.hl}</span></button>
      <button class="ws-tool" data-reset title="${S.resetTitle}">${icon('rotateccw', 17)}<span>${S.resetBoard}</span></button>
      <button class="ws-icon" data-undo title="${S.undo} (Ctrl+Z)" aria-label="${S.undo}">${icon('undo')}</button>
      <button class="ws-icon" data-redo title="${S.redo} (Ctrl+Shift+Z)" aria-label="${S.redo}">${icon('redo')}</button>
      <button class="btn btn-post ws-export" data-export>${icon('download', 17)}<span>${S.download}</span></button>
    </div>
  </div>
  <div class="ws-body">
    <nav class="ws-rail" aria-label="${S.sizes}">
      ${['templates', 'images', 'text', 'stickers', 'bg'].map((k, i) => `<button class="ws-tab${i === 0 ? ' is-on' : ''}" data-tab="${k}" aria-pressed="${i === 0}">${icon({ templates: 'layout', images: 'image', text: 'type', stickers: 'stamp', bg: 'paper' }[k], 20)}<span>${S.tabs[k]}</span></button>`).join('')}
    </nav>
    <aside class="ws-drawer">
      <div data-panel="templates"><h3>${S.tplTitle}</h3><p class="ws-note">${S.tplNote}</p><div class="tpl-grid" data-tpls></div></div>
      <div data-panel="images" hidden>
        <h3>${S.imgTitle}</h3>
        <label class="ws-drop" data-drop><input type="file" accept="image/*" multiple hidden data-file>${icon('upload', 22)}<strong>${S.imgPick}</strong><span>${S.imgPickSub}</span></label>
        <p class="ws-note">${S.imgNote}</p>
        <div class="lib-grid" data-lib></div>
        <button class="btn btn-quiet full" data-addframe>${icon('plus', 16)}<span>${S.addFrame}</span></button>
      </div>
      <div data-panel="text" hidden>
        <h3>${S.textTitle}</h3><div class="presets" data-presets></div>
        <h4>${S.phrasesTitle}</h4><p class="ws-note">${S.phrasesNote}</p><div data-phrases></div>
      </div>
      <div data-panel="stickers" hidden><h3>${S.stickersTitle}</h3><div data-stickers></div><h4>${S.notesTitle}</h4><div class="stk-grid" data-notes></div></div>
      <div data-panel="bg" hidden><h3>${S.bgTitle}</h3><div class="bg-sections" data-bgs></div></div>
    </aside>
    <div class="ws-mat" data-mat><div class="ws-board" data-board></div><p class="ws-hint">${S.matHint}</p>
      <div class="co-cursors" data-cursors aria-hidden="true"></div>
      <div class="glit" data-glit hidden>
        <canvas class="glit-fx" data-glitfx></canvas>
        <div class="glit-tray">
          <p class="glit-tip">${S.glitTip}</p>
          <div class="glit-row" data-gcols role="group" aria-label="${S.glitColor}">${Object.keys(GLITTER).map((k, i) => `<button class="glit-c${i === 0 ? ' is-on' : ''}" data-gcol="${k}" aria-pressed="${i === 0}" title="${S.glitCols[k]}" aria-label="${S.glitCols[k]}" style="background:${k === 'holo' ? 'conic-gradient(#ff9ad5,#ffe27a,#8ff0c8,#8fd0ff,#c4a8ff,#ff9ad5)' : `linear-gradient(135deg,${GLITTER[k][1]},${GLITTER[k][0]} 55%,${GLITTER[k][2]})`}"></button>`).join('')}<button class="btn btn-post glit-done" data-glitdone>${S.glitDone}</button></div>
        </div>
        <div class="glit-jar" data-jar aria-label="${S.glitter}"><canvas data-jarcv></canvas></div>
      </div>
      <div class="hl" data-hl hidden>
        <canvas class="hl-cv" data-hlcv></canvas>
        <div class="hl-pen" data-hlpen aria-hidden="true"><svg viewBox="0 0 40 124" width="40" height="124"><path d="M14 104h12l1 9-14 9z" data-nib/><path d="M10 88h20l-3 16H13z" fill="#3a3346"/><rect x="5" y="6" width="30" height="84" rx="7" fill="#FBF7EE" stroke="#2A1659" stroke-width="2"/><rect x="5" y="6" width="30" height="26" rx="7" data-cap/><rect x="5" y="24" width="30" height="8" data-cap/><path d="M12 40v40" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".9"/><text x="22" y="66" font-family="Courier Prime, monospace" font-weight="700" font-size="9" fill="#2A1659" transform="rotate(-90 22 66)">NEON</text></svg></div>
        <div class="glit-tray hl-tray">
          <p class="glit-tip">${S.hlTip}</p>
          <div class="glit-row" data-hlcols role="group" aria-label="${S.hlColor}">${Object.keys(HL).map((k, i) => `<button class="glit-c${i === 0 ? ' is-on' : ''}" data-hlcol="${HL[k]}" aria-pressed="${i === 0}" title="${S.hlCols[k]}" aria-label="${S.hlCols[k]}" style="background:${HL[k]}"></button>`).join('')}<label class="glit-c hl-custom" title="${S.customColor}"><input type="color" data-hlcustom value="#B8FF3B" aria-label="${S.customColor}"></label></div>
          <div class="glit-row" data-hlsizes role="group" aria-label="${S.hlSize}">${['thin', 'mid', 'thick'].map((k) => `<button class="opt${k === 'mid' ? ' is-on' : ''}" data-hlsize="${k}" aria-pressed="${k === 'mid'}">${S.hlSizes[k]}</button>`).join('')}<button class="btn btn-post glit-done" data-hldone>${S.glitDone}</button></div>
        </div>
      </div></div>
    <aside class="ws-insp" data-insp aria-live="polite"></aside>
  </div>
  <div class="ws-modal" data-stkedit hidden role="dialog" aria-modal="true" aria-label="${S.seTitle}">
    <div class="ws-card se-card">
      <header><h2>${S.seTitle} <small data-seq></small></h2><button class="ws-icon" data-close aria-label="${S.close}">${icon('x')}</button></header>
      <div class="se-stage"><canvas data-secv></canvas><div class="se-busy" data-sebusy hidden><span data-sebusytxt></span><div class="se-bar"><i data-sebar></i></div></div></div>
      <div class="crop-controls">
        <div class="chips"><span class="lbl">${S.seTool}</span><button data-setool="wand" class="is-on">${icon('wand', 15)}${S.seWand}</button><button data-setool="erase">${icon('eraser', 15)}${S.seErase}</button><button data-setool="restore">${icon('brush', 15)}${S.seRestore}</button></div>
        <div class="se-row"><label><span>${S.seTol}</span><input type="range" min="5" max="120" value="40" data-setol></label><label><span>${S.seSize}</span><input type="range" min="4" max="120" value="30" data-sesize></label></div>
        <p class="se-hint">${S.seHint}</p>
      </div>
      <footer><button class="btn btn-post se-ai" data-seai>${icon('sparkles', 16)}<span>${S.seAI}</span></button><button class="btn btn-quiet" data-seundo>${icon('undo', 16)}<span>${S.seUndo}</span></button><button class="btn btn-quiet" data-seasis>${S.seAsIs}</button><button class="btn btn-post" data-sedone>${S.seDone}</button></footer>
    </div>
  </div>
  <div class="ws-modal" data-crop hidden role="dialog" aria-modal="true" aria-label="${S.cropTitle}">
    <div class="ws-card crop-card">
      <header><h2>${S.cropTitle}</h2><button class="ws-icon" data-close aria-label="${S.close}">${icon('x')}</button></header>
      <div class="crop-stage" data-cstage><img data-cimg alt=""><div class="crop-box" data-cbox><span class="h nw" data-h="nw"></span><span class="h ne" data-h="ne"></span><span class="h sw" data-h="sw"></span><span class="h se" data-h="se"></span></div></div>
      <div class="crop-controls"><div class="chips" data-ratios></div><div class="chips" data-cmasks></div></div>
      <footer><button class="btn btn-quiet" data-creset>${S.reset}</button><button class="btn btn-post" data-capply>${icon('crop', 16)}<span>${S.cropApply}</span></button></footer>
    </div>
  </div>
  <div class="ws-modal" data-exportm hidden role="dialog" aria-modal="true" aria-label="${S.exportTitle}">
    <div class="ws-card export-card">
      <header><h2>${S.exportTitle}</h2><button class="ws-icon" data-close aria-label="${S.close}">${icon('x')}</button></header>
      <div class="export-body">
        <div class="export-prev"><canvas data-eprev></canvas></div>
        <div class="export-opts">
          <fieldset><legend>${S.fileType}</legend><div class="seg" data-etype>${['png', 'jpg', 'webp', 'pdf'].map((v, i) => `<button data-v="${v}" class="${i ? '' : 'is-on'}">${v.toUpperCase()}</button>`).join('')}</div><p class="opt-note" data-tnote></p></fieldset>
          <fieldset><legend>${S.resolution}</legend><div class="seg" data-escale><button data-v="1" class="is-on">1×</button><button data-v="2">2×</button></div><p class="opt-note" data-snote></p></fieldset>
          <fieldset data-qfield><legend>${S.quality} <output data-qout>92</output></legend><input type="range" min="50" max="100" value="92" data-q aria-label="${S.quality}"></fieldset>
          <label class="check"><input type="checkbox" checked data-hide> ${S.hideEmpty}</label>
          <label class="field"><span>${S.fileName}</span><input type="text" value="${S.defaultName}" spellcheck="false" data-fname></label>
          <button class="btn btn-post full" data-doexport>${icon('download', 17)}<span>${S.download}</span></button>
        </div>
      </div>
    </div>
  </div>
  <div class="ws-toast" data-toast role="status" hidden></div>`;

  const wrapEl = $('[data-board]');
  const insp = $('[data-insp]');

  /* ---------- durum ---------- */
  const state = { format: window.matchMedia('(max-width: 760px)').matches ? guessPhone() : 'wide', bg: 'lilac', template: 'pul', items: [], library: [], stickers: [] };
  const assets = {}; const imgs = {};
  let selectedId = null;
  const view = { scale: 1 };
  const EXPORT = { hideEmpty: false };
  const byId = (id) => state.items.find((i) => i.id === id);
  const fmt = () => FORMATS[state.format];
  let lastPhone = 'phone';
  const bgDark = () => !!bgOf(state.bg).dark;
  const inkFor = () => (bgDark() ? STAMP : NAVY);

  /* ---------- ölçüm ---------- */
  const mctx = document.createElement('canvas').getContext('2d');
  function frameBox(it) {
    const { w, h } = it, m = Math.min(w, h);
    if (it.frame === 'polaroid') { const p = Math.max(10, m * 0.055); return { W: w + 2 * p, H: h + p * 4.4, ix: p, iy: p, p }; }
    if (it.frame === 'border') { const p = Math.max(6, m * 0.04); return { W: w + 2 * p, H: h + 2 * p, ix: p, iy: p, p }; }
    if (it.frame === 'gold') { const p = Math.max(7, m * 0.05); return { W: w + 2 * p, H: h + 2 * p, ix: p, iy: p, p }; }
    if (it.frame === 'double') { const p = Math.max(10, m * 0.075); return { W: w + 2 * p, H: h + 2 * p, ix: p, iy: p, p }; }
    if (it.frame === 'slide') { const p = Math.max(16, m * 0.17); return { W: w + 2 * p, H: h + 2 * p, ix: p, iy: p, p }; }
    if (it.frame === 'film') { const p = Math.max(5, m * 0.035), t = Math.max(16, m * 0.15); return { W: w + 2 * p, H: h + 2 * t, ix: p, iy: t, p }; }
    return { W: w, H: h, ix: 0, iy: 0, p: 0 };
  }
  function layoutText(it) {
    const size = it.size, style = it.style || 'plain';
    const text = it.upper ? upper(it.text || '') : String(it.text || '');
    if (style === 'cutout') return layoutCutout(it, text);
    mctx.font = fontStr(it.font, size);
    const lh = size * (it.font === 'poster' ? 0.98 : it.font === 'hand' ? 1.0 : 1.1);
    const padX = style === 'label' ? size * 0.38 : style === 'highlight' ? size * 0.16 : 0;
    const padY = style === 'label' ? size * 0.14 : 0;
    const gap = style === 'label' ? size * 0.16 : 0;
    const lines = wrapLines(mctx, text || ' ', Math.max(size, it.width - padX * 2));
    const widths = lines.map((l) => mctx.measureText(l).width);
    const lineBox = lh + padY * 2;
    const W = Math.max(...widths, size * 0.4) + padX * 2;
    const H = lines.length * lineBox + (lines.length - 1) * gap;
    return { lines, widths, W, H, padX, lineBox, gap, size };
  }
  function layoutCutout(it, text) {
    const R = rng(it.seed || 3), base = it.size;
    const pool = ['poster', 'italic', 'grotesk', 'mono', 'serif', 'poster'];
    const bgs = [VERM, WHITE, NAVY, SAFF, ULTRA, PINK, MINT, SKY];
    const words = upper(text).split(/\s+/).filter(Boolean);
    const tiles = words.map((w) => {
      const f = pool[Math.floor(R() * pool.length)], s = base * (0.82 + R() * 0.4);
      mctx.font = fontStr(f, s);
      const tw = mctx.measureText(w).width, px = s * 0.22, py = s * 0.12;
      const bg = bgs[Math.floor(R() * bgs.length)];
      return { w, f, s, bg, fg: isDark(bg) ? WHITE : NAVY, tw, W: tw + px * 2, H: s * 1.12 + py * 2, rot: (R() - 0.5) * 0.14, dy: (R() - 0.5) * s * 0.18 };
    });
    const gap = base * 0.14, maxW = Math.max(base * 2, it.width);
    let x = 0, y = 0, lineH = 0, W = 0; const rows = [[]];
    tiles.forEach((t) => {
      if (x > 0 && x + t.W > maxW) { y += lineH + gap; x = 0; lineH = 0; rows.push([]); }
      t.x = x; t.y = y; x += t.W + gap; lineH = Math.max(lineH, t.H); W = Math.max(W, x - gap);
      rows[rows.length - 1].push(t);
    });
    rows.forEach((row) => {
      if (!row.length) return;
      const rw = row[row.length - 1].x + row[row.length - 1].W;
      const off = it.align === 'left' ? 0 : it.align === 'right' ? W - rw : (W - rw) / 2;
      row.forEach((t) => (t.x += off));
    });
    return { cutout: true, tiles, W: Math.max(W, base), H: y + lineH + base * 0.1 };
  }
  function measure(it) {
    if (it.type === 'photo') { const f = frameBox(it); return { W: f.W, H: f.H }; }
    if (it.type === 'text') { const L = layoutText(it); return { W: L.W, H: L.H }; }
    return { W: it.w, H: it.h };
  }
  function srcRect(img, it) {
    const base = it.crop ? it.crop : { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight };
    const ar = it.w / it.h, bar = base.w / base.h;
    let sw = base.w, sh = base.h;
    if (bar > ar) sw = base.h * ar; else sh = base.w / ar;
    return { x: base.x + (base.w - sw) / 2, y: base.y + (base.h - sh) / 2, w: sw, h: sh };
  }
  const getImg = (id) => { const im = id && imgs[id]; return im && im.complete && im.naturalWidth ? im : null; };

  /* ---------- çiziciler ---------- */
  function drawItem(n, it, k) {
    n.save();
    n.globalAlpha = it.opacity == null ? 1 : it.opacity;
    if (it.type === 'photo') drawPhoto(n, it, k);
    else if (it.type === 'text') drawText(n, it, k);
    else if (it.type === 'sticker') drawSticker(n, it, k);
    else if (it.type === 'note') drawNote(n, it, k);
    n.restore();
  }
  function drawPhoto(n, it, k) {
    const img = getImg(it.asset);
    if (!img && EXPORT.hideEmpty) return;
    const fb = frameBox(it), { w, h } = it;
    if (it.shadow !== false) setShadow(n, k, 22, 9, img || it.frame !== 'none' ? 0.32 : 0);
    if (it.frame === 'polaroid') { n.fillStyle = WHITE; n.fillRect(0, 0, fb.W, fb.H); }
    else if (it.frame === 'film') {
      n.fillStyle = '#16120F'; n.fillRect(0, 0, fb.W, fb.H); noShadow(n);
      const t = fb.iy, hw = t * 0.3, hh = t * 0.36, step = hw * 2.1;
      n.fillStyle = '#EDE6D8';
      for (let x = step * 0.45; x < fb.W - hw; x += step) {
        n.beginPath(); roundRectPath(n, x, t * 0.32, hw, hh, hw * 0.25); n.fill();
        n.beginPath(); roundRectPath(n, x, fb.H - t * 0.32 - hh, hw, hh, hw * 0.25); n.fill();
      }
      n.fillStyle = '#E8A33D'; n.font = `700 ${t * 0.2}px "Courier Prime"`; n.textAlign = 'left'; n.textBaseline = 'middle';
      n.fillText('2027  ▸ ' + (10 + (it.seed % 27)), fb.p * 2, fb.H - t * 0.13);
    }
    else if (it.frame === 'border') { n.beginPath(); maskPathScaled(n, it.mask, 0, 0, fb.W, fb.H, w, h, it.seed); n.fillStyle = STAMP; n.fill(); }
    else if (it.frame === 'gold') {
      const g = n.createLinearGradient(0, 0, fb.W, fb.H);
      [['#A8780F', 0], ['#F6DC7A', 0.22], ['#C99A35', 0.45], ['#FFF2B0', 0.62], ['#B8862B', 0.82], ['#E9C35A', 1]].forEach(([c, o]) => g.addColorStop(o, c));
      n.beginPath(); maskPathScaled(n, it.mask, 0, 0, fb.W, fb.H, w, h, it.seed); n.fillStyle = g; n.fill(); noShadow(n);
      n.beginPath(); maskPathScaled(n, it.mask, fb.p * 0.55, fb.p * 0.55, fb.W - fb.p * 1.1, fb.H - fb.p * 1.1, w, h, it.seed);
      n.lineWidth = Math.max(1, fb.p * 0.1); n.strokeStyle = 'rgba(110,72,8,.55)'; n.stroke();
    }
    else if (it.frame === 'double') {
      n.beginPath(); maskPathScaled(n, it.mask, 0, 0, fb.W, fb.H, w, h, it.seed); n.fillStyle = STAMP; n.fill(); noShadow(n);
      n.beginPath(); maskPathScaled(n, it.mask, fb.p * 0.38, fb.p * 0.38, fb.W - fb.p * 0.76, fb.H - fb.p * 0.76, w, h, it.seed);
      n.lineWidth = Math.max(1.2, fb.p * 0.12); n.strokeStyle = NAVY; n.stroke();
      n.beginPath(); maskPathScaled(n, it.mask, fb.p * 0.64, fb.p * 0.64, fb.W - fb.p * 1.28, fb.H - fb.p * 1.28, w, h, it.seed);
      n.lineWidth = Math.max(0.8, fb.p * 0.05); n.stroke();
    }
    else if (it.frame === 'slide') {
      n.beginPath(); roundRectPath(n, 0, 0, fb.W, fb.H, fb.p * 0.35); n.fillStyle = '#F3ECDD'; n.fill(); noShadow(n);
      n.beginPath(); maskPathScaled(n, it.mask, fb.p * 0.82, fb.p * 0.82, w + fb.p * 0.36, h + fb.p * 0.36, w, h, it.seed); n.fillStyle = 'rgba(42,22,89,.13)'; n.fill();
      n.fillStyle = 'rgba(42,22,89,.55)'; n.font = `700 ${fb.p * 0.3}px "Courier Prime"`; n.textBaseline = 'middle';
      n.textAlign = 'left'; n.fillText('2027', fb.p * 0.45, fb.H - fb.p * 0.5);
      n.textAlign = 'right'; n.fillText('№ ' + (10 + (it.seed % 80)), fb.W - fb.p * 0.45, fb.H - fb.p * 0.5);
    }
    else if (img) { n.beginPath(); maskPath(n, it.mask, w, h, it.seed); n.fillStyle = '#d9d0c0'; n.fill(); }
    noShadow(n);
    n.save();
    n.translate(fb.ix, fb.iy);
    n.beginPath(); maskPath(n, it.mask, w, h, it.seed);
    if (img) {
      n.clip();
      const s = srcRect(img, it);
      n.filter = FILTERS[it.filter] || 'none';
      n.drawImage(img, s.x, s.y, s.w, s.h, 0, 0, w, h);
      n.filter = 'none';
    } else {
      const dark = it.frame === 'film' || (it.frame === 'none' && bgDark());
      n.fillStyle = dark ? 'rgba(255,246,228,.1)' : 'rgba(42,22,89,.07)'; n.fill();
      n.lineWidth = 1.6 / k; n.setLineDash([9 / k, 7 / k]);
      n.strokeStyle = dark ? 'rgba(255,246,228,.6)' : 'rgba(42,22,89,.45)'; n.stroke(); n.setLineDash([]);
      const fs = Math.min(Math.max(Math.min(w, h) * 0.07, 12 / k), w * 0.08);
      n.fillStyle = dark ? 'rgba(255,246,228,.8)' : 'rgba(42,22,89,.65)';
      n.font = `600 ${fs}px "Familjen Grotesk"`; n.textAlign = 'center'; n.textBaseline = 'middle';
      n.fillText(S.placeholder, w / 2, h / 2, w * 0.9);
    }
    n.restore();
    if (it.frame === 'polaroid' && it.caption) {
      const area = fb.H - fb.iy - h;
      n.fillStyle = NAVY; n.font = `700 ${area * 0.46}px "Caveat"`; n.textAlign = 'center'; n.textBaseline = 'middle';
      n.fillText(it.caption, fb.W / 2, fb.iy + h + area * 0.52, fb.W - fb.p * 2);
    }
    const m = Math.min(fb.W, fb.H);
    if (it.deco === 'tape') drawTape(n, fb.W / 2, 0, m * 0.42, m * 0.11, -0.04 + ((it.seed % 7) - 3) * 0.015, it.tapeColor || SAFF, it.seed);
    if (it.deco === 'corners') {
      drawTape(n, m * 0.06, m * 0.05, m * 0.3, m * 0.085, -0.75, it.tapeColor || SAFF, it.seed);
      drawTape(n, fb.W - m * 0.06, m * 0.05, m * 0.3, m * 0.085, 0.75, it.tapeColor || SAFF, it.seed + 1);
    }
    if (it.deco === 'pin') drawPin(n, fb.W / 2, Math.max(fb.p, m * 0.05) * 1.1, m * 0.045, it.tapeColor && it.tapeColor !== SAFF ? it.tapeColor : VERM, k);
  }
  function drawText(n, it, k) {
    const L = layoutText(it);
    if (L.cutout) {
      L.tiles.forEach((t) => {
        n.save();
        n.translate(t.x + t.W / 2, t.y + t.H / 2 + t.dy); n.rotate(t.rot);
        setShadow(n, k, 6, 2.5, 0.28);
        n.fillStyle = t.bg; n.fillRect(-t.W / 2, -t.H / 2, t.W, t.H);
        noShadow(n);
        n.fillStyle = t.fg; n.font = fontStr(t.f, t.s); n.textAlign = 'center'; n.textBaseline = 'middle';
        n.fillText(t.w, 0, t.s * 0.05);
        n.restore();
      });
      return;
    }
    n.font = fontStr(it.font, it.size); n.textBaseline = 'middle'; n.textAlign = 'left';
    L.lines.forEach((line, i) => {
      const lw = L.widths[i] + L.padX * 2;
      const y0 = i * (L.lineBox + L.gap);
      const x0 = it.align === 'center' ? (L.W - lw) / 2 : it.align === 'right' ? L.W - lw : 0;
      if (it.style === 'label' && line) { setShadow(n, k, 6, 2, 0.22); n.fillStyle = it.bg || NAVY; n.fillRect(x0, y0, lw, L.lineBox); noShadow(n); }
      if (it.style === 'highlight' && line) {
        n.save(); n.globalAlpha *= 0.9; n.fillStyle = it.bg || SAFF;
        n.beginPath();
        n.moveTo(x0, y0 + L.lineBox * 0.42); n.lineTo(x0 + lw, y0 + L.lineBox * 0.38);
        n.lineTo(x0 + lw - L.size * 0.05, y0 + L.lineBox * 0.95); n.lineTo(x0 + L.size * 0.04, y0 + L.lineBox * 0.98);
        n.closePath(); n.fill(); n.restore();
      }
      n.fillStyle = it.color || NAVY;
      n.fillText(line, x0 + L.padX, y0 + L.lineBox / 2 + L.size * 0.04);
    });
  }
  function drawSticker(n, it, k) {
    const { w, h } = it, c = it.color, m = Math.min(w, h);
    n.fillStyle = c; n.strokeStyle = c; n.lineCap = 'round'; n.lineJoin = 'round';
    switch (it.kind) {
      case 'tape': drawTape(n, w / 2, h / 2, w, h, 0, c, it.seed); break;
      case 'star': setShadow(n, k, 6, 3, 0.2); starPath(n, w / 2, h / 2, 5, m / 2, m * 0.21); n.fill(); break;
      case 'sparkle': {
        const cx = w / 2, cy = h / 2, rx = w / 2, ry = h / 2;
        n.beginPath(); n.moveTo(cx, cy - ry);
        n.quadraticCurveTo(cx + rx * 0.08, cy - ry * 0.08, cx + rx, cy);
        n.quadraticCurveTo(cx + rx * 0.08, cy + ry * 0.08, cx, cy + ry);
        n.quadraticCurveTo(cx - rx * 0.08, cy + ry * 0.08, cx - rx, cy);
        n.quadraticCurveTo(cx - rx * 0.08, cy - ry * 0.08, cx, cy - ry);
        n.fill(); break;
      }
      case 'heart': setShadow(n, k, 6, 3, 0.2); n.beginPath(); maskPath(n, 'heart', w, h); n.fill(); break;
      case 'burst': {
        setShadow(n, k, 8, 3, 0.22);
        starPath(n, w / 2, h / 2, 18, m / 2, m * 0.41); n.fill(); noShadow(n);
        const label = it.label || '2027';
        n.fillStyle = isDark(c) ? WHITE : NAVY; n.textAlign = 'center'; n.textBaseline = 'middle';
        let fs = m * 0.3; n.font = POSTER(fs);
        const tw = n.measureText(label).width; if (tw > m * 0.62) { fs *= (m * 0.62) / tw; n.font = POSTER(fs); }
        n.save(); n.translate(w / 2, h / 2); n.rotate(-0.12); n.fillText(label, 0, fs * 0.04); n.restore();
        break;
      }
      case 'stamp': {
        const cx = w / 2, cy = h / 2, r = m * 0.47;
        n.globalAlpha *= 0.88;
        n.lineWidth = m * 0.03; n.beginPath(); n.arc(cx, cy, r, 0, Math.PI * 2); n.stroke();
        n.lineWidth = m * 0.012; n.beginPath(); n.arc(cx, cy, r * 0.7, 0, Math.PI * 2); n.stroke();
        const fs = m * 0.085; n.font = `700 ${fs}px "Familjen Grotesk"`; n.textBaseline = 'middle'; n.textAlign = 'center';
        const ringR = r * 0.855, circ = 2 * Math.PI * ringR;
        const unit = S.stampRing + ' · ' + (it.label || '2027') + ' · ';
        let ring = unit; while (n.measureText(ring + unit).width < circ * 0.98) ring += unit;
        const total = n.measureText(ring).width; const spread = circ / total;
        let ang = -Math.PI / 2;
        for (const ch of ring) {
          const cw = n.measureText(ch).width * spread;
          ang += cw / ringR / 2;
          n.save(); n.translate(cx + Math.cos(ang) * ringR, cy + Math.sin(ang) * ringR); n.rotate(ang + Math.PI / 2); n.fillText(ch, 0, 0); n.restore();
          ang += cw / ringR / 2;
        }
        const lbl = it.label || '2027'; let cs = m * 0.26; n.font = POSTER(cs);
        const lw = n.measureText(lbl).width; if (lw > r * 1.15) { cs *= (r * 1.15) / lw; n.font = POSTER(cs); }
        n.fillText(lbl, cx, cy + cs * 0.04);
        break;
      }
      case 'postmark': {
        // daire damga + dalgalı iptal çizgileri
        n.globalAlpha *= 0.86;
        const r = h * 0.44, cx = r + h * 0.06, cy = h / 2;
        n.lineWidth = h * 0.025; n.beginPath(); n.arc(cx, cy, r, 0, Math.PI * 2); n.stroke();
        n.lineWidth = h * 0.012; n.beginPath(); n.arc(cx, cy, r * 0.62, 0, Math.PI * 2); n.stroke();
        n.font = `700 ${h * 0.1}px "Familjen Grotesk"`; n.textAlign = 'center'; n.textBaseline = 'middle';
        circleText(n, it.label || S.postmarkTop, cx, cy, r * 0.81, -Math.PI / 2);
        n.save(); n.translate(cx, cy); n.rotate(Math.PI);
        circleText(n, it.label2 || S.postmarkBottom, 0, 0, r * 0.81, -Math.PI / 2);
        n.restore();
        n.font = POSTER(h * 0.26); n.fillText('2027', cx, cy + h * 0.01);
        n.lineWidth = h * 0.035;
        for (let i = 0; i < 5; i++) {
          const yy = h * 0.2 + i * h * 0.15;
          n.beginPath();
          for (let x = cx + r * 0.95; x <= w; x += 3) { const y = yy + Math.sin((x / h) * 7.5) * h * 0.035; x === cx + r * 0.95 ? n.moveTo(x, y) : n.lineTo(x, y); }
          n.stroke();
        }
        break;
      }
      case 'arrow': {
        const lw = Math.max(3, h * 0.065); n.lineWidth = lw;
        const ex = w * 0.9, ey = h * 0.32, c2x = w * 0.62, c2y = h * 0.98;
        n.beginPath(); n.moveTo(w * 0.05, h * 0.7); n.bezierCurveTo(w * 0.3, h * 0.08, c2x, c2y, ex, ey); n.stroke();
        const a = Math.atan2(ey - c2y, ex - c2x), hl = h * 0.28;
        n.beginPath();
        n.moveTo(ex - Math.cos(a - 0.5) * hl, ey - Math.sin(a - 0.5) * hl); n.lineTo(ex, ey);
        n.lineTo(ex - Math.cos(a + 0.5) * hl, ey - Math.sin(a + 0.5) * hl); n.stroke();
        break;
      }
      case 'scribble': {
        const R = rng(it.seed || 5); n.lineWidth = Math.max(3, m * 0.035);
        n.beginPath();
        const steps = 140;
        for (let i = 0; i <= steps; i++) {
          const t = (i / steps) * 2.15 * Math.PI * 2 - 0.4;
          const wob = 1 + Math.sin(t * 2.3 + (it.seed || 0)) * 0.04 - i * 0.0004;
          const x = w / 2 + Math.cos(t) * (w / 2 - n.lineWidth) * wob + (R() - 0.5) * 0.8;
          const y = h / 2 + Math.sin(t) * (h / 2 - n.lineWidth) * wob * (0.94 + i * 0.0004);
          i ? n.lineTo(x, y) : n.moveTo(x, y);
        }
        n.stroke(); break;
      }
      case 'squiggle': {
        n.lineWidth = Math.max(3, h * 0.16); const pad = n.lineWidth;
        n.beginPath();
        for (let x = pad; x <= w - pad; x += 2) {
          const y = h / 2 + Math.sin(((x - pad) / (w - pad * 2)) * Math.PI * 6) * (h / 2 - pad);
          x === pad ? n.moveTo(x, y) : n.lineTo(x, y);
        }
        n.stroke(); break;
      }
      case 'sun': {
        n.beginPath(); n.arc(w / 2, h / 2, m * 0.24, 0, Math.PI * 2); n.fill();
        n.lineWidth = m * 0.055;
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          n.beginPath(); n.moveTo(w / 2 + Math.cos(a) * m * 0.33, h / 2 + Math.sin(a) * m * 0.33);
          n.lineTo(w / 2 + Math.cos(a) * m * 0.47, h / 2 + Math.sin(a) * m * 0.47); n.stroke();
        }
        break;
      }
      case 'flower': {
        n.save(); n.translate(w / 2, h / 2);
        for (let i = 0; i < 6; i++) { n.rotate(Math.PI / 3); n.beginPath(); n.ellipse(0, -m * 0.25, m * 0.15, m * 0.24, 0, 0, Math.PI * 2); n.fill(); }
        n.fillStyle = c.toUpperCase() === SAFF ? VERM : SAFF;
        n.beginPath(); n.arc(0, 0, m * 0.14, 0, Math.PI * 2); n.fill();
        n.restore(); break;
      }
      case 'check': n.lineWidth = m * 0.12; n.beginPath(); n.moveTo(w * 0.14, h * 0.55); n.lineTo(w * 0.4, h * 0.82); n.lineTo(w * 0.88, h * 0.16); n.stroke(); break;
      case 'pin': drawPin(n, w / 2, h / 2, m * 0.4, c, k); break;
      case 'bow': {
        const cx = w / 2, cy = h * 0.4;
        setShadow(n, k, 6, 3, 0.18);
        n.beginPath();
        n.moveTo(cx - w * 0.03, cy + h * 0.03); n.lineTo(cx - w * 0.28, h * 0.96); n.lineTo(cx - w * 0.17, h * 0.88); n.lineTo(cx - w * 0.08, h * 0.98); n.lineTo(cx + w * 0.02, cy); n.closePath();
        n.moveTo(cx + w * 0.03, cy + h * 0.03); n.lineTo(cx + w * 0.28, h * 0.96); n.lineTo(cx + w * 0.17, h * 0.88); n.lineTo(cx + w * 0.08, h * 0.98); n.lineTo(cx - w * 0.02, cy); n.closePath();
        n.fill();
        n.beginPath();
        n.moveTo(cx, cy); n.bezierCurveTo(cx - w * 0.62, cy - h * 0.62, cx - w * 0.62, cy + h * 0.42, cx, cy);
        n.moveTo(cx, cy); n.bezierCurveTo(cx + w * 0.62, cy - h * 0.62, cx + w * 0.62, cy + h * 0.42, cx, cy);
        n.fill(); noShadow(n);
        n.strokeStyle = 'rgba(42,22,89,.18)'; n.lineWidth = m * 0.02;
        n.beginPath(); n.moveTo(cx - w * 0.08, cy - h * 0.02); n.quadraticCurveTo(cx - w * 0.25, cy - h * 0.12, cx - w * 0.33, cy - h * 0.02); n.stroke();
        n.beginPath(); n.moveTo(cx + w * 0.08, cy - h * 0.02); n.quadraticCurveTo(cx + w * 0.25, cy - h * 0.12, cx + w * 0.33, cy - h * 0.02); n.stroke();
        n.fillStyle = c; n.beginPath(); n.ellipse(cx, cy, w * 0.075, h * 0.11, 0, 0, Math.PI * 2); n.fill();
        n.fillStyle = 'rgba(42,22,89,.14)'; n.fill();
        break;
      }
      case 'butterfly': {
        n.save(); n.translate(w / 2, h / 2);
        setShadow(n, k, 6, 3, 0.18);
        const wings = () => {
          n.beginPath();
          [1, -1].forEach((sx) => {
            n.ellipse(sx * w * 0.21, -h * 0.13, w * 0.22, h * 0.25, sx * -0.55, 0, Math.PI * 2);
            n.ellipse(sx * w * 0.15, h * 0.17, w * 0.14, h * 0.18, sx * 0.5, 0, Math.PI * 2);
          });
        };
        wings(); n.fill(); noShadow(n);
        n.strokeStyle = 'rgba(42,22,89,.55)'; n.lineWidth = Math.max(1.5, m * 0.012); wings(); n.stroke();
        n.fillStyle = 'rgba(255,255,255,.55)';
        [1, -1].forEach((sx) => { n.beginPath(); n.arc(sx * w * 0.28, -h * 0.2, m * 0.04, 0, Math.PI * 2); n.fill(); });
        n.fillStyle = NAVY; n.beginPath(); n.ellipse(0, h * 0.02, m * 0.03, h * 0.3, 0, 0, Math.PI * 2); n.fill();
        n.strokeStyle = NAVY; n.lineWidth = Math.max(1.5, m * 0.014);
        [1, -1].forEach((sx) => { n.beginPath(); n.moveTo(0, -h * 0.26); n.quadraticCurveTo(sx * w * 0.06, -h * 0.42, sx * w * 0.12, -h * 0.45); n.stroke(); });
        n.restore(); break;
      }
      case 'mushroom': {
        setShadow(n, k, 6, 3, 0.18);
        n.fillStyle = '#F6EBDD'; n.beginPath(); roundRectPath(n, w * 0.37, h * 0.42, w * 0.26, h * 0.54, w * 0.09); n.fill();
        n.fillStyle = c; n.beginPath(); n.moveTo(w * 0.03, h * 0.56);
        n.bezierCurveTo(w * 0.03, -h * 0.14, w * 0.97, -h * 0.14, w * 0.97, h * 0.56); n.quadraticCurveTo(w * 0.5, h * 0.44, w * 0.03, h * 0.56); n.fill();
        noShadow(n);
        n.fillStyle = '#FFF8EE';
        [[0.3, 0.28, 0.07], [0.56, 0.17, 0.055], [0.74, 0.36, 0.05], [0.47, 0.38, 0.04], [0.17, 0.44, 0.035]].forEach(([x, y, r]) => { n.beginPath(); n.arc(w * x, h * y, m * r, 0, Math.PI * 2); n.fill(); });
        break;
      }
      case 'fern': {
        const P0 = [w * 0.5, h * 0.99], C = [w * 0.28, h * 0.5], P1 = [w * 0.62, h * 0.02];
        const at = (t) => [(1 - t) ** 2 * P0[0] + 2 * (1 - t) * t * C[0] + t * t * P1[0], (1 - t) ** 2 * P0[1] + 2 * (1 - t) * t * C[1] + t * t * P1[1]];
        n.lineWidth = Math.max(2, m * 0.03);
        n.beginPath(); n.moveTo(...P0); n.quadraticCurveTo(...C, ...P1); n.stroke();
        for (let i = 1; i < 16; i++) {
          const t = i / 16, [x, y] = at(t), len = w * 0.46 * (1 - t * 0.78);
          [1, -1].forEach((sd) => {
            n.save(); n.translate(x, y); n.rotate(sd > 0 ? -0.5 : Math.PI + 0.5);
            n.beginPath(); n.ellipse(len / 2, 0, len / 2, len * 0.16, 0, 0, Math.PI * 2); n.fill(); n.restore();
          });
        }
        break;
      }
      case 'window': {
        setShadow(n, k, 12, 5, 0.32);
        n.fillStyle = '#D9DEEA'; n.fillRect(0, 0, w, h); noShadow(n);
        n.fillStyle = WHITE; n.fillRect(0, 0, w, 2); n.fillRect(0, 0, 2, h);
        n.fillStyle = '#7C849C'; n.fillRect(0, h - 2, w, 2); n.fillRect(w - 2, 0, 2, h);
        const tb = h * 0.15, g = n.createLinearGradient(0, 0, w, 0); g.addColorStop(0, c); g.addColorStop(1, '#8EC0FF');
        n.fillStyle = g; n.fillRect(w * 0.02, h * 0.035, w * 0.96, tb);
        n.fillStyle = WHITE; n.font = `700 ${tb * 0.58}px "Familjen Grotesk"`; n.textAlign = 'left'; n.textBaseline = 'middle';
        n.fillText(it.label2 || 'message.txt', w * 0.045, h * 0.035 + tb / 2);
        for (let i = 0; i < 3; i++) {
          const bx = w * 0.955 - i * tb * 0.95 - tb * 0.7, by = h * 0.035 + tb * 0.15, bs = tb * 0.7;
          n.fillStyle = '#D9DEEA'; n.fillRect(bx, by, bs, bs);
          if (i === 0) { n.strokeStyle = NAVY; n.lineWidth = Math.max(1.2, bs * 0.12); n.beginPath(); n.moveTo(bx + bs * 0.28, by + bs * 0.28); n.lineTo(bx + bs * 0.72, by + bs * 0.72); n.moveTo(bx + bs * 0.72, by + bs * 0.28); n.lineTo(bx + bs * 0.28, by + bs * 0.72); n.stroke(); }
        }
        n.fillStyle = WHITE; n.fillRect(w * 0.05, h * 0.25, w * 0.9, h * 0.44);
        n.strokeStyle = '#7C849C'; n.lineWidth = 1; n.strokeRect(w * 0.05, h * 0.25, w * 0.9, h * 0.44);
        const lbl = it.label || '2027.exe'; let fs = h * 0.13; n.font = `700 ${fs}px "Courier Prime"`;
        const tw = n.measureText(lbl).width; if (tw > w * 0.82) { fs *= (w * 0.82) / tw; n.font = `700 ${fs}px "Courier Prime"`; }
        n.fillStyle = NAVY; n.textAlign = 'center'; n.fillText(lbl, w / 2, h * 0.47);
        const bw = w * 0.24, bh = h * 0.15, bx = w / 2 - bw / 2, by = h * 0.76;
        n.fillStyle = '#D9DEEA'; n.fillRect(bx, by, bw, bh); n.strokeStyle = NAVY; n.lineWidth = 1.5; n.strokeRect(bx, by, bw, bh);
        n.fillStyle = NAVY; n.font = `700 ${bh * 0.55}px "Familjen Grotesk"`; n.fillText('OK', w / 2, by + bh / 2);
        break;
      }
      case 'pearls': {
        const N = 15, r = Math.min(h * 0.16, (w / N) * 0.5);
        for (let i = 0; i < N; i++) {
          const t = i / (N - 1), x = r + t * (w - r * 2), y = r + Math.sin(t * Math.PI) * (h - r * 2.2);
          const g = n.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
          g.addColorStop(0, WHITE); g.addColorStop(0.6, c); g.addColorStop(1, '#CDBCAB');
          n.fillStyle = g; n.beginPath(); n.arc(x, y, r, 0, Math.PI * 2); n.fill();
        }
        break;
      }
      case 'moon': {
        const cx = w * 0.62, cy = h / 2, r = m * 0.46;
        setShadow(n, k, 6, 3, 0.18);
        n.beginPath(); n.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, true); n.ellipse(cx, cy, r * 0.42, r, 0, Math.PI / 2, Math.PI * 1.5, false); n.fill();
        break;
      }
      case 'clip': {
        n.lineWidth = Math.max(2, w * 0.09); n.strokeStyle = c;
        const r1 = w * 0.38, r2 = w * 0.24;
        n.beginPath();
        n.moveTo(w / 2 + r2, h * 0.32); n.lineTo(w / 2 + r2, h * 0.78); n.arc(w / 2, h * 0.78, r2, 0, Math.PI);
        n.lineTo(w / 2 - r2, h * 0.2); n.arc(w / 2 + (r1 - r2) * 0, h * 0.2, r2, Math.PI, 0);
        n.stroke();
        n.beginPath(); n.moveTo(w / 2 + r2 * 0.05, h * 0.2 + r2 * 0.3); n.lineTo(w / 2 + r2 * 0.05, h * 0.66); n.stroke();
        n.strokeStyle = 'rgba(255,255,255,.55)'; n.lineWidth = Math.max(1, w * 0.025);
        n.beginPath(); n.moveTo(w / 2 + r2 - w * 0.02, h * 0.36); n.lineTo(w / 2 + r2 - w * 0.02, h * 0.74); n.stroke();
        break;
      }
      case 'cherry': {
        n.strokeStyle = '#4E6B3A'; n.lineWidth = Math.max(2, m * 0.03);
        n.beginPath(); n.moveTo(w * 0.28, h * 0.68); n.quadraticCurveTo(w * 0.35, h * 0.25, w * 0.6, h * 0.08); n.stroke();
        n.beginPath(); n.moveTo(w * 0.72, h * 0.66); n.quadraticCurveTo(w * 0.66, h * 0.3, w * 0.6, h * 0.08); n.stroke();
        n.fillStyle = '#6E9A4A'; n.beginPath(); n.ellipse(w * 0.74, h * 0.12, w * 0.15, h * 0.06, -0.4, 0, Math.PI * 2); n.fill();
        setShadow(n, k, 6, 3, 0.2);
        [[0.27, 0.77], [0.72, 0.75]].forEach(([x, y]) => { n.fillStyle = c; n.beginPath(); n.arc(w * x, h * y, m * 0.22, 0, Math.PI * 2); n.fill(); });
        noShadow(n);
        n.fillStyle = 'rgba(255,255,255,.5)';
        [[0.21, 0.71], [0.66, 0.69]].forEach(([x, y]) => { n.beginPath(); n.ellipse(w * x, h * y, m * 0.05, m * 0.035, -0.6, 0, Math.PI * 2); n.fill(); });
        break;
      }
      case 'plane': {
        n.save(); n.translate(w * 0.62, h * 0.42); n.rotate(-0.25);
        const s2 = m * 0.55;
        n.beginPath();
        n.moveTo(s2 * 0.95, 0); n.quadraticCurveTo(s2 * 1.05, s2 * 0.08, s2 * 0.9, s2 * 0.1);
        n.lineTo(-s2 * 0.7, s2 * 0.1); n.lineTo(-s2 * 0.95, s2 * 0.35); n.lineTo(-s2 * 1.05, s2 * 0.35); n.lineTo(-s2 * 0.92, 0);
        n.lineTo(-s2 * 1.05, -s2 * 0.08); n.lineTo(-s2 * 0.9, -s2 * 0.08); n.lineTo(-s2 * 0.7, 0); n.closePath(); n.fill();
        n.beginPath(); n.moveTo(s2 * 0.15, s2 * 0.05); n.lineTo(-s2 * 0.3, s2 * 0.75); n.lineTo(-s2 * 0.45, s2 * 0.75); n.lineTo(-s2 * 0.2, s2 * 0.05); n.fill();
        n.beginPath(); n.moveTo(s2 * 0.15, 0); n.lineTo(-s2 * 0.25, -s2 * 0.5); n.lineTo(-s2 * 0.38, -s2 * 0.5); n.lineTo(-s2 * 0.2, 0); n.fill();
        n.restore();
        n.setLineDash([m * 0.06, m * 0.05]); n.lineWidth = Math.max(2, m * 0.025);
        n.beginPath(); n.moveTo(w * 0.02, h * 0.92); n.quadraticCurveTo(w * 0.2, h * 0.5, w * 0.4, h * 0.62); n.stroke(); n.setLineDash([]);
        break;
      }
      case 'wax': {
        const cx = w / 2, cy = h / 2, R = m * 0.46;
        setShadow(n, k, 8, 3, 0.28);
        n.beginPath();
        for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2, rr = R * (0.9 + 0.1 * Math.sin(i * 2.7 + (it.seed || 1))); i ? n.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) : n.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
        n.closePath(); n.fill(); noShadow(n);
        n.strokeStyle = 'rgba(0,0,0,.22)'; n.lineWidth = Math.max(1.5, R * 0.05); n.beginPath(); n.arc(cx, cy, R * 0.66, 0, Math.PI * 2); n.stroke();
        n.strokeStyle = 'rgba(255,255,255,.18)'; n.beginPath(); n.arc(cx - R * 0.03, cy - R * 0.03, R * 0.66, Math.PI, Math.PI * 1.6); n.stroke();
        n.fillStyle = 'rgba(0,0,0,.28)'; n.font = `600 ${R * 0.75}px "Bodoni Moda"`; n.textAlign = 'center'; n.textBaseline = 'middle';
        n.fillText((it.label || 'Y').slice(0, 2), cx, cy + R * 0.05);
        break;
      }
      case 'cd': {
        const cx = w / 2, cy = h / 2, R = m * 0.48;
        setShadow(n, k, 10, 4, 0.25);
        const g = n.createConicGradient ? n.createConicGradient(0.6, cx, cy) : null;
        if (g) { ['#E8EEF9', '#FFD6F2', '#C9F2FF', '#FFF4C2', '#D9C9FF', '#E8EEF9'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col)); n.fillStyle = g; } else n.fillStyle = c;
        n.beginPath(); n.arc(cx, cy, R, 0, Math.PI * 2); n.arc(cx, cy, R * 0.16, 0, Math.PI * 2, true); n.fill('evenodd'); noShadow(n);
        n.strokeStyle = 'rgba(42,22,89,.18)'; n.lineWidth = 1.2; n.beginPath(); n.arc(cx, cy, R * 0.34, 0, Math.PI * 2); n.stroke();
        n.beginPath(); n.arc(cx, cy, R * 0.995, 0, Math.PI * 2); n.stroke();
        break;
      }
      case 'paper': setShadow(n, k, 10, 4, 0.2); n.fillRect(0, 0, w, h); break;
      case 'ink': {
        const pts = it.pts || [], sc = Math.sqrt((w * h) / ((it.w0 || w) * (it.h0 || h))) || 1;
        if (pts.length < 4) break;
        n.globalAlpha *= 0.5; if (!bgDark()) n.globalCompositeOperation = 'multiply';
        n.lineWidth = it.lw * sc; n.lineCap = 'butt'; n.lineJoin = 'round'; n.strokeStyle = c;
        n.beginPath(); inkPath(n, pts, w, h); n.stroke();
        break;
      }
      case 'glitter': {
        const col = it.glit || 'gold';
        (it.parts || []).forEach(([fx0, fy0, sz, rot, shape, sh, hue]) => {
          n.save(); n.translate(fx0 * w, fy0 * h); n.rotate(rot);
          n.fillStyle = col === 'holo' ? `hsl(${hue},90%,${58 + sh * 22}%)` : GLITTER[col][sh < 0.55 ? 0 : sh < 0.85 ? 2 : 1];
          n.beginPath();
          if (shape === 2) { for (let i = 0; i < 10; i++) { const q = i % 2 ? sz * 0.45 : sz * 1.3, t = -Math.PI / 2 + (i * Math.PI) / 5; n.lineTo(Math.cos(t) * q, Math.sin(t) * q); } }
          else if (shape === 0) { for (let i = 0; i < 6; i++) { const t = (i * Math.PI) / 3; n.lineTo(Math.cos(t) * sz, Math.sin(t) * sz); } }
          else n.rect(-sz * 0.8, -sz * 0.8, sz * 1.6, sz * 1.6);
          n.closePath(); n.fill();
          n.fillStyle = 'rgba(255,255,255,.55)'; n.beginPath(); n.moveTo(-sz * 0.6, -sz * 0.6); n.lineTo(sz * 0.3, -sz * 0.5); n.lineTo(-sz * 0.5, sz * 0.2); n.closePath(); n.fill();
          if (sh > 0.9) { n.fillStyle = '#fff'; n.fillRect(-sz * 2, -sz * 0.12, sz * 4, sz * 0.24); n.fillRect(-sz * 0.12, -sz * 2, sz * 0.24, sz * 4); }
          n.restore();
        });
        break;
      }
      case 'img': {
        let im = it.asset ? imgs[it.asset] : it.src && stkImg(it.src, () => mainLayer.batchDraw());
        if (im && it.asset && isRawStk(it.asset)) im = edgedStk(it.asset, im, it.edge ?? EDGE_DEF, it.edgeColor || '#FFFFFF');
        if (im) { setShadow(n, k, 10, 4, 0.2); n.drawImage(im, 0, 0, w, h); noShadow(n); }
        break;
      }
      case 'swatch': {
        setShadow(n, k, 10, 4, 0.22); n.fillStyle = WHITE; n.fillRect(0, 0, w, h); noShadow(n);
        const pd = w * 0.07; n.fillStyle = c; n.fillRect(pd, pd, w - pd * 2, h * 0.66);
        n.fillStyle = NAVY; n.textAlign = 'left'; n.textBaseline = 'alphabetic';
        let fs = h * 0.085; n.font = `700 ${fs}px "Familjen Grotesk"`;
        const lbl = it.label || ''; const tw = n.measureText(lbl).width; if (tw > w - pd * 2) { fs *= (w - pd * 2) / tw; n.font = `700 ${fs}px "Familjen Grotesk"`; }
        n.fillText(lbl, pd, h * 0.66 + pd + fs * 1.15);
        n.font = `400 ${h * 0.06}px "Courier Prime"`; n.fillStyle = 'rgba(42,22,89,.6)';
        n.fillText(String(c).toUpperCase(), pd, h - pd * 0.9);
        break;
      }
      case 'cassette': {
        setShadow(n, k, 12, 5, 0.28);
        n.fillStyle = c; n.beginPath(); roundRectPath(n, 0, 0, w, h, h * 0.06); n.fill(); noShadow(n);
        n.fillStyle = '#FFF8EE'; n.fillRect(w * 0.07, h * 0.08, w * 0.86, h * 0.56);
        n.fillStyle = VERM; n.fillRect(w * 0.07, h * 0.56, w * 0.86, h * 0.04);
        n.fillStyle = SAFF; n.fillRect(w * 0.07, h * 0.6, w * 0.86, h * 0.04);
        n.fillStyle = NAVY; n.font = `700 ${h * 0.11}px "Caveat"`; n.textAlign = 'left'; n.textBaseline = 'middle';
        n.fillText(it.label || '2027 · A', w * 0.11, h * 0.18, w * 0.78);
        n.fillStyle = '#2A1659'; n.beginPath(); roundRectPath(n, w * 0.25, h * 0.3, w * 0.5, h * 0.2, h * 0.1); n.fill();
        [0.36, 0.64].forEach((fx) => {
          n.fillStyle = '#FFF8EE'; n.beginPath(); n.arc(w * fx, h * 0.4, h * 0.075, 0, Math.PI * 2); n.fill();
          n.fillStyle = '#2A1659';
          for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; n.beginPath(); n.arc(w * fx + Math.cos(a) * h * 0.045, h * 0.4 + Math.sin(a) * h * 0.045, h * 0.012, 0, Math.PI * 2); n.fill(); }
        });
        n.fillStyle = 'rgba(0,0,0,.12)'; n.beginPath(); n.moveTo(w * 0.2, h); n.lineTo(w * 0.26, h * 0.74); n.lineTo(w * 0.74, h * 0.74); n.lineTo(w * 0.8, h); n.closePath(); n.fill();
        n.fillStyle = 'rgba(0,0,0,.25)';
        [[0.04, 0.06], [0.96, 0.06], [0.04, 0.94], [0.96, 0.94]].forEach(([x, y]) => { n.beginPath(); n.arc(w * x, h * y, h * 0.018, 0, Math.PI * 2); n.fill(); });
        break;
      }
      case 'lace': {
        const cx = w / 2, cy = h / 2, R = m / 2;
        setShadow(n, k, 6, 2, 0.14);
        n.beginPath(); n.arc(cx, cy, R * 0.86, 0, Math.PI * 2);
        for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; n.moveTo(cx + Math.cos(a) * R * 0.86 + R * 0.12, cy + Math.sin(a) * R * 0.86); n.arc(cx + Math.cos(a) * R * 0.86, cy + Math.sin(a) * R * 0.86, R * 0.12, 0, Math.PI * 2); }
        n.fill(); noShadow(n);
        n.strokeStyle = 'rgba(42,22,89,.14)'; n.lineWidth = Math.max(1, R * 0.012);
        [0.72, 0.5, 0.28].forEach((f) => { n.beginPath(); n.arc(cx, cy, R * f, 0, Math.PI * 2); n.stroke(); });
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * Math.PI * 2;
          n.beginPath(); n.arc(cx + Math.cos(a) * R * 0.61, cy + Math.sin(a) * R * 0.61, R * 0.06, 0, Math.PI * 2); n.stroke();
          n.beginPath(); n.moveTo(cx + Math.cos(a) * R * 0.28, cy + Math.sin(a) * R * 0.28); n.lineTo(cx + Math.cos(a) * R * 0.5, cy + Math.sin(a) * R * 0.5); n.stroke();
        }
        break;
      }
      default: {
        const PI2 = Math.PI * 2;
        const circ = (x, y, r) => { n.moveTo(x + r, y); n.arc(x, y, r, 0, PI2); };
        const ell = (x, y, rx, ry, rot = 0) => { n.moveTo(x + Math.cos(rot) * rx, y + Math.sin(rot) * rx); n.ellipse(x, y, rx, ry, rot, 0, PI2); };
        const rr = (x, y, ww, hh, r) => roundRectPath(n, x, y, ww, hh, r);
        // die-cut: önce beyaz kenar + gölge, sonra her parça kendi rengiyle
        const die = (parts, o = {}) => {
          setShadow(n, k, 8, 3, 0.22); n.lineJoin = 'round'; n.lineCap = 'round';
          n.strokeStyle = o.edge || WHITE; n.lineWidth = m * (o.sw || 0.09);
          parts.forEach(([b]) => { n.beginPath(); b(); n.stroke(); });
          noShadow(n);
          parts.forEach(([b, f]) => { n.beginPath(); b(); n.fillStyle = f; n.fill(); });
          if (o.ink) { n.strokeStyle = o.ink === true ? 'rgba(42,22,89,.85)' : o.ink; n.lineWidth = o.ink === true ? m * 0.025 : Math.max(1.2, m * 0.022); parts.forEach(([b]) => { n.beginPath(); b(); n.stroke(); }); }
        };
        const face = (cx, cy, sz, ink = NAVY) => {
          n.fillStyle = ink;
          [-1, 1].forEach((d) => { n.beginPath(); n.ellipse(cx + d * sz * 0.3, cy, sz * 0.065, sz * 0.085, 0, 0, PI2); n.fill(); });
          n.strokeStyle = ink; n.lineWidth = Math.max(1.5, sz * 0.05); n.lineCap = 'round';
          n.beginPath(); n.arc(cx, cy + sz * 0.05, sz * 0.11, 0.15 * Math.PI, 0.85 * Math.PI); n.stroke();
          n.fillStyle = 'rgba(255,110,150,.45)';
          [-1, 1].forEach((d) => { n.beginPath(); n.ellipse(cx + d * sz * 0.5, cy + sz * 0.13, sz * 0.12, sz * 0.07, 0, 0, PI2); n.fill(); });
        };
        const heartAt = (x, y, ww, hh) => { n.save(); n.translate(x, y); maskPath(n, 'heart', ww, hh); n.restore(); };
        const INK = '#4A3530';
        const inkS = (b, lw) => { n.beginPath(); b(); n.strokeStyle = INK; n.lineWidth = lw || Math.max(1.2, m * 0.022); n.lineJoin = 'round'; n.lineCap = 'round'; n.stroke(); };
        const catHead = (cx, cy, r) => { [-1, 1].forEach((d) => { n.moveTo(cx + d * r * 0.92, cy - r * 0.1); n.lineTo(cx + d * r * 0.78, cy - r * 1.02); n.lineTo(cx + d * r * 0.22, cy - r * 0.72); n.closePath(); }); ell(cx, cy, r, r * 0.8); };
        const catFace = (cx, cy, r, o = {}) => {
          [-1, 1].forEach((d) => {
            const ex = cx + d * r * 0.4, ey = cy - r * 0.02;
            if (o.sleep) inkS(() => n.arc(ex, ey - r * 0.06, r * 0.12, 0.15 * Math.PI, 0.85 * Math.PI), Math.max(1.5, r * 0.06));
            else { n.fillStyle = '#2B2120'; n.beginPath(); n.ellipse(ex, ey, r * 0.1, r * 0.13, 0, 0, PI2); n.fill(); n.fillStyle = WHITE; n.beginPath(); n.arc(ex + r * 0.03, ey - r * 0.05, r * 0.04, 0, PI2); n.fill(); }
            n.fillStyle = 'rgba(255,120,150,.45)'; n.beginPath(); n.ellipse(cx + d * r * 0.62, cy + r * 0.22, r * 0.15, r * 0.09, 0, 0, PI2); n.fill();
          });
          n.fillStyle = '#E98A9B'; n.beginPath(); n.moveTo(cx - r * 0.07, cy + r * 0.12); n.lineTo(cx + r * 0.07, cy + r * 0.12); n.lineTo(cx, cy + r * 0.2); n.closePath(); n.fill();
          inkS(() => { n.moveTo(cx, cy + r * 0.2); n.quadraticCurveTo(cx - r * 0.04, cy + r * 0.3, cx - r * 0.12, cy + r * 0.26); n.moveTo(cx, cy + r * 0.2); n.quadraticCurveTo(cx + r * 0.04, cy + r * 0.3, cx + r * 0.12, cy + r * 0.26); }, Math.max(1.2, r * 0.045));
        };
        const drawCat = (cx, cy, r, fur, o = {}) => {
          [-1, 1].forEach((d) => {
            const P = () => { n.moveTo(cx + d * r * 0.92, cy - r * 0.1); n.lineTo(cx + d * r * 0.78, cy - r * 1.02); n.lineTo(cx + d * r * 0.22, cy - r * 0.72); n.closePath(); };
            n.beginPath(); P(); n.fillStyle = fur; n.fill(); inkS(P);
            n.beginPath(); n.moveTo(cx + d * r * 0.76, cy - r * 0.38); n.lineTo(cx + d * r * 0.73, cy - r * 0.84); n.lineTo(cx + d * r * 0.42, cy - r * 0.66); n.closePath(); n.fillStyle = '#F4A9B8'; n.fill();
          });
          n.beginPath(); ell(cx, cy, r, r * 0.8); n.fillStyle = fur; n.fill();
          if (o.patch) { n.save(); n.beginPath(); ell(cx, cy, r, r * 0.8); n.clip(); n.fillStyle = o.patch; n.beginPath(); ell(cx - r * 0.6, cy - r * 0.6, r * 0.62, r * 0.52, 0.3); n.fill(); n.restore(); }
          inkS(() => ell(cx, cy, r, r * 0.8));
          catFace(cx, cy + r * 0.08, r, o);
        };
        const blob = (b, fill) => { n.beginPath(); b(); n.fillStyle = fill; n.fill(); inkS(b); };
        const lbl = (txt, x, y, maxW, wt, size, fam) => { n.font = `${wt} ${size}px ${fam}`; const tw = n.measureText(txt).width; if (tw > maxW) n.font = `${wt} ${size * maxW / tw}px ${fam}`; n.fillText(txt, x, y); };
        switch (it.kind) {
          case 'strawcat': {
            const body = () => { n.moveTo(w * 0.5, h * 0.97); n.bezierCurveTo(w * 0.0, h * 0.8, w * 0.02, h * 0.2, w * 0.5, h * 0.2); n.bezierCurveTo(w * 0.98, h * 0.2, w * 1.0, h * 0.8, w * 0.5, h * 0.97); n.closePath(); };
            die([[body, c]], { ink: INK });
            n.fillStyle = '#FFE6A6';
            [[0.18, 0.42], [0.82, 0.42], [0.13, 0.6], [0.87, 0.6], [0.22, 0.77], [0.78, 0.77], [0.38, 0.9], [0.62, 0.9], [0.32, 0.29], [0.68, 0.29]].forEach(([x, y]) => { n.beginPath(); n.ellipse(w * x, h * y, m * 0.02, m * 0.032, (x - 0.5) * 1.2, 0, PI2); n.fill(); });
            blob(() => ell(w * 0.5, h * 0.57, w * 0.27, h * 0.21), '#F6E3C8');
            catFace(w * 0.5, h * 0.56, w * 0.25);
            n.fillStyle = '#7FB069'; starPath(n, w * 0.5, h * 0.2, 6, m * 0.2, m * 0.08); n.fill(); n.strokeStyle = INK; n.lineWidth = Math.max(1.2, m * 0.02); n.stroke();
            inkS(() => { n.moveTo(w * 0.5, h * 0.14); n.lineTo(w * 0.54, h * 0.03); }, m * 0.035);
            [0.37, 0.63].forEach((x) => blob(() => n.ellipse(w * x, h * 0.84, m * 0.065, m * 0.05, 0, 0, PI2), '#F6E3C8'));
            break;
          }
          case 'teacat': {
            const fur = '#F2B27A';
            n.beginPath(); n.ellipse(w * 0.84, h * 0.66, w * 0.08, h * 0.11, 0, 0, PI2);
            setShadow(n, k, 6, 2, 0.18); n.strokeStyle = WHITE; n.lineWidth = m * 0.14; n.stroke(); noShadow(n);
            n.strokeStyle = INK; n.lineWidth = m * 0.075; n.stroke(); n.strokeStyle = c; n.lineWidth = m * 0.045; n.stroke();
            const cup = () => { n.moveTo(w * 0.12, h * 0.5); n.lineTo(w * 0.82, h * 0.5); n.bezierCurveTo(w * 0.82, h * 0.84, w * 0.68, h * 0.92, w * 0.47, h * 0.92); n.bezierCurveTo(w * 0.26, h * 0.92, w * 0.12, h * 0.84, w * 0.12, h * 0.5); n.closePath(); };
            const sau = () => ell(w * 0.47, h * 0.92, w * 0.44, h * 0.055);
            die([[() => catHead(w * 0.47, h * 0.4, w * 0.2), fur], [sau, WHITE], [cup, c]]);
            drawCat(w * 0.47, h * 0.4, w * 0.2, fur, { patch: '#E08F52' });
            blob(sau, WHITE); blob(cup, c);
            [0.36, 0.58].forEach((x) => blob(() => n.ellipse(w * x, h * 0.5, m * 0.06, m * 0.04, 0, 0, PI2), fur));
            n.fillStyle = WHITE; [[0.3, 0.67], [0.47, 0.74], [0.64, 0.67]].forEach(([x, y]) => { n.beginPath(); heartAt(w * x - m * 0.04, h * y - m * 0.035, m * 0.08, m * 0.07); n.fill(); });
            break;
          }
          case 'cloudcat': {
            const fur = '#FFFDF8';
            const cl = () => { circ(w * 0.22, h * 0.74, h * 0.17); circ(w * 0.4, h * 0.66, h * 0.23); circ(w * 0.62, h * 0.67, h * 0.21); circ(w * 0.8, h * 0.75, h * 0.16); n.moveTo(w * 0.22, h * 0.72); n.rect(w * 0.22, h * 0.72, w * 0.58, h * 0.19); };
            const bd = () => ell(w * 0.6, h * 0.47, w * 0.2, h * 0.15);
            const tail = () => { n.moveTo(w * 0.76, h * 0.52); n.quadraticCurveTo(w * 0.92, h * 0.52, w * 0.86, h * 0.34); };
            die([[cl, c], [bd, fur], [() => catHead(w * 0.4, h * 0.43, h * 0.2), fur]]);
            inkS(tail, m * 0.075); n.strokeStyle = fur; n.lineWidth = m * 0.045; n.beginPath(); tail(); n.stroke();
            blob(bd, fur);
            n.fillStyle = '#C9C4BE'; n.beginPath(); ell(w * 0.66, h * 0.42, w * 0.07, h * 0.06); n.fill();
            drawCat(w * 0.4, h * 0.43, h * 0.2, fur, { sleep: true, patch: '#C9C4BE' });
            n.fillStyle = INK; n.textAlign = 'left'; n.textBaseline = 'middle';
            n.font = `700 ${h * 0.14}px "Caveat"`; n.fillText('z', w * 0.16, h * 0.2); n.font = `700 ${h * 0.1}px "Caveat"`; n.fillText('z', w * 0.09, h * 0.09);
            break;
          }
          case 'fairycat': {
            const fur = '#FFFDF8';
            const wings = [[0.27, 0.42, 0.2, 0.12, -0.55], [0.73, 0.42, 0.2, 0.12, 0.55], [0.32, 0.63, 0.13, 0.08, 0.45], [0.68, 0.63, 0.13, 0.08, -0.45]];
            const bd = () => ell(w * 0.5, h * 0.68, w * 0.15, h * 0.2);
            die([...wings.map(([x, y, rx, ry, r]) => [() => ell(w * x, h * y, w * rx, h * ry, r), c]), [bd, fur], [() => catHead(w * 0.5, h * 0.36, w * 0.17), fur]]);
            wings.forEach(([x, y, rx, ry, r]) => {
              blob(() => ell(w * x, h * y, w * rx, h * ry, r), c);
              n.strokeStyle = 'rgba(74,53,48,.3)'; n.lineWidth = Math.max(1, m * 0.01); n.beginPath(); n.moveTo(w * 0.5, h * 0.52); n.lineTo(w * (0.5 + (x - 0.5) * 1.7), h * (0.52 + (y - 0.52) * 1.7)); n.stroke();
              n.fillStyle = 'rgba(255,255,255,.8)'; n.beginPath(); n.arc(w * (0.5 + (x - 0.5) * 1.3), h * (0.5 + (y - 0.5) * 1.1), m * 0.015, 0, PI2); n.fill();
            });
            [-1, 1].forEach((d) => { inkS(() => { n.moveTo(w * (0.5 + d * 0.05), h * 0.24); n.quadraticCurveTo(w * (0.5 + d * 0.08), h * 0.12, w * (0.5 + d * 0.14), h * 0.06); }, m * 0.018); blob(() => n.arc(w * (0.5 + d * 0.14), h * 0.06, m * 0.03, 0, PI2), '#FFD84D'); });
            blob(bd, fur);
            n.save(); n.beginPath(); bd(); n.clip(); n.fillStyle = '#2E2A2A'; n.beginPath(); ell(w * 0.6, h * 0.8, w * 0.1, h * 0.09); n.fill(); n.restore(); inkS(bd);
            [0.43, 0.57].forEach((x) => blob(() => n.ellipse(w * x, h * 0.87, m * 0.05, m * 0.035, 0, 0, PI2), fur));
            drawCat(w * 0.5, h * 0.36, w * 0.17, fur, { patch: '#2E2A2A' });
            break;
          }
          case 'frogcat': {
            const eyesB = [0.3, 0.7];
            die([[() => { eyesB.forEach((x) => circ(w * x, h * 0.26, h * 0.14)); ell(w * 0.5, h * 0.58, w * 0.43, h * 0.38); }, c]]);
            eyesB.forEach((x) => inkS(() => circ(w * x, h * 0.26, h * 0.14)));
            blob(() => ell(w * 0.5, h * 0.58, w * 0.43, h * 0.38), c);
            eyesB.forEach((x) => { n.fillStyle = c; n.beginPath(); n.arc(w * x, h * 0.27, h * 0.125, 0, PI2); n.fill(); n.fillStyle = '#2B2120'; n.beginPath(); n.arc(w * x, h * 0.24, h * 0.05, 0, PI2); n.fill(); n.fillStyle = WHITE; n.beginPath(); n.arc(w * x + h * 0.015, h * 0.225, h * 0.017, 0, PI2); n.fill(); });
            n.setLineDash([m * 0.03, m * 0.025]); inkS(() => ell(w * 0.5, h * 0.64, w * 0.33, h * 0.28), Math.max(1, m * 0.012)); n.setLineDash([]);
            blob(() => ell(w * 0.5, h * 0.64, w * 0.29, h * 0.24), '#F6E3C8');
            catFace(w * 0.5, h * 0.62, w * 0.27);
            break;
          }
          case 'boxcat': {
            const fur = '#B9B4B0';
            const bx = () => n.rect(w * 0.14, h * 0.52, w * 0.72, h * 0.42);
            const fl = (d) => () => { n.moveTo(w * (0.5 + d * 0.36), h * 0.52); n.lineTo(w * (0.5 + d * 0.49), h * 0.37); n.lineTo(w * (0.5 + d * 0.32), h * 0.39); n.lineTo(w * (0.5 + d * 0.24), h * 0.52); n.closePath(); };
            die([[fl(-1), c], [fl(1), c], [() => catHead(w * 0.5, h * 0.4, w * 0.21), fur], [bx, c]]);
            [fl(-1), fl(1)].forEach((f) => blob(f, '#C8955A'));
            drawCat(w * 0.5, h * 0.4, w * 0.21, fur, { patch: '#8F8A86' });
            blob(bx, c);
            [0.39, 0.61].forEach((x) => blob(() => n.ellipse(w * x, h * 0.53, m * 0.055, m * 0.04, 0, 0, PI2), fur));
            n.fillStyle = INK; n.textAlign = 'center'; n.textBaseline = 'middle';
            lbl(it.label || S.boxText, w * 0.5, h * 0.76, w * 0.6, 700, h * 0.11, '"Courier Prime"');
            break;
          }
          case 'lotusfrog': {
            const g = '#9CCB86';
            const back = [-1.2, -0.65, 0.65, 1.2].map((a) => () => ell(w * (0.5 + Math.sin(a) * 0.27), h * (0.72 - Math.cos(a) * 0.06), w * 0.11, h * 0.2, a));
            const front = [-1, 1].map((d) => () => ell(w * (0.5 + d * 0.1), h * 0.8, w * 0.1, h * 0.14, d * 0.35));
            const leaf = () => ell(w * 0.5, h * 0.9, w * 0.46, h * 0.075);
            const fb = () => ell(w * 0.5, h * 0.62, w * 0.2, h * 0.14);
            const fh = () => ell(w * 0.5, h * 0.45, w * 0.23, h * 0.13);
            const bumps = () => { circ(w * 0.39, h * 0.35, h * 0.08); circ(w * 0.61, h * 0.35, h * 0.08); };
            die([[leaf, '#8DBF7A'], ...back.map((b) => [b, c]), [fb, g], [bumps, g], [fh, g], ...front.map((b) => [b, c])]);
            blob(leaf, '#8DBF7A');
            back.forEach((b) => blob(b, c));
            blob(fb, g);
            [0.39, 0.61].forEach((x) => blob(() => circ(w * x, h * 0.35, h * 0.08), g));
            blob(fh, g);
            [0.39, 0.61].forEach((x) => { n.fillStyle = '#2B2120'; n.beginPath(); n.arc(w * x, h * 0.36, h * 0.03, 0, PI2); n.fill(); });
            inkS(() => n.arc(w * 0.5, h * 0.45, w * 0.06, 0.2 * Math.PI, 0.8 * Math.PI));
            n.fillStyle = 'rgba(255,120,150,.45)'; [0.36, 0.64].forEach((x) => { n.beginPath(); n.ellipse(w * x, h * 0.48, w * 0.035, h * 0.025, 0, 0, PI2); n.fill(); });
            [0.43, 0.57].forEach((x) => blob(() => n.ellipse(w * x, h * 0.72, m * 0.05, m * 0.035, 0, 0, PI2), g));
            front.forEach((b) => blob(b, c));
            n.strokeStyle = 'rgba(214,90,120,.35)'; n.lineWidth = Math.max(1, m * 0.01);
            [-1, 1].forEach((d) => { n.beginPath(); n.moveTo(w * (0.5 + d * 0.1), h * 0.88); n.lineTo(w * (0.5 + d * 0.12), h * 0.72); n.stroke(); });
            blob(() => circ(w * 0.84, h * 0.86, m * 0.045), '#E04F5F');
            n.fillStyle = '#2B2120'; [[0.83, 0.85], [0.855, 0.875]].forEach(([x, y]) => { n.beginPath(); n.arc(w * x, h * y, m * 0.01, 0, PI2); n.fill(); });
            break;
          }
          case 'breadcat': {
            const crumb = '#F7DDB0';
            const loaf = () => { n.moveTo(w * 0.1, h * 0.92); n.lineTo(w * 0.1, h * 0.46); n.bezierCurveTo(w * 0.1, h * 0.18, w * 0.9, h * 0.18, w * 0.9, h * 0.46); n.lineTo(w * 0.9, h * 0.92); n.closePath(); };
            const ear = (d) => () => { n.moveTo(w * (0.5 + d * 0.34), h * 0.4); n.lineTo(w * (0.5 + d * 0.3), h * 0.06); n.lineTo(w * (0.5 + d * 0.1), h * 0.28); n.closePath(); };
            die([[ear(-1), c], [ear(1), c], [loaf, c]]);
            [-1, 1].forEach((d) => { blob(ear(d), c); n.fillStyle = '#F4A9B8'; n.beginPath(); n.moveTo(w * (0.5 + d * 0.3), h * 0.32); n.lineTo(w * (0.5 + d * 0.29), h * 0.14); n.lineTo(w * (0.5 + d * 0.17), h * 0.28); n.closePath(); n.fill(); });
            blob(loaf, c);
            n.fillStyle = crumb; n.beginPath(); n.moveTo(w * 0.17, h * 0.86); n.lineTo(w * 0.17, h * 0.5); n.bezierCurveTo(w * 0.17, h * 0.3, w * 0.83, h * 0.3, w * 0.83, h * 0.5); n.lineTo(w * 0.83, h * 0.86); n.closePath(); n.fill();
            n.fillStyle = 'rgba(217,154,91,.35)'; [[0.3, 0.75], [0.7, 0.78], [0.25, 0.55], [0.74, 0.56]].forEach(([x, y]) => { n.beginPath(); n.arc(w * x, h * y, m * 0.015, 0, PI2); n.fill(); });
            catFace(w * 0.5, h * 0.6, w * 0.28);
            break;
          }
          case 'paw': {
            const pads = [[0.5, 0.65, 0.25, 0.2], [0.2, 0.38, 0.1, 0.13], [0.39, 0.2, 0.1, 0.13], [0.61, 0.2, 0.1, 0.13], [0.8, 0.38, 0.1, 0.13]];
            die(pads.map(([x, y, rx, ry]) => [() => ell(w * x, h * y, w * rx, h * ry), c]), { ink: INK });
            n.fillStyle = 'rgba(255,255,255,.5)'; pads.forEach(([x, y, rx, ry]) => { n.beginPath(); n.ellipse(w * (x - rx * 0.3), h * (y - ry * 0.35), w * rx * 0.3, h * ry * 0.2, -0.4, 0, PI2); n.fill(); });
            break;
          }
          case 'icedcoffee': {
            const cup = () => { n.moveTo(w * 0.14, h * 0.3); n.lineTo(w * 0.86, h * 0.3); n.lineTo(w * 0.75, h * 0.97); n.lineTo(w * 0.25, h * 0.97); n.closePath(); };
            const lid = () => { n.moveTo(w * 0.1, h * 0.31); n.bezierCurveTo(w * 0.12, h * 0.13, w * 0.88, h * 0.13, w * 0.9, h * 0.31); n.closePath(); };
            n.save(); n.translate(w * 0.6, h * 0.16); n.rotate(0.18);
            setShadow(n, k, 6, 2, 0.15); n.fillStyle = WHITE; n.fillRect(-w * 0.08, -h * 0.16, w * 0.16, h * 0.28); noShadow(n);
            n.fillStyle = '#F49AB0'; n.fillRect(-w * 0.045, -h * 0.14, w * 0.09, h * 0.28); n.strokeStyle = INK; n.lineWidth = Math.max(1.2, m * 0.02); n.strokeRect(-w * 0.045, -h * 0.14, w * 0.09, h * 0.28); n.restore();
            die([[lid, 'rgba(255,255,255,.88)'], [cup, '#FBF6EE']]);
            n.save(); n.beginPath(); cup(); n.clip();
            const g = n.createLinearGradient(0, h * 0.4, 0, h); g.addColorStop(0, '#F2E2CC'); g.addColorStop(0.35, '#F2E2CC'); g.addColorStop(0.6, c); g.addColorStop(1, '#7A5032');
            n.fillStyle = g; n.fillRect(0, h * 0.38, w, h);
            [[0.32, 0.42, -0.2], [0.6, 0.46, 0.25], [0.42, 0.58, 0.1]].forEach(([x, y, r]) => { n.save(); n.translate(w * x, h * y); n.rotate(r); n.beginPath(); rr(-m * 0.12, -m * 0.12, m * 0.24, m * 0.24, m * 0.04); n.fillStyle = 'rgba(255,255,255,.5)'; n.fill(); n.strokeStyle = 'rgba(74,53,48,.35)'; n.lineWidth = 1; n.stroke(); n.restore(); });
            n.restore();
            inkS(cup); inkS(lid);
            blob(() => circ(w * 0.5, h * 0.74, m * 0.14), '#F6E3C8');
            n.fillStyle = '#E98A9B'; n.beginPath(); heartAt(w * 0.5 - m * 0.07, h * 0.74 - m * 0.06, m * 0.14, m * 0.12); n.fill();
            break;
          }
          case 'matcha': {
            const sau = () => circ(w * 0.46, h * 0.52, m * 0.47);
            const hd = () => rr(w * 0.7, h * 0.44, w * 0.27, h * 0.15, h * 0.075);
            const cupc = () => circ(w * 0.44, h * 0.52, m * 0.34);
            die([[sau, '#F3E6D3'], [hd, WHITE], [cupc, WHITE]]);
            inkS(sau); blob(hd, WHITE); blob(cupc, WHITE);
            n.strokeStyle = 'rgba(74,53,48,.15)'; n.lineWidth = m * 0.02; n.beginPath(); n.arc(w * 0.46, h * 0.52, m * 0.41, 0, PI2); n.stroke();
            blob(() => circ(w * 0.44, h * 0.52, m * 0.27), c);
            n.fillStyle = '#F6F1DF'; n.beginPath(); heartAt(w * 0.44 - m * 0.13, h * 0.52 - m * 0.11, m * 0.26, m * 0.22); n.fill();
            n.strokeStyle = 'rgba(168,201,138,.9)'; n.lineWidth = Math.max(1, m * 0.012); n.beginPath(); heartAt(w * 0.44 - m * 0.08, h * 0.52 - m * 0.06, m * 0.16, m * 0.13); n.stroke();
            break;
          }
          case 'pretzel': {
            const P = () => {
              n.moveTo(w * 0.28, h * 0.9); n.quadraticCurveTo(w * 0.5, h * 0.6, w * 0.7, h * 0.5);
              n.bezierCurveTo(w * 0.98, h * 0.38, w * 0.92, h * 0.05, w * 0.68, h * 0.1);
              n.bezierCurveTo(w * 0.55, h * 0.13, w * 0.5, h * 0.3, w * 0.5, h * 0.34);
              n.bezierCurveTo(w * 0.5, h * 0.3, w * 0.45, h * 0.13, w * 0.32, h * 0.1);
              n.bezierCurveTo(w * 0.08, h * 0.05, w * 0.02, h * 0.38, w * 0.3, h * 0.5);
              n.quadraticCurveTo(w * 0.5, h * 0.6, w * 0.72, h * 0.9);
            };
            n.lineCap = 'round'; n.lineJoin = 'round';
            setShadow(n, k, 8, 3, 0.22); n.strokeStyle = WHITE; n.lineWidth = m * 0.25; n.beginPath(); P(); n.stroke(); noShadow(n);
            n.strokeStyle = INK; n.lineWidth = m * 0.155; n.beginPath(); P(); n.stroke();
            n.strokeStyle = c; n.lineWidth = m * 0.115; n.beginPath(); P(); n.stroke();
            n.strokeStyle = 'rgba(255,220,170,.4)'; n.lineWidth = m * 0.03; n.beginPath(); P(); n.stroke();
            n.fillStyle = WHITE; [[0.2, 0.2], [0.12, 0.38], [0.8, 0.22], [0.86, 0.36], [0.38, 0.72], [0.64, 0.74], [0.42, 0.12], [0.58, 0.12]].forEach(([x, y], i) => { n.save(); n.translate(w * x, h * y); n.rotate(i); n.fillRect(-m * 0.012, -m * 0.012, m * 0.024, m * 0.024); n.restore(); });
            break;
          }
          case 'cinnamon': {
            const cx = w / 2, cy = h / 2;
            die([[() => circ(cx, cy, m * 0.45), c]], { ink: INK });
            n.strokeStyle = '#9A5B2E'; n.lineWidth = m * 0.04; n.lineCap = 'round'; n.beginPath();
            for (let t = 0; t <= 1.001; t += 0.01) { const a = t * Math.PI * 6, r = m * 0.38 * t, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; if (t) n.lineTo(x, y); else n.moveTo(x, y); }
            n.stroke();
            n.strokeStyle = 'rgba(255,255,255,.92)'; n.lineWidth = m * 0.035; n.beginPath();
            [-0.14, 0.02, 0.18].forEach((off) => { for (let i = 0; i <= 40; i++) { const t = i / 40, x = cx - m * 0.33 + t * m * 0.66, y = cy + off * m + Math.sin(t * Math.PI * 3) * m * 0.05; if (i) n.lineTo(x, y); else n.moveTo(x, y); } });
            n.stroke();
            break;
          }
          case 'cakeslice': {
            const top = () => { n.moveTo(w * 0.08, h * 0.44); n.lineTo(w * 0.6, h * 0.22); n.lineTo(w * 0.92, h * 0.4); n.closePath(); };
            const front = () => { n.moveTo(w * 0.08, h * 0.44); n.lineTo(w * 0.92, h * 0.4); n.lineTo(w * 0.92, h * 0.86); n.lineTo(w * 0.08, h * 0.92); n.closePath(); };
            die([[top, WHITE], [front, c]]);
            n.save(); n.beginPath(); front(); n.clip();
            n.fillStyle = WHITE; n.beginPath(); n.moveTo(0, h * 0.62); n.lineTo(w, h * 0.6); n.lineTo(w, h * 0.68); n.lineTo(0, h * 0.7); n.closePath(); n.fill();
            n.fillStyle = '#E04F5F'; for (let i = 0; i < 6; i++) { n.beginPath(); n.arc(w * (0.15 + i * 0.14), h * 0.655, m * 0.04, Math.PI, 0); n.fill(); }
            n.restore();
            inkS(front); inkS(top);
            [[0.25, 0.39], [0.42, 0.33], [0.76, 0.37]].forEach(([x, y]) => blob(() => circ(w * x, h * y, m * 0.04), WHITE));
            blob(() => { n.moveTo(w * 0.58, h * 0.3); n.bezierCurveTo(w * 0.44, h * 0.22, w * 0.48, h * 0.04, w * 0.58, h * 0.1); n.bezierCurveTo(w * 0.68, h * 0.04, w * 0.72, h * 0.22, w * 0.58, h * 0.3); n.closePath(); }, '#E04F5F');
            n.fillStyle = '#7FB069'; starPath(n, w * 0.58, h * 0.09, 5, m * 0.06, m * 0.025); n.fill();
            break;
          }
          case 'jamjar': {
            const jar = () => rr(w * 0.15, h * 0.3, w * 0.7, h * 0.66, w * 0.14);
            const cloth = () => { n.moveTo(w * 0.1, h * 0.14); n.lineTo(w * 0.9, h * 0.14); n.lineTo(w * 0.92, h * 0.3); for (let i = 0; i < 6; i++) { const xa = w * (0.92 - i * 0.84 / 6), xb = w * (0.92 - (i + 1) * 0.84 / 6); n.quadraticCurveTo((xa + xb) / 2, h * 0.38, xb, h * 0.3); } n.closePath(); };
            die([[jar, c], [cloth, WHITE]]);
            blob(jar, c);
            n.fillStyle = 'rgba(255,255,255,.35)'; n.beginPath(); rr(w * 0.22, h * 0.4, w * 0.05, h * 0.42, w * 0.025); n.fill();
            n.save(); n.beginPath(); cloth(); n.fillStyle = WHITE; n.fill(); n.clip(); n.fillStyle = 'rgba(224,79,95,.45)';
            for (let x = 0; x < w; x += m * 0.08) n.fillRect(x, 0, m * 0.04, h);
            for (let y = 0; y < h; y += m * 0.08) n.fillRect(0, y, w, m * 0.04);
            n.restore(); inkS(cloth);
            inkS(() => { n.moveTo(w * 0.12, h * 0.29); n.lineTo(w * 0.88, h * 0.29); }, m * 0.02);
            [-1, 1].forEach((d) => inkS(() => ell(w * (0.5 + d * 0.06), h * 0.27, w * 0.06, h * 0.03, d * 0.4), m * 0.02));
            blob(() => ell(w * 0.5, h * 0.64, w * 0.27, h * 0.13), '#FBF3E4');
            n.fillStyle = INK; n.textAlign = 'center'; n.textBaseline = 'middle';
            lbl(it.label || S.jamText, w * 0.5, h * 0.645, w * 0.42, 700, h * 0.09, '"Caveat"');
            break;
          }
          case 'cookie': {
            const cx = w / 2, cy = h / 2, R = m * 0.45;
            const ck = () => { for (let i = 0; i <= 24; i++) { const a = (i / 24) * PI2, r = R * (0.94 + 0.06 * Math.sin(i * 2.7 + 1.7)), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; if (i) n.lineTo(x, y); else n.moveTo(x, y); } n.closePath(); };
            die([[ck, c]], { ink: INK });
            n.fillStyle = 'rgba(255,230,180,.45)'; [[0.35, 0.3], [0.62, 0.62], [0.3, 0.66]].forEach(([x, y]) => { n.beginPath(); n.arc(w * x, h * y, m * 0.06, 0, PI2); n.fill(); });
            n.fillStyle = '#5A3825'; [[0.32, 0.38, 0.3], [0.58, 0.28, 1], [0.7, 0.5, 2], [0.45, 0.55, 0.5], [0.36, 0.74, 1.5], [0.62, 0.74, 2.5], [0.24, 0.55, 0.8], [0.5, 0.36, 1.2]].forEach(([x, y, r]) => { n.beginPath(); n.ellipse(w * x, h * y, m * 0.045, m * 0.032, r, 0, PI2); n.fill(); });
            break;
          }
          case 'croissant': {
            const segs = [[0.12, 0.64, 0.1, 0.12, 0.9], [0.88, 0.64, 0.1, 0.12, -0.9], [0.28, 0.5, 0.13, 0.18, 0.5], [0.72, 0.5, 0.13, 0.18, -0.5], [0.5, 0.44, 0.17, 0.24, 0]];
            die(segs.map(([x, y, rx, ry, r]) => [() => ell(w * x, h * y, w * rx, h * ry, r), c]));
            segs.forEach(([x, y, rx, ry, r], i) => {
              blob(() => ell(w * x, h * y, w * rx, h * ry, r), i === 4 ? '#EDB46B' : c);
              n.fillStyle = 'rgba(255,240,200,.4)'; n.beginPath(); ell(w * x - w * rx * 0.2, h * y - h * ry * 0.35, w * rx * 0.45, h * ry * 0.22, r); n.fill();
            });
            break;
          }
          case 'pancakes': {
            const ys = [0.7, 0.58, 0.46, 0.34];
            const plate = () => ell(w * 0.5, h * 0.86, w * 0.47, h * 0.09);
            const cakes = ys.map((y) => () => rr(w * 0.14, h * y, w * 0.72, h * 0.13, h * 0.065));
            die([[plate, WHITE], ...cakes.map((p) => [p, c])]);
            blob(plate, WHITE);
            cakes.forEach((p, i) => { blob(p, c); n.fillStyle = 'rgba(255,240,200,.5)'; n.fillRect(w * 0.22, h * (ys[i] + 0.03), w * 0.56, h * 0.015); });
            n.fillStyle = 'rgba(140,72,22,.88)'; n.beginPath(); rr(w * 0.2, h * 0.32, w * 0.6, h * 0.07, h * 0.035); rr(w * 0.3, h * 0.36, w * 0.05, h * 0.15, w * 0.025); rr(w * 0.63, h * 0.36, w * 0.05, h * 0.1, w * 0.025); n.fill();
            blob(() => rr(w * 0.42, h * 0.25, w * 0.16, h * 0.08, w * 0.02), '#FFE68A');
            break;
          }
          case 'pie': {
            const cx = w / 2, cy = h * 0.54;
            die([[() => ell(cx, cy, w * 0.46, h * 0.4), c]], { ink: INK });
            n.setLineDash([m * 0.02, m * 0.03]); inkS(() => ell(cx, cy, w * 0.42, h * 0.36), Math.max(1, m * 0.012)); n.setLineDash([]);
            n.save(); n.beginPath(); ell(cx, cy, w * 0.37, h * 0.31); n.fillStyle = '#B8323F'; n.fill(); n.clip();
            n.fillStyle = '#8E1F2C'; [[0.38, 0.45], [0.6, 0.42], [0.5, 0.6], [0.34, 0.66], [0.66, 0.66]].forEach(([x, y]) => { n.beginPath(); n.arc(w * x, h * y, m * 0.05, 0, PI2); n.fill(); });
            n.strokeStyle = 'rgba(74,53,48,.5)'; n.lineWidth = 1;
            for (let i = -2; i <= 2; i++) { n.fillStyle = c; n.fillRect(cx + i * w * 0.15 - w * 0.035, 0, w * 0.07, h); n.strokeRect(cx + i * w * 0.15 - w * 0.035, 0, w * 0.07, h); }
            for (let i = -2; i <= 2; i++) { n.fillStyle = '#EDB979'; n.fillRect(0, cy + i * h * 0.15 - h * 0.035, w, h * 0.07); n.strokeRect(0, cy + i * h * 0.15 - h * 0.035, w, h * 0.07); }
            n.restore(); inkS(() => ell(cx, cy, w * 0.37, h * 0.31));
            break;
          }
          case 'eightball': {
            const cx = w / 2, cy = h / 2;
            die([[() => circ(cx, cy, m * 0.46), c]]);
            n.fillStyle = 'rgba(255,255,255,.15)'; n.beginPath(); n.ellipse(cx - m * 0.18, cy - m * 0.22, m * 0.14, m * 0.07, -0.6, 0, PI2); n.fill();
            n.fillStyle = '#FFFDF8'; n.beginPath(); n.arc(cx + m * 0.04, cy - m * 0.03, m * 0.19, 0, PI2); n.fill();
            n.fillStyle = '#1F1D24'; n.textAlign = 'center'; n.textBaseline = 'middle'; n.font = `700 ${m * 0.26}px "Familjen Grotesk"`; n.fillText('8', cx + m * 0.04, cy - m * 0.015);
            break;
          }
          case 'gingheart': {
            const H = () => heartAt(w * 0.05, h * 0.06, w * 0.9, h * 0.88);
            die([[H, WHITE]]);
            n.save(); n.beginPath(); H(); n.clip(); n.fillStyle = c; n.globalAlpha = 0.5;
            for (let x = 0; x < w; x += m * 0.12) n.fillRect(x, 0, m * 0.06, h);
            for (let y = 0; y < h; y += m * 0.12) n.fillRect(0, y, w, m * 0.06);
            n.restore(); inkS(H);
            break;
          }
          case 'tote': {
            const bag = () => n.rect(w * 0.12, h * 0.36, w * 0.76, h * 0.6);
            const H = () => { n.moveTo(w * 0.3, h * 0.37); n.bezierCurveTo(w * 0.3, h * 0.02, w * 0.7, h * 0.02, w * 0.7, h * 0.37); };
            n.lineCap = 'round'; setShadow(n, k, 6, 2, 0.18); n.strokeStyle = WHITE; n.lineWidth = m * 0.13; n.beginPath(); H(); n.stroke(); noShadow(n);
            n.strokeStyle = INK; n.lineWidth = m * 0.075; n.beginPath(); H(); n.stroke(); n.strokeStyle = c; n.lineWidth = m * 0.045; n.beginPath(); H(); n.stroke();
            die([[bag, c]]); inkS(bag);
            const words = (it.label || S.toteText).split(' ').filter(Boolean).slice(0, 3);
            n.fillStyle = '#C8323F'; n.textAlign = 'center'; n.textBaseline = 'middle';
            words.forEach((wd, i) => lbl(wd, w * 0.5, h * (0.6 + (i - (words.length - 1) / 2) * 0.13), w * 0.62, 700, h * 0.11, '"Bodoni Moda"'));
            n.fillStyle = '#E98A9B'; n.beginPath(); heartAt(w * 0.46, h * 0.83, w * 0.08, h * 0.06); n.fill();
            break;
          }
          case 'envelope': {
            const R = () => n.rect(w * 0.05, h * 0.1, w * 0.9, h * 0.8);
            die([[R, c]]); inkS(R);
            n.strokeStyle = 'rgba(74,53,48,.35)'; n.lineWidth = Math.max(1, m * 0.012); n.beginPath(); n.moveTo(w * 0.05, h * 0.9); n.lineTo(w * 0.42, h * 0.52); n.moveTo(w * 0.95, h * 0.9); n.lineTo(w * 0.58, h * 0.52); n.stroke();
            n.fillStyle = 'rgba(0,0,0,.04)'; n.beginPath(); n.moveTo(w * 0.05, h * 0.1); n.lineTo(w * 0.5, h * 0.56); n.lineTo(w * 0.95, h * 0.1); n.closePath(); n.fill();
            inkS(() => { n.moveTo(w * 0.05, h * 0.1); n.lineTo(w * 0.5, h * 0.56); n.lineTo(w * 0.95, h * 0.1); });
            blob(() => circ(w * 0.5, h * 0.56, m * 0.14), '#B8323F');
            n.fillStyle = '#E0606E'; n.beginPath(); heartAt(w * 0.5 - m * 0.07, h * 0.56 - m * 0.06, m * 0.14, m * 0.12); n.fill();
            break;
          }
          case 'arttag': {
            const P = () => { n.moveTo(w * 0.03, h * 0.18); for (let i = 0; i <= 10; i++) n.lineTo(w * (0.03 + i * 0.094), h * (0.14 + (i % 2) * 0.06)); n.lineTo(w * 0.97, h * 0.86); for (let i = 10; i >= 0; i--) n.lineTo(w * (0.03 + i * 0.094), h * (0.86 - (i % 2) * 0.06)); n.closePath(); };
            die([[P, c]]);
            n.fillStyle = '#2B2120'; n.textAlign = 'center'; n.textBaseline = 'middle';
            lbl(it.label || S.artText, w / 2, h * 0.52, w * 0.86, 400, h * 0.3, '"Courier Prime"');
            break;
          }
          case 'heartlabel': {
            const H = () => heartAt(w * 0.05, h * 0.05, w * 0.9, h * 0.9);
            die([[H, c]]);
            n.setLineDash([m * 0.03, m * 0.025]); n.strokeStyle = 'rgba(255,255,255,.75)'; n.lineWidth = Math.max(1, m * 0.012); n.beginPath(); heartAt(w * 0.13, h * 0.13, w * 0.74, h * 0.72); n.stroke(); n.setLineDash([]);
            const words = (it.label || S.heartText).split(' ').filter(Boolean);
            const half = Math.ceil(words.length / 2);
            const lines = words.length > 1 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : words;
            n.save(); n.translate(w * 0.5, h * 0.42); n.rotate(-0.08); n.fillStyle = WHITE; n.textAlign = 'center'; n.textBaseline = 'middle';
            lines.forEach((ln, i) => lbl(ln, 0, (i - (lines.length - 1) / 2) * h * 0.16, w * 0.6, 700, h * 0.17, '"Caveat"'));
            n.restore();
            break;
          }
          case 'plaid': {
            const R = () => n.rect(w * 0.06, h * 0.06, w * 0.88, h * 0.88);
            die([[R, c]]);
            n.save(); n.beginPath(); R(); n.clip();
            n.fillStyle = 'rgba(40,20,30,.28)'; for (let x = w * 0.1; x < w; x += w * 0.3) { n.fillRect(x, 0, w * 0.12, h); n.fillRect(0, x, w, w * 0.12); }
            n.fillStyle = 'rgba(255,240,210,.55)'; for (let x = w * 0.25; x < w; x += w * 0.3) { n.fillRect(x, 0, m * 0.015, h); n.fillRect(0, x, w, m * 0.015); }
            n.fillStyle = 'rgba(232,180,80,.45)'; for (let x = w * 0.04; x < w; x += w * 0.3) { n.fillRect(x, 0, m * 0.01, h); n.fillRect(0, x, w, m * 0.01); }
            n.restore();
            n.setLineDash([m * 0.035, m * 0.025]); n.strokeStyle = 'rgba(255,240,210,.9)'; n.lineWidth = Math.max(1, m * 0.015); n.strokeRect(w * 0.12, h * 0.12, w * 0.76, h * 0.76); n.setLineDash([]);
            inkS(R);
            break;
          }
          case 'button': {
            const cx = w / 2, cy = h / 2;
            die([[() => circ(cx, cy, m * 0.46), c]], { ink: INK });
            n.strokeStyle = 'rgba(74,53,48,.25)'; n.lineWidth = m * 0.03; n.beginPath(); n.arc(cx, cy, m * 0.36, 0, PI2); n.stroke();
            const hs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [cx + a * m * 0.1, cy + b * m * 0.1]);
            hs.forEach(([x, y]) => blob(() => circ(x, y, m * 0.045), 'rgba(74,53,48,.6)'));
            n.strokeStyle = '#FFFDF8'; n.lineWidth = m * 0.035; n.lineCap = 'round'; n.beginPath(); n.moveTo(hs[0][0], hs[0][1]); n.lineTo(hs[2][0], hs[2][1]); n.moveTo(hs[1][0], hs[1][1]); n.lineTo(hs[3][0], hs[3][1]); n.stroke();
            break;
          }
          case 'moth': {
            const up = (d) => () => ell(w * (0.5 + d * 0.22), h * 0.38, w * 0.22, h * 0.25, d * -0.35);
            const lo = (d) => () => ell(w * (0.5 + d * 0.16), h * 0.68, w * 0.14, h * 0.16, d * 0.45);
            const body = () => ell(w * 0.5, h * 0.52, w * 0.045, h * 0.28);
            [-1, 1].forEach((d) => inkS(() => { n.moveTo(w * (0.5 + d * 0.02), h * 0.27); n.quadraticCurveTo(w * (0.5 + d * 0.06), h * 0.12, w * (0.5 + d * 0.15), h * 0.06); }, m * 0.015));
            die([[lo(-1), c], [lo(1), c], [up(-1), c], [up(1), c], [body, '#8A5A3C']]);
            [lo(-1), lo(1), up(-1), up(1)].forEach((p) => { n.save(); n.beginPath(); p(); n.fillStyle = c; n.fill(); n.clip(); n.strokeStyle = 'rgba(160,90,50,.45)'; n.lineWidth = m * 0.06; n.beginPath(); p(); n.stroke(); n.restore(); inkS(p); });
            [-1, 1].forEach((d) => {
              [[0.075, '#F4D06F'], [0.052, '#7A3B2E'], [0.028, '#1E1B1E']].forEach(([r, col]) => { n.fillStyle = col; n.beginPath(); n.arc(w * (0.5 + d * 0.24), h * 0.37, m * r, 0, PI2); n.fill(); });
              n.fillStyle = WHITE; n.beginPath(); n.arc(w * (0.5 + d * 0.24) + m * 0.01, h * 0.37 - m * 0.012, m * 0.01, 0, PI2); n.fill();
              n.fillStyle = 'rgba(240,140,150,.6)'; n.beginPath(); n.arc(w * (0.5 + d * 0.17), h * 0.7, m * 0.035, 0, PI2); n.fill();
            });
            blob(body, '#8A5A3C');
            n.strokeStyle = 'rgba(255,230,200,.5)'; n.lineWidth = Math.max(1, m * 0.01); for (let i = 0; i < 5; i++) { n.beginPath(); n.moveTo(w * 0.46, h * (0.42 + i * 0.07)); n.lineTo(w * 0.54, h * (0.42 + i * 0.07)); n.stroke(); }
            break;
          }
          case 'flowerstamp': {
            const perf = () => {
              const x0 = w * 0.05, y0 = h * 0.04, x1 = w * 0.95, y1 = h * 0.96, r = m * 0.035, nx = 7, ny = 9;
              n.moveTo(x0, y0);
              for (let i = 0; i < nx; i++) n.arc(x0 + (x1 - x0) * (i + 0.5) / nx, y0, r, Math.PI, 0, true);
              n.lineTo(x1, y0);
              for (let i = 0; i < ny; i++) n.arc(x1, y0 + (y1 - y0) * (i + 0.5) / ny, r, -Math.PI / 2, Math.PI / 2, true);
              n.lineTo(x1, y1);
              for (let i = 0; i < nx; i++) n.arc(x1 - (x1 - x0) * (i + 0.5) / nx, y1, r, 0, Math.PI, true);
              n.lineTo(x0, y1);
              for (let i = 0; i < ny; i++) n.arc(x0, y1 - (y1 - y0) * (i + 0.5) / ny, r, Math.PI / 2, -Math.PI / 2, true);
              n.closePath();
            };
            die([[perf, '#FFFDF8']]);
            n.fillStyle = c; n.fillRect(w * 0.15, h * 0.11, w * 0.7, h * 0.62); n.strokeStyle = INK; n.lineWidth = Math.max(1, m * 0.012); n.strokeRect(w * 0.15, h * 0.11, w * 0.7, h * 0.62);
            n.fillStyle = '#FFE68A'; n.beginPath(); n.arc(w * 0.72, h * 0.22, m * 0.07, 0, PI2); n.fill();
            inkS(() => { n.moveTo(w * 0.5, h * 0.7); n.lineTo(w * 0.5, h * 0.42); }, m * 0.025);
            blob(() => { n.moveTo(w * 0.5, h * 0.66); n.quadraticCurveTo(w * 0.3, h * 0.62, w * 0.32, h * 0.5); n.quadraticCurveTo(w * 0.44, h * 0.56, w * 0.5, h * 0.66); }, '#7FB069');
            blob(() => { n.moveTo(w * 0.36, h * 0.24); n.lineTo(w * 0.43, h * 0.3); n.lineTo(w * 0.5, h * 0.22); n.lineTo(w * 0.57, h * 0.3); n.lineTo(w * 0.64, h * 0.24); n.bezierCurveTo(w * 0.67, h * 0.38, w * 0.6, h * 0.44, w * 0.5, h * 0.44); n.bezierCurveTo(w * 0.4, h * 0.44, w * 0.33, h * 0.38, w * 0.36, h * 0.24); n.closePath(); }, '#F27BA0');
            n.fillStyle = INK; n.textBaseline = 'middle';
            n.textAlign = 'left'; n.font = `700 ${h * 0.09}px "Bodoni Moda"`; n.fillText('27', w * 0.15, h * 0.84);
            n.textAlign = 'right'; n.font = `700 ${h * 0.045}px "Courier Prime"`; n.fillText('VISION', w * 0.85, h * 0.85);
            break;
          }
          case 'cloud':
            die([[() => { circ(w * 0.3, h * 0.6, h * 0.26); circ(w * 0.52, h * 0.42, h * 0.33); circ(w * 0.74, h * 0.6, h * 0.24); n.moveTo(w * 0.3, h * 0.55); n.rect(w * 0.3, h * 0.55, w * 0.44, h * 0.31); }, c]]);
            face(w * 0.52, h * 0.6, h * 0.5); break;
          case 'kstar':
            die([[() => starPath(n, w / 2, h * 0.54, 5, m * 0.47, m * 0.25), c]], { sw: 0.11 });
            face(w / 2, h * 0.6, m * 0.4); break;
          case 'strawberry': {
            die([[() => { n.moveTo(w * 0.5, h * 0.97); n.bezierCurveTo(w * 0.02, h * 0.72, w * 0.04, h * 0.26, w * 0.5, h * 0.3); n.bezierCurveTo(w * 0.96, h * 0.26, w * 0.98, h * 0.72, w * 0.5, h * 0.97); n.closePath(); }, c]]);
            n.fillStyle = '#FFE7A3';
            [[0.35, 0.45], [0.5, 0.42], [0.65, 0.45], [0.27, 0.6], [0.42, 0.58], [0.58, 0.58], [0.73, 0.6], [0.37, 0.73], [0.52, 0.72], [0.65, 0.74], [0.45, 0.85], [0.56, 0.86]].forEach(([x, y]) => { n.beginPath(); n.ellipse(w * x, h * y, m * 0.018, m * 0.03, 0, 0, PI2); n.fill(); });
            n.fillStyle = '#5FA052'; starPath(n, w * 0.5, h * 0.27, 5, m * 0.22, m * 0.08); n.fill();
            n.fillRect(w * 0.48, h * 0.04, w * 0.04, h * 0.16); break;
          }
          case 'cat': {
            die([
              [() => { n.moveTo(w * 0.13, h * 0.5); n.lineTo(w * 0.18, h * 0.06); n.lineTo(w * 0.45, h * 0.3); n.closePath(); }, c],
              [() => { n.moveTo(w * 0.87, h * 0.5); n.lineTo(w * 0.82, h * 0.06); n.lineTo(w * 0.55, h * 0.3); n.closePath(); }, c],
              [() => ell(w * 0.5, h * 0.6, w * 0.42, h * 0.35), c],
            ]);
            n.fillStyle = '#F49AB0';
            [[0.2, 0.36, 0.22, 0.17, 0.37, 0.3], [0.8, 0.36, 0.78, 0.17, 0.63, 0.3]].forEach(([a, b, c2, d, e, f]) => { n.beginPath(); n.moveTo(w * a, h * b); n.lineTo(w * c2, h * d); n.lineTo(w * e, h * f); n.closePath(); n.fill(); });
            face(w * 0.5, h * 0.6, h * 0.42);
            n.strokeStyle = 'rgba(42,22,89,.55)'; n.lineWidth = Math.max(1.2, m * 0.012);
            [[-1, -0.04], [-1, 0.04], [1, -0.04], [1, 0.04]].forEach(([d, t]) => { n.beginPath(); n.moveTo(w * (0.5 + d * 0.2), h * 0.68); n.lineTo(w * (0.5 + d * 0.42), h * (0.66 + t * 2)); n.stroke(); });
            break;
          }
          case 'bunny':
            die([[() => ell(w * 0.35, h * 0.28, w * 0.11, h * 0.26, -0.12), c], [() => ell(w * 0.65, h * 0.28, w * 0.11, h * 0.26, 0.12), c], [() => ell(w * 0.5, h * 0.68, w * 0.4, h * 0.28), c]], { ink: true });
            n.fillStyle = '#F7A8C0'; [[0.35, -0.12], [0.65, 0.12]].forEach(([x, r]) => { n.beginPath(); n.ellipse(w * x, h * 0.3, w * 0.045, h * 0.17, r, 0, PI2); n.fill(); });
            face(w * 0.5, h * 0.68, h * 0.3); break;
          case 'rainbow': {
            const cx = w / 2, cy = h * 0.86, R = w * 0.42, bd = w * 0.045;
            const cols = ['#FF9AA2', '#FFC9A5', '#FDF28F', '#B5EAD7', '#A2C8FF'];
            die([[() => { n.arc(cx, cy, R, Math.PI, 0); n.arc(cx, cy, R - bd * 5, 0, Math.PI, true); n.closePath(); }, cols[0]]]);
            n.lineCap = 'butt';
            cols.forEach((col, i) => { n.strokeStyle = col; n.lineWidth = bd + 0.5; n.beginPath(); n.arc(cx, cy, R - bd * (i + 0.5), Math.PI, 0); n.stroke(); });
            die([[() => { circ(w * 0.13, h * 0.84, h * 0.12); circ(w * 0.24, h * 0.8, h * 0.15); }, '#F4F7FF'], [() => { circ(w * 0.76, h * 0.8, h * 0.15); circ(w * 0.87, h * 0.84, h * 0.12); }, '#F4F7FF']], { edge: '#D6DDF0', sw: 0.03 });
            break;
          }
          case 'boba': {
            n.fillStyle = '#F28BA8'; n.beginPath(); n.moveTo(w * 0.56, h * 0.02); n.lineTo(w * 0.68, h * 0.04); n.lineTo(w * 0.6, h * 0.34); n.lineTo(w * 0.48, h * 0.32); n.closePath(); n.fill();
            die([[() => { n.moveTo(w * 0.17, h * 0.28); n.lineTo(w * 0.83, h * 0.28); n.lineTo(w * 0.72, h * 0.97); n.lineTo(w * 0.28, h * 0.97); n.closePath(); }, c], [() => ell(w * 0.5, h * 0.28, w * 0.36, h * 0.07), 'rgba(255,255,255,.95)']]);
            n.fillStyle = '#4A2C2A';
            [[0.36, 0.9], [0.47, 0.92], [0.58, 0.9], [0.66, 0.85], [0.41, 0.84], [0.53, 0.85], [0.33, 0.8]].forEach(([x, y]) => { n.beginPath(); n.arc(w * x, h * y, m * 0.045, 0, PI2); n.fill(); });
            face(w * 0.5, h * 0.55, h * 0.26); break;
          }
          case 'ghost':
            die([[() => {
              n.moveTo(w * 0.16, h * 0.92); n.lineTo(w * 0.16, h * 0.45); n.arc(w * 0.5, h * 0.45, w * 0.34, Math.PI, 0); n.lineTo(w * 0.84, h * 0.92);
              n.quadraticCurveTo(w * 0.755, h * 0.8, w * 0.67, h * 0.92); n.quadraticCurveTo(w * 0.585, h * 0.8, w * 0.5, h * 0.92);
              n.quadraticCurveTo(w * 0.415, h * 0.8, w * 0.33, h * 0.92); n.quadraticCurveTo(w * 0.245, h * 0.8, w * 0.16, h * 0.92); n.closePath();
            }, c]], { ink: true });
            face(w * 0.5, h * 0.48, h * 0.32); break;
          case 'frog':
            die([[() => circ(w * 0.28, h * 0.34, h * 0.17), c], [() => circ(w * 0.72, h * 0.34, h * 0.17), c], [() => ell(w * 0.5, h * 0.64, w * 0.44, h * 0.3), c]]);
            [0.28, 0.72].forEach((x) => { n.fillStyle = WHITE; n.beginPath(); n.arc(w * x, h * 0.32, h * 0.11, 0, PI2); n.fill(); n.fillStyle = NAVY; n.beginPath(); n.arc(w * x + h * 0.02, h * 0.33, h * 0.055, 0, PI2); n.fill(); });
            n.strokeStyle = NAVY; n.lineWidth = m * 0.035; n.lineCap = 'round'; n.beginPath(); n.arc(w * 0.5, h * 0.52, w * 0.16, 0.2 * Math.PI, 0.8 * Math.PI); n.stroke();
            n.fillStyle = 'rgba(255,110,150,.45)'; [0.22, 0.78].forEach((x) => { n.beginPath(); n.ellipse(w * x, h * 0.66, w * 0.07, h * 0.05, 0, 0, PI2); n.fill(); });
            break;
          case 'bubble': {
            die([[() => rr(w * 0.04, h * 0.06, w * 0.92, h * 0.64, h * 0.22), c], [() => { n.moveTo(w * 0.24, h * 0.66); n.lineTo(w * 0.18, h * 0.96); n.lineTo(w * 0.42, h * 0.66); n.closePath(); }, c]], { edge: NAVY, sw: 0.04 });
            n.fillStyle = NAVY; n.textAlign = 'center'; n.textBaseline = 'middle';
            lbl(it.label || S.bubbleText, w / 2, h * 0.39, w * 0.78, 700, h * 0.32, '"Caveat"'); break;
          }
          case 'balloon':
            n.strokeStyle = NAVY; n.lineWidth = Math.max(1.5, m * 0.015);
            n.beginPath(); n.moveTo(w * 0.5, h * 0.64); n.bezierCurveTo(w * 0.35, h * 0.75, w * 0.65, h * 0.85, w * 0.48, h * 0.99); n.stroke();
            die([[() => heartAt(w * 0.08, h * 0.02, w * 0.84, h * 0.62), c]]);
            n.fillStyle = c; n.beginPath(); n.moveTo(w * 0.5, h * 0.6); n.lineTo(w * 0.44, h * 0.67); n.lineTo(w * 0.56, h * 0.67); n.closePath(); n.fill();
            n.fillStyle = 'rgba(255,255,255,.5)'; n.beginPath(); n.ellipse(w * 0.3, h * 0.18, w * 0.08, h * 0.04, -0.6, 0, PI2); n.fill();
            break;
          case 'locket': {
            n.strokeStyle = c; n.lineWidth = m * 0.035; n.setLineDash([m * 0.02, m * 0.035]);
            n.beginPath(); n.moveTo(w * 0.1, 0); n.lineTo(w * 0.5, h * 0.28); n.lineTo(w * 0.9, 0); n.stroke(); n.setLineDash([]);
            const g = n.createLinearGradient(0, h * 0.3, w, h); g.addColorStop(0, '#F4DDA0'); g.addColorStop(0.5, '#C99A45'); g.addColorStop(1, '#E8C77A');
            die([[() => heartAt(w * 0.1, h * 0.3, w * 0.8, h * 0.66), g]]);
            n.strokeStyle = 'rgba(110,70,20,.45)'; n.lineWidth = m * 0.02; n.beginPath(); heartAt(w * 0.3, h * 0.46, w * 0.4, h * 0.33); n.stroke();
            n.strokeStyle = c; n.lineWidth = m * 0.03; n.beginPath(); n.arc(w * 0.5, h * 0.29, m * 0.05, 0, PI2); n.stroke();
            break;
          }
          case 'perfume': {
            const g = n.createLinearGradient(w * 0.14, 0, w * 0.86, 0); g.addColorStop(0, c); g.addColorStop(0.45, '#FFE4EE'); g.addColorStop(1, c);
            die([[() => rr(w * 0.32, h * 0.08, w * 0.36, h * 0.2, w * 0.06), '#D9B36C'], [() => n.rect(w * 0.4, h * 0.27, w * 0.2, h * 0.13), '#C99A45'], [() => rr(w * 0.14, h * 0.38, w * 0.72, h * 0.57, w * 0.12), g]]);
            n.fillStyle = 'rgba(255,255,255,.85)'; n.beginPath(); rr(w * 0.3, h * 0.58, w * 0.4, h * 0.18, w * 0.03); n.fill();
            n.fillStyle = NAVY; n.textAlign = 'center'; n.textBaseline = 'middle'; n.font = `600 ${h * 0.08}px "Bodoni Moda"`; n.fillText('N°27', w / 2, h * 0.675);
            n.fillStyle = 'rgba(255,255,255,.5)'; n.fillRect(w * 0.22, h * 0.44, w * 0.05, h * 0.38); break;
          }
          case 'flipphone': {
            n.fillStyle = '#9AA3B5'; n.beginPath(); rr(w * 0.68, 0, w * 0.1, h * 0.14, w * 0.04); n.fill();
            const g = n.createLinearGradient(w * 0.12, 0, w * 0.88, 0); g.addColorStop(0, c); g.addColorStop(0.5, '#FFE1EF'); g.addColorStop(1, c);
            die([[() => rr(w * 0.12, h * 0.08, w * 0.76, h * 0.89, w * 0.2), g]]);
            n.fillStyle = 'rgba(42,22,89,.18)'; n.fillRect(w * 0.12, h * 0.515, w * 0.76, h * 0.012);
            n.fillStyle = '#1B2A6B'; n.beginPath(); rr(w * 0.25, h * 0.15, w * 0.5, h * 0.27, w * 0.05); n.fill();
            n.fillStyle = '#FF8BD1'; n.beginPath(); heartAt(w * 0.42, h * 0.22, w * 0.16, h * 0.08); n.fill();
            n.fillStyle = WHITE; n.textAlign = 'center'; n.textBaseline = 'middle'; n.font = `700 ${h * 0.04}px "Courier Prime"`; n.fillText('2027 ♡', w / 2, h * 0.36);
            n.fillStyle = 'rgba(255,255,255,.75)';
            for (let r = 0; r < 4; r++) for (let q = 0; q < 3; q++) { n.beginPath(); rr(w * (0.25 + q * 0.18), h * (0.58 + r * 0.085), w * 0.14, h * 0.05, h * 0.02); n.fill(); }
            break;
          }
          case 'chromeheart': {
            const g = n.createLinearGradient(0, 0, w, h);
            ['#FFFFFF', '#AEB6C8', '#F4F6FA', '#7D879C', '#E6EAF2', '#9AA3B5'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
            die([[() => heartAt(w * 0.06, h * 0.06, w * 0.88, h * 0.88), g]], { edge: '#5E6678', sw: 0.03 });
            n.fillStyle = 'rgba(255,255,255,.8)'; n.beginPath(); n.ellipse(w * 0.3, h * 0.28, w * 0.1, h * 0.05, -0.7, 0, PI2); n.fill();
            n.fillStyle = WHITE; starPath(n, w * 0.72, h * 0.3, 4, m * 0.08, m * 0.02); n.fill(); break;
          }
          case 'smiley':
            die([[() => circ(w / 2, h / 2, m * 0.46), c]]);
            n.fillStyle = '#1B1714'; [-1, 1].forEach((d) => { n.beginPath(); n.ellipse(w / 2 + d * m * 0.15, h * 0.4, m * 0.05, m * 0.1, 0, 0, PI2); n.fill(); });
            n.strokeStyle = '#1B1714'; n.lineWidth = m * 0.05; n.lineCap = 'round'; n.beginPath(); n.arc(w / 2, h * 0.48, m * 0.26, 0.15 * Math.PI, 0.85 * Math.PI); n.stroke(); break;
          case 'cursor':
            die([[() => { const P = [[0.12, 0.04], [0.12, 0.82], [0.34, 0.64], [0.5, 0.96], [0.64, 0.9], [0.48, 0.58], [0.8, 0.58]]; P.forEach(([x, y], i) => (i ? n.lineTo(w * x, h * y) : n.moveTo(w * x, h * y))); n.closePath(); }, c]], { ink: true }); break;
          case 'loading': {
            n.fillStyle = NAVY; n.textAlign = 'left'; n.textBaseline = 'middle';
            lbl((it.label || S.loadingText) + '…', w * 0.04, h * 0.22, w * 0.7, 700, h * 0.2, '"Courier Prime"');
            n.textAlign = 'right'; n.font = `700 ${h * 0.2}px "Courier Prime"`; n.fillText('99%', w * 0.96, h * 0.22);
            die([[() => rr(w * 0.03, h * 0.44, w * 0.94, h * 0.42, h * 0.21), WHITE]], { edge: NAVY, sw: 0.05 });
            const g = n.createLinearGradient(w * 0.06, 0, w * 0.9, 0); g.addColorStop(0, c); g.addColorStop(1, '#8EC0FF');
            n.fillStyle = g; n.beginPath(); rr(w * 0.06, h * 0.52, w * 0.82, h * 0.26, h * 0.13); n.fill(); break;
          }
          case 'daisy': {
            setShadow(n, k, 8, 3, 0.2);
            n.save(); n.translate(w / 2, h / 2);
            for (let i = 0; i < 12; i++) { n.rotate(PI2 / 12); n.beginPath(); n.ellipse(0, -m * 0.27, m * 0.09, m * 0.21, 0, 0, PI2); n.fillStyle = c; n.fill(); }
            noShadow(n); n.strokeStyle = 'rgba(42,22,89,.18)'; n.lineWidth = m * 0.012;
            for (let i = 0; i < 12; i++) { n.rotate(PI2 / 12); n.beginPath(); n.ellipse(0, -m * 0.27, m * 0.09, m * 0.21, 0, 0, PI2); n.stroke(); }
            n.fillStyle = '#FFC93C'; n.beginPath(); n.arc(0, 0, m * 0.15, 0, PI2); n.fill();
            n.fillStyle = 'rgba(200,120,20,.45)'; for (let i = 0; i < 7; i++) { const a = i * 0.9; n.beginPath(); n.arc(Math.cos(a) * m * 0.07, Math.sin(a) * m * 0.07, m * 0.018, 0, PI2); n.fill(); }
            n.restore(); break;
          }
          case 'tulip':
            n.strokeStyle = '#5F8F4E'; n.lineWidth = m * 0.07; n.beginPath(); n.moveTo(w * 0.5, h * 0.45); n.lineTo(w * 0.5, h * 0.98); n.stroke();
            n.fillStyle = '#6FA35C'; n.beginPath(); n.moveTo(w * 0.5, h * 0.92); n.quadraticCurveTo(w * 0.02, h * 0.78, w * 0.12, h * 0.52); n.quadraticCurveTo(w * 0.36, h * 0.72, w * 0.5, h * 0.92); n.fill();
            die([[() => { n.moveTo(w * 0.14, h * 0.08); n.lineTo(w * 0.32, h * 0.2); n.lineTo(w * 0.5, h * 0.04); n.lineTo(w * 0.68, h * 0.2); n.lineTo(w * 0.86, h * 0.08); n.bezierCurveTo(w * 0.92, h * 0.38, w * 0.75, h * 0.5, w * 0.5, h * 0.5); n.bezierCurveTo(w * 0.25, h * 0.5, w * 0.08, h * 0.38, w * 0.14, h * 0.08); n.closePath(); }, c]]);
            n.strokeStyle = 'rgba(0,0,0,.12)'; n.lineWidth = m * 0.03; n.beginPath(); n.moveTo(w * 0.5, h * 0.14); n.lineTo(w * 0.5, h * 0.44); n.stroke(); break;
          case 'bee':
            n.fillStyle = 'rgba(255,255,255,.9)'; n.strokeStyle = 'rgba(42,22,89,.35)'; n.lineWidth = m * 0.015;
            [[0.44, 0.24, -0.4], [0.62, 0.22, 0.4]].forEach(([x, y, r]) => { n.beginPath(); n.ellipse(w * x, h * y, w * 0.12, h * 0.19, r, 0, PI2); n.fill(); n.stroke(); });
            die([[() => ell(w * 0.5, h * 0.62, w * 0.36, h * 0.3), c], [() => { n.moveTo(w * 0.84, h * 0.56); n.lineTo(w * 0.97, h * 0.62); n.lineTo(w * 0.84, h * 0.68); n.closePath(); }, NAVY]]);
            n.save(); n.beginPath(); ell(w * 0.5, h * 0.62, w * 0.36, h * 0.3); n.clip(); n.fillStyle = NAVY; n.fillRect(w * 0.5, 0, w * 0.07, h); n.fillRect(w * 0.66, 0, w * 0.07, h); n.restore();
            face(w * 0.3, h * 0.6, h * 0.3); break;
          case 'teacup': {
            n.strokeStyle = 'rgba(42,22,89,.35)'; n.lineWidth = m * 0.025; n.lineCap = 'round';
            [0.33, 0.5].forEach((x) => { n.beginPath(); n.moveTo(w * x, h * 0.28); n.bezierCurveTo(w * (x - 0.05), h * 0.2, w * (x + 0.05), h * 0.14, w * x, h * 0.04); n.stroke(); });
            n.strokeStyle = WHITE; n.lineWidth = m * 0.14; n.beginPath(); n.ellipse(w * 0.8, h * 0.54, w * 0.08, h * 0.12, 0, 0, PI2); n.stroke();
            n.strokeStyle = c; n.lineWidth = m * 0.07; n.beginPath(); n.ellipse(w * 0.8, h * 0.54, w * 0.08, h * 0.12, 0, 0, PI2); n.stroke();
            die([[() => ell(w * 0.45, h * 0.88, w * 0.4, h * 0.08), WHITE], [() => { n.moveTo(w * 0.12, h * 0.36); n.lineTo(w * 0.78, h * 0.36); n.bezierCurveTo(w * 0.78, h * 0.7, w * 0.65, h * 0.86, w * 0.45, h * 0.86); n.bezierCurveTo(w * 0.25, h * 0.86, w * 0.12, h * 0.7, w * 0.12, h * 0.36); n.closePath(); }, c]]);
            n.fillStyle = '#B07A55'; n.beginPath(); n.ellipse(w * 0.45, h * 0.37, w * 0.31, h * 0.045, 0, 0, PI2); n.fill();
            n.fillStyle = WHITE; [[0.3, 0.55], [0.45, 0.62], [0.6, 0.55]].forEach(([x, y]) => { n.beginPath(); heartAt(w * x - m * 0.05, h * y - m * 0.04, m * 0.1, m * 0.09); n.fill(); });
            break;
          }
          case 'clover': {
            const cx = w / 2, cy = h * 0.42, sz = m * 0.42;
            n.strokeStyle = '#4E7F3E'; n.lineWidth = m * 0.04; n.lineCap = 'round'; n.beginPath(); n.moveTo(cx, cy); n.quadraticCurveTo(cx + w * 0.05, h * 0.8, cx + w * 0.2, h * 0.97); n.stroke();
            die([0, 1, 2, 3].map((i) => [() => { n.save(); n.translate(cx, cy); n.rotate(i * Math.PI / 2); n.translate(-sz / 2, -sz); maskPath(n, 'heart', sz, sz); n.restore(); }, c]));
            n.strokeStyle = 'rgba(255,255,255,.35)'; n.lineWidth = m * 0.015;
            [0, 1, 2, 3].forEach((i) => { n.beginPath(); n.moveTo(cx, cy); n.lineTo(cx + Math.cos(i * Math.PI / 2 - Math.PI / 2) * sz * 0.6, cy + Math.sin(i * Math.PI / 2 - Math.PI / 2) * sz * 0.6); n.stroke(); });
            break;
          }
          case 'disco': {
            n.strokeStyle = '#8A8FA0'; n.lineWidth = m * 0.02; n.beginPath(); n.moveTo(w / 2, 0); n.lineTo(w / 2, h * 0.14); n.stroke();
            const cx = w / 2, cy = h * 0.57, R = m * 0.42;
            const g = n.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#7D879C');
            die([[() => circ(cx, cy, R), g]]);
            n.save(); n.beginPath(); n.arc(cx, cy, R, 0, PI2); n.clip();
            const st = R * 0.2;
            for (let y = cy - R; y < cy + R; y += st) for (let x = cx - R; x < cx + R; x += st) {
              const v = (((x / st) | 0) * 7 + ((y / st) | 0) * 3) % 5;
              n.fillStyle = `rgba(255,255,255,${0.05 + v * 0.1})`; n.fillRect(x + 1, y + 1, st - 2, st - 2);
              if (v === 4) { n.fillStyle = 'rgba(255,170,220,.35)'; n.fillRect(x + 1, y + 1, st - 2, st - 2); }
            }
            n.restore();
            n.fillStyle = WHITE; starPath(n, cx - R * 0.45, cy - R * 0.45, 4, R * 0.28, R * 0.06); n.fill(); break;
          }
          case 'record': {
            const cx = w / 2, cy = h / 2, R = m * 0.47;
            die([[() => circ(cx, cy, R), '#18151B']]);
            n.strokeStyle = 'rgba(255,255,255,.08)'; n.lineWidth = 1;
            for (let r = R * 0.3; r < R * 0.95; r += R * 0.05) { n.beginPath(); n.arc(cx, cy, r, 0, PI2); n.stroke(); }
            n.strokeStyle = 'rgba(255,255,255,.2)'; n.lineWidth = R * 0.12; n.beginPath(); n.arc(cx, cy, R * 0.7, -2.4, -1.7); n.stroke();
            n.fillStyle = c; n.beginPath(); n.arc(cx, cy, R * 0.34, 0, PI2); n.fill();
            n.fillStyle = NAVY; n.font = `700 ${R * 0.12}px "Familjen Grotesk"`; n.textAlign = 'center'; n.textBaseline = 'middle'; n.fillText('2027', cx, cy - R * 0.15);
            n.fillStyle = '#18151B'; n.beginPath(); n.arc(cx, cy, R * 0.045, 0, PI2); n.fill(); break;
          }
          case 'books': {
            const B = [[0.06, 0.68, 0.86, 0.22, '#2F4A3A'], [0.13, 0.46, 0.74, 0.22, c], [0.08, 0.24, 0.8, 0.22, '#C9A45C']];
            die(B.map(([x, y, bw, bh, col]) => [() => n.rect(w * x, h * y, w * bw, h * bh), col]));
            B.forEach(([x, y, bw, bh]) => {
              n.fillStyle = '#F4ECDC'; n.fillRect(w * (x + bw) - w * 0.06, h * y + h * 0.03, w * 0.05, h * bh - h * 0.06);
              n.fillStyle = 'rgba(255,230,160,.65)'; n.fillRect(w * x + w * 0.08, h * y, w * 0.02, h * bh); n.fillRect(w * x + w * 0.13, h * y, w * 0.02, h * bh);
              n.fillStyle = 'rgba(0,0,0,.12)'; n.fillRect(w * x, h * (y + bh) - h * 0.025, w * bw, h * 0.025);
            });
            break;
          }
          case 'feather':
            die([[() => { n.moveTo(w * 0.47, h * 0.82); n.bezierCurveTo(w * 0.02, h * 0.6, w * 0.18, h * 0.14, w * 0.64, h * 0.02); n.bezierCurveTo(w * 0.94, h * 0.26, w * 0.84, h * 0.64, w * 0.47, h * 0.82); n.closePath(); }, c]]);
            n.strokeStyle = 'rgba(138,106,74,.35)'; n.lineWidth = Math.max(1, m * 0.012);
            for (let i = 1; i < 12; i++) { const t = i / 12, x = w * (0.62 - t * 0.17), y = h * (0.05 + t * 0.75); n.beginPath(); n.moveTo(x, y); n.lineTo(x - w * 0.26 * (1 - Math.abs(t - 0.45)), y - h * 0.06); n.moveTo(x, y); n.lineTo(x + w * 0.24 * (1 - Math.abs(t - 0.45)), y - h * 0.07); n.stroke(); }
            n.strokeStyle = '#8A6A4A'; n.lineWidth = m * 0.035; n.lineCap = 'round'; n.beginPath(); n.moveTo(w * 0.63, h * 0.04); n.quadraticCurveTo(w * 0.5, h * 0.5, w * 0.42, h * 0.92); n.stroke();
            n.fillStyle = '#2B2622'; n.beginPath(); n.moveTo(w * 0.39, h * 0.9); n.lineTo(w * 0.46, h * 0.91); n.lineTo(w * 0.4, h * 0.99); n.closePath(); n.fill(); break;
          case 'candle': {
            const gl = n.createRadialGradient(w / 2, h * 0.26, 0, w / 2, h * 0.26, m * 0.45); gl.addColorStop(0, 'rgba(255,214,120,.55)'); gl.addColorStop(1, 'rgba(255,214,120,0)');
            n.fillStyle = gl; n.fillRect(0, 0, w, h * 0.6);
            die([[() => ell(w / 2, h * 0.92, w * 0.44, h * 0.065), '#C9A45C'], [() => n.rect(w * 0.3, h * 0.38, w * 0.4, h * 0.54), c]]);
            n.fillStyle = 'rgba(255,255,255,.7)'; n.beginPath(); n.moveTo(w * 0.3, h * 0.38); n.lineTo(w * 0.7, h * 0.38); n.lineTo(w * 0.7, h * 0.44); n.quadraticCurveTo(w * 0.62, h * 0.5, w * 0.58, h * 0.44); n.quadraticCurveTo(w * 0.46, h * 0.56, w * 0.42, h * 0.44); n.quadraticCurveTo(w * 0.34, h * 0.48, w * 0.3, h * 0.44); n.closePath(); n.fill();
            n.strokeStyle = '#2B2622'; n.lineWidth = m * 0.025; n.beginPath(); n.moveTo(w / 2, h * 0.38); n.lineTo(w / 2, h * 0.32); n.stroke();
            const fg = n.createLinearGradient(0, h * 0.12, 0, h * 0.34); fg.addColorStop(0, '#FFE27A'); fg.addColorStop(1, '#FF8A3D');
            n.fillStyle = fg; n.beginPath(); n.moveTo(w / 2, h * 0.12); n.bezierCurveTo(w * 0.68, h * 0.25, w * 0.62, h * 0.34, w / 2, h * 0.34); n.bezierCurveTo(w * 0.38, h * 0.34, w * 0.32, h * 0.25, w / 2, h * 0.12); n.fill(); break;
          }
          case 'key': {
            const draw = (col, extra) => {
              n.strokeStyle = col; n.lineCap = 'round';
              n.lineWidth = h * 0.13 + extra; n.beginPath(); n.arc(w * 0.2, h * 0.5, h * 0.27, 0, PI2); n.stroke();
              n.beginPath(); n.moveTo(w * 0.33, h * 0.5); n.lineTo(w * 0.93, h * 0.5); n.stroke();
              n.lineWidth = w * 0.045 + extra; n.lineCap = 'butt';
              [0.8, 0.9].forEach((x) => { n.beginPath(); n.moveTo(w * x, h * 0.5); n.lineTo(w * x, h * 0.78); n.stroke(); });
            };
            setShadow(n, k, 8, 3, 0.22); draw(WHITE, m * 0.1); noShadow(n); draw(c, 0);
            n.strokeStyle = 'rgba(255,255,255,.35)'; n.lineWidth = h * 0.03; n.beginPath(); n.moveTo(w * 0.36, h * 0.47); n.lineTo(w * 0.88, h * 0.47); n.stroke(); break;
          }
          case 'coffee': {
            n.strokeStyle = 'rgba(42,22,89,.35)'; n.lineWidth = m * 0.025; n.lineCap = 'round';
            [0.32, 0.48].forEach((x) => { n.beginPath(); n.moveTo(w * x, h * 0.26); n.bezierCurveTo(w * (x - 0.05), h * 0.18, w * (x + 0.05), h * 0.12, w * x, h * 0.03); n.stroke(); });
            n.strokeStyle = WHITE; n.lineWidth = m * 0.16; n.beginPath(); n.ellipse(w * 0.76, h * 0.58, w * 0.1, h * 0.16, 0, 0, PI2); n.stroke();
            n.strokeStyle = c; n.lineWidth = m * 0.08; n.beginPath(); n.ellipse(w * 0.76, h * 0.58, w * 0.1, h * 0.16, 0, 0, PI2); n.stroke();
            die([[() => rr(w * 0.1, h * 0.3, w * 0.6, h * 0.64, w * 0.08), c]]);
            n.fillStyle = '#9C6B47'; n.beginPath(); n.ellipse(w * 0.4, h * 0.33, w * 0.27, h * 0.055, 0, 0, PI2); n.fill();
            n.fillStyle = '#F4E3CC'; n.beginPath(); heartAt(w * 0.35, h * 0.305, w * 0.1, h * 0.05); n.fill();
            n.fillStyle = '#F27BA0'; n.beginPath(); heartAt(w * 0.32, h * 0.56, w * 0.16, h * 0.16); n.fill(); break;
          }
          case 'lemon': {
            const cx = w / 2, cy = h / 2;
            die([[() => circ(cx, cy, m * 0.46), c]]);
            n.fillStyle = '#FBF3C8'; n.beginPath(); n.arc(cx, cy, m * 0.39, 0, PI2); n.fill();
            n.fillStyle = '#FFE873';
            for (let i = 0; i < 9; i++) { const a0 = (i / 9) * PI2, a1 = ((i + 1) / 9) * PI2; n.beginPath(); n.moveTo(cx + Math.cos(a0 + 0.1) * m * 0.05, cy + Math.sin(a0 + 0.1) * m * 0.05); n.arc(cx, cy, m * 0.35, a0 + 0.08, a1 - 0.08); n.closePath(); n.fill(); }
            break;
          }
          case 'dumbbell':
            die([[() => rr(w * 0.18, h * 0.42, w * 0.64, h * 0.16, h * 0.06), '#BFC6D6'], [() => rr(w * 0.04, h * 0.1, w * 0.12, h * 0.8, w * 0.03), c], [() => rr(w * 0.84, h * 0.1, w * 0.12, h * 0.8, w * 0.03), c], [() => rr(w * 0.15, h * 0.22, w * 0.06, h * 0.56, w * 0.02), c], [() => rr(w * 0.79, h * 0.22, w * 0.06, h * 0.56, w * 0.02), c]]);
            n.fillStyle = 'rgba(255,255,255,.3)'; n.fillRect(w * 0.06, h * 0.14, w * 0.025, h * 0.72); n.fillRect(w * 0.86, h * 0.14, w * 0.025, h * 0.72); break;
          case 'suitcase':
            n.strokeStyle = '#6B4A35'; n.lineWidth = m * 0.05; n.beginPath(); rr(w * 0.37, h * 0.04, w * 0.26, h * 0.2, w * 0.05); n.stroke();
            die([[() => rr(w * 0.06, h * 0.2, w * 0.88, h * 0.74, w * 0.07), c]]);
            n.fillStyle = 'rgba(0,0,0,.18)'; n.fillRect(w * 0.26, h * 0.2, w * 0.06, h * 0.74); n.fillRect(w * 0.68, h * 0.2, w * 0.06, h * 0.74);
            n.fillStyle = SAFF; n.beginPath(); n.arc(w * 0.47, h * 0.44, m * 0.09, 0, PI2); n.fill();
            n.fillStyle = VERM; starPath(n, w * 0.47, h * 0.44, 5, m * 0.06, m * 0.025); n.fill();
            n.save(); n.translate(w * 0.5, h * 0.72); n.rotate(-0.15); n.fillStyle = '#A3E9C8'; n.fillRect(-w * 0.1, -h * 0.06, w * 0.2, h * 0.12); n.restore();
            n.fillStyle = '#F2A7B8'; n.beginPath(); heartAt(w * 0.78, h * 0.52, m * 0.12, m * 0.11); n.fill(); break;
          case 'palm': {
            n.fillStyle = '#F1D9A8'; n.beginPath(); n.ellipse(w / 2, h * 0.92, w * 0.42, h * 0.07, 0, 0, PI2); n.fill();
            n.strokeStyle = '#A0703E'; n.lineWidth = m * 0.08; n.lineCap = 'round'; n.beginPath(); n.moveTo(w * 0.5, h * 0.9); n.quadraticCurveTo(w * 0.36, h * 0.55, w * 0.52, h * 0.26); n.stroke();
            n.strokeStyle = 'rgba(80,50,20,.35)'; n.lineWidth = m * 0.012;
            for (let t = 0.15; t < 0.95; t += 0.12) { const x = (1 - t) ** 2 * 0.5 + 2 * (1 - t) * t * 0.36 + t * t * 0.52, y = (1 - t) ** 2 * 0.9 + 2 * (1 - t) * t * 0.55 + t * t * 0.26; n.beginPath(); n.moveTo(w * x - m * 0.035, h * y); n.lineTo(w * x + m * 0.035, h * y - m * 0.01); n.stroke(); }
            n.fillStyle = c;
            [-2.9, -2.25, -1.55, -0.85, -0.2].forEach((a, i) => { const L = m * (0.42 + (i % 2) * 0.04); n.save(); n.translate(w * 0.52, h * 0.26); n.rotate(a); n.beginPath(); n.moveTo(0, 0); n.quadraticCurveTo(L * 0.5, -L * 0.3, L, L * 0.14); n.quadraticCurveTo(L * 0.5, -L * 0.02, 0, 0); n.fill(); n.restore(); });
            n.fillStyle = '#6B4A35'; [[0.49, 0.29], [0.55, 0.3]].forEach(([x, y]) => { n.beginPath(); n.arc(w * x, h * y, m * 0.035, 0, PI2); n.fill(); });
            break;
          }
          case 'camera':
            die([[() => rr(w * 0.36, h * 0.06, w * 0.28, h * 0.22, w * 0.03), c], [() => rr(w * 0.05, h * 0.2, w * 0.9, h * 0.72, w * 0.07), '#F4ECDC']]);
            n.fillStyle = c; n.fillRect(w * 0.05, h * 0.42, w * 0.9, h * 0.4);
            n.fillStyle = '#D9DEEA'; n.fillRect(w * 0.12, h * 0.27, w * 0.14, h * 0.09);
            n.fillStyle = VERM; n.beginPath(); n.arc(w * 0.82, h * 0.15, m * 0.05, 0, PI2); n.fill();
            n.fillStyle = '#F4ECDC'; n.beginPath(); n.arc(w * 0.5, h * 0.58, h * 0.29, 0, PI2); n.fill();
            n.fillStyle = '#1B1714'; n.beginPath(); n.arc(w * 0.5, h * 0.58, h * 0.24, 0, PI2); n.fill();
            { const g = n.createRadialGradient(w * 0.46, h * 0.53, 0, w * 0.5, h * 0.58, h * 0.17); g.addColorStop(0, '#9DB7E8'); g.addColorStop(1, '#2A3A66'); n.fillStyle = g; n.beginPath(); n.arc(w * 0.5, h * 0.58, h * 0.16, 0, PI2); n.fill(); }
            n.fillStyle = 'rgba(255,255,255,.6)'; n.beginPath(); n.arc(w * 0.46, h * 0.53, h * 0.04, 0, PI2); n.fill(); break;
          case 'nazar': {
            const cx = w / 2, cy = h / 2;
            die([[() => circ(cx, cy, m * 0.46), c]]);
            [[0.32, WHITE], [0.22, '#7EC8F0'], [0.11, '#14161F']].forEach(([r, col]) => { n.fillStyle = col; n.beginPath(); n.arc(cx, cy, m * r, 0, PI2); n.fill(); });
            n.fillStyle = 'rgba(255,255,255,.75)'; n.beginPath(); n.arc(cx - m * 0.05, cy - m * 0.05, m * 0.035, 0, PI2); n.fill(); break;
          }
        }
      }
    }
  }
  function drawNote(n, it, k) {
    const { w, h } = it, pad = Math.min(w, h) * 0.1, tc = it.textColor || NAVY;
    if (it.kind === 'receipt') {
      const z = Math.max(6, w * 0.035);
      const edge = () => {
        n.beginPath(); n.moveTo(0, z);
        for (let x = 0; x < w; x += z * 2) { n.lineTo(x + z, 0); n.lineTo(Math.min(w, x + z * 2), z); }
        n.lineTo(w, h - z);
        for (let x = w; x > 0; x -= z * 2) { n.lineTo(x - z, h); n.lineTo(Math.max(0, x - z * 2), h - z); }
        n.closePath();
      };
      setShadow(n, k, 12, 5, 0.22); edge(); n.fillStyle = it.color || WHITE; n.fill(); noShadow(n);
      const fs = it.size || w * 0.075, lh = fs * 1.35;
      n.font = `700 ${fs}px "Courier Prime"`; n.fillStyle = tc; n.textBaseline = 'alphabetic';
      const lines = wrapLines(n, it.text, w - pad * 2);
      let y = z + pad + fs;
      n.textAlign = 'center'; n.fillText('* * * 2027 * * *', w / 2, y); y += lh * 0.7;
      n.fillRect(pad, y, w - pad * 2, Math.max(1, fs * 0.06)); y += lh;
      n.textAlign = 'left'; lines.forEach((l) => { if (y < h - z - lh * 1.4) n.fillText(l, pad, y); y += lh; });
      const by = h - z - pad - fs * 1.2;
      for (let x = pad; x < w - pad; x += fs * 0.32) { n.fillRect(x, by, fs * (((x * 7) | 0) % 3 === 0 ? 0.16 : 0.07), fs * 1.1); }
      return;
    }
    if (it.kind === 'clipping') {
      setShadow(n, k, 10, 4, 0.2); n.beginPath(); maskPath(n, 'torn', w, h, it.seed); n.fillStyle = it.color || '#EDE7DA'; n.fill(); noShadow(n);
      n.save(); n.beginPath(); maskPath(n, 'torn', w, h, it.seed); n.clip();
      n.fillStyle = 'rgba(40,36,30,.12)';
      for (let y = h * 0.08; y < h; y += Math.max(5, h * 0.045)) n.fillRect(w * 0.05, y, w * 0.9, Math.max(1.5, h * 0.016));
      n.restore();
      const fs = it.size || Math.min(w * 0.11, h * 0.24);
      n.font = `600 ${fs}px "Bodoni Moda"`; n.textAlign = 'center'; n.textBaseline = 'middle';
      const lines = wrapLines(n, it.text, w * 0.84), lh = fs * 1.12;
      const top = h / 2 - ((lines.length - 1) * lh) / 2;
      lines.forEach((l, i) => {
        const tw = n.measureText(l).width;
        n.fillStyle = it.color || '#EDE7DA'; n.fillRect(w / 2 - tw / 2 - fs * 0.15, top + i * lh - fs * 0.6, tw + fs * 0.3, fs * 1.15);
        n.fillStyle = tc; n.fillText(l, w / 2, top + i * lh);
      });
      return;
    }
    if (it.kind === 'ticket') {
      setShadow(n, k, 10, 4, 0.25);
      n.beginPath(); maskPath(n, 'ticket', w, h); n.fillStyle = it.color; n.fill(); noShadow(n);
      n.save(); n.beginPath(); maskPath(n, 'ticket', w, h); n.clip();
      n.strokeStyle = 'rgba(42,22,89,.55)'; n.lineWidth = Math.max(1.5, h * 0.012); n.setLineDash([h * 0.05, h * 0.04]);
      n.strokeRect(h * 0.14, h * 0.12, w - h * 0.28, h - h * 0.24); n.setLineDash([]); n.restore();
      const fs = it.size || h * 0.22; n.font = POSTER(fs);
      n.fillStyle = tc; n.textAlign = 'center'; n.textBaseline = 'middle';
      const lines = wrapLines(n, upper(it.text), w - h * 0.5);
      lines.forEach((l, i) => n.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * fs * 1.05));
      return;
    }
    if (it.kind === 'card') {
      setShadow(n, k, 12, 5, 0.22); n.fillStyle = it.color || WHITE; n.fillRect(0, 0, w, h); noShadow(n);
      const fs = it.size || Math.min(w, h) * 0.1, lh = fs * 1.5;
      n.fillStyle = 'rgba(31,63,184,.28)';
      for (let y = pad + lh * 1.2; y < h - pad * 0.3; y += lh) n.fillRect(0, y, w, Math.max(1, fs * 0.04));
      n.fillStyle = 'rgba(232,70,43,.5)'; n.fillRect(pad * 1.2, 0, Math.max(1, fs * 0.05), h);
      n.font = `400 ${fs}px "Courier Prime"`; n.fillStyle = tc; n.textAlign = 'left'; n.textBaseline = 'alphabetic';
      wrapLines(n, it.text, w - pad * 2.4).forEach((l, i) => n.fillText(l, pad * 1.6, pad + lh * (i + 1) + lh * 0.2 - fs * 0.25));
      return;
    }
    n.save();
    setShadow(n, k, 16, 8, 0.28);
    n.fillStyle = it.color; n.beginPath();
    n.moveTo(0, 0); n.lineTo(w, 0); n.lineTo(w, h * 0.97); n.quadraticCurveTo(w * 0.5, h * 1.01, 0, h); n.closePath(); n.fill();
    noShadow(n);
    n.fillStyle = 'rgba(0,0,0,.06)'; n.fillRect(0, 0, w, h * 0.12);
    n.restore();
    const fs = it.size || Math.min(w, h) * 0.13;
    n.font = `700 ${fs}px "Caveat"`; n.fillStyle = tc; n.textAlign = 'left'; n.textBaseline = 'top';
    wrapLines(n, it.text, w - pad * 2).forEach((l, i) => n.fillText(l, pad, h * 0.17 + i * fs * 1.05));
  }

  function renderDoc(doc, scale, opts = {}) {
    const F = FORMATS[doc.format];
    const c = document.createElement('canvas');
    c.width = Math.round(F.w * scale); c.height = Math.round(F.h * scale);
    const n = c.getContext('2d');
    n.scale(scale, scale);
    drawBg(n, doc.bg, F.w, F.h);
    const prevHide = EXPORT.hideEmpty, prevBg = state.bg;
    EXPORT.hideEmpty = !!opts.hideEmpty; state.bg = doc.bg;
    doc.items.forEach((it) => {
      const { W, H } = measure(it);
      n.save(); n.translate(it.x, it.y); n.rotate(((it.rotation || 0) * Math.PI) / 180); n.translate(-W / 2, -H / 2);
      drawItem(n, it, scale);
      n.restore();
    });
    EXPORT.hideEmpty = prevHide; state.bg = prevBg;
    return c;
  }

  /* ---------- Konva ---------- */
  const stage = new Konva.Stage({ container: wrapEl, width: 10, height: 10 });
  const bgLayer = new Konva.Layer(), mainLayer = new Konva.Layer(), uiLayer = new Konva.Layer();
  stage.add(bgLayer, mainLayer, uiLayer);
  const bgShape = new Konva.Shape({ listening: false, sceneFunc: (ctx) => { const F = fmt(); drawBg(ctx._context, state.bg, F.w, F.h); } });
  const bgHit = new Konva.Rect({ name: 'bg', fill: 'rgba(0,0,0,0)' });
  bgLayer.add(bgShape, bgHit);
  const tr = new Konva.Transformer({
    rotateAnchorOffset: 26, anchorSize: 11, anchorCornerRadius: 6,
    anchorFill: STAMP, anchorStroke: NAVY, anchorStrokeWidth: 1.5,
    borderStroke: VERM, borderStrokeWidth: 1.5, borderDash: [5, 4],
    rotationSnaps: [0, 90, 180, 270], rotationSnapTolerance: 4, keepRatio: true,
    boundBoxFunc: (o, nb) => (Math.abs(nb.width) < 18 || Math.abs(nb.height) < 18 ? o : nb),
  });
  const guideV = new Konva.Line({ stroke: VERM, strokeWidth: 1, visible: false, listening: false });
  const guideH = new Konva.Line({ stroke: VERM, strokeWidth: 1, visible: false, listening: false });
  uiLayer.add(guideV, guideH, tr);

  // dökülen sim panoya yapışır: tıklanmaz, seçilmez, taşınmaz; yalnızca Geri al ile kalkar
  const isPoured = (it) => it.type === 'sticker' && it.kind === 'glitter';
  function makeNode(it) {
    const g = new Konva.Group({ id: it.id, name: 'item', x: it.x, y: it.y, rotation: it.rotation || 0, draggable: !it.locked && !isPoured(it), listening: !isPoured(it) });
    const shape = new Konva.Shape({
      name: 'art', listening: false, perfectDrawEnabled: false,
      sceneFunc: (ctx, sh) => {
        const cur = byId(g.id()); if (!cur) return;
        const k = Math.abs(sh.getAbsoluteScale().x) * ctx.getCanvas().getPixelRatio();
        drawItem(ctx._context, cur, k);
      },
    });
    const hit = it.kind === 'ink'
      ? new Konva.Shape({ name: 'hit', sceneFunc: () => {}, hitFunc: (ctx, sh) => {
        const cur = byId(g.id()); if (!cur || !cur.pts) return;
        const c = ctx._context, sc = Math.sqrt((cur.w * cur.h) / ((cur.w0 || cur.w) * (cur.h0 || cur.h))) || 1;
        c.beginPath(); inkPath(c, cur.pts, cur.w, cur.h); c.lineWidth = cur.lw * sc + 12; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = sh.colorKey; c.stroke();
      } })
      : new Konva.Rect({ name: 'hit', fill: 'rgba(0,0,0,0)' });
    g.add(shape, hit);
    sizeNode(g, it);
    g.on('mousedown touchstart', () => select(g.id()));
    g.on('dragstart transformstart', () => { CO.dragging = true; });
    g.on('dragmove', () => { snap(g); coLiveMove(g); });
    g.on('dragend', () => { const cur = byId(g.id()); if (cur) { cur.x = g.x(); cur.y = g.y(); } hideGuides(); commit(); coDragEnd(); });
    g.on('transform', () => { foldTransform(g); const cur = byId(g.id()); if (cur) coLiveItem(Object.assign(cur, { x: g.x(), y: g.y(), rotation: g.rotation() })); });
    g.on('transformend', () => { const cur = byId(g.id()); if (cur) { cur.x = g.x(); cur.y = g.y(); cur.rotation = g.rotation(); } commit(); renderInspector(); coDragEnd(); });
    g.on('dblclick dbltap', () => {
      const cur = byId(g.id()); if (!cur) return;
      if (cur.type === 'photo') cur.asset ? openCrop(cur.id) : pickFileFor(cur.id);
      else { const ta = insp.querySelector('textarea'); if (ta) { ta.focus(); ta.select(); } }
    });
    g.on('mouseenter', () => { if (g.draggable()) stage.container().style.cursor = 'move'; });
    g.on('mouseleave', () => { stage.container().style.cursor = ''; });
    return g;
  }
  function sizeNode(g, it) {
    const { W, H } = measure(it);
    g.offset({ x: W / 2, y: H / 2 });
    g.findOne('.hit').size({ width: W, height: H });
    g.findOne('.art').size({ width: W, height: H });
  }
  const nodeOf = (id) => mainLayer.findOne('#' + id);
  function foldTransform(g) {
    const it = byId(g.id()); if (!it) return;
    const sx = Math.abs(g.scaleX()), sy = Math.abs(g.scaleY());
    if (sx === 1 && sy === 1) return;
    const anchor = tr.getActiveAnchor() || '';
    if (it.type === 'text') {
      if (anchor === 'middle-left' || anchor === 'middle-right') it.width = Math.max(it.size * 1.2, it.width * sx);
      else { it.size = clamp(it.size * sy, 8, 1400); it.width *= sy; }
    } else {
      it.w = Math.max(24, it.w * sx); it.h = Math.max(24, it.h * sy);
      if (it.type === 'note' && it.size) it.size *= Math.sqrt(sx * sy);
    }
    g.scale({ x: 1, y: 1 }); sizeNode(g, it); mainLayer.batchDraw();
  }
  function snap(g) {
    const F = fmt(), th = 8 / view.scale;
    let x = g.x(), y = g.y(); let sv = false, sh = false;
    if (Math.abs(x - F.w / 2) < th) { x = F.w / 2; sv = true; }
    if (Math.abs(y - F.h / 2) < th) { y = F.h / 2; sh = true; }
    g.position({ x, y });
    guideV.points([F.w / 2, 0, F.w / 2, F.h]).visible(sv).strokeWidth(1 / view.scale);
    guideH.points([0, F.h / 2, F.w, F.h / 2]).visible(sh).strokeWidth(1 / view.scale);
    uiLayer.batchDraw();
  }
  function hideGuides() { guideV.visible(false); guideH.visible(false); uiLayer.batchDraw(); }
  let fitLater = false;
  function fit() {
    const F = fmt(); const r = wrapEl.getBoundingClientRect();
    if (!r.width || !r.height) return;
    // parmak ya da fare bir parçayı sürükler/döndürürken ölçek değişmesin; bitince ayarlanır
    if (Konva.isDragging() || tr.isTransforming()) { fitLater = true; return; }
    fitLater = false;
    const pad = r.width < 600 ? 20 : 56;
    const s = Math.max(0.05, Math.min((r.width - pad) / F.w, (r.height - pad) / F.h));
    const w = Math.round(F.w * s), h = Math.round(F.h * s);
    bgHit.size({ width: F.w, height: F.h });
    if (w === stage.width() && h === stage.height() && Math.abs(s - view.scale) < 1e-4) { stage.batchDraw(); return; }
    view.scale = s;
    stage.size({ width: w, height: h });
    stage.scale({ x: s, y: s });
    // boyut değişince tuval temizlenir: bir kare boş kalmasın diye hemen çiz
    stage.draw();
  }
  let fitRaf = 0;
  const ro = new ResizeObserver(() => { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(fit); }); ro.observe(wrapEl);
  const fitAfter = () => { if (fitLater) requestAnimationFrame(fit); };
  stage.on('dragend.fit transformend.fit', fitAfter);
  function renderAll() {
    mainLayer.destroyChildren();
    state.items.forEach((it) => mainLayer.add(makeNode(it)));
    fit(); attachTransformer();
    mainLayer.batchDraw(); bgLayer.batchDraw();
  }
  function refreshItem(it) {
    const g = nodeOf(it.id);
    if (g) { sizeNode(g, it); g.position({ x: it.x, y: it.y }); g.rotation(it.rotation || 0); g.draggable(!it.locked && !isPoured(it)); g.listening(!isPoured(it)); }
    mainLayer.batchDraw(); tr.forceUpdate(); uiLayer.batchDraw();
  }
  function select(id) { if (selectedId === id) return; selectedId = id; attachTransformer(); renderInspector(); }
  function attachTransformer() {
    const it = selectedId && byId(selectedId); const g = it && nodeOf(it.id);
    if (!it || !g) { tr.nodes([]); uiLayer.batchDraw(); if (selectedId && !it) selectedId = null; return; }
    tr.enabledAnchors(it.type === 'text'
      ? ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'middle-left', 'middle-right']
      : ['top-left', 'top-center', 'top-right', 'middle-left', 'middle-right', 'bottom-left', 'bottom-center', 'bottom-right']);
    tr.resizeEnabled(!it.locked); tr.rotateEnabled(!it.locked);
    tr.nodes([g]); uiLayer.batchDraw();
  }
  stage.on('mousedown touchstart', (e) => { if (e.target === stage || e.target.name() === 'bg') select(null); });

  /* ---------- geçmiş ---------- */
  const hist = { past: [], future: [] };
  const snapshot = () => JSON.stringify({ format: state.format, bg: state.bg, template: state.template, items: state.items });
  let lastSnap = snapshot();
  function commit() {
    const s = snapshot(); if (s === lastSnap) return;
    hist.past.push(lastSnap); if (hist.past.length > 80) hist.past.shift();
    hist.future = []; lastSnap = s; scheduleSave(); updateUndo(); coBroadcast(); cloudQueue();
  }
  function restore(s) {
    const d = JSON.parse(s);
    Object.assign(state, { format: d.format, bg: d.bg, template: d.template, items: d.items });
    lastSnap = s; if (selectedId && !byId(selectedId)) selectedId = null;
    renderAll(); renderInspector(); syncChrome(); scheduleSave(); updateUndo(); coBroadcast(); cloudQueue();
  }
  function undo() { if (!hist.past.length) return; hist.future.push(lastSnap); restore(hist.past.pop()); }
  function redo() { if (!hist.future.length) return; hist.past.push(lastSnap); restore(hist.future.pop()); }
  function updateUndo() { $('[data-undo]').disabled = !hist.past.length; $('[data-redo]').disabled = !hist.future.length; }
  let saveT;
  function scheduleSave() { clearTimeout(saveT); saveT = setTimeout(() => DB.set('state', { ...JSON.parse(lastSnap), library: state.library, stickers: state.stickers }).catch(() => {}), 350); }

  /* ---------- fotoğraflar ---------- */
  const loadImage = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
  async function registerAsset(id, dataURL) { assets[id] = dataURL; try { imgs[id] = await loadImage(dataURL); } catch (e) { /* bozuk */ } }
  async function fileToAsset(file) {
    const src = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
    const im = await loadImage(src);
    const s = Math.min(1, 2400 / Math.max(im.naturalWidth, im.naturalHeight));
    let out = src;
    if (s < 1 || file.size > 1.5e6) {
      const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      out = file.type === 'image/png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.9);
    }
    const id = uid(); await registerAsset(id, out);
    DB.set('asset:' + id, out).catch(() => toast(S.toast.saveFail));
    return id;
  }
  async function handleFiles(fileList, opts = {}) {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/') && f.size <= 40e6);
    if (!files.length) { toast(S.toast.notImage); return 0; }
    let target = opts.targetId || null, n = 0;
    for (const f of files) {
      try {
        const id = await fileToAsset(f);
        state.library.unshift(id);
        placeAsset(id, { targetId: target, at: n === 0 ? opts.at : null, noCommit: true });
        target = null; n++;
      } catch (e) { toast(S.toast.openFail); }
    }
    if (n) { commit(); renderLibrary(); renderInspector(); scheduleSave(); toast(n === 1 ? S.toast.added1 : S.toast.addedN(n)); }
    return n;
  }
  function placeAsset(id, opts = {}) {
    const im = imgs[id], F = fmt();
    let target = opts.targetId ? byId(opts.targetId) : null;
    if (!target) { const s = selectedId && byId(selectedId); if (s && s.type === 'photo' && !s.asset && !opts.at) target = s; }
    if (!target && !opts.at) target = state.items.find((i) => i.type === 'photo' && !i.asset);
    if (target) { target.asset = id; target.crop = null; refreshItem(target); }
    else {
      const m = Math.min(F.w, F.h) * 0.4, ar = im ? im.naturalWidth / im.naturalHeight : 1;
      const w = ar >= 1 ? m : m * ar, h = ar >= 1 ? m / ar : m;
      const p = opts.at || { x: F.w / 2 + (Math.random() - 0.5) * F.w * 0.2, y: F.h / 2 + (Math.random() - 0.5) * F.h * 0.2 };
      const it = photoItem({ x: p.x, y: p.y, w, h, asset: id, mask: 'stamp', frame: 'border', rotation: (Math.random() - 0.5) * 6 });
      state.items.push(it); mainLayer.add(makeNode(it)); mainLayer.batchDraw(); select(it.id);
    }
    if (!opts.noCommit) { commit(); renderInspector(); }
  }
  /* ---------- kendi stickerların ---------- */
  // Arka planı siler (köşe rengiyle aynı, kenara bağlı pikseller), boşluğu kırpar, beyaz kesim kenarı ekler.
  function prepCut(im) {
    const sc = Math.min(1, 720 / Math.max(im.naturalWidth, im.naturalHeight));
    const W = Math.max(1, Math.round(im.naturalWidth * sc)), H = Math.max(1, Math.round(im.naturalHeight * sc));
    const a = document.createElement('canvas'); a.width = W; a.height = H;
    const ax = a.getContext('2d', { willReadFrequently: true }); ax.drawImage(im, 0, 0, W, H);
    const d = ax.getImageData(0, 0, W, H), px = d.data;
    let clear = 0; for (let i = 3; i < px.length; i += 4) if (px[i] < 200) clear++;
    let cut = clear / (W * H) > 0.02;
    if (!cut) {
      const cs = [0, W - 1, (H - 1) * W, H * W - 1].map((q) => [px[q * 4], px[q * 4 + 1], px[q * 4 + 2]]);
      const near = (x, y2) => Math.max(Math.abs(x[0] - y2[0]), Math.abs(x[1] - y2[1]), Math.abs(x[2] - y2[2]));
      if (cs.every((q) => near(q, cs[0]) < 36)) {
        const ref = [0, 1, 2].map((ch) => cs.reduce((t, q) => t + q[ch], 0) / 4);
        const seen = new Uint8Array(W * H), st = [];
        for (let x = 0; x < W; x++) st.push(x, (H - 1) * W + x);
        for (let y = 0; y < H; y++) st.push(y * W, y * W + W - 1);
        let gone = 0;
        while (st.length) {
          const q = st.pop(); if (seen[q]) continue; seen[q] = 1;
          const o = q * 4; if (near([px[o], px[o + 1], px[o + 2]], ref) > 42) continue;
          px[o + 3] = 0; gone++;
          const x = q % W, y = (q / W) | 0;
          if (x > 0) st.push(q - 1); if (x < W - 1) st.push(q + 1); if (y > 0) st.push(q - W); if (y < H - 1) st.push(q + W);
        }
        if (gone / (W * H) > 0.04 && gone / (W * H) < 0.95) { ax.putImageData(d, 0, 0); cut = true; }
      }
    }
    return { a, cut };
  }
  // Kenar canlı çizilir: kayıtlı görselde yalnızca en kalın kenara yetecek boşluk var (EDGE_PAD).
  const EDGE_PAD = 0.09, EDGE_DEF = 40;
  const isRawStk = (id) => String(id).startsWith('r_');
  const edgeCache = new Map();
  function edgedStk(id, im, edge, color = '#FFFFFF') {
    const c = edgeCache.get(id);
    if (c && c.im === im && c.edge === edge && c.color === color) return c.cv;
    const W = im.naturalWidth || im.width, H = im.naturalHeight || im.height;
    const pad = Math.round(Math.max(W, H) * EDGE_PAD / (1 + 2 * EDGE_PAD)), r = pad * Math.max(0, Math.min(100, edge)) / 100;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d');
    if (r > 0.5) {
      const sil = document.createElement('canvas'); sil.width = W; sil.height = H; const sx = sil.getContext('2d');
      sx.drawImage(im, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = color; sx.fillRect(0, 0, W, H);
      const n = Math.max(16, Math.min(40, Math.round(r * 1.5)));
      [1, 0.66, 0.33].forEach((f) => { for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; cx.drawImage(sil, Math.cos(t) * r * f, Math.sin(t) * r * f); } });
    }
    cx.drawImage(im, 0, 0);
    edgeCache.set(id, { im, edge, color, cv });
    return cv;
  }
  function finishCut(a, cut) {
    const W = a.width, H = a.height, ax = a.getContext('2d', { willReadFrequently: true });
    if (cut) { const px = ax.getImageData(0, 0, W, H).data; let clear = 0; for (let i = 3; i < px.length; i += 4) if (px[i] < 200) clear++; cut = clear / (W * H) > 0.02; }
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    if (cut) {
      const dd = ax.getImageData(0, 0, W, H).data;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (dd[(y * W + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (!cut || x1 < x0) { x0 = 0; y0 = 0; x1 = W - 1; y1 = H - 1; }
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1, pad = Math.max(4, Math.round(Math.max(cw, ch) * EDGE_PAD));
    const out = document.createElement('canvas'); out.width = cw + pad * 2; out.height = ch + pad * 2;
    const ox = out.getContext('2d');
    if (cut) ox.drawImage(a, x0, y0, cw, ch, pad, pad, cw, ch);
    else { ox.save(); ox.beginPath(); roundRectPath(ox, pad, pad, cw, ch, Math.max(4, Math.min(cw, ch) * 0.04)); ox.clip(); ox.drawImage(a, pad, pad); ox.restore(); }
    return out.toDataURL('image/png');
  }
  async function addMyStickers(fileList) {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/') && f.size <= 40e6);
    if (!files.length) { toast(S.toast.notImage); return; }
    let n = 0;
    for (const f of files) {
      try {
        const src = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
        const { a, cut } = prepCut(await loadImage(src));
        if (!cut) { seQueue.push(a); continue; }
        await saveMySticker(finishCut(a, true), n === 0);
        n++;
      } catch (e) { toast(S.toast.openFail); }
    }
    if (n) { renderMyStickers(); scheduleSave(); toast(S.toast.stkAdded(n)); }
    if (seQueue.length && stkEdit.hidden) seNext();
  }
  async function saveMySticker(out, place) {
    const id = 'r_' + uid(); await registerAsset(id, out);
    DB.set('asset:' + id, out).catch(() => toast(S.toast.saveFail));
    state.stickers.unshift(id);
    if (place) addMySticker(id);
    return id;
  }

  /* ---------- sticker temizleme penceresi ---------- */
  const seQueue = [];
  const stkEdit = $('[data-stkedit]'), seCv = $('[data-secv]'), seX = seCv.getContext('2d', { willReadFrequently: true });
  const se = { orig: null, od: null, tool: 'wand', hist: [], total: 0, done: 0, busy: false };
  function seNext() {
    const a = seQueue.shift(); if (!a) { stkEdit.hidden = true; return; }
    se.total = Math.max(se.total, se.done + 1 + seQueue.length);
    se.orig = a; se.od = a.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, a.width, a.height).data;
    seCv.width = a.width; seCv.height = a.height; seX.globalCompositeOperation = 'source-over'; seX.clearRect(0, 0, a.width, a.height); seX.drawImage(a, 0, 0);
    se.hist = []; $('[data-seq]').textContent = se.total > 1 ? `${se.done + 1}/${se.total}` : '';
    stkEdit.hidden = false; armBack();
    seRunAI();
  }
  const sePush = () => { se.hist.push(seX.getImageData(0, 0, seCv.width, seCv.height)); if (se.hist.length > 20) se.hist.shift(); };
  function seAt(e) { const r = seCv.getBoundingClientRect(); return { x: (e.clientX - r.left) * seCv.width / r.width, y: (e.clientY - r.top) * seCv.height / r.height, k: seCv.width / r.width }; }
  function seWandAt(x0, y0) {
    const W = seCv.width, H = seCv.height; x0 = Math.floor(x0); y0 = Math.floor(y0); if (x0 < 0 || y0 < 0 || x0 >= W || y0 >= H) return;
    const img = seX.getImageData(0, 0, W, H), px = img.data, od = se.od, tol = +$('[data-setol]').value;
    const q0 = y0 * W + x0, r0 = od[q0 * 4], g0 = od[q0 * 4 + 1], b0 = od[q0 * 4 + 2];
    const seen = new Uint8Array(W * H), st = [q0];
    while (st.length) {
      const q = st.pop(); if (seen[q]) continue; seen[q] = 1; const o = q * 4;
      if (Math.max(Math.abs(od[o] - r0), Math.abs(od[o + 1] - g0), Math.abs(od[o + 2] - b0)) > tol) continue;
      px[o + 3] = 0;
      const x = q % W, y = (q / W) | 0;
      if (x > 0) st.push(q - 1); if (x < W - 1) st.push(q + 1); if (y > 0) st.push(q - W); if (y < H - 1) st.push(q + W);
    }
    seX.putImageData(img, 0, 0);
  }
  function seBrush(p, last) {
    const r = +$('[data-sesize]').value * p.k / 2;
    seX.save(); seX.lineCap = 'round'; seX.lineJoin = 'round'; seX.lineWidth = r * 2;
    const path = () => { seX.beginPath(); seX.moveTo(last ? last.x : p.x, last ? last.y : p.y); seX.lineTo(p.x + 0.01, p.y); };
    if (se.tool === 'erase') { seX.globalCompositeOperation = 'destination-out'; path(); seX.stroke(); }
    else { path(); seX.strokeStyle = '#000'; seX.globalCompositeOperation = 'source-over'; const t = document.createElement('canvas'); t.width = seCv.width; t.height = seCv.height; const tx = t.getContext('2d'); tx.lineCap = 'round'; tx.lineWidth = r * 2; tx.beginPath(); tx.moveTo(last ? last.x : p.x, last ? last.y : p.y); tx.lineTo(p.x + 0.01, p.y); tx.stroke(); tx.globalCompositeOperation = 'source-in'; tx.drawImage(se.orig, 0, 0); seX.drawImage(t, 0, 0); }
    seX.restore();
  }
  let seDrag = null;
  on(seCv, 'pointerdown', (e) => {
    if (se.busy) return; e.preventDefault(); const p = seAt(e); sePush();
    if (se.tool === 'wand') { seWandAt(p.x, p.y); return; }
    seCv.setPointerCapture(e.pointerId); seDrag = p; seBrush(p, null);
  });
  on(seCv, 'pointermove', (e) => { if (!seDrag) return; const p = seAt(e); seBrush(p, seDrag); seDrag = p; });
  on(seCv, 'pointerup', () => { seDrag = null; });
  on(seCv, 'pointercancel', () => { seDrag = null; });
  $$('[data-setool]').forEach((b) => on(b, 'click', () => { se.tool = b.dataset.setool; $$('[data-setool]').forEach((x) => x.classList.toggle('is-on', x === b)); seCv.dataset.tool = se.tool; }));
  function seUndo() { const im = se.hist.pop(); if (im) seX.putImageData(im, 0, 0); }
  on($('[data-seundo]'), 'click', seUndo);
  async function seFinish(asIs) {
    let out;
    if (asIs) out = finishCut(se.orig, false);
    else { const c = document.createElement('canvas'); c.width = seCv.width; c.height = seCv.height; c.getContext('2d').drawImage(seCv, 0, 0); out = finishCut(c, true); }
    await saveMySticker(out, true); se.done++;
    renderMyStickers(); scheduleSave(); toast(S.toast.stkAdded(1));
    if (seQueue.length) seNext(); else { stkEdit.hidden = true; se.total = 0; se.done = 0; }
  }
  on($('[data-sedone]'), 'click', () => { if (!se.busy) seFinish(false); });
  on($('[data-seasis]'), 'click', () => { if (!se.busy) seFinish(true); });

  // Yapay zekâ: U²-Netp (Apache 2.0, public/models/u2netp.onnx, 4.6 MB). Tarayıcıda, işlemcide çalışır; fotoğraf cihazdan çıkmaz.
  const ORT_V = '1.31.1';
  let aiP = null, aiReady = false;
  function loadAI() {
    if (!aiP) aiP = (async () => {
      const ort = await import(/* webpackIgnore: true */ `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_V}/dist/ort.min.mjs`);
      ort.env.wasm.wasmPaths = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_V}/dist/`;
      const sess = await ort.InferenceSession.create('/models/u2netp.onnx', { executionProviders: ['wasm'] });
      aiReady = true;
      return { ort, sess };
    })().catch((e) => { aiP = null; throw e; });
    return aiP;
  }
  const seBusy = (txt, pct) => { se.busy = !!txt; $('[data-sebusy]').hidden = !txt; if (txt) { $('[data-sebusytxt]').textContent = txt; $('[data-sebar]').style.width = (pct == null ? 100 : pct) + '%'; $('[data-sebar]').classList.toggle('is-ind', pct == null); } };
  async function seRunAI() {
    if (se.busy || !se.orig) return;
    const orig = se.orig;
    try {
      seBusy(aiReady ? S.seAIRun : S.seAILoad, null);
      const { ort, sess } = await Promise.race([loadAI(), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 60000))]);
      seBusy(S.seAIRun, null);
      await new Promise((r) => setTimeout(r, 30));
      const N = 320, c = document.createElement('canvas'); c.width = c.height = N;
      const cx = c.getContext('2d', { willReadFrequently: true }); cx.drawImage(orig, 0, 0, N, N);
      const d = cx.getImageData(0, 0, N, N).data;
      let mx = 1; for (let i = 0; i < d.length; i += 4) mx = Math.max(mx, d[i], d[i + 1], d[i + 2]);
      const mean = [0.485, 0.456, 0.406], sd = [0.229, 0.224, 0.225], f = new Float32Array(3 * N * N);
      for (let q = 0; q < N * N; q++) for (let ch = 0; ch < 3; ch++) f[ch * N * N + q] = (d[q * 4 + ch] / mx - mean[ch]) / sd[ch];
      const out = await sess.run({ [sess.inputNames[0]]: new ort.Tensor('float32', f, [1, 3, N, N]) });
      const o = out[sess.outputNames[0]].data;
      let lo = Infinity, hi = -Infinity; for (const v of o) { if (v < lo) lo = v; if (v > hi) hi = v; }
      const mc = document.createElement('canvas'); mc.width = mc.height = N; const mcx = mc.getContext('2d'); const mi = mcx.createImageData(N, N);
      for (let q = 0; q < N * N; q++) { const v = ((o[q] - lo) / (hi - lo || 1)) * 255; mi.data[q * 4 + 3] = v; }
      mcx.putImageData(mi, 0, 0);
      if (se.orig !== orig) return;
      const W = orig.width, H = orig.height, big = document.createElement('canvas'); big.width = W; big.height = H;
      const bx = big.getContext('2d', { willReadFrequently: true }); bx.imageSmoothingQuality = 'high'; bx.drawImage(mc, 0, 0, W, H);
      const md = bx.getImageData(0, 0, W, H).data;
      sePush();
      const img = seX.createImageData(W, H), px = img.data, od = se.od;
      for (let q = 0; q < W * H; q++) { const k4 = q * 4, al = md[k4 + 3]; px[k4] = od[k4]; px[k4 + 1] = od[k4 + 1]; px[k4 + 2] = od[k4 + 2]; px[k4 + 3] = Math.min(od[k4 + 3], Math.max(0, Math.min(255, (al - 40) * 255 / 160))); }
      seX.putImageData(img, 0, 0);
    } catch (e) { console.error(e); toast(S.seAIFail); }
    finally { seBusy(null); }
  }
  on($('[data-seai]'), 'click', seRunAI);
  function addMySticker(id) {
    const im = imgs[id]; if (!im) return;
    const ar = im.naturalWidth / im.naturalHeight, base = 260;
    addItem(stickerItem({ kind: 'img', asset: id, color: WHITE, w: ar >= 1 ? base : base * ar, h: ar >= 1 ? base / ar : base }));
  }
  const thumbs = {};
  function stkThumb(id) {
    if (!isRawStk(id) || !imgs[id]) return assets[id];
    if (!thumbs[id]) { const cv = edgedStk(id, imgs[id], EDGE_DEF), t = document.createElement('canvas'), k = Math.min(1, 200 / Math.max(cv.width, cv.height)); t.width = Math.round(cv.width * k); t.height = Math.round(cv.height * k); t.getContext('2d').drawImage(cv, 0, 0, t.width, t.height); thumbs[id] = t.toDataURL('image/png'); }
    return thumbs[id];
  }
  function renderMyStickers() {
    const el = $('[data-mystk-grid]'); if (!el) return;
    const ids = state.stickers.filter((id) => assets[id]);
    el.innerHTML = ids.map((id) => `<div class="lib-item"><button class="stk" data-my="${id}" aria-label="${S.addToBoard}"><img src="${stkThumb(id)}" alt=""></button><button class="lib-x" data-mydel="${id}" aria-label="${S.stkDel}">${icon('x', 12)}</button></div>`).join('');
  }

  let pickTarget = null;
  const fileInput = $('[data-file]');
  function pickFileFor(id) { pickTarget = id; fileInput.click(); }
  on(fileInput, 'change', () => { handleFiles(fileInput.files, { targetId: pickTarget }); pickTarget = null; fileInput.value = ''; });

  const mat = $('[data-mat]');
  on(mat, 'dragover', (e) => { e.preventDefault(); wrapEl.classList.add('is-drop'); });
  on(mat, 'dragleave', (e) => { if (!mat.contains(e.relatedTarget)) wrapEl.classList.remove('is-drop'); });
  on(mat, 'drop', (e) => {
    e.preventDefault(); wrapEl.classList.remove('is-drop');
    const libId = e.dataTransfer.getData('text/vtw-asset');
    stage.setPointersPositions(e);
    const p = stage.getPointerPosition();
    let targetId = null, at = null;
    if (p) {
      const hit = stage.getIntersection(p); const g = hit && hit.findAncestor('.item'); const it = g && byId(g.id());
      if (it && it.type === 'photo') targetId = it.id; else at = { x: p.x / view.scale, y: p.y / view.scale };
    }
    if (libId && imgs[libId]) { placeAsset(libId, { targetId, at }); return; }
    if (e.dataTransfer.files && e.dataTransfer.files.length) handleFiles(e.dataTransfer.files, { targetId, at });
  });
  const dz = $('[data-drop]');
  on(dz, 'dragover', (e) => { e.preventDefault(); dz.classList.add('is-over'); });
  on(dz, 'dragleave', () => dz.classList.remove('is-over'));
  on(dz, 'drop', (e) => { e.preventDefault(); dz.classList.remove('is-over'); handleFiles(e.dataTransfer.files); });
  on(window, 'paste', (e) => {
    if (e.target.closest && e.target.closest('input, textarea')) return;
    const files = Array.from((e.clipboardData && e.clipboardData.files) || []);
    if (files.length) { e.preventDefault(); handleFiles(files); }
  });

  function renderLibrary() {
    const el = $('[data-lib]'); const ids = state.library.filter((id) => assets[id]);
    if (!ids.length) { el.innerHTML = `<p class="lib-empty">${S.imgEmpty}</p>`; return; }
    el.innerHTML = ids.map((id) => `<div class="lib-item"><button class="lib-use" data-id="${id}" draggable="true" title="${S.addToBoard}" aria-label="${S.addToBoard}"><img src="${assets[id]}" alt=""></button><button class="lib-x" data-del="${id}" aria-label="${S.removeFromLib}">${icon('x', 12)}</button></div>`).join('');
  }
  on($('[data-lib]'), 'click', (e) => {
    const del = e.target.closest('[data-del]');
    if (del) {
      const id = del.dataset.del, before = state.library.slice();
      state.library = state.library.filter((x) => x !== id);
      let cleared = false;
      state.items.forEach((i) => { if (i.asset === id) { i.asset = null; i.crop = null; cleared = true; } });
      if (cleared) { renderAll(); renderInspector(); commit(); }
      renderLibrary(); scheduleSave(); buzz();
      // silme hemen kalıcı olmaz: birkaç saniye geri alınabilir
      const t = dropAssetLater(id);
      toast(S.toast.photoRemoved, { label: S.undo, fn: () => { clearTimeout(t); state.library = before; if (cleared) undo(); renderLibrary(); scheduleSave(); } });
      return;
    }
    const use = e.target.closest('[data-id]'); if (use) placeAsset(use.dataset.id);
  });
  on($('[data-lib]'), 'dragstart', (e) => { const use = e.target.closest('[data-id]'); if (!use) return; e.dataTransfer.setData('text/vtw-asset', use.dataset.id); });
  on($('[data-addframe]'), 'click', () => { const F = fmt(), m = Math.min(F.w, F.h) * 0.34; addItem(photoItem({ w: m, h: m * 1.2, mask: 'stamp', frame: 'border', rotation: (Math.random() - 0.5) * 5 })); });

  /* ---------- öğe fabrikaları ---------- */
  function photoItem(o) { return Object.assign({ id: uid(), type: 'photo', x: 0, y: 0, w: 300, h: 300, rotation: 0, asset: null, crop: null, mask: 'rect', frame: 'none', deco: 'none', filter: 'none', caption: '', shadow: true, seed: newSeed(), opacity: 1 }, o); }
  function textItem(o) { return Object.assign({ id: uid(), type: 'text', x: 0, y: 0, rotation: 0, text: 'Yazı', font: 'grotesk', size: 60, color: inkFor(), bg: NAVY, style: 'plain', align: 'left', width: 700, upper: false, seed: newSeed(), opacity: 1 }, o); }
  function stickerItem(o) { return Object.assign({ id: uid(), type: 'sticker', x: 0, y: 0, rotation: 0, kind: 'star', color: SAFF, w: 140, h: 140, seed: newSeed(), opacity: 1 }, o); }
  function noteItem(o) { return Object.assign({ id: uid(), type: 'note', x: 0, y: 0, rotation: 0, kind: 'sticky', color: SAFF, w: 300, h: 300, text: '', textColor: NAVY, seed: newSeed(), opacity: 1 }, o); }
  function addItem(it, opts = {}) {
    const F = fmt();
    if (!opts.keepPos) { it.x = F.w / 2 + (Math.random() - 0.5) * F.w * 0.25; it.y = F.h / 2 + (Math.random() - 0.5) * F.h * 0.25; }
    state.items.push(it); mainLayer.add(makeNode(it)); mainLayer.batchDraw();
    selectedId = null; select(it.id); commit(); return it;
  }

  /* ---------- sim kavanozu ---------- */
  // Kavanozu tut: ters döner. Salladıkça kapağın deliklerinden sim dökülür; kâğıda düşen simler taşınabilir bir yığın olur.
  const glitRoot = $('[data-glit]'), jarEl = $('[data-jar]'), jarCv = $('[data-jarcv]'), fxCv = $('[data-glitfx]');
  const jx = jarCv.getContext('2d'), fx = fxCv.getContext('2d');
  const G = { on: false, held: false, col: 'gold', size: 'fine', x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, ang: 0, energy: 0, raf: 0, last: 0, grab: { dx: 0, dy: 0 }, fly: [], landed: [], inner: [], flushT: 0 };
  const JW = 96, JH = 150;
  const glitShade = (col, s, hue) => (col === 'holo' ? `hsl(${hue},90%,${58 + s * 22}%)` : GLITTER[col][s < 0.55 ? 0 : s < 0.85 ? 2 : 1]);
  function fillInner() {
    G.inner = [];
    for (let i = 0; i < 130; i++) G.inner.push({ x: 14 + Math.random() * (JW - 28), y: JH - 12 - Math.random() * 60, vx: 0, vy: 0, s: Math.random(), h: Math.random() * 360, r: Math.random() * 6 });
  }
  function matRect() { return glitRoot.getBoundingClientRect(); }
  function sizeFx() {
    const r = matRect(), dpr = window.devicePixelRatio || 1;
    fxCv.width = Math.round(r.width * dpr); fxCv.height = Math.round(r.height * dpr); fx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function restJar() { const r = matRect(); G.tx = r.width - JW * 0.9; G.ty = r.height - JH * 0.75; }
  function glitOpen(open) {
    if (open && H.on) { BK.switching = true; hlOpen(false); BK.switching = false; }
    G.on = open; if (open) armBack(); else disarmBack(); glitRoot.hidden = !open; $('[data-glitbtn]').setAttribute('aria-pressed', String(open)); $('[data-glitbtn]').classList.toggle('is-on', open);
    if (open) { glitRoot.classList.remove('poured'); sizeFx(); restJar(); G.x = G.tx; G.y = G.ty; requestAnimationFrame(() => { sizeFx(); if (!G.held) { restJar(); G.x = G.tx; G.y = G.ty; } }); fillInner(); G.last = performance.now(); G.raf = requestAnimationFrame(glitLoop); select(null); }
    else { cancelAnimationFrame(G.raf); flushGlitter(true); }
  }
  // tutma, sallama
  on(jarEl, 'pointerdown', (e) => {
    e.preventDefault(); try { jarEl.setPointerCapture(e.pointerId); } catch (er) { /* sentetik olay */ } G.held = true; jarEl.classList.add('is-held');
    const r = matRect(); G.grab.dx = e.clientX - r.left - G.x; G.grab.dy = e.clientY - r.top - G.y;
    G.tx = G.x; G.ty = G.y;
  });
  on(jarEl, 'pointermove', (e) => { if (!G.held) return; const r = matRect(); G.tx = e.clientX - r.left - G.grab.dx; G.ty = e.clientY - r.top - G.grab.dy; });
  const drop = () => { if (!G.held) return; G.held = false; jarEl.classList.remove('is-held'); clearTimeout(G.flushT); G.flushT = setTimeout(() => flushGlitter(false), 900); };
  on(jarEl, 'pointerup', drop); on(jarEl, 'pointercancel', drop);
  function emit(n) {
    // kapak, ters dönmüş kavanozun altında
    const a = (G.ang * Math.PI) / 180, lx = 0, ly = -JH / 2 + 8;
    const ox = G.x + JW / 2 + (lx * Math.cos(a) - ly * Math.sin(a)), oy = G.y + JH / 2 + (lx * Math.sin(a) + ly * Math.cos(a));
    const big = G.size === 'chunky'; glitRoot.classList.add('poured'); buzz(25);
    for (let i = 0; i < n; i++) {
      const sp = 0.25 + Math.random() * 0.9, dir = a + Math.PI / 2 * 0 + (Math.random() - 0.5) * 1.1 - Math.PI / 2;
      G.fly.push({ x: ox + (Math.random() - 0.5) * 22, y: oy, vx: G.vx * 0.35 + Math.cos(dir) * sp * 2.2, vy: G.vy * 0.35 + Math.sin(dir) * sp * 2.2 + 1.2, t: 0, life: 260 + Math.random() * 320,
        sz: big ? 2.6 + Math.random() * 2.6 : 1.4 + Math.random() * 1.5, rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * 0.4, shape: Math.random() < 0.12 ? 2 : Math.random() < 0.5 ? 0 : 1, s: Math.random(), h: Math.random() * 360 });
    }
  }
  function flake(n, x, y, sz, rot, shape, s, h, col, alpha = 1) {
    n.save(); n.translate(x, y); n.rotate(rot); n.globalAlpha = alpha; n.fillStyle = glitShade(col, s, h);
    n.beginPath();
    if (shape === 2) { for (let i = 0; i < 10; i++) { const q = i % 2 ? sz * 0.45 : sz * 1.3, t = -Math.PI / 2 + (i * Math.PI) / 5; n.lineTo(Math.cos(t) * q, Math.sin(t) * q); } }
    else if (shape === 0) { for (let i = 0; i < 6; i++) { const t = (i * Math.PI) / 3; n.lineTo(Math.cos(t) * sz, Math.sin(t) * sz); } }
    else n.rect(-sz * 0.8, -sz * 0.8, sz * 1.6, sz * 1.6);
    n.closePath(); n.fill();
    n.fillStyle = 'rgba(255,255,255,.55)'; n.beginPath(); n.moveTo(-sz * 0.6, -sz * 0.6); n.lineTo(sz * 0.3, -sz * 0.5); n.lineTo(-sz * 0.5, sz * 0.2); n.closePath(); n.fill();
    if (s > 0.9) { n.fillStyle = '#fff'; n.globalAlpha = alpha * 0.9; n.fillRect(-sz * 2, -0.35, sz * 4, 0.7); n.fillRect(-0.35, -sz * 2, 0.7, sz * 4); }
    n.restore();
  }
  function drawJar(now) {
    const dpr = window.devicePixelRatio || 1; if (jarCv.width !== JW * dpr) { jarCv.width = JW * dpr; jarCv.height = JH * dpr; }
    jx.setTransform(dpr, 0, 0, dpr, 0, 0); jx.clearRect(0, 0, JW, JH);
    // cam gövde
    jx.save(); jx.beginPath(); roundRectPath(jx, 8, 30, JW - 16, JH - 34, 18);
    jx.fillStyle = 'rgba(235,240,255,.22)'; jx.fill(); jx.clip();
    G.inner.forEach((p) => { const tw = 0.6 + 0.4 * Math.sin(now / 90 + p.r * 7); flake(jx, p.x, p.y, 2.6, p.r, 1, p.s * tw, p.h + now / 30, G.col); });
    jx.restore();
    jx.strokeStyle = 'rgba(255,255,255,.75)'; jx.lineWidth = 2; jx.beginPath(); roundRectPath(jx, 8, 30, JW - 16, JH - 34, 18); jx.stroke();
    jx.fillStyle = 'rgba(255,255,255,.4)'; jx.beginPath(); roundRectPath(jx, 16, 42, 7, JH - 64, 4); jx.fill();
    // etiket
    jx.fillStyle = '#FFF6E4'; jx.beginPath(); roundRectPath(jx, 20, 74, JW - 40, 30, 5); jx.fill();
    jx.fillStyle = NAVY; jx.font = '700 13px "Familjen Grotesk"'; jx.textAlign = 'center'; jx.textBaseline = 'middle'; jx.fillText(S.glitter.toLocaleUpperCase(lang === 'tr' ? 'tr' : 'en'), JW / 2, 90);
    // delikli kapak
    const lg = jx.createLinearGradient(0, 4, 0, 32); lg.addColorStop(0, '#F4F6FA'); lg.addColorStop(0.5, '#B9BFCC'); lg.addColorStop(1, '#8A91A1');
    jx.fillStyle = lg; jx.beginPath(); roundRectPath(jx, 12, 4, JW - 24, 28, 7); jx.fill();
    jx.fillStyle = 'rgba(40,30,70,.55)'; for (let i = 0; i < 5; i++) { jx.beginPath(); jx.arc(26 + i * ((JW - 52) / 4), 13, 2.2, 0, Math.PI * 2); jx.fill(); }
    jx.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < 9; i++) jx.fillRect(16 + i * ((JW - 32) / 8), 20, 1.5, 10);
  }
  function glitLoop(now) {
    if (!G.on) return;
    const dt = Math.min(40, now - G.last) || 16; G.last = now;
    // kavanoz eli takip eder
    const px = G.x, py = G.y;
    { const mr = matRect(); G.tx = Math.max(-JW * 0.3, Math.min(mr.width - JW * 0.7, G.tx)); G.ty = Math.max(-JH * 0.3, Math.min(mr.height - JH * 0.6, G.ty)); }
    G.x += (G.tx - G.x) * (G.held ? 0.55 : 0.12); G.y += (G.ty - G.y) * (G.held ? 0.55 : 0.12);
    const nvx = (G.x - px) / dt * 16, nvy = (G.y - py) / dt * 16;
    const ax = nvx - G.vx, ay = nvy - G.vy; G.vx = nvx; G.vy = nvy;
    const jerk = Math.hypot(ax, ay);
    G.energy = G.energy * 0.86 + (G.held ? jerk : 0) * 0.14;
    const want = G.held ? 180 + Math.max(-28, Math.min(28, G.vx * 2.2)) : Math.max(-10, Math.min(10, G.vx * 1.5));
    G.ang += (want - G.ang) * 0.2;
    jarEl.style.transform = `translate(${G.x}px, ${G.y}px) rotate(${G.ang}deg)`;
    // içerideki sim: yerçekimi kavanozla birlikte döner, sarsıntı içini çalkalar
    const a = (G.ang * Math.PI) / 180, gx = Math.sin(a) * 0.35, gy = Math.cos(a) * 0.35;
    const ix = -(ax * Math.cos(a) + ay * Math.sin(a)) * 0.35, iy = -(-ax * Math.sin(a) + ay * Math.cos(a)) * 0.35;
    G.inner.forEach((p) => {
      p.vx = (p.vx + gx + ix + (Math.random() - 0.5) * 0.05) * 0.92; p.vy = (p.vy + gy + iy) * 0.92;
      p.x += p.vx; p.y += p.vy; p.r += p.vx * 0.05;
      if (p.x < 13) { p.x = 13; p.vx *= -0.4; } if (p.x > JW - 13) { p.x = JW - 13; p.vx *= -0.4; }
      if (p.y < 36) { p.y = 36; p.vy *= -0.4; } if (p.y > JH - 9) { p.y = JH - 9; p.vy *= -0.4; }
    });
    // dökülme: ters ve sallanırken
    if (G.held && G.ang > 120) { const n = Math.min(16, Math.floor(G.energy * 0.9 + Math.random())); if (G.energy > 1.2) emit(n); }
    drawJar(now);
    // uçan simler
    const r = matRect();
    fx.clearRect(0, 0, r.width, r.height);
    const br = stage.content.getBoundingClientRect();
    const keep = [];
    G.fly.forEach((p) => {
      p.t += dt; p.vx *= 0.93; p.vy *= 0.93; p.x += p.vx * dt / 16; p.y += p.vy * dt / 16; p.rot += p.spin;
      const k = Math.min(1, p.t / p.life);
      if (k >= 1) {
        const bx = (p.x + r.left - br.left) / view.scale, by = (p.y + r.top - br.top) / view.scale, F = fmt();
        if (bx >= 0 && by >= 0 && bx <= F.w && by <= F.h) G.landed.push({ x: p.x, y: p.y, bx, by, sz: p.sz / view.scale, rot: p.rot, shape: p.shape, s: p.s, h: p.h });
      } else keep.push(p);
      flake(fx, p.x, p.y, p.sz * (1 + (1 - k) * 0.9), p.rot, p.shape, p.s, p.h, G.col, 0.6 + k * 0.4);
    });
    G.fly = keep;
    G.landed.forEach((p) => flake(fx, p.x, p.y, p.sz * view.scale, p.rot, p.shape, p.s, p.h, G.col));
    if (G.landed.length > 2400) flushGlitter(false);
    G.raf = requestAnimationFrame(glitLoop);
  }
  // kâğıda düşen simleri yakın olanları bir araya toplayıp taşınabilir yığınlara çevir
  function flushGlitter(all) {
    if (all) G.fly = [];
    const pts = G.landed; G.landed = []; if (!pts.length) return;
    const F = fmt(), cell = Math.min(F.w, F.h) * 0.22, cells = new Map();
    pts.forEach((p) => { const key = Math.floor(p.bx / cell) + ',' + Math.floor(p.by / cell); if (!cells.has(key)) cells.set(key, []); cells.get(key).push(p); });
    cells.forEach((list) => {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      list.forEach((p) => { x0 = Math.min(x0, p.bx); y0 = Math.min(y0, p.by); x1 = Math.max(x1, p.bx); y1 = Math.max(y1, p.by); });
      const pad = 12, w = Math.max(30, x1 - x0 + pad * 2), h = Math.max(30, y1 - y0 + pad * 2), ox = x0 - pad, oy = y0 - pad;
      const parts = list.map((p) => [+((p.bx - ox) / w).toFixed(4), +((p.by - oy) / h).toFixed(4), +p.sz.toFixed(1), +p.rot.toFixed(2), p.shape, +p.s.toFixed(2), Math.round(p.h)]);
      const it = stickerItem({ kind: 'glitter', glit: G.col, parts, w, h, x: ox + w / 2, y: oy + h / 2 });
      state.items.push(it); mainLayer.add(makeNode(it));
    });
    mainLayer.batchDraw(); commit();
    fx.clearRect(0, 0, fxCv.width, fxCv.height);
  }
  on($('[data-glitbtn]'), 'click', () => glitOpen(!G.on));
  on($('[data-glitdone]'), 'click', () => glitOpen(false));
  on($('[data-gcols]'), 'click', (e) => { const b = e.target.closest('[data-gcol]'); if (!b) return; flushGlitter(false); G.col = b.dataset.gcol; $$('[data-gcol]').forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); });
  const glitRO = new ResizeObserver(() => { if (G.on) { sizeFx(); if (!G.held) restJar(); } }); glitRO.observe($('[data-mat]')); listeners.push(() => glitRO.disconnect());

  /* ---------- fosforlu kalem ---------- */
  // Kalemi al, kâğıda çiz: her çizgi saydam, taşınabilir bir parça olur.
  const hlRoot = $('[data-hl]'), hlCv = $('[data-hlcv]'), hlPen = $('[data-hlpen]'), hx = hlCv.getContext('2d');
  const H = { on: false, col: HL.yellow, size: 'mid', down: false, pts: [], start: null, shift: false, px: 0, py: 0 };
  const hlWidth = () => { const F = fmt(); return Math.min(F.w, F.h) * { thin: 0.022, mid: 0.038, thick: 0.06 }[H.size]; };
  function hlSizeCv() { const r = hlRoot.getBoundingClientRect(), dpr = window.devicePixelRatio || 1; hlCv.width = Math.round(r.width * dpr); hlCv.height = Math.round(r.height * dpr); hx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function hlPaintPen() { hlPen.querySelectorAll('[data-cap],[data-nib]').forEach((e) => e.setAttribute('fill', H.col)); }
  function hlOpen(open) {
    if (open && G.on) { BK.switching = true; glitOpen(false); BK.switching = false; }
    H.on = open; if (open) armBack(); else disarmBack(); hlRoot.hidden = !open; const b = $('[data-hlbtn]'); b.setAttribute('aria-pressed', String(open)); b.classList.toggle('is-on', open);
    if (open) { hlRoot.classList.remove('drawn'); hlSizeCv(); hlPaintPen(); hlPen.style.opacity = '0'; select(null); }
    else { H.down = false; H.pts = []; hx.clearRect(0, 0, hlCv.width, hlCv.height); }
  }
  const toBoard = (e) => { const br = stage.content.getBoundingClientRect(); return [(e.clientX - br.left) / view.scale, (e.clientY - br.top) / view.scale]; };
  function hlStrokePts() { return H.shift && H.pts.length > 2 ? [H.pts[0], H.pts[1], H.pts[H.pts.length - 2], H.pts[H.pts.length - 1]] : H.pts; }
  function hlPreview() {
    const r = hlRoot.getBoundingClientRect(), br = stage.content.getBoundingClientRect(), pts = hlStrokePts();
    hx.clearRect(0, 0, r.width, r.height); if (pts.length < 2) return;
    hx.save(); hx.translate(br.left - r.left, br.top - r.top); hx.scale(view.scale, view.scale);
    hx.globalAlpha = 0.5; hx.strokeStyle = H.col; hx.lineWidth = hlWidth(); hx.lineCap = 'butt'; hx.lineJoin = 'round';
    const one = pts.length === 2 ? [pts[0], pts[1], pts[0] + 0.5, pts[1]] : pts;
    hx.beginPath(); inkPath(hx, one, 1, 1); hx.stroke(); hx.restore();
  }
  function hlPen2(e) {
    const r = hlRoot.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, overTray = !!e.target.closest('.hl-tray');
    hlPen.style.opacity = overTray ? '0' : '1';
    hlPen.style.transform = `translate(${x - 20}px, ${y - 124}px) rotate(${H.down ? 20 : 30}deg)`;
  }
  on(hlRoot, 'pointerdown', (e) => {
    if (e.target.closest('.hl-tray') || e.button > 0) return;
    e.preventDefault(); try { hlRoot.setPointerCapture(e.pointerId); } catch (er) { /* sentetik olay */ }
    H.down = true; H.shift = e.shiftKey; const [bx, by] = toBoard(e); H.pts = [bx, by]; hlPen2(e); hlPreview();
  });
  on(hlRoot, 'pointermove', (e) => {
    hlPen2(e); if (!H.down) return;
    H.shift = e.shiftKey;
    const [bx, by] = toBoard(e), L = H.pts.length;
    if (Math.hypot(bx - H.pts[L - 2], by - H.pts[L - 1]) * view.scale < 2) return;
    H.pts.push(bx, by); hlPreview();
  });
  on(hlRoot, 'pointerleave', () => { if (!H.down) hlPen.style.opacity = '0'; });
  const hlEnd = (e) => {
    if (!H.down) return; H.down = false; if (e) hlPen2(e);
    let pts = hlStrokePts(); H.pts = [];
    if (pts.length === 2) pts = [pts[0], pts[1], pts[0] + 0.5, pts[1]];
    const lw = hlWidth(), pad = lw / 2 + 4;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]); }
    const ox = x0 - pad, oy = y0 - pad, w = x1 - x0 + pad * 2, h = y1 - y0 + pad * 2;
    const norm = pts.map((v, i) => +((i % 2 ? (v - oy) / h : (v - ox) / w)).toFixed(4));
    const it = stickerItem({ kind: 'ink', color: H.col, lw: +lw.toFixed(1), pts: norm, w, h, w0: w, h0: h, x: ox + w / 2, y: oy + h / 2 });
    state.items.push(it); mainLayer.add(makeNode(it)); mainLayer.batchDraw(); commit();
    hx.clearRect(0, 0, hlCv.width, hlCv.height); hlRoot.classList.add('drawn');
  };
  on(hlRoot, 'pointerup', hlEnd); on(hlRoot, 'pointercancel', hlEnd);
  on($('[data-hlbtn]'), 'click', () => hlOpen(!H.on));
  on($('[data-hldone]'), 'click', () => hlOpen(false));
  const hlPick = (col, btn) => { H.col = col; hlPaintPen(); $$('[data-hlcols] .glit-c').forEach((x) => { const onIt = x === btn; x.classList.toggle('is-on', onIt); if (x.tagName === 'BUTTON') x.setAttribute('aria-pressed', String(onIt)); }); };
  on($('[data-hlcols]'), 'click', (e) => { const b = e.target.closest('[data-hlcol]'); if (b) hlPick(b.dataset.hlcol, b); });
  on($('[data-hlcustom]'), 'input', (e) => hlPick(e.target.value, e.target.closest('.glit-c')));
  on($('[data-hlsizes]'), 'click', (e) => { const b = e.target.closest('[data-hlsize]'); if (!b) return; H.size = b.dataset.hlsize; $$('[data-hlsize]').forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); });
  const hlRO = new ResizeObserver(() => { if (H.on) hlSizeCv(); }); hlRO.observe($('[data-mat]')); listeners.push(() => hlRO.disconnect());

  /* ---------- birlikte düzenleme ---------- */
  // İki tarayıcı doğrudan bağlanır (WebRTC, PeerJS). PeerJS'in ücretsiz sunucusu yalnızca tanıştırır;
  // fotoğraflar ve değişiklikler bir tarayıcıdan ötekine doğrudan gider. Davet eden "ev sahibi"dir, mesajları diğerlerine o iletir.
  const PEER_V = '1.5.5';
  // dosya değiştirilirse tarayıcı çalıştırmaz (Subresource Integrity); sürüm değişirse bu da güncellenmeli
  const PEER_SRI = 'sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu';
  const CUR_COLS = ['#FF5A36', '#1E8C5A', '#6F55E8', '#E2AE2A', '#FF5FA6', '#3B9BFF'];
  const CO = { peer: null, role: null, room: null, conns: [], me: { name: '', color: CUR_COLS[(Math.random() * CUR_COLS.length) | 0] }, people: [], dragging: false, pending: null, lastMove: 0, lastCur: 0 };
  try { CO.me.name = localStorage.getItem('vtw-name') || ''; } catch (e) { /* */ }
  const coPop = $('[data-copop]'), coBtn = $('[data-cobtn]'), curLayer = $('[data-cursors]');
  const myName = () => CO.me.name.trim() || (CO.room && CO.peer && CO.peer.id === CO.room ? S.co.hostName : S.co.defaultName);
  function loadPeer() {
    if (window.Peer) return Promise.resolve(window.Peer);
    return new Promise((res, rej) => { const sc = document.createElement('script'); sc.integrity = PEER_SRI; sc.crossOrigin = 'anonymous'; sc.src = `https://cdn.jsdelivr.net/npm/peerjs@${PEER_V}/dist/peerjs.min.js`; sc.onload = () => res(window.Peer); sc.onerror = () => rej(new Error('peerjs')); document.head.appendChild(sc); });
  }
  const roomLink = () => { const u = new URL(location.href); u.search = ''; u.hash = 'atolye'; u.searchParams.set('oda', CO.room); return u.toString(); };
  function renderCo(stateName, extra) {
    CO.ui = stateName || CO.ui || 'idle';
    const n = CO.people.length;
    coBtn.classList.toggle('is-on', !!CO.role); coBtn.querySelector('[data-cocount]').textContent = CO.role && n > 1 ? String(n) : '';
    const people = CO.people.map((p) => `<li><i style="background:${safeCol(p.color)}"></i>${esc(p.name)}${p.me ? ` <small>(${S.co.you})</small>` : ''}</li>`).join('');
    const nameField = `<label class="ctl co-name"><span>${S.co.nameLabel}</span><input type="text" maxlength="20" data-coname value="${esc(CO.me.name)}" placeholder="${CO.role === 'host' ? S.co.hostName : S.co.defaultName}"></label>`;
    let h = `<h3>${S.co.title}</h3>`;
    if (CO.ui === 'idle') h += `<p>${S.co.intro}</p>${nameField}<button class="btn btn-post" data-cohost>${icon('link', 16)}<span>${S.co.create}</span></button><p class="co-note">${S.co.privacy}</p>`;
    else if (CO.ui === 'busy') h += `<p class="co-wait">${extra || S.co.connecting}</p>`;
    else if (CO.ui === 'host') h += `<p>${S.co.hostIntro}</p><div class="co-link"><input readonly value="${esc(roomLink())}" data-colink aria-label="${S.co.linkLabel}"><button class="opt" data-cocopy>${icon('copy', 15)} ${S.co.copy}</button></div>${nameField}<h4>${S.co.here}</h4><ul class="co-people">${people}</ul>${n < 2 ? `<p class="co-wait">${S.co.waiting}</p>` : ''}<button class="opt co-leave" data-coleave>${S.co.end}</button><p class="co-note">${S.co.hostNote}</p>`;
    else if (CO.ui === 'guest') h += `<p>${S.co.guestIntro}</p>${nameField}<h4>${S.co.here}</h4><ul class="co-people">${people}</ul><button class="opt co-leave" data-coleave>${S.co.leave}</button>`;
    else if (CO.ui === 'error') h += `<p class="co-err">${extra}</p><button class="btn btn-post" data-coreset>${S.co.tryAgain}</button>`;
    coPop.innerHTML = h;
  }
  function openCo(open) { coPop.hidden = !open; coBtn.setAttribute('aria-expanded', String(open)); if (open) { renderCo(); coPop.classList.toggle('pop-left', coBtn.getBoundingClientRect().left < window.innerWidth / 2); } }
  on(coBtn, 'click', () => openCo(coPop.hidden));
  on(coPop, 'input', (e) => { if (!e.target.matches('[data-coname]')) return; CO.me.name = e.target.value; try { localStorage.setItem('vtw-name', CO.me.name); } catch (er) { /* */ } const me = CO.people.find((p) => p.me); if (me) me.name = myName(); sendAll({ t: 'hi', name: myName(), color: CO.me.color }); });
  on(coPop, 'click', async (e) => {
    if (e.target.closest('[data-cohost]')) startHost();
    else if (e.target.closest('[data-cocopy]')) { const v = $('[data-colink]').value; try { await navigator.clipboard.writeText(v); toast(S.co.copied); } catch (er) { $('[data-colink]').select(); } }
    else if (e.target.closest('[data-coleave]')) leaveRoom(true);
    else if (e.target.closest('[data-coreset]')) { leaveRoom(false); renderCo('idle'); }
  });
  on(document, 'pointerdown', (e) => { if (!coPop.hidden && !coPop.contains(e.target) && !coBtn.contains(e.target)) openCo(false); });

  async function startHost() {
    renderCo('busy');
    try {
      const Peer = await loadPeer();
      // oda kodu tahmin edilemesin: kriptografik rastgele, 20 karakter (~103 bit)
      const abc = 'abcdefghijklmnopqrstuvwxyz0123456789', rnd = crypto.getRandomValues(new Uint8Array(20));
      CO.room = 'vtw27-' + Array.from(rnd, (b) => abc[b % 36]).join('');
      CO.peer = new Peer(CO.room);
      CO.peer.on('open', () => { CO.role = 'host'; CO.people = [{ pid: 'me', me: true, name: myName(), color: CO.me.color }]; renderCo('host'); });
      CO.peer.on('connection', (conn) => setupConn(conn));
      CO.peer.on('error', (er) => peerError(er));
      CO.peer.on('disconnected', () => { if (CO.peer && !CO.peer.destroyed) CO.peer.reconnect(); });
    } catch (er) { peerError(er); }
  }
  async function joinRoom(room) {
    openCo(true); renderCo('busy', S.co.joining);
    try {
      const Peer = await loadPeer();
      CO.room = room; CO.peer = new Peer();
      CO.peer.on('open', () => {
        const conn = CO.peer.connect(room, { reliable: true, metadata: { name: myName(), color: CO.me.color } });
        setupConn(conn);
        setTimeout(() => { if (CO.role !== 'guest' && CO.ui === 'busy') peerError({ type: 'peer-unavailable' }); }, 15000);
      });
      CO.peer.on('error', (er) => peerError(er));
    } catch (er) { peerError(er); }
  }
  function peerError(er) {
    console.warn('collab', er);
    const msg = er && er.type === 'peer-unavailable' ? S.co.errGone : er && er.type === 'browser-incompatible' ? S.co.errBrowser : S.co.errNet;
    leaveRoom(false); openCo(true); renderCo('error', msg);
  }
  function leaveRoom(notify) {
    if (notify) sendAll({ t: 'bye' });
    CO.conns.forEach((c) => { try { c.close(); } catch (e) { /* */ } });
    CO.conns = []; CO.role = null; CO.people = [];
    if (CO.peer) { try { CO.peer.destroy(); } catch (e) { /* */ } CO.peer = null; }
    curLayer.innerHTML = '';
    if (notify) { renderCo('idle'); toast(S.co.ended); }
    try { const u = new URL(location.href); if (u.searchParams.has('oda')) { u.searchParams.delete('oda'); history.replaceState(null, '', u.toString()); } } catch (e) { /* */ }
  }
  listeners.push(() => leaveRoom(false));
  // telefonda klavye açılınca yazı kutusu klavyenin altında kalmasın
  const onFocusIn = (e) => {
    if (!matchMedia('(pointer: coarse)').matches || !e.target.matches('input:not([type=range]):not([type=file]):not([type=checkbox]), textarea')) return;
    setTimeout(() => { try { e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (er) { /* */ } }, 320);
  };
  document.addEventListener('focusin', onFocusIn); listeners.push(() => document.removeEventListener('focusin', onFocusIn));

  function setupConn(conn) {
    conn._assets = new Set();
    conn.on('open', () => {
      CO.conns.push(conn);
      if (CO.peer.id === CO.room) {
        // ev sahibi: yeni gelene panoyu gönder
        const m = conn.metadata && typeof conn.metadata === 'object' ? conn.metadata : {};
        const nm = safeName(m.name) || S.co.defaultName;
        CO.people.push({ pid: conn.peer, name: nm, color: safeCol(m.color) });
        sendState([conn]); sendRoster(); renderCo('host'); toast(S.co.joined(nm));
      } else {
        CO.role = 'guest'; ACCT.draftId = null;
        conn.send({ t: 'hi', name: myName(), color: CO.me.color });
      }
    });
    conn.on('data', (d) => onMsg(conn, d));
    conn.on('close', () => {
      CO.conns = CO.conns.filter((c) => c !== conn);
      const cur = curLayer.querySelector(`[data-cur="${CSS.escape(conn.peer)}"]`); if (cur) cur.remove();
      if (CO.role === 'host') { const p = CO.people.find((x) => x.pid === conn.peer); CO.people = CO.people.filter((x) => x.pid !== conn.peer); sendRoster(); renderCo('host'); if (p) toast(S.co.left(p.name)); }
      else if (CO.role === 'guest') { leaveRoom(false); renderCo('idle'); toast(S.co.hostLeft); }
    });
    conn.on('error', (er) => console.warn('conn', er));
  }
  const sendAll = (msg, except) => CO.conns.forEach((c) => { if (c !== except && c.open) try { c.send(msg); } catch (e) { /* */ } });
  function sendRoster() { if (CO.role === 'host') sendAll({ t: 'roster', people: CO.people.map((p) => ({ pid: p.me ? CO.room : p.pid, name: p.name, color: p.color })) }); }
  // panodaki fotoğraf ve stickerlar karşı tarafta yoksa önce onları gönder
  function sendState(targets, except) {
    if (!CO.role && !(CO.peer && CO.peer.id === CO.room)) return;
    const snap = lastSnap, d = JSON.parse(snap), need = new Set();
    d.items.forEach((i) => { if (i.asset && assets[i.asset]) need.add(i.asset); });
    (targets || CO.conns).forEach((c) => {
      if (c === except || !c.open) return;
      const miss = [...need].filter((id) => !c._assets.has(id));
      miss.forEach((id) => { c.send({ t: 'asset', id, data: assets[id] }); c._assets.add(id); });
      c.send({ t: 'state', snap });
    });
  }
  // Karşıdan gelen her mesaj güvenilmez kabul edilir: biçimi, boyutu ve içeriği denetlenmeden kullanılmaz.
  async function onMsg(conn, d) {
    if (!d || typeof d !== 'object' || Array.isArray(d)) return;
    const fromHost = conn.peer === CO.room;
    if (d.t === 'asset') {
      if (!okId(d.id) || typeof d.data !== 'string' || d.data.length > 25e6 || !/^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,/.test(d.data)) return;
      conn._assets.add(d.id); if (!Object.hasOwn(assets, d.id)) await registerAsset(d.id, d.data); mainLayer.batchDraw(); return;
    }
    if (d.t === 'state') { const snap = cleanSnap(d.snap); if (!snap) return; applyRemote(snap); if (CO.role === 'host') sendState(null, conn); return; }
    if (d.t === 'move') { if (!okId(d.id) || ![d.x, d.y, d.r].every(Number.isFinite)) return; const m = { t: 'move', id: d.id, x: d.x, y: d.y, r: d.r }; liveRemote(m); if (CO.role === 'host') sendAll(m, conn); return; }
    if (d.t === 'item') { const it = cleanItem({ ...(d.it || {}), id: d.id }); if (!it) return; const m = { t: 'item', id: it.id, it }; liveRemote(m); if (CO.role === 'host') sendAll(m, conn); return; }
    if (d.t === 'cur') {
      if (typeof d.pid !== 'string' || d.pid.length > 64 || !Number.isFinite(d.x) || !Number.isFinite(d.y)) return;
      const m = { t: 'cur', pid: d.pid, name: safeName(d.name), color: safeCol(d.color), x: d.x, y: d.y }; showCursor(m); if (CO.role === 'host') sendAll(m, conn); return;
    }
    if (d.t === 'hi' && CO.role === 'host') { const p = CO.people.find((x) => x.pid === conn.peer); if (p) { p.name = safeName(d.name) || S.co.defaultName; p.color = safeCol(d.color); sendRoster(); renderCo(); } return; }
    if (d.t === 'roster' && CO.role === 'guest' && fromHost && Array.isArray(d.people)) {
      CO.people = d.people.slice(0, 20).filter((p) => p && typeof p.pid === 'string').map((p) => ({ pid: p.pid.slice(0, 64), name: safeName(p.name) || S.co.defaultName, color: safeCol(p.color), me: p.pid === CO.peer.id }));
      renderCo('guest'); return;
    }
    if (d.t === 'bye' && CO.role === 'guest' && fromHost) { leaveRoom(false); renderCo('idle'); toast(S.co.hostLeft); }
  }
  // pano anlık görüntüsünü denetle: bilinmeyen alanları ve tehlikeli değerleri at
  function cleanSnap(snap) {
    if (typeof snap !== 'string' || snap.length > 8e6) return null;
    let d; try { d = JSON.parse(snap); } catch (e) { return null; }
    if (!d || typeof d !== 'object' || !Object.hasOwn(FORMATS, d.format) || !Array.isArray(d.items) || d.items.length > 1500) return null;
    const bg = typeof d.bg === 'string' && /^[\w:#-]{1,40}$/.test(d.bg) ? d.bg : state.bg;
    const template = typeof d.template === 'string' && /^[\w-]{0,40}$/.test(d.template) ? d.template : state.template;
    return JSON.stringify({ ...d, format: d.format, bg, template, items: d.items.map(cleanItem).filter(Boolean) });
  }
  function applyRemote(snap) {
    if (CO.dragging) { CO.pending = snap; return; }
    if (snap === lastSnap) return;
    const d = JSON.parse(snap), prevFormat = state.format;
    Object.assign(state, { format: d.format, bg: d.bg, template: d.template, items: d.items });
    lastSnap = snap; if (selectedId && !byId(selectedId)) selectedId = null;
    renderAll(); syncChrome(); if (prevFormat !== state.format) fit();
    if (!insp.contains(document.activeElement)) renderInspector();
  }
  function liveRemote(d) {
    const it = byId(d.id); if (!it) return;
    if (d.t === 'move') { it.x = d.x; it.y = d.y; it.rotation = d.r; }
    else Object.assign(it, d.it);
    refreshItem(it);
  }
  // kendi değişikliklerimizi yay
  function coBroadcast() { if (CO.conns.length) sendState(); }
  function coLiveMove(g) {
    if (!CO.conns.length) return; const now = performance.now(); if (now - CO.lastMove < 33) return; CO.lastMove = now;
    sendAll({ t: 'move', id: g.id(), x: g.x(), y: g.y(), r: g.rotation() });
  }
  function coLiveItem(it) {
    if (!CO.conns.length) return; const now = performance.now(); if (now - CO.lastMove < 50) return; CO.lastMove = now;
    sendAll({ t: 'item', id: it.id, it: JSON.parse(JSON.stringify(it)) });
  }
  function coDragEnd() { CO.dragging = false; if (CO.pending) { const p = CO.pending; CO.pending = null; applyRemote(p); } }
  // imleçler
  on($('[data-mat]'), 'pointermove', (e) => {
    if (!CO.conns.length) return; const now = performance.now(); if (now - CO.lastCur < 45) return; CO.lastCur = now;
    const br = stage.content.getBoundingClientRect();
    sendAll({ t: 'cur', pid: CO.peer.id, name: myName(), color: CO.me.color, x: (e.clientX - br.left) / view.scale, y: (e.clientY - br.top) / view.scale });
  });
  function showCursor(d) {
    let el = curLayer.querySelector(`[data-cur="${CSS.escape(d.pid)}"]`);
    if (!el) { el = document.createElement('div'); el.className = 'co-cur'; el.dataset.cur = d.pid; el.innerHTML = `<svg viewBox="0 0 20 20" width="20" height="20"><path d="M3 2l13 7-6 1.6L7.2 17z" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg><span></span>`; curLayer.appendChild(el); }
    el.querySelector('path').setAttribute('fill', d.color); const lb = el.querySelector('span'); lb.textContent = d.name; lb.style.background = d.color;
    const mr = curLayer.getBoundingClientRect(), br = stage.content.getBoundingClientRect();
    el.style.transform = `translate(${br.left - mr.left + d.x * view.scale}px, ${br.top - mr.top + d.y * view.scale}px)`;
    el.classList.remove('is-idle'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.add('is-idle'), 4000);
  }
  // davet bağlantısıyla gelindiyse katıl
  const inviteRoom = (() => { try { const r = new URL(location.href).searchParams.get('oda'); return r && /^vtw27-[a-z0-9]{4,24}$/.test(r) ? r : null; } catch (e) { return null; } })();

  /* ---------- çalışma alanını temizle ---------- */
  on($('[data-reset]'), 'click', () => {
    applyTemplate(state.template || 'pul', { silent: true, fresh: true });
    commit(); toast(S.toast.resetDone, { label: S.undo, fn: undo });
  });

  /* ---------- şablonlar ---------- */
  const TT = S.tplText;
  function tplKit(W, H) {
    const portrait = H > W * 1.15; const u = Math.min(W, H) / 1080;
    // o.abs: dikey panoda yer değiştirmeden, verilen konuma koy
    const sw = (a, b, o) => (portrait && !(o && o.abs) ? [b, a] : [a, b]);
    const clean = (o) => { const c = Object.assign({}, o); delete c.abs; return c; };
    const P = (fx, fy, fw, fh, o = {}) => { [fx, fy] = sw(fx, fy, o); [fw, fh] = sw(fw, fh, o); const w = fw * W, h = fh * H; return photoItem(Object.assign({ x: fx * W + w / 2, y: fy * H + h / 2, w, h }, clean(o))); };
    const T = (fx, fy, text, o = {}) => {
      const topHalf = fy < 0.5;
      [fx, fy] = sw(fx, fy, o);
      const it = textItem(Object.assign({ text }, clean(o), { size: (o.size || 60) * u, width: (o.width || 0.4) * W }));
      delete it.center;
      const { W: tw, H: th } = measure(it);
      if (o.center && portrait && !o.abs) {
        // dikey panoda ortalı yazı yer değiştirmez: altta, ortada durur
        it.x = W / 2; it.y = topHalf ? H * 0.025 + th / 2 : H * 0.975 - th / 2;
        return it;
      }
      it.x = o.center ? fx * W : fx * W + tw / 2; it.y = o.center ? fy * H : fy * H + th / 2;
      return it;
    };
    const St = (fx, fy, kind, size, o = {}) => {
      [fx, fy] = sw(fx, fy, o); o = clean(o);
      const def = STICKERS.find((s) => s.kind === kind) || {}; const ratio = (def.h || 1) / (def.w || 1);
      return stickerItem(Object.assign({ kind, color: def.color, label: def.label, x: fx * W, y: fy * H, w: size * u, h: size * u * ratio }, o));
    };
    const N = (fx, fy, kind, size, text, o = {}) => {
      [fx, fy] = sw(fx, fy, o); o = clean(o);
      const def = NOTE_DEFS.find((s) => s.kind === kind) || {}; const ratio = (def.h || 1) / (def.w || 1);
      return noteItem(Object.assign({ kind, text, color: def.color, x: fx * W, y: fy * H, w: size * u, h: size * u * ratio }, o));
    };
    return { P, T, St, N, portrait };
  }
  const TEMPLATES = [
    { id: 'pul', bg: 'lilac', build(W, H) {
      const { P, T, St } = tplKit(W, H); const out = [];
      const rots = [-1.5, 1, -0.5, 2, -2, 1.2];
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) out.push(P(0.33 + c * 0.215, 0.08 + r * 0.44, 0.19, 0.38, { mask: 'stamp', frame: 'border', rotation: rots[r * 3 + c] }));
      if (H > W * 1.15) {
        // dikey pano: başlık ve cümle üst şeritte, pullar altta (koordinatlar T içinde yer değiştirir)
        out.push(T(0.04, 0.06, '2027', { font: 'poster', size: 220, width: 0.6, color: VERM }));
        out.push(T(0.2, 0.08, TT.pul, { font: 'grotesk', size: 50, width: 0.8, color: NAVY }));
        out.push(St(0.06, 0.8, 'sparkle', 80, { color: SAFF }));
        out.push(St(0.93, 0.88, 'heart', 90, { color: PINK, rotation: 12 }));
      } else {
        out.push(T(0.05, 0.08, '2027', { font: 'poster', size: 230, width: 0.26, color: VERM }));
        out.push(T(0.055, 0.36, TT.pul, { font: 'grotesk', size: 46, width: 0.22, color: NAVY }));
        out.push(St(0.27, 0.12, 'sparkle', 70, { color: SAFF }));
        out.push(St(0.07, 0.62, 'heart', 80, { color: PINK, rotation: -12 }));
      }
      out.push(St(0.2, 0.8, 'postmark', 330, { rotation: -9 }));
      return out;
    } },
    { id: 'dergi', bg: 'paper', build(W, H) {
      const { P, T, St, portrait } = tplKit(W, H);
      const a = { abs: true };
      return [
        P(0.35, 0.07, 0.3, 0.5), P(0.68, 0.07, 0.27, 0.3), P(0.68, 0.41, 0.27, 0.52), P(0.05, 0.62, 0.27, 0.31), P(0.35, 0.61, 0.3, 0.32),
        portrait ? T(0.06, 0.035, '2027', { ...a, font: 'poster', size: 230, width: 0.52, color: NAVY })
          : T(0.045, 0.06, '2027', { font: 'poster', size: 260, width: 0.3, color: NAVY }),
        portrait ? T(0.065, 0.17, TT.dergi, { ...a, font: 'italic', size: 50, width: 0.5, color: NAVY })
          : T(0.05, 0.37, TT.dergi, { font: 'italic', size: 54, width: 0.27, color: NAVY }),
        T(0.36, 0.585, TT.health, { font: 'mono', size: 26, style: 'label', bg: NAVY, color: STAMP, width: 0.2 }),
        T(0.69, 0.385, TT.travel, { font: 'mono', size: 26, style: 'label', bg: VERM, color: WHITE, width: 0.2 }),
        St(0.952, 0.07, 'sparkle', 90, { color: ULTRA }),
      ];
    } },
    { id: 'mantar', bg: 'cork', build(W, H) {
      const { P, N } = tplKit(W, H);
      const pol = (fx, fy, r) => P(fx, fy, 0.16, 0.25, { frame: 'polaroid', deco: 'pin', rotation: r });
      return [
        pol(0.05, 0.08, -4), pol(0.27, 0.05, 3), pol(0.49, 0.09, -2), pol(0.72, 0.06, 5),
        pol(0.08, 0.55, 3), P(0.31, 0.52, 0.2, 0.28, { frame: 'polaroid', deco: 'pin', rotation: -3 }), pol(0.57, 0.56, 4),
        N(0.86, 0.72, 'sticky', 270, TT.mantar, { rotation: 3 }),
      ];
    } },
    { id: 'kolaj', bg: 'kraft', build(W, H) {
      const { P, T, St } = tplKit(W, H);
      return [
        P(0.05, 0.08, 0.26, 0.42, { mask: 'torn', deco: 'tape', rotation: -3 }),
        P(0.31, 0.16, 0.2, 0.5, { mask: 'arch', frame: 'border', rotation: 2 }),
        P(0.55, 0.06, 0.19, 0.34, { mask: 'stamp', frame: 'border', rotation: 4 }),
        P(0.76, 0.27, 0.19, 0.34, { mask: 'circle', frame: 'border' }),
        P(0.08, 0.58, 0.22, 0.32, { mask: 'ticket', rotation: -2 }),
        P(0.56, 0.5, 0.17, 0.4, { mask: 'torn', deco: 'corners', rotation: -4, filter: 'warm' }),
        T(0.33, 0.74, TT.kolaj, { style: 'cutout', size: 62, width: 0.22 }),
        St(0.9, 0.12, 'burst', 170, { label: '2027' }), St(0.5, 0.71, 'arrow', 170, { rotation: 160 }),
      ];
    } },
    { id: 'sakin', bg: 'stamp', build(W, H) {
      const { P, T, St, portrait } = tplKit(W, H);
      if (portrait) {
        const a = { abs: true };
        return [
          T(0.5, 0.045, '2027', { ...a, font: 'poster', size: 70, width: 0.5, align: 'center', center: true, color: VERM }),
          P(0.08, 0.09, 0.4, 0.37, { ...a, mask: 'arch' }), P(0.52, 0.12, 0.4, 0.37, { ...a, mask: 'arch' }),
          P(0.08, 0.5, 0.4, 0.33, { ...a, mask: 'arch' }), P(0.52, 0.53, 0.4, 0.3, { ...a, mask: 'arch' }),
          T(0.5, 0.91, TT.sakin, { ...a, font: 'italic', size: 76, width: 0.8, align: 'center', center: true, color: NAVY }),
          St(0.88, 0.07, 'sparkle', 56, { ...a, color: VERM }), St(0.12, 0.87, 'sparkle', 40, { ...a, color: ULTRA }),
        ];
      }
      return [
        P(0.1, 0.17, 0.2, 0.55, { mask: 'arch' }), P(0.4, 0.11, 0.2, 0.61, { mask: 'arch' }), P(0.7, 0.17, 0.2, 0.55, { mask: 'arch' }),
        T(0.5, 0.06, '2027', { font: 'poster', size: 60, width: 0.5, align: 'center', center: true, color: VERM }),
        T(0.5, 0.86, TT.sakin, { font: 'italic', size: 76, width: 0.7, align: 'center', center: true, color: NAVY }),
        St(0.335, 0.2, 'sparkle', 56, { color: VERM }), St(0.665, 0.82, 'sparkle', 40, { color: ULTRA }),
      ];
    } },
    { id: 'gece', bg: 'night', build(W, H) {
      const { P, T, St, portrait } = tplKit(W, H);
      if (portrait) {
        const a = { abs: true };
        return [
          T(0.07, 0.03, '2027', { ...a, font: 'poster', size: 200, width: 0.6, color: SAFF }),
          P(0.07, 0.15, 0.48, 0.27, { ...a, mask: 'circle' }), P(0.6, 0.17, 0.33, 0.2, { ...a, mask: 'arch' }),
          P(0.07, 0.45, 0.4, 0.25, { ...a, mask: 'round', filter: 'cool' }), P(0.52, 0.42, 0.41, 0.17, { ...a, mask: 'circle', filter: 'cool' }),
          P(0.52, 0.62, 0.41, 0.17, { ...a, mask: 'round' }), P(0.07, 0.73, 0.4, 0.16, { ...a, mask: 'round', filter: 'cool' }),
          T(0.52, 0.83, TT.gece, { ...a, font: 'serif', size: 56, width: 0.42, color: STAMP }),
          St(0.88, 0.06, 'sparkle', 70, { ...a, color: SAFF }), St(0.5, 0.95, 'star', 60, { ...a, color: SAFF }), St(0.14, 0.95, 'sparkle', 36, { ...a, color: STAMP }),
        ];
      }
      return [
        P(0.07, 0.1, 0.24, 0.43, { mask: 'circle' }), P(0.38, 0.38, 0.22, 0.52, { mask: 'round', filter: 'cool' }), P(0.66, 0.08, 0.27, 0.4, { mask: 'arch' }),
        P(0.4, 0.06, 0.18, 0.28, { mask: 'circle', filter: 'cool' }), P(0.66, 0.74, 0.14, 0.2, { mask: 'round' }), P(0.82, 0.74, 0.14, 0.2, { mask: 'round', filter: 'cool' }),
        T(0.06, 0.64, '2027', { font: 'poster', size: 230, width: 0.3, color: SAFF }),
        T(0.67, 0.52, TT.gece, { font: 'serif', size: 56, width: 0.28, color: STAMP }),
        St(0.33, 0.12, 'sparkle', 70, { color: SAFF }), St(0.33, 0.6, 'star', 60, { color: SAFF }), St(0.62, 0.92, 'sparkle', 36, { color: STAMP }),
      ];
    } },
    { id: 'kareler', bg: 'grid', build(W, H) {
      const { P, T, portrait } = tplKit(W, H); const out = [];
      if (portrait) {
        const a = { abs: true }, g = 0.02, side = (0.88 - g * 2) / 3, gy = g * W / H, y0 = 0.2, sh = (0.86 - y0 - gy * 2) / 3;
        out.push(T(0.06, 0.05, TT.kareler, { ...a, font: 'grotesk', size: 92, width: 0.88, color: NAVY }));
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) out.push(P(0.06 + c * (side + g), y0 + r * (sh + gy), side, sh, { ...a, mask: 'rect', shadow: false }));
        out.push(T(0.06, 0.9, TT.karelerSub, { ...a, font: 'mono', size: 30, width: 0.88, style: 'highlight', bg: SAFF, color: NAVY }));
        return out;
      }
      const gx = 0.012, x0 = 0.36, cw = (0.6 - gx * 2) / 3, y0 = 0.08, ch = (0.84 - gx * 2 * (W / H)) / 3;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) out.push(P(x0 + c * (cw + gx), y0 + r * (ch + gx * (W / H)), cw, ch, { mask: 'rect', shadow: false }));
      out.push(T(0.05, 0.08, TT.kareler, { font: 'grotesk', size: 92, width: 0.27, color: NAVY }));
      out.push(T(0.05, 0.74, TT.karelerSub, { font: 'mono', size: 28, width: 0.25, style: 'highlight', bg: SAFF, color: NAVY }));
      return out;
    } },
    { id: 'kartpostal', bg: 'stamp', build(W, H) {
      const { P, T, St, portrait } = tplKit(W, H);
      if (portrait) {
        const a = { abs: true };
        return [
          P(0.06, 0.04, 0.43, 0.23, { ...a, frame: 'border', rotation: -1.5 }),
          P(0.51, 0.05, 0.43, 0.23, { ...a, frame: 'border', rotation: 1.5 }),
          P(0.06, 0.29, 0.43, 0.23, { ...a, frame: 'border', rotation: 1 }),
          P(0.51, 0.3, 0.43, 0.22, { ...a, frame: 'border', rotation: -1 }),
          St(0.5, 0.565, 'squiggle', 520, { ...a, color: ULTRA }),
          T(0.08, 0.6, TT.kartpostal, { ...a, font: 'hand', size: 68, width: 0.6, color: NAVY }),
          T(0.08, 0.81, TT.kartpostalImza, { ...a, font: 'hand', size: 50, width: 0.62, color: VERM }),
          St(0.83, 0.65, 'stamp', 200, { ...a, color: VERM, rotation: 8 }),
          P(0.72, 0.73, 0.2, 0.12, { ...a, mask: 'stamp', frame: 'border', rotation: 6 }),
          St(0.68, 0.93, 'postmark', 320, { ...a, rotation: -6 }),
        ];
      }
      return [
        P(0.04, 0.07, 0.21, 0.41, { frame: 'border', rotation: -2 }),
        P(0.27, 0.09, 0.21, 0.41, { frame: 'border', rotation: 2 }),
        P(0.04, 0.52, 0.21, 0.41, { frame: 'border', rotation: 1.5 }),
        P(0.27, 0.53, 0.21, 0.4, { frame: 'border', rotation: -1.5 }),
        St(0.535, 0.5, 'squiggle', 340, { rotation: 90, color: ULTRA }),
        St(0.88, 0.2, 'stamp', 190, { color: VERM, rotation: 8 }),
        St(0.69, 0.2, 'postmark', 300, { rotation: -6 }),
        T(0.58, 0.36, TT.kartpostal, { font: 'hand', size: 62, width: 0.36, color: NAVY }),
        T(0.58, 0.78, TT.kartpostalImza, { font: 'hand', size: 48, width: 0.26, color: VERM }),
        P(0.85, 0.6, 0.1, 0.22, { mask: 'stamp', frame: 'border', rotation: 6 }),
      ];
    } },
    { id: 'pasaport', bg: 'sky', build(W, H) {
      const { P, T, St, N } = tplKit(W, H);
      return [
        P(0.04, 0.08, 0.3, 0.32, { mask: 'ticket', rotation: -2 }),
        P(0.04, 0.48, 0.3, 0.32, { mask: 'ticket', rotation: 2 }),
        P(0.38, 0.06, 0.22, 0.5, { mask: 'stamp', frame: 'border', rotation: -3 }),
        P(0.68, 0.08, 0.24, 0.38, { frame: 'polaroid', deco: 'tape', rotation: 4, caption: TT.pasaportCap }),
        T(0.66, 0.62, TT.pasaport, { font: 'poster', size: 96, width: 0.3, upper: true, color: NAVY }),
        N(0.5, 0.8, 'ticket', 380, TT.pasaportNot, { rotation: -4 }),
        St(0.9, 0.84, 'stamp', 190, { color: VERM, rotation: -14 }),
        St(0.3, 0.9, 'arrow', 170, { color: NAVY, rotation: -8 }),
      ];
    } },
    { id: 'defter', bg: 'grid', build(W, H) {
      const { P, T, St, N } = tplKit(W, H);
      return [
        T(0.06, 0.07, TT.defter, { font: 'grotesk', size: 66, style: 'highlight', bg: SAFF, color: NAVY, width: 0.4 }),
        P(0.06, 0.24, 0.18, 0.33, { frame: 'polaroid', deco: 'tape', rotation: -3, caption: TT.defterCap }),
        P(0.28, 0.27, 0.18, 0.33, { frame: 'polaroid', deco: 'tape', tapeColor: PINK, rotation: 3 }),
        P(0.08, 0.68, 0.22, 0.26, { mask: 'round', deco: 'corners', tapeColor: MINT, rotation: 1 }),
        P(0.36, 0.68, 0.13, 0.24, { mask: 'circle', frame: 'border' }),
        N(0.74, 0.42, 'card', 540, '', { rotation: -2, size: 32 }),
        St(0.6, 0.83, 'check', 110, { color: EMER }),
        St(0.94, 0.86, 'star', 70, { color: SAFF }),
        St(0.52, 0.2, 'arrow', 150, { color: VERM, rotation: 15 }),
      ];
    } },
    { id: 'fanzin', bg: 'paper', build(W, H) {
      const { P, T, St } = tplKit(W, H);
      return [
        P(0.04, 0.06, 0.3, 0.5, { mask: 'torn', rotation: -4, filter: 'bw' }),
        P(0.31, 0.3, 0.22, 0.6, { mask: 'torn', rotation: 3, deco: 'tape', tapeColor: PINK }),
        P(0.58, 0.05, 0.24, 0.42, { frame: 'border', rotation: -2, filter: 'vivid' }),
        P(0.78, 0.46, 0.18, 0.44, { mask: 'torn', rotation: 5, filter: 'bw' }),
        T(0.05, 0.66, TT.fanzin, { style: 'cutout', size: 68, width: 0.24 }),
        T(0.57, 0.58, TT.fanzinSub, { font: 'mono', size: 28, style: 'label', bg: NAVY, color: STAMP, width: 0.2 }),
        St(0.91, 0.12, 'burst', 190, { label: TT.fanzinBurst, color: VERM }),
        St(0.54, 0.16, 'scribble', 200, { color: VERM }),
        St(0.66, 0.82, 'arrow', 160, { rotation: 200, color: NAVY }),
      ];
    } },
    { id: 'takvim', bg: 'stamp', build(W, H) {
      const { P, T, St, portrait } = tplKit(W, H); const out = [];
      if (portrait) {
        const a = { abs: true }, cw = 0.287, gx = 0.02, ch = 0.18, gy = 0.015, y0 = 0.2;
        for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
          const x = 0.05 + c * (cw + gx), y = y0 + r * (ch + gy);
          out.push(P(x, y, cw, ch, { ...a, mask: 'round', shadow: false }));
          out.push(T(x + 0.012, y + ch - 0.03, S.months[r * 3 + c], { ...a, font: 'mono', size: 24, style: 'label', bg: NAVY, color: STAMP, width: 0.26 }));
        }
        out.push(T(0.05, 0.025, '2027', { ...a, font: 'poster', size: 200, width: 0.6, color: VERM }));
        out.push(T(0.055, 0.135, TT.takvim, { ...a, font: 'grotesk', size: 46, width: 0.7, color: NAVY }));
        out.push(St(0.86, 0.08, 'sun', 170, { ...a, color: SAFF }));
        return out;
      }
      const x0 = 0.3, cw = 0.155, gx = 0.012, y0 = 0.06, ch = 0.27, gy = 0.035;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        const x = x0 + c * (cw + gx), y = y0 + r * (ch + gy);
        out.push(P(x, y, cw, ch, { mask: 'round', shadow: false }));
        out.push(T(x + 0.008, y + ch - 0.075, S.months[r * 4 + c], { font: 'mono', size: 22, style: 'label', bg: NAVY, color: STAMP, width: 0.12 }));
      }
      out.push(T(0.04, 0.07, '2027', { font: 'poster', size: 200, width: 0.24, color: VERM }));
      out.push(T(0.045, 0.32, TT.takvim, { font: 'grotesk', size: 46, width: 0.22, color: NAVY }));
      out.push(St(0.13, 0.78, 'sun', 160, { color: SAFF }));
      return out;
    } },
    { id: 'galaksi', bg: 'night', build(W, H) {
      const { P, T, St, portrait } = tplKit(W, H);
      return [
        P(0.07, 0.12, 0.26, 0.46, { mask: 'circle' }),
        P(0.42, 0.5, 0.15, 0.27, { mask: 'circle' }),
        P(0.62, 0.08, 0.2, 0.36, { mask: 'circle', filter: 'cool' }),
        P(0.83, 0.58, 0.1, 0.18, { mask: 'circle' }),
        portrait ? T(0.07, 0.885, TT.galaksi, { abs: true, font: 'serif', size: 84, width: 0.5, color: STAMP })
          : T(0.06, 0.7, TT.galaksi, { font: 'serif', size: 88, width: 0.34, color: STAMP }),
        St(0.38, 0.2, 'star', 60, { color: SAFF }),
        St(0.57, 0.42, 'sparkle', 40, { color: STAMP }),
        St(0.9, 0.18, 'sparkle', 70, { color: SAFF }),
        St(0.62, 0.9, 'star', 44, { color: PINK }),
        St(0.36, 0.88, 'sparkle', 30, { color: STAMP }),
        St(0.95, 0.44, 'star', 36, { color: MINT }),
        St(0.5, 0.32, 'squiggle', 160, { color: ULTRA, rotation: -20 }),
      ];
    } },
    { id: 'ruya', bg: 'blush', build(W, H) {
      const { P, T, St, N, portrait } = tplKit(W, H); const ROSE = '#B04A6E'; const a = { abs: true };
      return [
        St(0.12, 0.2, 'lace', 330, { rotation: 8 }),
        P(0.04, 0.07, 0.2, 0.44, { frame: 'polaroid', deco: 'tape', tapeColor: '#F2B5C4', rotation: -5, filter: 'faded', caption: TT.ruyaCap }),
        P(0.27, 0.05, 0.19, 0.3, { mask: 'torn', filter: 'warm', rotation: 3 }),
        P(0.49, 0.08, 0.17, 0.38, { mask: 'arch', frame: 'border', rotation: -2, filter: 'faded' }),
        P(0.7, 0.05, 0.25, 0.32, { frame: 'border', deco: 'corners', rotation: 3, filter: 'warm' }),
        P(0.06, 0.58, 0.18, 0.34, { mask: 'stamp', frame: 'border', rotation: 3 }),
        P(0.27, 0.42, 0.22, 0.46, { frame: 'polaroid', deco: 'pin', rotation: -3, filter: 'faded' }),
        P(0.53, 0.53, 0.15, 0.3, { mask: 'heart', rotation: 6 }),
        portrait ? N(0.66, 0.9, 'ticket', 300, TT.ruyaTicket, { ...a, rotation: -6, color: '#F6D6DE' })
          : N(0.84, 0.5, 'ticket', 330, TT.ruyaTicket, { rotation: -6, color: '#F6D6DE' }),
        portrait ? T(0.46, 0.715, TT.ruya, { ...a, font: 'hand', size: 60, width: 0.5, color: ROSE, rotation: -3 })
          : T(0.71, 0.64, TT.ruya, { font: 'hand', size: 64, width: 0.26, color: ROSE, rotation: -3 }),
        St(0.47, 0.37, 'bow', 150, { color: '#F2A7B8', rotation: -10 }),
        St(0.21, 0.08, 'bow', 110, { color: '#F7C6D3', rotation: 12 }),
        St(0.93, 0.88, 'heart', 70, { color: ROSE }),
        St(0.52, 0.9, 'flower', 80, { color: '#F7C6D3' }),
        St(0.68, 0.43, 'sparkle', 46, { color: WHITE }),
        St(0.96, 0.32, 'postmark', 240, { color: ROSE, rotation: -12, opacity: 0.8 }),
      ];
    } },
    { id: 'peri', bg: 'moss', build(W, H) {
      const { P, T, St, portrait } = tplKit(W, H); const FOREST = '#2F4A2A'; const a = { abs: true };
      return [
        portrait ? St(0.9, 0.07, 'fern', 300, { ...a, color: '#5F7F45', rotation: 20 }) : St(0.045, 0.3, 'fern', 360, { color: '#5F7F45', rotation: -12 }),
        St(0.96, 0.3, 'fern', 300, { color: '#4E6B3A', rotation: 160 }),
        P(0.08, 0.08, 0.24, 0.58, { mask: 'arch', frame: 'border', filter: 'warm' }),
        P(0.36, 0.06, 0.2, 0.36, { mask: 'torn', filter: 'faded', rotation: 2 }),
        P(0.6, 0.1, 0.15, 0.27, { mask: 'circle', frame: 'border' }),
        P(0.36, 0.48, 0.17, 0.42, { mask: 'arch', filter: 'warm', rotation: -2 }),
        P(0.57, 0.46, 0.24, 0.32, { mask: 'torn', deco: 'tape', tapeColor: '#C9B98C', rotation: 3, filter: 'faded' }),
        P(0.79, 0.06, 0.16, 0.36, { frame: 'polaroid', rotation: 5, caption: TT.periCap }),
        portrait ? T(0.06, 0.012, TT.peri, { ...a, font: 'italic', size: 46, width: 0.62, color: FOREST })
          : T(0.07, 0.75, TT.peri, { font: 'italic', size: 58, width: 0.26, color: FOREST }),
        St(0.85, 0.86, 'mushroom', 150, { color: '#E07A5F' }),
        St(0.92, 0.82, 'mushroom', 100, { color: '#EFA48B', rotation: 8 }),
        St(0.31, 0.9, 'mushroom', 90, { color: '#D9826B', rotation: -6 }),
        St(0.57, 0.38, 'butterfly', 150, { color: '#F4B183', rotation: -14 }),
        St(0.86, 0.56, 'butterfly', 100, { color: '#E8C3A0', rotation: 16 }),
        St(0.33, 0.43, 'sparkle', 46, { color: '#FFF6E4' }),
        St(0.74, 0.88, 'sparkle', 36, { color: '#FFF6E4' }),
        St(0.55, 0.06, 'sparkle', 30, { color: SAFF }),
      ];
    } },
    { id: 'ana', bg: 'linen', build(W, H) {
      const { P, T, St, portrait } = tplKit(W, H); const INK = '#1B1714', CAMEL = '#A9784B';
      const a = { abs: true };
      if (portrait) {
        return [
          T(0.06, 0.03, TT.ana, { ...a, font: 'serif', size: 104, width: 0.9, color: INK }),
          T(0.065, 0.115, TT.anaSub, { ...a, font: 'mono', size: 26, width: 0.8, color: CAMEL, upper: true }),
          P(0.06, 0.16, 0.56, 0.46, { ...a, filter: 'bw', shadow: false }),
          P(0.65, 0.16, 0.29, 0.22, { ...a, filter: 'warm', shadow: false }),
          P(0.65, 0.4, 0.29, 0.22, { ...a, mask: 'arch', filter: 'faded', shadow: false }),
          P(0.06, 0.64, 0.29, 0.22, { ...a, filter: 'warm', shadow: false }),
          P(0.37, 0.64, 0.57, 0.22, { ...a, filter: 'bw', shadow: false }),
          T(0.06, 0.885, TT.anaQuote, { ...a, font: 'italic', size: 48, width: 0.88, color: INK }),
        ];
      }
      return [
        T(0.045, 0.06, TT.ana, { font: 'serif', size: 118, width: 0.42, color: INK }),
        T(0.05, 0.33, TT.anaSub, { font: 'mono', size: 26, width: 0.38, color: CAMEL, upper: true }),
        P(0.05, 0.42, 0.18, 0.5, { filter: 'bw', shadow: false }),
        P(0.25, 0.42, 0.17, 0.24, { filter: 'warm', shadow: false }),
        P(0.25, 0.68, 0.17, 0.24, { mask: 'circle', filter: 'faded', shadow: false }),
        P(0.46, 0.06, 0.25, 0.86, { filter: 'bw', shadow: false }),
        P(0.74, 0.06, 0.21, 0.4, { filter: 'warm', shadow: false }),
        P(0.74, 0.49, 0.21, 0.24, { mask: 'arch', filter: 'faded', shadow: false }),
        T(0.74, 0.79, TT.anaQuote, { font: 'italic', size: 44, width: 0.22, color: INK }),
        St(0.43, 0.08, 'sparkle', 34, { color: CAMEL }),
      ];
    } },
    { id: 'delulu', bg: 'y2k', build(W, H) {
      const { P, T, St, portrait } = tplKit(W, H); const ICE = '#8EC0FF', HOT = '#FF6EC7'; const a = { abs: true };
      return [
        P(0.3, 0.06, 0.155, 0.42, { mask: 'round', frame: 'border', filter: 'cool', rotation: -2 }),
        P(0.47, 0.08, 0.155, 0.42, { mask: 'round', frame: 'border', filter: 'vivid', rotation: 2 }),
        P(0.3, 0.52, 0.155, 0.42, { mask: 'round', frame: 'border', filter: 'vivid', rotation: 1.5 }),
        P(0.47, 0.54, 0.155, 0.4, { mask: 'round', frame: 'border', filter: 'cool', rotation: -1.5 }),
        P(0.04, 0.42, 0.22, 0.4, { mask: 'round', filter: 'vivid', rotation: -4 }),
        P(0.66, 0.5, 0.16, 0.36, { mask: 'heart', filter: 'vivid', rotation: 5 }),
        P(0.82, 0.1, 0.14, 0.3, { mask: 'circle', frame: 'border', filter: 'cool' }),
        portrait ? St(0.22, 0.2, 'window', 360, { ...a, color: '#1E5BFF', label: TT.deluluWin, rotation: -3 }) : St(0.15, 0.2, 'window', 360, { color: '#1E5BFF', label: TT.deluluWin, rotation: -3 }),
        St(0.75, 0.38, 'window', 300, { color: HOT, label: TT.deluluWin2, label2: 'dreams.exe', rotation: 4 }),
        portrait ? T(0.06, 0.02, TT.delulu, { ...a, font: 'poster', size: 92, width: 0.32, color: ICE, upper: true })
          : T(0.04, 0.85, TT.delulu, { font: 'poster', size: 72, width: 0.3, color: ICE, upper: true }),
        St(0.9, 0.82, 'burst', 170, { color: HOT, label: '2027' }),
        St(0.66, 0.08, 'butterfly', 120, { color: ICE, rotation: 12 }),
        St(0.27, 0.6, 'heart', 70, { color: HOT }),
        St(0.63, 0.9, 'star', 60, { color: ICE }),
        St(0.94, 0.5, 'sparkle', 60, { color: WHITE }),
        St(0.29, 0.08, 'sparkle', 46, { color: ICE }),
        St(0.05, 0.08, 'sparkle', 36, { color: WHITE }),
      ];
    } },
    { id: 'entel', bg: 'academia', build(W, H) {
      const { P, T, St, N, portrait } = tplKit(W, H); const PARCH = '#EADCC2', GOLD = '#C9A45C';
      return [
        P(0.04, 0.06, 0.2, 0.5, { mask: 'arch', filter: 'warm' }),
        P(0.27, 0.06, 0.2, 0.3, { mask: 'torn', filter: 'bw', rotation: -2 }),
        P(0.5, 0.05, 0.22, 0.4, { frame: 'border', filter: 'faded', rotation: 2 }),
        P(0.75, 0.07, 0.21, 0.32, { mask: 'torn', filter: 'warm', rotation: -3 }),
        P(0.04, 0.62, 0.15, 0.32, { frame: 'polaroid', filter: 'bw', rotation: -4 }),
        P(0.22, 0.42, 0.22, 0.5, { filter: 'warm', rotation: 1.5, deco: 'tape', tapeColor: '#C9B98C' }),
        P(0.74, 0.46, 0.22, 0.46, { mask: 'arch', filter: 'faded' }),
        N(0.6, 0.62, 'card', 500, (portrait ? TT.entelCap + '\n\n' : '') + TT.entel + '\n\n' + TT.entelList, { color: PARCH, rotation: -2, size: 30 }),
        ...(portrait ? [] : [T(0.48, 0.88, TT.entelCap, { font: 'italic', size: 44, width: 0.25, color: GOLD })]),
        St(0.47, 0.42, 'moon', 80, { color: GOLD }),
        St(0.27, 0.38, 'sparkle', 36, { color: GOLD }),
        St(0.97, 0.44, 'star', 36, { color: GOLD }),
      ];
    } },
    { id: 'yumusak', bg: 'ballet', build(W, H) {
      const { P, T, St, portrait } = tplKit(W, H); const ROSE = '#B04A6E', SATIN = '#F2B8C2'; const a = { abs: true };
      return [
        P(0.05, 0.07, 0.22, 0.56, { mask: 'arch', filter: 'faded' }),
        P(0.3, 0.06, 0.26, 0.38, { mask: 'round', filter: 'faded' }),
        P(0.6, 0.08, 0.17, 0.4, { frame: 'polaroid', deco: 'tape', tapeColor: SATIN, rotation: 3 }),
        P(0.8, 0.12, 0.15, 0.3, { mask: 'heart', filter: 'warm' }),
        P(0.3, 0.5, 0.16, 0.42, { mask: 'arch', filter: 'faded' }),
        P(0.5, 0.56, 0.2, 0.36, { mask: 'round', filter: 'warm', rotation: -2 }),
        P(0.74, 0.5, 0.21, 0.3, { mask: 'torn', filter: 'faded' }),
        portrait ? T(0.66, 0.035, TT.yumusak, { ...a, font: 'italic', size: 72, width: 0.3, color: ROSE })
          : T(0.06, 0.7, TT.yumusak, { font: 'italic', size: 78, width: 0.24, color: ROSE }),
        portrait ? T(0.66, 0.15, TT.yumusakSub, { ...a, font: 'hand', size: 42, width: 0.3, color: ROSE })
          : T(0.06, 0.86, TT.yumusakSub, { font: 'hand', size: 44, width: 0.24, color: ROSE }),
        St(0.29, 0.06, 'bow', 140, { color: SATIN, rotation: -8 }),
        St(0.47, 0.5, 'bow', 110, { color: '#F7D0D8', rotation: 10 }),
        portrait ? St(0.5, 0.975, 'pearls', 280, a) : St(0.86, 0.88, 'pearls', 280, { rotation: 6 }),
        St(0.6, 0.46, 'heart', 60, { color: WHITE }),
        St(0.96, 0.46, 'heart', 46, { color: ROSE }),
        St(0.92, 0.07, 'sparkle', 46, { color: WHITE }),
        ...(portrait ? [] : [St(0.07, 0.62, 'lace', 140, { rotation: 10, opacity: 0.9 })]),
      ];
    } },
    { id: 'thatgirl', bg: 'linen', build(W, H) {
      const { P, T, St, N, portrait } = tplKit(W, H); const a = { abs: true }; const INK = '#2B2622', SAGE = '#8A9A7B';
      if (portrait) {
        return [
          T(0.07, 0.035, TT.thatgirl, { ...a, font: 'serif', size: 86, width: 0.86, color: INK }),
          P(0.07, 0.15, 0.42, 0.24, { ...a, mask: 'round', filter: 'faded' }), P(0.51, 0.15, 0.42, 0.24, { ...a, mask: 'round', filter: 'warm' }),
          P(0.07, 0.41, 0.42, 0.24, { ...a, mask: 'round', filter: 'warm' }), P(0.51, 0.41, 0.42, 0.24, { ...a, mask: 'round', filter: 'faded' }),
          P(0.07, 0.67, 0.42, 0.26, { ...a, mask: 'arch', filter: 'faded' }),
          St(0.5, 0.965, 'check', 60, { ...a, color: SAGE }),
        ];
      }
      return [
        T(0.05, 0.08, TT.thatgirl, { font: 'serif', size: 96, width: 0.3, color: INK }),
        P(0.34, 0.07, 0.19, 0.4, { mask: 'round', filter: 'faded' }), P(0.55, 0.07, 0.19, 0.4, { mask: 'round', filter: 'warm' }),
        P(0.34, 0.51, 0.19, 0.42, { mask: 'round', filter: 'warm' }), P(0.55, 0.51, 0.19, 0.42, { mask: 'arch', filter: 'faded' }),
        P(0.05, 0.5, 0.25, 0.43, { mask: 'round', filter: 'faded' }),
        St(0.78, 0.9, 'check', 70, { color: SAGE }),
      ];
    } },
    { id: 'oldmoney', bg: 'racing', build(W, H) {
      const { P, T, St, portrait } = tplKit(W, H); const a = { abs: true }; const CREAM = '#F1E8D6', GOLD = '#C9A45C';
      return [
        P(0.05, 0.08, 0.2, 0.5, { frame: 'border', filter: 'warm' }),
        P(0.28, 0.08, 0.24, 0.36, { frame: 'border', filter: 'faded' }),
        P(0.55, 0.08, 0.17, 0.52, { mask: 'arch', frame: 'border', filter: 'bw' }),
        P(0.75, 0.08, 0.2, 0.3, { frame: 'border', filter: 'warm' }),
        P(0.28, 0.5, 0.24, 0.42, { frame: 'border', filter: 'bw' }),
        P(0.75, 0.44, 0.2, 0.48, { frame: 'border', filter: 'faded' }),
        portrait ? T(0.07, 0.006, TT.oldmoney, { ...a, font: 'italic', size: 54, width: 0.56, color: CREAM })
          : T(0.05, 0.66, TT.oldmoney, { font: 'italic', size: 60, width: 0.2, color: CREAM }),
        St(0.27, 0.06, 'sparkle', 36, { color: GOLD }),
      ];
    } },
    { id: 'kiraz', bg: 'gingham', build(W, H) {
      const { P, T, St, N, portrait } = tplKit(W, H); const a = { abs: true }; const RED = '#C81E3A';
      return [
        P(0.05, 0.08, 0.2, 0.46, { frame: 'polaroid', deco: 'tape', tapeColor: '#F2B5C4', rotation: -4 }),
        P(0.28, 0.12, 0.2, 0.34, { mask: 'heart', rotation: 4 }),
        P(0.51, 0.06, 0.22, 0.44, { frame: 'film', rotation: 2 }),
        P(0.76, 0.1, 0.19, 0.42, { frame: 'polaroid', deco: 'pin', rotation: 5 }),
        P(0.08, 0.6, 0.18, 0.32, { mask: 'circle', frame: 'border' }),
        P(0.3, 0.55, 0.22, 0.38, { frame: 'border', deco: 'corners', tapeColor: '#F2B5C4', rotation: -2 }),
        P(0.56, 0.58, 0.17, 0.34, { mask: 'arch', frame: 'border', rotation: 2 }),
        portrait ? T(0.06, 0.94, TT.kiraz, { ...a, font: 'hand', size: 70, width: 0.6, color: RED, rotation: -3 })
          : T(0.76, 0.62, TT.kiraz, { font: 'hand', size: 70, width: 0.2, color: RED, rotation: -4 }),
        St(0.25, 0.52, 'cherry', 140, { rotation: -10 }),
        St(0.92, 0.9, 'cherry', 110, { rotation: 12 }),
        St(0.49, 0.05, 'bow', 120, { color: '#E8506A', rotation: 8 }),
        St(0.75, 0.94, 'heart', 60, { color: RED }),
        St(0.04, 0.55, 'heart', 44, { color: '#F2B5C4' }),
      ];
    } },
    { id: 'film', bg: 'night', build(W, H) {
      const { P, T, St, N, portrait } = tplKit(W, H); const a = { abs: true };
      if (portrait) {
        const out = [];
        for (let i = 0; i < 4; i++) out.push(P(0.12 + (i % 2) * 0.06, 0.04 + i * 0.235, 0.7, 0.16, { ...a, frame: 'film', filter: i % 2 ? 'warm' : 'bw', rotation: i % 2 ? 1.5 : -1.5 }));
        out.push(N(0.5, 0.96, 'clipping', 520, TT.film, { ...a, rotation: -2 }));
        out.push(St(0.9, 0.24, 'cd', 170, a));
        out.push(St(0.1, 0.5, 'star', 50, { ...a, color: SAFF }));
        return out;
      }
      return [
        P(0.03, 0.1, 0.2, 0.36, { frame: 'film', filter: 'bw', rotation: -2 }),
        P(0.27, 0.14, 0.2, 0.36, { frame: 'film', filter: 'warm', rotation: 1 }),
        P(0.51, 0.1, 0.2, 0.36, { frame: 'film', filter: 'faded', rotation: -1 }),
        P(0.75, 0.14, 0.2, 0.36, { frame: 'film', filter: 'bw', rotation: 2 }),
        P(0.16, 0.56, 0.22, 0.34, { frame: 'film', filter: 'warm', rotation: 1.5 }),
        P(0.62, 0.56, 0.22, 0.34, { frame: 'film', filter: 'faded', rotation: -1.5 }),
        N(0.5, 0.8, 'clipping', 420, TT.film, { rotation: -2 }),
        St(0.92, 0.82, 'cd', 180),
        St(0.07, 0.86, 'star', 60, { color: SAFF }),
        St(0.5, 0.58, 'sparkle', 46, { color: STAMP }),
      ];
    } },
    { id: 'fotokabin', bg: 'pink', build(W, H) {
      const { P, T, St, portrait } = tplKit(W, H); const a = { abs: true }; const out = [];
      const L = portrait ? { xs: [0.05, 0.37, 0.69], y: 0.04, sw: 0.26, sh: 0.72 } : { xs: [0.06, 0.25, 0.44], y: 0.07, sw: 0.15, sh: 0.86 };
      const fh = (L.sh - 0.035) / 4 - 0.008;
      const fl = ['bw', 'none', 'bw', 'warm'];
      L.xs.forEach((x, si) => {
        out.push(St(x + L.sw / 2, L.y + L.sh / 2, 'paper', 100, { ...a, w: L.sw * W, h: L.sh * H }));
        for (let i = 0; i < 4; i++) out.push(P(x + 0.012, L.y + 0.018 + i * (fh + 0.008), L.sw - 0.024, fh, { ...a, shadow: false, filter: fl[(i + si) % 4] }));
        out.push(St(x + L.sw / 2, L.y, 'tape', 170, { ...a, color: si === 1 ? SAFF : '#F2B5C4', rotation: si % 2 ? 4 : -4 }));
      });
      if (portrait) {
        out.push(T(0.06, 0.79, TT.fotokabin, { ...a, font: 'hand', size: 110, width: 0.88, color: NAVY, rotation: -2 }));
        out.push(St(0.9, 0.86, 'heart', 90, { ...a, color: VERM }));
      } else {
        out.push(T(0.66, 0.2, TT.fotokabin, { ...a, font: 'hand', size: 120, width: 0.3, color: NAVY, rotation: -3 }));
        out.push(St(0.88, 0.8, 'heart', 110, { ...a, color: VERM, rotation: 8 }));
        out.push(St(0.7, 0.84, 'star', 80, { ...a, color: SAFF }));
      }
      out.push(St(portrait ? 0.95 : 0.95, portrait ? 0.78 : 0.12, 'sparkle', 60, { ...a, color: WHITE }));
      return out;
    } },
    { id: 'palet', bg: 'linen', build(W, H) {
      const { P, T, St, portrait } = tplKit(W, H); const a = { abs: true }; const INK = '#2B2622'; const out = [];
      const cols = ['#E9D8C4', '#A7C4B5', '#D98E73', '#6F7D5C', '#2F3A56'];
      if (portrait) {
        out.push(T(0.07, 0.03, TT.palet, { ...a, font: 'serif', size: 82, width: 0.86, color: INK }));
        out.push(T(0.072, 0.105, TT.paletSub, { ...a, font: 'mono', size: 24, width: 0.86, color: INK, upper: true }));
        [0.15, 0.38, 0.61].forEach((y, r) => [0.06, 0.52].forEach((x, c) => out.push(P(x, y, 0.42, 0.21, { ...a, shadow: false, filter: (r + c) % 2 ? 'warm' : 'faded' }))));
        cols.forEach((col, i) => out.push(St(0.14 + i * 0.18, 0.9, 'swatch', 170, { ...a, color: col, label: TT.paletWords[i], rotation: (i % 2 ? 3 : -3) })));
      } else {
        [0.06, 0.39].forEach((y, r) => [0.05, 0.27, 0.49].forEach((x, c) => out.push(P(x, y, 0.2, 0.3, { ...a, shadow: false, filter: (r + c) % 2 ? 'warm' : 'faded' }))));
        out.push(T(0.73, 0.07, TT.palet, { ...a, font: 'serif', size: 76, width: 0.24, color: INK }));
        out.push(T(0.732, 0.33, TT.paletSub, { ...a, font: 'mono', size: 22, width: 0.22, color: INK, upper: true }));
        out.push(P(0.73, 0.44, 0.22, 0.5, { ...a, mask: 'arch', shadow: false, filter: 'faded' }));
        cols.forEach((col, i) => out.push(St(0.1 + i * 0.1, 0.86, 'swatch', 150, { ...a, color: col, label: TT.paletWords[i], rotation: (i % 2 ? 3 : -3) })));
      }
      return out;
    } },
    { id: 'seyahat', bg: 'topo', build(W, H) {
      const { P, T, St, N, portrait } = tplKit(W, H); const a = { abs: true };
      if (portrait) {
        return [
          T(0.06, 0.02, TT.seyahat, { ...a, font: 'poster', size: 92, width: 0.7, color: VERM, upper: true }),
          St(0.86, 0.05, 'plane', 200, { ...a, color: NAVY }),
          P(0.06, 0.12, 0.5, 0.26, { ...a, frame: 'polaroid', rotation: -3, caption: TT.seyahatCap }),
          P(0.63, 0.13, 0.31, 0.17, { ...a, mask: 'stamp', frame: 'border', rotation: 4 }),
          P(0.6, 0.34, 0.34, 0.2, { ...a, frame: 'border', deco: 'tape', rotation: -2 }),
          P(0.06, 0.45, 0.42, 0.22, { ...a, mask: 'arch', frame: 'border' }),
          P(0.62, 0.58, 0.3, 0.17, { ...a, mask: 'circle', frame: 'border' }),
          P(0.08, 0.7, 0.4, 0.21, { ...a, frame: 'polaroid', deco: 'pin', rotation: 3 }),
          N(0.75, 0.82, 'ticket', 360, TT.seyahatT1, { ...a, rotation: -4 }),
          N(0.75, 0.91, 'ticket', 360, TT.seyahatT2, { ...a, rotation: 3, color: '#9DB48A' }),
          St(0.3, 0.965, 'postmark', 260, { ...a, rotation: -4 }),
        ];
      }
      return [
        P(0.05, 0.08, 0.2, 0.46, { ...a, frame: 'polaroid', rotation: -4, caption: TT.seyahatCap }),
        P(0.29, 0.07, 0.16, 0.3, { ...a, mask: 'stamp', frame: 'border', rotation: 3 }),
        P(0.49, 0.08, 0.24, 0.38, { ...a, frame: 'border', deco: 'tape', rotation: -2 }),
        P(0.78, 0.06, 0.17, 0.42, { ...a, mask: 'arch', frame: 'border' }),
        P(0.08, 0.62, 0.17, 0.3, { ...a, mask: 'circle', frame: 'border' }),
        P(0.6, 0.56, 0.17, 0.38, { ...a, frame: 'polaroid', deco: 'pin', rotation: 4 }),
        N(0.42, 0.64, 'ticket', 380, TT.seyahatT1, { ...a, rotation: -4 }),
        N(0.42, 0.84, 'ticket', 380, TT.seyahatT2, { ...a, rotation: 3, color: '#9DB48A' }),
        T(0.8, 0.56, TT.seyahat, { ...a, font: 'poster', size: 70, width: 0.17, color: VERM, upper: true }),
        St(0.36, 0.46, 'plane', 230, { ...a, color: NAVY }),
        St(0.88, 0.9, 'postmark', 240, { ...a, rotation: -6 }),
      ];
    } },
    { id: 'mixtape', bg: 'violet', build(W, H) {
      const { P, T, St, N, portrait } = tplKit(W, H); const a = { abs: true }; const out = [];
      if (portrait) {
        out.push(St(0.5, 0.13, 'cassette', 700, { ...a, label: TT.mixtapeLabel, rotation: -3 }));
        out.push(T(0.06, 0.27, TT.mixtape, { ...a, font: 'poster', size: 92, width: 0.88, color: SAFF, upper: true }));
        [0.38, 0.56].forEach((y) => [0.06, 0.37, 0.68].forEach((x) => out.push(P(x, y, 0.28, 0.16, { ...a, shadow: true }))));
        out.push(N(0.5, 0.84, 'card', 640, '', { ...a, rotation: -2, size: 32 }));
        return out;
      }
      out.push(St(0.25, 0.28, 'cassette', 560, { ...a, label: TT.mixtapeLabel, rotation: -4 }));
      out.push(T(0.05, 0.6, TT.mixtape, { ...a, font: 'poster', size: 96, width: 0.36, color: SAFF, upper: true }));
      out.push(P(0.44, 0.06, 0.26, 0.26, { ...a, mask: 'round' }));
      out.push(N(0.57, 0.52, 'card', 500, '', { ...a, rotation: -2, size: 28 }));
      out.push(P(0.44, 0.74, 0.26, 0.22, { ...a, mask: 'round' }));
      [0.06, 0.37, 0.68].forEach((y) => [0.74, 0.865].forEach((x) => out.push(P(x, y, 0.11, 0.26, { ...a }))));
      return out;
    } },
    { id: 'kader', bg: 'night', build(W, H) {
      const { P, T, St, portrait } = tplKit(W, H); const a = { abs: true }; const GOLD = '#C9A45C'; const out = [];
      const words = TT.kaderWords;
      if (portrait) {
        out.push(T(0.5, 0.12, TT.kader, { ...a, center: true, font: 'italic', size: 66, width: 0.86, color: STAMP }));
        [0.05, 0.36, 0.67].forEach((x, i) => {
          out.push(P(x, 0.22, 0.28, 0.34, { ...a, mask: 'arch', frame: 'border', filter: 'warm' }));
          out.push(T(x + 0.14, 0.6, words[i], { ...a, center: true, font: 'mono', size: 28, style: 'label', bg: GOLD, color: NAVY, width: 0.28 }));
        });
        out.push(P(0.25, 0.66, 0.5, 0.28, { ...a, mask: 'circle', frame: 'border' }));
        out.push(St(0.9, 0.05, 'moon', 120, { ...a, color: SAFF }));
        out.push(St(0.1, 0.7, 'star', 60, { ...a, color: GOLD }), St(0.88, 0.9, 'sparkle', 70, { ...a, color: STAMP }), St(0.12, 0.93, 'sparkle', 40, { ...a, color: GOLD }));
        return out;
      }
      out.push(T(0.5, 0.075, TT.kader, { ...a, center: true, font: 'italic', size: 58, width: 0.8, color: STAMP }));
      [0.2, 0.41, 0.62].forEach((x, i) => {
        out.push(P(x, 0.15, 0.18, 0.62, { ...a, mask: 'arch', frame: 'border', filter: 'warm' }));
        out.push(T(x + 0.09, 0.85, words[i], { ...a, center: true, font: 'mono', size: 30, style: 'label', bg: GOLD, color: NAVY, width: 0.18 }));
      });
      out.push(St(0.11, 0.3, 'moon', 190, { ...a, color: SAFF, rotation: -15 }));
      out.push(St(0.9, 0.25, 'star', 70, { ...a, color: GOLD }), St(0.88, 0.7, 'sparkle', 80, { ...a, color: STAMP }), St(0.12, 0.75, 'sparkle', 50, { ...a, color: GOLD }), St(0.95, 0.5, 'star', 40, { ...a, color: STAMP }));
      return out;
    } },
    { id: 'gazete', bg: 'newsprint', build(W, H) {
      const { P, T, St, portrait } = tplKit(W, H); const a = { abs: true }; const INK = '#1B1714';
      const rule = (y) => St(0.5, y, 'paper', 100, { ...a, color: INK, w: W * 0.92, h: Math.max(3, H * 0.003) });
      if (portrait) {
        return [
          T(0.5, 0.045, TT.gazete, { ...a, center: true, font: 'serif', size: 104, width: 0.92, color: INK }),
          T(0.5, 0.095, TT.gazeteDate, { ...a, center: true, font: 'mono', size: 20, width: 0.9, color: INK, upper: true }),
          rule(0.115),
          T(0.06, 0.13, TT.gazeteH, { ...a, font: 'serif', size: 56, width: 0.88, color: INK }),
          P(0.06, 0.25, 0.88, 0.29, { ...a, shadow: false, filter: 'bw' }),
          P(0.06, 0.56, 0.42, 0.19, { ...a, shadow: false, filter: 'bw' }),
          P(0.52, 0.56, 0.42, 0.19, { ...a, shadow: false, filter: 'bw' }),
          P(0.06, 0.84, 0.88, 0.13, { ...a, shadow: false, filter: 'warm' }),
        ];
      }
      return [
        T(0.5, 0.08, TT.gazete, { ...a, center: true, font: 'serif', size: 118, width: 0.9, color: INK }),
        T(0.5, 0.17, TT.gazeteDate, { ...a, center: true, font: 'mono', size: 22, width: 0.9, color: INK, upper: true }),
        rule(0.205),
        T(0.05, 0.24, TT.gazeteH, { ...a, font: 'serif', size: 56, width: 0.42, color: INK }),
        P(0.05, 0.5, 0.42, 0.45, { ...a, shadow: false, filter: 'bw' }),
        P(0.5, 0.24, 0.22, 0.36, { ...a, shadow: false, filter: 'bw' }),
        P(0.5, 0.75, 0.22, 0.2, { ...a, shadow: false, filter: 'warm' }),
        P(0.75, 0.24, 0.2, 0.3, { ...a, shadow: false, filter: 'bw' }),
        P(0.75, 0.72, 0.2, 0.23, { ...a, shadow: false, filter: 'bw' }),
      ];
    } },
    { id: 'bos', bg: null, build: () => [] },
  ];
  function applyTemplate(id, opts = {}) {
    const t = TEMPLATES.find((x) => x.id === id); if (!t) return;
    const F = fmt(); const used = [];
    state.items.forEach((i) => { if (i.type === 'photo' && i.asset && !used.includes(i.asset)) used.push(i.asset); });
    const items = t.build(F.w, F.h); let ai = 0;
    if (opts.fresh) used.length = 0;
    items.forEach((it) => { if (it.type === 'photo' && ai < used.length && imgs[used[ai]]) it.asset = used[ai++]; });
    Object.assign(state, { items, bg: t.bg || state.bg, template: id }); selectedId = null;
    renderAll(); renderInspector(); syncChrome();
    if (!opts.silent) { commit(); toast(S.toast.tplApplied(S.tpls[id]), { label: S.undo, fn: undo }); }
  }
  function setFormat(fid) {
    if (fid === state.format) return;
    const A = fmt(), B = FORMATS[fid];
    const sx = B.w / A.w, sy = B.h / A.h, sm = Math.min(B.w, B.h) / Math.min(A.w, A.h);
    state.items.forEach((it) => {
      it.x *= sx; it.y *= sy;
      if (it.type === 'text') { it.size *= sm; it.width *= sm; } else { it.w *= sm; it.h *= sm; if (it.size) it.size *= sm; }
    });
    state.format = fid; renderAll(); syncChrome(); commit(); toast(S.toast.sizeChanged);
  }

  /* ---------- kenar çubukları ---------- */
  function syncChrome() {
    $$('[data-formats] .chip').forEach((b) => { const o = b.dataset.f === 'phone' ? isPhone(state.format) : b.dataset.f === state.format; b.classList.toggle('is-on', o); b.setAttribute('aria-checked', String(o)); });
    const ph = isPhone(state.format); $('[data-phonewrap]').hidden = !ph; if (ph) { $('[data-phone]').value = state.format; lastPhone = state.format; }
    const pc = $('[data-formats] .chip[data-f="phone"] small'); if (pc) pc.textContent = ph ? FORMATS[state.format].r : FORMATS.phone.r;
    $$('[data-bgs] .bgsw').forEach((b) => b.classList.toggle('is-on', b.dataset.bg ? b.dataset.bg === state.bg : String(state.bg).startsWith('c:')));
    const cc = $('.bg-custom-chip'); if (cc) cc.style.background = String(state.bg).startsWith('c:') ? state.bg.slice(2) : '';
    $$('[data-tpls] .tpl').forEach((b) => b.classList.toggle('is-on', b.dataset.t === state.template));
    bgLayer.batchDraw();
  }
  function buildChrome() {
    $('[data-formats]').innerHTML = Object.entries(FORMATS).filter(([k]) => S.formats[k]).map(([k, f]) => `<button class="chip" role="radio" data-f="${k}">${S.formats[k]} <small>${f.r}</small></button>`).join('');
    on($('[data-formats]'), 'click', (e) => { const b = e.target.closest('[data-f]'); if (!b) return; const f = b.dataset.f; setFormat(f === 'phone' ? (isPhone(state.format) ? state.format : lastPhone) : f); });
    $('[data-phone]').innerHTML = Object.entries(FORMATS).filter(([, f]) => f.m).map(([k, f]) => `<option value="${k}">${f.m} — ${f.w}×${f.h}</option>`).join('');
    on($('[data-phone]'), 'change', (e) => setFormat(e.target.value));
    $$('.ws-tab').forEach((b) => on(b, 'click', () => {
      $$('.ws-tab').forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
      $$('.ws-drawer [data-panel]').forEach((p) => (p.hidden = p.dataset.panel !== b.dataset.tab));
    }));
    const plain = Object.keys(BGS).filter((k) => BGS[k].tex === 'grain'), textured = Object.keys(BGS).filter((k) => BGS[k].tex !== 'grain');
    const sw = (k, w, h) => `<button class="bgsw" data-bg="${k}" title="${S.bgs[k]}"><canvas width="${w}" height="${h}"></canvas><span>${S.bgs[k]}</span></button>`;
    $('[data-bgs]').innerHTML = `<h4 class="stk-h">${S.bgPlain}</h4><div class="bg-grid bg-plain">${plain.map((k) => sw(k, 90, 64)).join('')}<label class="bgsw bg-custom" title="${S.bgCustom}"><input type="color" data-bgcustom value="#FFC8DD"><span class="bg-custom-chip">${icon('plus', 16)}</span><span>${S.bgCustom}</span></label></div>
      <h4 class="stk-h">${S.bgTextured}</h4><div class="bg-grid">${textured.map((k) => sw(k, 160, 110)).join('')}</div>`;
    $$('[data-bgs] .bgsw[data-bg]').forEach((b) => { const cv = b.querySelector('canvas'); drawBg(cv.getContext('2d'), b.dataset.bg, cv.width, cv.height); });
    const setBg = (id, save) => {
      const wasDark = bgDark(); state.bg = id;
      if (wasDark !== bgDark()) state.items.forEach((i) => { if (i.type === 'text' && i.style === 'plain' && (i.color === NAVY || i.color === STAMP)) i.color = inkFor(); });
      syncChrome(); mainLayer.batchDraw(); if (save) { commit(); renderInspector(); }
    };
    const cin = $('[data-bgcustom]');
    on(cin, 'input', () => setBg('c:' + cin.value, false));
    on(cin, 'change', () => setBg('c:' + cin.value, true));
    on($('[data-bgs]'), 'click', (e) => {
      const b = e.target.closest('[data-bg]'); if (!b) return;
      const wasDark = bgDark(); state.bg = b.dataset.bg;
      if (wasDark !== bgDark()) state.items.forEach((i) => { if (i.type === 'text' && i.style === 'plain' && (i.color === NAVY || i.color === STAMP)) i.color = inkFor(); });
      syncChrome(); mainLayer.batchDraw(); commit(); renderInspector();
    });
    const P = S.presets;
    const presets = [
      { cls: 'p-big', html: '2027', make: () => textItem({ text: '2027', font: 'poster', size: 220, width: 900 }) },
      { cls: 'p-poster', html: esc(P.poster), make: () => textItem({ text: P.posterText, font: 'poster', size: 130, upper: true, width: 900 }) },
      { cls: 'p-label', html: `<span>${esc(P.label)}</span>`, make: () => textItem({ text: P.labelText, font: 'mono', size: 36, style: 'label', bg: NAVY, color: STAMP, width: 700 }) },
      { cls: 'p-hand', html: esc(P.hand), make: () => textItem({ text: P.handText, font: 'hand', size: 76, width: 700 }) },
      { cls: 'p-cut', html: esc(P.cut).split(' ').map((w) => `<span>${w}</span>`).join(''), make: () => textItem({ text: P.cutText, style: 'cutout', size: 64, width: 560 }) },
      { cls: 'p-hl', html: `<span>${esc(P.hl)}</span>`, make: () => textItem({ text: P.hlText, font: 'grotesk', size: 72, style: 'highlight', bg: SAFF, color: NAVY, width: 700 }) },
    ];
    $('[data-presets]').innerHTML = presets.map((p, i) => `<button class="preset ${p.cls}" data-i="${i}">${p.html}</button>`).join('');
    on($('[data-presets]'), 'click', (e) => {
      const b = e.target.closest('[data-i]'); if (!b) return;
      const it = presets[+b.dataset.i].make(); if (it.style === 'plain') it.color = inkFor(); addItem(it);
    });
    $('[data-phrases]').innerHTML =
      `<div class="angels">${S.phrases.map(([n, m]) => `<button class="angel" data-t="${esc(n)}"><b>${esc(n)}</b><span>${esc(m)}</span></button>`).join('')}</div>` +
      `<p class="phrase-cat">${S.oneWord}</p><div class="word-chips">${S.words.map((w) => `<button class="chip" data-w="${w}">${w}</button>`).join('')}</div>`;
    on($('[data-phrases]'), 'click', (e) => {
      const p = e.target.closest('[data-t]'); if (p) addItem(textItem({ text: p.dataset.t, font: 'poster', size: 180, width: 700, align: 'center', color: inkFor() }));
      const w = e.target.closest('[data-w]'); if (w) addItem(textItem({ text: w.dataset.w, font: 'poster', size: 120, upper: true, width: 900, style: 'label', bg: SAFF, color: NAVY }));
    });
    const thumb = (it) => {
      const c = document.createElement('canvas'); const SZ = 120; c.width = c.height = SZ * 2;
      const n = c.getContext('2d'); const sc = Math.min((SZ * 0.8) / it.w, (SZ * 0.8) / it.h) * 2;
      n.translate(c.width / 2, c.height / 2); n.scale(sc, sc); n.translate(-it.w / 2, -it.h / 2);
      drawItem(n, it, sc); return c;
    };
    const sg = $('[data-stickers]');
    const my = document.createElement('div'); my.className = 'my-stk';
    my.innerHTML = `<h4 class="stk-h">${S.stkCats.mine}</h4><label class="ws-drop my-drop"><input type="file" accept="image/*" multiple hidden data-stkfile>${icon('upload', 20)}<strong>${S.stkUpload}</strong><span>${S.stkUploadSub}</span></label><div class="stk-grid" data-mystk-grid></div>`;
    sg.appendChild(my);
    const sf = my.querySelector('[data-stkfile]'), dropEl = my.querySelector('.my-drop');
    on(sf, 'change', () => { addMyStickers(sf.files); sf.value = ''; });
    on(dropEl, 'dragover', (e) => { e.preventDefault(); dropEl.classList.add('is-over'); });
    on(dropEl, 'dragleave', () => dropEl.classList.remove('is-over'));
    on(dropEl, 'drop', (e) => { e.preventDefault(); dropEl.classList.remove('is-over'); addMyStickers(e.dataTransfer.files); });
    on(my, 'click', (e) => {
      const del = e.target.closest('[data-mydel]');
      if (del) {
        const id = del.dataset.mydel, before = state.stickers.slice();
        state.stickers = state.stickers.filter((x) => x !== id);
        const had = state.items.some((i) => i.type === 'sticker' && i.asset === id);
        if (had) { state.items = state.items.filter((i) => !(i.type === 'sticker' && i.asset === id)); if (selectedId && !byId(selectedId)) selectedId = null; renderAll(); renderInspector(); commit(); }
        renderMyStickers(); scheduleSave(); buzz();
        const t = dropAssetLater(id);
        toast(S.toast.stickerRemoved, { label: S.undo, fn: () => { clearTimeout(t); state.stickers = before; if (had) undo(); renderMyStickers(); scheduleSave(); } });
        return;
      }
      const b = e.target.closest('[data-my]'); if (b) addMySticker(b.dataset.my);
    });
    ['kitty', 'cafe', 'scrap', ...IMG_CATS, ...Object.keys(STK_CATS).filter((k) => !['kitty', 'cafe', 'scrap', 'coquette', 'cottage', 'academia'].includes(k))].forEach((cat) => {
      const hd = document.createElement('h4'); hd.className = 'stk-h'; hd.textContent = S.stkCats[cat]; sg.appendChild(hd);
      const gr = document.createElement('div'); gr.className = 'stk-grid'; sg.appendChild(gr);
      STICKERS.forEach((s, i) => {
        if ((s.cat || stkCat(s.kind)) !== cat) return;
        const b = document.createElement('button'); b.className = 'stk'; b.dataset.i = i;
        b.setAttribute('aria-label', s.name ? s.name.replace(/_/g, ' ') : S.stkCats[cat] + ' ' + (i + 1));
        if (s.kind === 'img') { const im = document.createElement('img'); im.src = s.src; im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; b.appendChild(im); }
        else b.appendChild(thumb(stickerItem({ ...s, seed: 11 + i })));
        gr.appendChild(b);
      });
      if (PACK_CREDIT[cat]) {
        const [ck, dir] = PACK_CREDIT[cat];
        const cr = document.createElement('p'); cr.className = 'stk-credit';
        cr.innerHTML = `${S[ck]} <a href="/stickers/${dir}/LICENSE.txt" target="_blank" rel="noopener">${S.license}</a>`;
        sg.appendChild(cr);
      }
    });
    on(sg, 'click', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; const s = STICKERS[+b.dataset.i]; if (s.src) stkImg(s.src); addItem(stickerItem({ kind: s.kind, color: s.color, w: s.w, h: s.h, label: s.label, src: s.src })); });
    const ng = $('[data-notes]');
    NOTE_DEFS.forEach((s, i) => { const b = document.createElement('button'); b.className = 'stk'; b.dataset.i = i; b.setAttribute('aria-label', S.noteKinds[s.kind]); b.appendChild(thumb(noteItem({ ...s, text: S.notes[i] }))); ng.appendChild(b); });
    on(ng, 'click', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; const i = +b.dataset.i; addItem(noteItem({ ...NOTE_DEFS[i], text: S.notes[i], rotation: (Math.random() - 0.5) * 6 })); });
    on($('[data-undo]'), 'click', undo); on($('[data-redo]'), 'click', redo);
  }
  function buildTemplateThumbs() {
    const el = $('[data-tpls]');
    const list = [TEMPLATES.find((t) => t.id === 'bos'), ...TEMPLATES.filter((t) => t.id !== 'bos')];
    el.innerHTML = list.map((t) => t.id === 'bos'
      ? `<button class="tpl tpl-blank" data-t="bos"><img alt=""><span><b>${S.tpls.bos}</b><small>${S.blankSub}</small></span></button>`
      : `<button class="tpl" data-t="${t.id}"><img alt=""><span>${S.tpls[t.id]}</span></button>`).join('');
    list.forEach((t) => {
      const F = FORMATS.wide; const c = renderDoc({ format: 'wide', bg: t.bg || state.bg, items: t.build(F.w, F.h) }, 320 / F.w);
      el.querySelector(`[data-t="${t.id}"] img`).src = c.toDataURL('image/jpeg', 0.85);
    });
    on(el, 'click', (e) => {
      const b = e.target.closest('[data-t]'); if (!b) return;
      applyTemplate(b.dataset.t);
      if (b.dataset.t === 'bos') { $('.ws-tab[data-tab="bg"]')?.click(); toast(S.toast.blankReady); }
    });
    syncChrome();
  }

  /* ---------- denetçi ---------- */
  const EMPTY = () => `<div class="insp-empty"><h3>${S.emptyTitle}</h3><p>${S.emptyBody}</p><dl>${S.keys.map(([a, b]) => `<dt>${a}</dt><dd><kbd>${b}</kbd></dd>`).join('')}</dl></div>`;
  const optsHTML = (prop, ids, labels, cur) => `<div class="opts">${ids.map((id) => `<button class="opt ${id === cur ? 'is-on' : ''}" data-prop="${prop}" data-val="${id}" aria-pressed="${id === cur}">${labels[id]}</button>`).join('')}</div>`;
  const swatches = (prop, cur) => `<div class="swatches">${PALETTE.map((c) => `<button class="sw ${String(cur).toUpperCase() === c.toUpperCase() ? 'is-on' : ''}" style="background:${c}" data-prop="${prop}" data-val="${c}" aria-label="${c}"></button>`).join('')}<label class="sw sw-custom" title="${S.customColor}"><input type="color" data-prop="${prop}" data-live value="${/^#[0-9a-f]{6}$/i.test(cur) ? cur : '#000000'}" aria-label="${S.customColor}"></label></div>`;
  const range = (prop, label, min, max, step, val) => `<label class="ctl"><span>${label}</span><input type="range" data-prop="${prop}" data-live data-num min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
  const grp = (label, inner) => `<div class="ctl"><span>${label}</span>${inner}</div>`;
  function renderInspector() {
    const it = selectedId && byId(selectedId);
    if (!it) { insp.innerHTML = EMPTY(); return; }
    let h = `<h3 class="insp-title">${it.kind === 'ink' ? S.hlName : S.types[it.type]}</h3>
      <div class="insp-actions">
        <button class="ia" data-act="front" title="Ctrl + ↑">${icon('up')}<span>${S.front}</span></button>
        <button class="ia" data-act="back" title="Ctrl + ↓">${icon('down')}<span>${S.back}</span></button>
        <button class="ia" data-act="dup" title="Ctrl+D">${icon('copy')}<span>${S.dup}</span></button>
        <button class="ia ia-del" data-act="del" title="Delete">${icon('trash')}<span>${S.del}</span></button>
      </div>`;
    if (it.type === 'photo') {
      h += `<div class="ctl"><div class="opts"><button class="opt" data-act="pick">${icon('image', 15)} ${it.asset ? S.change : S.pick}</button>${it.asset ? `<button class="opt" data-act="crop">${icon('crop', 15)} ${S.crop}</button><button class="opt" data-act="clear">${icon('x', 15)} ${S.removePhoto}</button>` : ''}</div></div>`;
      h += grp(S.shape, `<div class="mask-opts">${MASKS.map((m) => `<button class="mask-opt ${m === it.mask ? 'is-on' : ''}" data-prop="mask" data-val="${m}" aria-pressed="${m === it.mask}"><canvas width="68" height="68" data-mask="${m}"></canvas>${S.masks[m]}</button>`).join('')}</div>`);
      h += grp(S.frame, optsHTML('frame', FRAMES, S.frames, it.frame));
      if (it.frame === 'polaroid') h += `<label class="ctl"><span>${S.caption}</span><input type="text" data-prop="caption" data-live maxlength="40" value="${esc(it.caption || '')}" placeholder="${S.captionPh}"></label>`;
      h += grp(S.deco, optsHTML('deco', DECOS, S.decos, it.deco));
      if (it.deco !== 'none') h += grp(it.deco === 'pin' ? S.pinColor : S.tapeColor, swatches('tapeColor', it.tapeColor || (it.deco === 'pin' ? VERM : SAFF)));
      h += grp(S.filter, optsHTML('filter', Object.keys(FILTERS), S.filters, it.filter));
      h += grp(S.shadow, optsHTML('shadow', ['on', 'off'], { on: S.on, off: S.off }, it.shadow === false ? 'off' : 'on'));
    }
    if (it.type === 'text') {
      h += `<label class="ctl"><span>${S.text}</span><textarea data-prop="text" data-live rows="3">${esc(it.text)}</textarea></label>`;
      h += grp(S.style, optsHTML('style', ['plain', 'label', 'highlight', 'cutout'], S.styles, it.style));
      if (it.style === 'cutout') h += `<div class="ctl"><button class="opt" data-act="shuffle">${icon('shuffle', 15)} ${S.shuffle}</button></div>`;
      else {
        h += grp(S.font, `<div class="opts font-opts">${Object.keys(FONTS).map((id) => { const f = FONTS[id]; return `<button class="opt ${id === it.font ? 'is-on' : ''}" data-prop="font" data-val="${id}" aria-pressed="${id === it.font}" style="font-family:'${f.fam}';font-weight:${f.w};font-style:${f.st}">${S.fonts[id]}</button>`; }).join('')}</div>`);
        h += grp(S.color, swatches('color', it.color));
        if (it.style !== 'plain') h += grp(it.style === 'label' ? S.labelColor : S.penColor, swatches('bg', it.bg));
        h += grp(S.letters, optsHTML('upper', ['no', 'yes'], { no: S.asIs, yes: S.upper }, it.upper ? 'yes' : 'no'));
      }
      h += grp(S.align, optsHTML('align', ['left', 'center', 'right'], { left: S.left, center: S.center, right: S.right }, it.align));
      h += range('size', S.size, 12, 600, 1, Math.round(it.size));
    }
    if (it.type === 'sticker') {
      if (it.kind === 'ink') { h += grp(S.hlColor, `<div class="swatches">${Object.entries(HL).map(([k, c]) => `<button class="sw ${String(it.color).toUpperCase() === c ? 'is-on' : ''}" style="background:${c}" data-prop="color" data-val="${c}" aria-label="${S.hlCols[k]}" title="${S.hlCols[k]}"></button>`).join('')}<label class="sw sw-custom" title="${S.customColor}"><input type="color" data-prop="color" data-live value="${/^#[0-9a-f]{6}$/i.test(it.color) ? it.color : '#FFF033'}" aria-label="${S.customColor}"></label></div>`); h += range('lw', S.hlSize, 4, 240, 1, Math.round(it.lw)); }
      else if (it.kind === 'glitter') h += grp(S.glitColor, optsHTML('glit', Object.keys(GLITTER), S.glitCols, it.glit || 'gold'));
      else if (it.kind !== 'img') h += grp(S.color, swatches('color', it.color));
      if (it.kind === 'img' && it.asset && isRawStk(it.asset)) { h += range('edge', S.edgeWidth, 0, 100, 1, Math.round(it.edge ?? EDGE_DEF)); h += grp(S.edgeColor, swatches('edgeColor', it.edgeColor || '#FFFFFF')); }
      if (['burst', 'stamp', 'postmark', 'window', 'wax', 'swatch', 'cassette', 'bubble', 'loading', 'boxcat', 'jamjar', 'tote', 'arttag', 'heartlabel'].includes(it.kind)) h += `<label class="ctl"><span>${S.label}</span><input type="text" data-prop="label" data-live maxlength="14" value="${esc(it.label || (it.kind === 'postmark' ? S.postmarkTop : ''))}"></label>`;
      if (it.kind === 'scribble' || it.kind === 'tape') h += `<div class="ctl"><button class="opt" data-act="shuffle">${icon('shuffle', 15)} ${S.shuffleLine}</button></div>`;
    }
    if (it.type === 'note') {
      h += `<label class="ctl"><span>${S.text}</span><textarea data-prop="text" data-live rows="4">${esc(it.text)}</textarea></label>`;
      h += grp(S.noteKind, optsHTML('kind', ['sticky', 'card', 'ticket', 'receipt', 'clipping'], S.noteKinds, it.kind));
      h += grp(S.paperColor, swatches('color', it.color));
      h += grp(S.textColor, swatches('textColor', it.textColor || NAVY));
    }
    h += range('rotation', S.angle, -180, 180, 1, Math.round(it.rotation || 0));
    h += range('opacity', S.opacity, 0.15, 1, 0.05, it.opacity == null ? 1 : it.opacity);
    h += grp(S.lock, optsHTML('locked', ['no', 'yes'], { no: S.free, yes: S.locked }, it.locked ? 'yes' : 'no'));
    insp.innerHTML = h;
    insp.querySelectorAll('canvas[data-mask]').forEach((c) => { const n = c.getContext('2d'); n.fillStyle = STAMP; n.translate(10, 10); n.beginPath(); maskPath(n, c.dataset.mask, 48, 48, 4242); n.fill(); });
  }
  function setProp(it, prop, raw, isNum) {
    let v = raw;
    if (isNum) v = parseFloat(raw);
    if (prop === 'shadow') v = raw !== 'off';
    if (prop === 'upper' || prop === 'locked') v = raw === 'yes';
    if (prop === 'deco' && v !== 'none' && !it.tapeColor) it.tapeColor = v === 'pin' ? VERM : SAFF;
    if (prop === 'style' && v !== 'plain' && v !== 'cutout' && it.bg === it.color) it.bg = isDark(it.color) ? SAFF : NAVY;
    it[prop] = v;
    if (prop === 'mask' && v === 'circle' && it.type === 'photo') { const m = Math.sqrt(it.w * it.h); it.w = it.h = m; }
    refreshItem(it);
  }
  on(insp, 'click', (e) => {
    const it = selectedId && byId(selectedId); if (!it) return;
    const a = e.target.closest('[data-act]'); if (a) { doAction(a.dataset.act, it); return; }
    const b = e.target.closest('button[data-prop]'); if (b) { setProp(it, b.dataset.prop, b.dataset.val, false); commit(); renderInspector(); }
  });
  on(insp, 'input', (e) => {
    const t = e.target; if (!t.matches('[data-prop][data-live]')) return;
    const it = selectedId && byId(selectedId); if (!it) return;
    setProp(it, t.dataset.prop, t.value, t.hasAttribute('data-num'));
    coLiveItem(it);
  });
  on(insp, 'change', (e) => { if (!e.target.matches('[data-prop]')) return; commit(); if (e.target.type === 'color') renderInspector(); });
  function doAction(act, it) {
    const idx = state.items.indexOf(it);
    if (act === 'del') { state.items.splice(idx, 1); selectedId = null; renderAll(); renderInspector(); commit(); buzz(); toast(S.toast.itemRemoved, { label: S.undo, fn: undo }); return; }
    if (act === 'dup') { const c = JSON.parse(JSON.stringify(it)); c.id = uid(); c.x += 30; c.y += 30; state.items.splice(idx + 1, 0, c); renderAll(); selectedId = null; select(c.id); commit(); return; }
    if (act === 'front' && idx < state.items.length - 1) { state.items.splice(idx, 1); state.items.push(it); renderAll(); commit(); }
    if (act === 'back' && idx > 0) { state.items.splice(idx, 1); state.items.unshift(it); renderAll(); commit(); }
    if (act === 'pick') pickFileFor(it.id);
    if (act === 'clear') { it.asset = null; it.crop = null; refreshItem(it); commit(); renderInspector(); }
    if (act === 'crop') openCrop(it.id);
    if (act === 'shuffle') { it.seed = newSeed(); refreshItem(it); commit(); }
  }

  /* ---------- klavye ---------- */
  let nudgeT;
  on(window, 'keydown', (e) => {
    const typing = e.target.closest && e.target.closest('input, textarea, select, [contenteditable]');
    const modalOpen = !$('[data-crop]').hidden || !$('[data-exportm]').hidden || !$('[data-stkedit]').hidden;
    if (e.key === 'Escape') { if (modalOpen) closeModals(); else if (G.on) glitOpen(false); else if (H.on) hlOpen(false); else select(null); return; }
    if (!$('[data-stkedit]').hidden && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); seUndo(); return; }
    if (typing || modalOpen) return;
    const r = root.getBoundingClientRect();
    if (!(r.top < window.innerHeight * 0.6 && r.bottom > window.innerHeight * 0.3)) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
    const it = selectedId && byId(selectedId); if (!it) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); doAction('del', it); return; }
    if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); doAction('dup', it); return; }
    // öne/arkaya: Ctrl (Mac'te ⌘) + yukarı/aşağı ok; eski ] ve [ kısayolları da çalışır
    if (mod && e.key === 'ArrowUp') { e.preventDefault(); doAction('front', it); return; }
    if (mod && e.key === 'ArrowDown') { e.preventDefault(); doAction('back', it); return; }
    if (e.key === ']') { doAction('front', it); return; }
    if (e.key === '[') { doAction('back', it); return; }
    const step = e.shiftKey ? 20 : 3;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (d && !it.locked) { e.preventDefault(); it.x += d[0]; it.y += d[1]; refreshItem(it); clearTimeout(nudgeT); nudgeT = setTimeout(commit, 400); }
  });

  /* ---------- kırpma ---------- */
  const cropModal = $('[data-crop]'), cropStage = $('[data-cstage]'), cropImg = $('[data-cimg]'), cropBox = $('[data-cbox]');
  const crop = { id: null, img: null, box: null, ratio: 'free', mask: 'rect', f: 1 };
  const RATIOS = [['free', null], ['frame', 'frame'], ['1:1', 1], ['4:5', 4 / 5], ['3:4', 3 / 4], ['3:2', 3 / 2], ['16:9', 16 / 9], ['9:16', 9 / 16]];
  const prevCanvas = document.createElement('canvas'); prevCanvas.className = 'crop-prev'; cropBox.prepend(prevCanvas);
  function ratioValue() {
    const R = RATIOS.find((r) => r[0] === crop.ratio); if (!R || !R[1]) return null;
    if (R[1] === 'frame') { const it = byId(crop.id); return it ? it.w / it.h : null; }
    return R[1];
  }
  function openCrop(id) {
    const it = byId(id); const im = it && getImg(it.asset); if (!im) return;
    Object.assign(crop, { id, img: im, mask: it.mask, ratio: it.crop ? 'free' : 'frame' });
    $('[data-ratios]').innerHTML = `<span class="lbl">${S.ratio}</span>` + RATIOS.map(([k]) => `<button data-r="${k}">${S.ratios[k] || k}</button>`).join('');
    $('[data-cmasks]').innerHTML = `<span class="lbl">${S.shape}</span>` + MASKS.map((m) => `<button data-m="${m}">${S.masks[m]}</button>`).join('');
    cropModal.hidden = false; armBack();
    cropImg.onload = () => {
      crop.f = im.naturalWidth / cropImg.clientWidth;
      const s = srcRect(im, it);
      crop.box = { x: s.x / crop.f, y: s.y / crop.f, w: s.w / crop.f, h: s.h / crop.f };
      syncCropChips(); layoutCrop();
    };
    cropImg.src = assets[it.asset];
    if (cropImg.complete && cropImg.naturalWidth) cropImg.onload();
    setTimeout(() => $('[data-capply]').focus(), 50);
  }
  function syncCropChips() {
    $$('[data-ratios] [data-r]').forEach((b) => b.classList.toggle('is-on', b.dataset.r === crop.ratio));
    $$('[data-cmasks] [data-m]').forEach((b) => b.classList.toggle('is-on', b.dataset.m === crop.mask));
  }
  const imgBounds = () => ({ w: cropImg.clientWidth, h: cropImg.clientHeight });
  function layoutCrop() {
    const b = crop.box, ir = cropImg.getBoundingClientRect(), sr = cropStage.getBoundingClientRect();
    Object.assign(cropBox.style, { left: ir.left - sr.left + b.x + 'px', top: ir.top - sr.top + b.y + 'px', width: b.w + 'px', height: b.h + 'px' });
    const dpr = window.devicePixelRatio || 1;
    prevCanvas.width = Math.max(1, Math.round(b.w * dpr)); prevCanvas.height = Math.max(1, Math.round(b.h * dpr));
    const n = prevCanvas.getContext('2d'); n.scale(dpr, dpr);
    const seed = (byId(crop.id) || {}).seed || 1;
    n.save(); n.beginPath(); maskPath(n, crop.mask, b.w, b.h, seed); n.clip();
    n.drawImage(crop.img, b.x * crop.f, b.y * crop.f, b.w * crop.f, b.h * crop.f, 0, 0, b.w, b.h); n.restore();
    if (crop.mask !== 'rect') { n.beginPath(); maskPath(n, crop.mask, b.w, b.h, seed); n.strokeStyle = 'rgba(255,246,228,.9)'; n.lineWidth = 1.5; n.setLineDash([5, 4]); n.stroke(); }
  }
  function fitRatio(center) {
    const r = ratioValue(); if (!r) return;
    const B = imgBounds(), b = crop.box;
    let w = b.w, h = w / r;
    if (h > b.h) { h = b.h; w = h * r; }
    if (w > B.w) { w = B.w; h = w / r; } if (h > B.h) { h = B.h; w = h * r; }
    const cx = center ? b.x + b.w / 2 : b.x, cy = center ? b.y + b.h / 2 : b.y;
    crop.box = { x: clamp(cx - w / 2, 0, B.w - w), y: clamp(cy - h / 2, 0, B.h - h), w, h };
  }
  on($('[data-ratios]'), 'click', (e) => {
    const b = e.target.closest('[data-r]'); if (!b) return;
    crop.ratio = b.dataset.r;
    if (ratioValue()) {
      const B = imgBounds(), cx = crop.box.x + crop.box.w / 2, cy = crop.box.y + crop.box.h / 2;
      crop.box = { x: 0, y: 0, w: B.w, h: B.h }; fitRatio(false);
      crop.box.x = clamp(cx - crop.box.w / 2, 0, B.w - crop.box.w); crop.box.y = clamp(cy - crop.box.h / 2, 0, B.h - crop.box.h);
    }
    syncCropChips(); layoutCrop();
  });
  on($('[data-cmasks]'), 'click', (e) => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    crop.mask = b.dataset.m;
    if (crop.mask === 'circle' && crop.ratio !== '1:1') { crop.ratio = '1:1'; fitRatio(true); }
    syncCropChips(); layoutCrop();
  });
  on($('[data-creset]'), 'click', () => { const B = imgBounds(); crop.box = { x: 0, y: 0, w: B.w, h: B.h }; fitRatio(true); layoutCrop(); });
  let drag = null;
  on(cropBox, 'pointerdown', (e) => { e.preventDefault(); cropBox.setPointerCapture(e.pointerId); drag = { h: e.target.dataset.h || 'move', sx: e.clientX, sy: e.clientY, b: { ...crop.box } }; });
  on(cropBox, 'pointermove', (e) => {
    if (!drag) return;
    const B = imgBounds(), dx = e.clientX - drag.sx, dy = e.clientY - drag.sy, o = drag.b, MIN = 28;
    if (drag.h === 'move') crop.box = { ...o, x: clamp(o.x + dx, 0, B.w - o.w), y: clamp(o.y + dy, 0, B.h - o.h) };
    else {
      const ax = drag.h.includes('w') ? o.x + o.w : o.x, ay = drag.h.includes('n') ? o.y + o.h : o.y;
      let px = (drag.h.includes('w') ? o.x : o.x + o.w) + dx, py = (drag.h.includes('n') ? o.y : o.y + o.h) + dy;
      px = clamp(px, 0, B.w); py = clamp(py, 0, B.h);
      let w = Math.max(MIN, Math.abs(px - ax)), h = Math.max(MIN, Math.abs(py - ay));
      const r = ratioValue(); if (r) { if (w / h > r) w = h * r; else h = w / r; }
      const maxW = drag.h.includes('w') ? ax : B.w - ax, maxH = drag.h.includes('n') ? ay : B.h - ay;
      if (w > maxW) { w = maxW; if (r) h = w / r; } if (h > maxH) { h = maxH; if (r) w = h * r; }
      crop.box = { x: drag.h.includes('w') ? ax - w : ax, y: drag.h.includes('n') ? ay - h : ay, w, h };
    }
    layoutCrop();
  });
  const endDrag = () => { drag = null; };
  on(cropBox, 'pointerup', endDrag); on(cropBox, 'pointercancel', endDrag);
  on(window, 'resize', () => {
    if (cropModal.hidden || !crop.box) return;
    const nf = crop.img.naturalWidth / cropImg.clientWidth, k = crop.f / nf;
    crop.box = { x: crop.box.x * k, y: crop.box.y * k, w: crop.box.w * k, h: crop.box.h * k }; crop.f = nf; layoutCrop();
  });
  on($('[data-capply]'), 'click', () => {
    const it = byId(crop.id); if (!it) { closeModals(); return; }
    const b = crop.box, f = crop.f;
    it.crop = { x: b.x * f, y: b.y * f, w: b.w * f, h: b.h * f }; it.mask = crop.mask;
    const A = it.w * it.h, ar = b.w / b.h; it.w = Math.sqrt(A * ar); it.h = Math.sqrt(A / ar);
    refreshItem(it); commit(); renderInspector(); closeModals(); toast(S.toast.cropped);
  });

  /* ---------- indirme ---------- */
  const exportModal = $('[data-exportm]');
  const ex = { type: 'png', scale: 1 };
  function updateExportNotes() {
    const F = fmt();
    $('[data-snote]').textContent = `${F.w * ex.scale} × ${F.h * ex.scale} ${S.pixels}`;
    $('[data-tnote]').textContent = ex.type === 'pdf' && state.format === 'a4' ? S.typeNotes.pdfA4 : S.typeNotes[ex.type];
    $('[data-qfield]').hidden = ex.type === 'png';
    $$('[data-etype] button').forEach((b) => b.classList.toggle('is-on', b.dataset.v === ex.type));
    $$('[data-escale] button').forEach((b) => b.classList.toggle('is-on', +b.dataset.v === ex.scale));
  }
  const snapshotDoc = () => ({ format: state.format, bg: state.bg, items: state.items });
  function drawExportPreview() {
    const F = fmt(); const c = renderDoc(snapshotDoc(), Math.min(1, 900 / Math.max(F.w, F.h)), { hideEmpty: $('[data-hide]').checked });
    const pv = $('[data-eprev]'); pv.width = c.width; pv.height = c.height; pv.getContext('2d').drawImage(c, 0, 0);
  }
  on($('[data-export]'), 'click', async () => {
    select(null);
    try { await document.fonts.ready; } catch (e) { /* yok say */ }
    exportModal.hidden = false; armBack(); updateExportNotes(); drawExportPreview();
    setTimeout(() => $('[data-doexport]').focus(), 50);
  });
  on($('[data-etype]'), 'click', (e) => { const b = e.target.closest('[data-v]'); if (b) { ex.type = b.dataset.v; updateExportNotes(); } });
  on($('[data-escale]'), 'click', (e) => { const b = e.target.closest('[data-v]'); if (b) { ex.scale = +b.dataset.v; updateExportNotes(); } });
  on($('[data-q]'), 'input', (e) => { $('[data-qout]').textContent = e.target.value; });
  on($('[data-hide]'), 'change', drawExportPreview);
  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  on($('[data-doexport]'), 'click', async () => {
    const btn = $('[data-doexport]'); const label = btn.querySelector('span');
    btn.disabled = true; label.textContent = S.preparing;
    await new Promise((r) => setTimeout(r, 30));
    try {
      const F = fmt(), q = +$('[data-q]').value / 100;
      const name = ($('[data-fname]').value.trim() || S.defaultName).replace(/[\\/:*?"<>|]+/g, '-');
      const canvas = renderDoc(snapshotDoc(), ex.scale, { hideEmpty: $('[data-hide]').checked });
      if (ex.type === 'pdf') {
        const data = canvas.toDataURL('image/jpeg', q); let pdf;
        if (state.format === 'a4') { pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true }); pdf.addImage(data, 'JPEG', 0, 0, 297, 210); }
        else { pdf = new jsPDF({ orientation: F.w >= F.h ? 'landscape' : 'portrait', unit: 'px', format: [F.w, F.h], hotfixes: ['px_scaling'], compress: true }); pdf.addImage(data, 'JPEG', 0, 0, F.w, F.h); }
        pdf.save(name + '.pdf');
      } else {
        const mime = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }[ex.type];
        const blob = await new Promise((res) => canvas.toBlob(res, mime, q));
        if (!blob) throw new Error('canvas');
        let ext = ex.type;
        if (ex.type === 'webp' && blob.type !== 'image/webp') { ext = 'png'; toast(S.toast.webpFallback); }
        download(blob, `${name}.${ext}`);
      }
      closeModals(); buzz(); toast(S.toast.downloaded);
    } catch (err) { console.error(err); toast(S.toast.exportFail); }
    finally { btn.disabled = false; label.textContent = S.download; }
  });
  function closeModals() { cropModal.hidden = true; exportModal.hidden = true; if (!stkEdit.hidden && !se.busy) { stkEdit.hidden = true; seQueue.length = 0; se.total = 0; se.done = 0; } disarmBack(); }
  function armBack() { if (!BK.armed) { BK.armed = true; history.pushState({ vtwLayer: 1 }, ''); } }
  function disarmBack() {
    if (!BK.armed || BK.switching) return;
    if (!cropModal.hidden || !exportModal.hidden || !stkEdit.hidden || G.on || H.on) return;
    BK.armed = false; history.back();
  }
  on(window, 'popstate', () => {
    if (!BK.armed) return;
    BK.armed = false;
    if (!stkEdit.hidden && se.busy) { armBack(); return; }
    closeModals(); if (G.on) glitOpen(false); if (H.on) hlOpen(false);
  });
  // pano yenilenince sıfırlandığı için, değişiklik varken sayfadan çıkmadan önce sor
  let carrying = false;
  on(window, 'beforeunload', (e) => { if (ACCT.user && !ACCT.dirty && ACCT.draftId) return; if (hist.past.length && !carrying) { e.preventDefault(); e.returnValue = ''; } });
  // dil değiştirirken pano kaybolmasın: kaydet, diğer dildeki sayfa açılınca geri yükle
  on(document, 'click', async (e) => {
    const a = e.target.closest && e.target.closest('a[hreflang]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || !hist.past.length) return;
    e.preventDefault();
    clearTimeout(saveT);
    try { await DB.set('state', { ...JSON.parse(lastSnap), library: state.library, stickers: state.stickers }); sessionStorage.setItem('vtw-carry', '1'); if (ACCT.draftId) sessionStorage.setItem('vtw-carry-draft', ACCT.draftId); } catch (er) { /* */ }
    carrying = true; location.href = a.href.split('#')[0] + location.hash;
  });
  function dropAssetLater(id) {
    return setTimeout(() => {
      const used = state.library.includes(id) || state.stickers.includes(id) || state.items.some((i) => i.asset === id) || hist.past.some((x) => x.includes(id)) || hist.future.some((x) => x.includes(id));
      if (!used) { DB.del('asset:' + id).catch(() => {}); delete assets[id]; delete imgs[id]; }
    }, 8000);
  }
  $$('.ws-modal [data-close]').forEach((b) => on(b, 'click', closeModals));
  $$('.ws-modal').forEach((m) => on(m, 'mousedown', (e) => { if (e.target === m) closeModals(); }));


  /* ---------- hesap ve buluttaki taslaklar ---------- */
  // Giriş isteğe bağlı. Girişliyken pano her değişiklikten kısa süre sonra kullanıcının kendi taslağına kaydedilir.
  const ACCT = { user: null, draftId: null, draftName: '', cloudIds: null, dirty: false, busy: false, again: false, status: '', blocked: false, loading: false, list: null };
  const acctBtn = $('[data-acctbtn]'), acctPop = $('[data-acctpop]');
  let cloudT;
  const fmtDate = (d) => { try { return new Date(d).toLocaleString(lang === 'en' ? 'en-GB' : 'tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
  const rememberDraft = (id) => { try { if (id) localStorage.setItem('vtw-draft', id); else localStorage.removeItem('vtw-draft'); } catch (e) { /* */ } };
  function setStatus(st) {
    ACCT.status = st;
    if (!acctBtn) return;
    acctBtn.querySelector('[data-acctdot]').className = 'acct-dot' + (st ? ' is-' + st : '');
    acctBtn.title = st === 'saving' ? S.acct.saving : st === 'saved' ? S.acct.saved : st === 'err' ? S.acct.offline : '';
    const el = acctPop && acctPop.querySelector('[data-acctstatus]'); if (el) el.textContent = acctStatusText();
  }
  const acctStatusText = () => (CO.role === 'guest' ? S.acct.guestNoSave : ACCT.status === 'saving' ? S.acct.saving : ACCT.status === 'err' ? S.acct.offline : ACCT.status === 'saved' ? S.acct.saved : '');
  function cloudQueue() {
    if (!ACCT.user || CO.role === 'guest' || ACCT.loading || ACCT.blocked) return;
    ACCT.dirty = true; setStatus('saving');
    clearTimeout(cloudT); cloudT = setTimeout(cloudSave, 1500);
  }
  function docForCloud() {
    const d = JSON.parse(lastSnap);
    return { v: 1, format: d.format, bg: d.bg, template: d.template, items: d.items, library: state.library.filter((id) => assets[id]).slice(0, 400), stickers: state.stickers.filter((id) => assets[id]).slice(0, 400) };
  }
  function thumbOf(doc) {
    try { const F = FORMATS[doc.format]; const c = renderDoc(doc, 360 / Math.max(F.w, F.h), { hideEmpty: false }); const u = c.toDataURL('image/jpeg', 0.72); return u.length < 118000 ? u : null; } catch (e) { return null; }
  }
  async function cloudSave() {
    clearTimeout(cloudT);
    if (!ACCT.user || CO.role === 'guest' || ACCT.blocked) return;
    if (ACCT.busy) { ACCT.again = true; return; }
    ACCT.busy = true; ACCT.again = false; ACCT.dirty = false; setStatus('saving');
    try {
      const doc = docForCloud();
      if (!ACCT.cloudIds) ACCT.cloudIds = await CLOUD.listPhotos();
      const need = new Set(); doc.items.forEach((i) => { if (i.asset && assets[i.asset]) need.add(i.asset); }); doc.library.forEach((id) => need.add(id)); doc.stickers.forEach((id) => need.add(id));
      const todo = [...need].filter((id) => !ACCT.cloudIds.has(id) && /^data:image\/(png|jpeg|webp|gif);base64,/.test(assets[id]));
      for (let i = 0; i < todo.length; i += 3) await Promise.all(todo.slice(i, i + 3).map(async (id) => { await CLOUD.uploadPhoto(id, assets[id]); ACCT.cloudIds.add(id); }));
      const thumb = thumbOf(doc);
      let row = ACCT.draftId ? await CLOUD.updateDraft(ACCT.draftId, { doc, thumb }) : null;
      if (!row) {
        ACCT.draftName = ACCT.draftName || `${S.acct.untitled} · ${fmtDate(Date.now())}`;
        row = await CLOUD.createDraft(ACCT.draftName, doc, thumb);
        ACCT.draftId = row.id; rememberDraft(row.id); ACCT.list = null;
      }
      setStatus(ACCT.dirty ? 'saving' : 'saved');
    } catch (e) {
      ACCT.dirty = true;
      if (e && /draft limit/.test(e.message || '')) { ACCT.blocked = true; setStatus('err'); toast(S.acct.limit); }
      else { setStatus('err'); clearTimeout(cloudT); cloudT = setTimeout(cloudSave, 10000); }
    } finally {
      ACCT.busy = false;
      if (ACCT.again || (ACCT.dirty && ACCT.status !== 'err')) { clearTimeout(cloudT); cloudT = setTimeout(cloudSave, 400); }
    }
  }
  async function flushCloud() {
    if (!ACCT.user) return;
    if (ACCT.dirty && !ACCT.blocked && CO.role !== 'guest') await cloudSave();
    for (let i = 0; i < 100 && ACCT.busy; i++) await new Promise((r) => setTimeout(r, 100));
  }
  function freshBoard() {
    applyTemplate('pul', { fresh: true, silent: true });
    hist.past = []; hist.future = []; lastSnap = snapshot();
    renderAll(); renderInspector(); syncChrome(); fit(); updateUndo(); coBroadcast(); scheduleSave();
  }
  async function openDraft(id, opts = {}) {
    ACCT.loading = true;
    try {
      await flushCloud();
      const row = await CLOUD.getDraft(id);
      if (!row || !row.doc || typeof row.doc !== 'object') throw new Error('missing');
      const d = row.doc;
      const snap = cleanSnap(JSON.stringify({ format: d.format, bg: d.bg, template: d.template, items: d.items }));
      if (!snap) throw new Error('bad doc');
      const clean = JSON.parse(snap);
      const ids = (a) => (Array.isArray(a) ? a.filter(okId).slice(0, 400) : []);
      const library = ids(d.library), stickers = ids(d.stickers);
      const want = new Set([...library, ...stickers]); clean.items.forEach((i) => { if (i.asset) want.add(i.asset); });
      const miss = [...want].filter((x) => !Object.hasOwn(assets, x));
      let lost = 0;
      for (let i = 0; i < miss.length; i += 4) {
        await Promise.all(miss.slice(i, i + 4).map(async (x) => { const u = await CLOUD.downloadPhoto(x).catch(() => null); if (u) { await registerAsset(x, u); if (ACCT.cloudIds) ACCT.cloudIds.add(x); } else lost++; }));
      }
      if (destroyed) return;
      Object.assign(state, { format: clean.format, bg: clean.bg, template: clean.template, items: clean.items });
      state.library = [...new Set([...library, ...state.library])].filter((x) => assets[x]);
      state.stickers = [...new Set([...stickers, ...state.stickers])].filter((x) => assets[x]);
      selectedId = null; hist.past = []; hist.future = []; lastSnap = snapshot();
      ACCT.draftId = row.id; ACCT.draftName = String(row.name || '').slice(0, 60); ACCT.dirty = false; rememberDraft(row.id);
      renderAll(); renderLibrary(); renderMyStickers(); renderInspector(); syncChrome(); fit(); updateUndo(); coBroadcast(); scheduleSave();
      setStatus('saved');
      if (lost) toast(S.acct.missingPhotos(lost)); else if (!opts.quiet) toast(S.acct.opened(ACCT.draftName || S.acct.untitled));
    } catch (e) {
      if (!opts.quiet) toast(S.acct.loadFail);
      throw e;
    } finally { ACCT.loading = false; }
  }
  async function newDraft() {
    await flushCloud();
    ACCT.draftId = null; ACCT.draftName = ''; ACCT.dirty = false; rememberDraft(null); setStatus('');
    freshBoard(); openAcct(false);
  }
  function renderAcct() {
    if (!acctPop) return;
    const label = acctBtn.querySelector('[data-acctlabel]');
    label.textContent = ACCT.user ? S.acct.account : S.acct.signIn;
    acctBtn.classList.toggle('is-on', !!ACCT.user);
    if (!ACCT.user) {
      acctPop.innerHTML = `<h3>${S.acct.title}</h3><p>${S.acct.intro}</p><button class="btn btn-post acct-google" data-acctgoogle><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7Z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z"/></svg><span>${S.acct.google}</span></button><p class="co-note">${S.acct.privacy}</p>`;
      return;
    }
    const who = esc(ACCT.user.name || ACCT.user.email);
    const list = ACCT.list == null ? `<p class="co-wait">${S.acct.loading}</p>` : ACCT.list === 'err' ? `<p class="co-err">${S.acct.listFail}</p>`
      : ACCT.list.length ? `<ul class="acct-list">${ACCT.list.map((d) => `<li class="${d.id === ACCT.draftId ? 'is-cur' : ''}"><button class="acct-open" data-acctopen="${d.id}" title="${S.acct.open}">${d.thumb ? `<img src="${esc(d.thumb)}" alt="">` : '<span class="acct-nothumb"></span>'}<span><b>${esc(d.name || S.acct.untitled)}</b><small>${d.id === ACCT.draftId ? S.acct.current : esc(fmtDate(d.updated))}</small></span></button><button class="ws-icon" data-acctren="${d.id}" title="${S.acct.rename}" aria-label="${S.acct.rename}">${icon('pencil', 15)}</button><button class="ws-icon" data-acctdel="${d.id}" title="${S.acct.del}" aria-label="${S.acct.del}">${icon('trash', 15)}</button></li>`).join('')}</ul>`
        : `<p class="co-note">${S.acct.empty}</p>`;
    acctPop.innerHTML = `<div class="acct-head"><span class="acct-ava" aria-hidden="true">${esc((ACCT.user.name || ACCT.user.email || '?').trim().charAt(0).toUpperCase())}</span><span><b>${who}</b><small>${esc(ACCT.user.email)}</small></span></div>
      <p class="acct-status" data-acctstatus role="status" aria-live="polite">${acctStatusText()}</p>
      <div class="acct-row"><h4>${S.acct.drafts}</h4><button class="opt" data-acctnew>${icon('plus', 15)} ${S.acct.newDraft}</button></div>
      ${list}
      <div class="acct-foot"><button class="opt" data-acctout>${icon('logout', 15)} ${S.acct.signOut}</button><button class="acct-danger" data-acctkill>${S.acct.delAccount}</button></div>`;
  }
  async function refreshList() {
    try { ACCT.list = await CLOUD.listDrafts(); } catch (e) { ACCT.list = 'err'; }
    if (!acctPop.hidden) renderAcct();
  }
  function openAcct(open) {
    if (!acctPop) return;
    acctPop.hidden = !open; acctBtn.setAttribute('aria-expanded', String(open));
    if (open) { if (ACCT.user) { ACCT.list = null; refreshList(); } renderAcct(); acctPop.classList.toggle('pop-left', acctBtn.getBoundingClientRect().left < window.innerWidth / 2); }
  }
  async function startSignIn() {
    // giriş için sayfa Google'a gidip dönecek: üzerindeki çalışma kaybolmasın
    clearTimeout(saveT);
    try { await DB.set('state', { ...JSON.parse(lastSnap), library: state.library, stickers: state.stickers }); if (hist.past.length) sessionStorage.setItem('vtw-carry', '1'); sessionStorage.setItem('vtw-goto', '1'); } catch (er) { /* */ }
    carrying = true;
    try { await CLOUD.signInWithGoogle(); } catch (e) { carrying = false; toast(S.acct.signInFail); }
  }
  function reloadWith(msg) { try { sessionStorage.setItem('vtw-toast', msg); } catch (e) { /* */ } carrying = true; location.reload(); }
  if (acctPop) {
    on(acctBtn, 'click', () => openAcct(acctPop.hidden));
    on(document, 'pointerdown', (e) => { if (!acctPop.hidden && !acctPop.contains(e.target) && !acctBtn.contains(e.target) && !e.target.closest('.ws-modal')) openAcct(false); });
    on(acctPop, 'click', async (e) => {
      const t = (sel) => e.target.closest(sel);
      if (t('[data-acctgoogle]')) startSignIn();
      else if (t('[data-acctnew]')) newDraft();
      else if (t('[data-acctopen]')) { const id = t('[data-acctopen]').dataset.acctopen; if (id !== ACCT.draftId) { openAcct(false); openDraft(id).catch(() => {}); } else openAcct(false); }
      else if (t('[data-acctren]')) {
        const id = t('[data-acctren]').dataset.acctren, d = (Array.isArray(ACCT.list) ? ACCT.list : []).find((x) => x.id === id); if (!d) return;
        const name = window.prompt(S.acct.renameAsk, d.name || ''); if (name == null) return;
        const clean = name.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 60); if (!clean) return;
        try { await CLOUD.updateDraft(id, { name: clean }); d.name = clean; if (id === ACCT.draftId) ACCT.draftName = clean; renderAcct(); } catch (er) { toast(S.acct.offline); }
      } else if (t('[data-acctdel]')) {
        const id = t('[data-acctdel]').dataset.acctdel, d = (Array.isArray(ACCT.list) ? ACCT.list : []).find((x) => x.id === id); if (!d) return;
        if (!window.confirm(S.acct.delAsk(d.name || S.acct.untitled))) return;
        if (id === ACCT.draftId) { clearTimeout(cloudT); ACCT.dirty = false; await flushCloud(); }
        try {
          await CLOUD.deleteDraft(id); ACCT.blocked = false; ACCT.cloudIds = null;
          ACCT.list = Array.isArray(ACCT.list) ? ACCT.list.filter((x) => x.id !== id) : null;
          if (id === ACCT.draftId) { ACCT.draftId = null; ACCT.draftName = ''; rememberDraft(null); setStatus(''); freshBoard(); }
          renderAcct();
        } catch (er) { toast(S.acct.offline); }
      } else if (t('[data-acctout]')) {
        await flushCloud(); try { await CLOUD.signOut(); } catch (er) { /* */ }
        rememberDraft(null); reloadWith(S.acct.signedOut);
      } else if (t('[data-acctkill]')) {
        if (!window.confirm(S.acct.delAccountAsk)) return;
        clearTimeout(cloudT); ACCT.blocked = true;
        try { await CLOUD.deleteAccount(); reloadWith(S.acct.delAccountDone); } catch (er) { ACCT.blocked = false; toast(S.acct.delAccountFail); }
      }
    });
    on(document, 'visibilitychange', () => { if (document.visibilityState === 'hidden' && ACCT.dirty) cloudSave(); });
  }
  // açılışta: oturumu hazırla, varsa kaldığın taslağı aç ya da giriş öncesi panoyu yeni taslak olarak kaydet
  async function startCloud(carried, carriedDraft) {
    if (!CLOUD.cloudEnabled) return;
    let user = null;
    try {
      user = await CLOUD.initAuth((u, ev) => {
        if (ev === 'SIGNED_OUT' && ACCT.user) { ACCT.user = null; ACCT.draftId = null; clearTimeout(cloudT); setStatus(''); renderAcct(); }
      });
    } catch (e) { return; }
    let note = ''; try { note = sessionStorage.getItem('vtw-toast') || ''; sessionStorage.removeItem('vtw-toast'); } catch (e) { /* */ }
    if (destroyed) return;
    ACCT.user = user; renderAcct();
    if (note) toast(note);
    try { if (sessionStorage.getItem('vtw-goto') === '1') { sessionStorage.removeItem('vtw-goto'); root.scrollIntoView({ block: 'start' }); } } catch (e) { /* */ }
    if (!user) return;
    if (inviteRoom) return; // arkadaşının odasına katılıyor: taslak açma
    if (carried) {
      // dil değişince aynı taslakla devam; giriş öncesi yapılan çalışma yeni taslak olur
      ACCT.draftId = carriedDraft || null;
      if (carriedDraft) rememberDraft(carriedDraft);
      ACCT.dirty = true; cloudSave();
      if (!carriedDraft) toast(S.acct.signedIn);
      return;
    }
    let last = null; try { last = localStorage.getItem('vtw-draft'); } catch (e) { /* */ }
    try {
      if (last) { await openDraft(last, { quiet: true }); return; }
    } catch (e) { rememberDraft(null); }
    try {
      const list = await CLOUD.listDrafts(); ACCT.list = list;
      if (list.length) await openDraft(list[0].id, { quiet: true });
    } catch (e) { /* */ }
  }

  /* ---------- bildirim ---------- */
  let toastT;
  function toast(msg, action) {
    const el = $('[data-toast]');
    el.innerHTML = `<span>${esc(msg)}</span>` + (action ? `<button>${esc(action.label)}</button>` : '');
    if (action) el.querySelector('button').onclick = () => { action.fn(); el.hidden = true; };
    el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (el.hidden = true), action ? 6000 : 3200);
  }

  /* ---------- başlangıç ---------- */
  let destroyed = false;
  const ready = (async () => {
    buildChrome(); updateUndo();
    const specs = new Set(Object.values(FONTS).filter((f) => !f.lazy).map((f) => `${f.st} ${f.w} 40px "${f.fam}"`));
    specs.add('400 40px "Courier Prime"'); specs.add('600 40px "Familjen Grotesk"');
    const fontsP = Promise.race([Promise.all([...specs].map((s) => document.fonts.load(s))), new Promise((r) => setTimeout(r, 3500))]).catch(() => {});
    let restored = false, carryDraft = '';
    try {
      const saved = await DB.get('state');
      let carry = false; try { carry = sessionStorage.getItem('vtw-carry') === '1'; sessionStorage.removeItem('vtw-carry'); carryDraft = sessionStorage.getItem('vtw-carry-draft') || ''; sessionStorage.removeItem('vtw-carry-draft'); if (!/^[0-9a-f-]{36}$/.test(carryDraft)) carryDraft = ''; } catch (er) { /* */ }
      if (saved && Array.isArray(saved.items) && FORMATS[saved.format]) {
        // Pano her açılışta temiz başlar; yalnızca yüklenen fotoğraf ve sticker kütüphanesi kalır.
        // İstisna: dil değiştirilerek gelindiyse pano olduğu gibi taşınır.
        Object.assign(state, { library: saved.library || [], stickers: saved.stickers || [] });
        const ids = new Set([...state.library, ...state.stickers]);
        if (carry) saved.items.forEach((i) => { if (i && typeof i.asset === 'string') ids.add(i.asset); });
        await Promise.all([...ids].map(async (id) => { const d = await DB.get('asset:' + id).catch(() => null); if (d) await registerAsset(id, d); }));
        state.library = state.library.filter((id) => assets[id]);
        state.stickers = state.stickers.filter((id) => assets[id]);
        if (carry) { Object.assign(state, { format: saved.format, bg: saved.bg, template: saved.template, items: saved.items }); restored = true; }
      }
    } catch (e) { /* özel modda IndexedDB olmayabilir */ }
    await fontsP;
    if (destroyed) return;
    if (!restored) applyTemplate('pul', { silent: true });
    lastSnap = snapshot();
    renderAll(); renderLibrary(); renderMyStickers(); renderInspector(); syncChrome(); buildTemplateThumbs();
    if (inviteRoom) joinRoom(inviteRoom);
    startCloud(restored, carryDraft);
    const onFonts = () => { state.items.forEach((i) => { const g = nodeOf(i.id); if (g) sizeNode(g, i); }); mainLayer.batchDraw(); tr.forceUpdate(); };
    document.fonts.addEventListener('loadingdone', onFonts); listeners.push(() => document.fonts.removeEventListener('loadingdone', onFonts));
  })();

  return {
    ready,
    async addFiles(files) { await ready; return handleFiles(files); },
    async startBlank() { await ready; applyTemplate('bos'); },
    destroy() { destroyed = true; listeners.forEach((f) => f()); ro.disconnect(); stage.destroy(); root.innerHTML = ''; },
  };
}
