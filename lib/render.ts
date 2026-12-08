import { Brand, H, Slide, W } from './types';
import { Palette, getPalette, ink, onColor } from './palettes';

const SANS = '"Inter",system-ui,"Segoe UI",Arial,sans-serif';
const SERIF = "Georgia,'Times New Roman',serif";
const PAD = 72;
const TW = W - PAD * 2;
const LOGO_MAX_H = 96;
const LOGO_MAX_W = 240;
const LOGO_M = 52;
const LOGO_GAP = 32;

const font = (weight: number | string, size: number, fam = SANS) => `${weight} ${size}px ${fam}`;

type C = CanvasRenderingContext2D;
interface Blk { lines: string[]; lh: number; font: string; h: number }
interface R { c: C; s: Slide; P: Palette; b: Brand; over: boolean }

const fTitle = (r: R, weight: number | string, size: number, forceItalic = false) =>
  `${r.s.titleItalic || forceItalic ? 'italic ' : ''}${weight} ${size}px ${r.s.titleFont}`;
const fBody = (r: R, weight: number | string, size: number) => `${weight} ${size}px ${r.s.bodyFont}`;
const fMeta = (r: R, weight: number | string, size: number) => `${weight} ${size}px ${r.s.metaFont}`;
const overlayFg = (r: R, fallback: string) => (r.s.palette === 'custom' ? r.P.fg : fallback);
const overlaySub = (r: R, fallback: string) => (r.s.palette === 'custom' ? r.P.sub : fallback);

/* ---------------- warna & geometri modern ---------------- */
function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return { r, g, b };
  }
  if (clean.length >= 6) {
    const n = parseInt(clean.slice(0, 6), 16);
    if (!Number.isNaN(n)) return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  return { r: 17, g: 17, b: 17 };
}

function rgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${r},${g},${b},${a.toFixed(3)})`;
}

function roundRectPath(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number | { tl?: number; tr?: number; br?: number; bl?: number },
) {
  const r =
    typeof radius === 'number'
      ? { tl: radius, tr: radius, br: radius, bl: radius }
      : { tl: radius.tl ?? 0, tr: radius.tr ?? 0, br: radius.br ?? 0, bl: radius.bl ?? 0 };
  const maxR = Math.min(w / 2, h / 2);
  const tl = Math.min(r.tl, maxR);
  const tr = Math.min(r.tr, maxR);
  const br = Math.min(r.br, maxR);
  const bl = Math.min(r.bl, maxR);

  c.beginPath();
  c.moveTo(x + tl, y);
  c.lineTo(x + w - tr, y);
  if (tr) c.quadraticCurveTo(x + w, y, x + w, y + tr);
  c.lineTo(x + w, y + h - br);
  if (br) c.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  c.lineTo(x + bl, y + h);
  if (bl) c.quadraticCurveTo(x, y + h, x, y + h - bl);
  c.lineTo(x, y + tl);
  if (tl) c.quadraticCurveTo(x, y, x + tl, y);
  c.closePath();
}

function fillRoundRect(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number | { tl?: number; tr?: number; br?: number; bl?: number },
  fill: string,
  shadow = false,
) {
  c.save();
  if (shadow) {
    c.shadowColor = 'rgba(0,0,0,0.22)';
    c.shadowBlur = 28;
    c.shadowOffsetY = 10;
  }
  roundRectPath(c, x, y, w, h, radius);
  c.fillStyle = fill;
  c.fill();
  c.restore();
}

/* ---------------- primitif teks ---------------- */
function wrap(c: C, text: string, maxW: number): string[] {
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const t = line ? line + ' ' + word : word;
      if (c.measureText(t).width > maxW && line) {
        lines.push(line);
        line = word;
      } else {
        line = t;
      }
    }
    lines.push(line);
  }
  return lines;
}

/** Teks dengan ukuran huruf TETAP. Jika melebihi maxLines dipotong dengan "…" dan ditandai overflow. */
function block(r: R, text: string, f: string, size: number, lhk: number, maxW: number, maxLines: number): Blk {
  const c = r.c;
  c.font = f;
  let lines = text.trim() ? wrap(c, text.trim(), maxW) : [];
  if (lines.length > maxLines) {
    r.over = true;
    lines = lines.slice(0, Math.max(1, maxLines));
    let l = lines[lines.length - 1];
    while (l.length > 1 && c.measureText(l + '…').width > maxW) l = l.slice(0, -1);
    lines[lines.length - 1] = l.trimEnd() + '…';
  }
  const lh = size * lhk;
  return { lines, lh, font: f, h: lines.length * lh };
}

function draw(r: R, b: Blk, x: number, y: number, color: string, align: CanvasTextAlign = 'left') {
  const c = r.c;
  c.font = b.font;
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = 'top';
  b.lines.forEach((l, i) => c.fillText(l, x, y + i * b.lh));
}

const fits = (avail: number, lh: number) => Math.max(1, Math.floor(avail / lh));

/* ---------------- foto, cutout, & gradasi ---------------- */
function drawCover(
  c: C,
  im: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  zoom: number,
  px: number,
  py: number,
) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  const k = Math.max(w / im.width, h / im.height) * zoom;
  const dw = im.width * k;
  const dh = im.height * k;
  const ox = (dw - w) / 2;
  const oy = (dh - h) / 2;
  c.drawImage(im, x - ox - (px / 100) * ox, y - oy - (py / 100) * oy, dw, dh);
  c.restore();
}

/** Subjek cutout (PNG transparan / AI Cutout): terjangkar rapi ke dasar area dengan shadow halus. */
function drawCutoutSubject(
  c: C,
  im: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  zoom: number,
  px: number,
  py: number,
) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();

  const k = Math.min(w / im.width, h / im.height) * 1.02 * zoom;
  const dw = im.width * k;
  const dh = im.height * k;
  const dx = x + (w - dw) / 2 + (px / 100) * (w * 0.28);
  const dy = y + h - dh - (py / 100) * (h * 0.22);

  c.shadowColor = 'rgba(0,0,0,0.32)';
  c.shadowBlur = 30;
  c.shadowOffsetY = 8;
  c.drawImage(im, dx, dy, dw, dh);
  c.restore();
}

/** Foto biasa yang tepi atasnya dilembutkan (feather fade) saat belum memakai AI Cutout. */
function drawFeatheredPhoto(
  c: C,
  im: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  zoom: number,
  px: number,
  py: number,
  featherTopPx = 110,
) {
  if (typeof document === 'undefined') {
    drawCover(c, im, x, y, w, h, zoom, px, py);
    return;
  }
  const tmp = document.createElement('canvas');
  tmp.width = Math.max(1, Math.round(w));
  tmp.height = Math.max(1, Math.round(h));
  const tc = tmp.getContext('2d');
  if (!tc) {
    drawCover(c, im, x, y, w, h, zoom, px, py);
    return;
  }

  drawCover(tc, im, 0, 0, tmp.width, tmp.height, zoom, px, py);
  tc.save();
  tc.globalCompositeOperation = 'destination-in';
  const g = tc.createLinearGradient(0, 0, 0, tmp.height);
  const fRatio = Math.min(0.45, Math.max(0.08, featherTopPx / tmp.height));
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(fRatio * 0.5, 'rgba(0,0,0,0.55)');
  g.addColorStop(fRatio, 'rgba(0,0,0,1)');
  g.addColorStop(1, 'rgba(0,0,0,1)');
  tc.fillStyle = g;
  tc.fillRect(0, 0, tmp.width, tmp.height);
  tc.restore();

  c.drawImage(tmp, x, y, w, h);
}

function drawEditorialPlaceholder(c: C, P: Palette, x: number, y: number, w: number, h: number, label: string) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();

  const baseDark = P.mode === 'dark' ? P.bg : '#1b202b';
  const g = c.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, rgba(baseDark, 1));
  g.addColorStop(0.55, '#202634');
  g.addColorStop(1, rgba(P.accent, 0.32));
  c.fillStyle = g;
  c.fillRect(x, y, w, h);

  c.strokeStyle = 'rgba(255,255,255,0.035)';
  c.lineWidth = 2;
  for (let d = -h; d < w + h; d += 44) {
    c.beginPath();
    c.moveTo(x + d, y);
    c.lineTo(x + d - h * 0.45, y + h);
    c.stroke();
  }

  const cx = x + w / 2;
  const cy = y + h / 2;
  c.font = font(600, 24);
  const tw = c.measureText(label).width + 64;
  fillRoundRect(c, cx - tw / 2, cy - 26, tw, 52, 26, 'rgba(12,14,18,0.56)');
  c.fillStyle = 'rgba(255,255,255,0.84)';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(label, cx, cy + 1);
  c.restore();
}

function photoSlot(
  r: R,
  im: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  zoom = 1,
  px = 0,
  py = 0,
  placeholderLabel = 'Unggah Foto',
) {
  if (im) {
    drawCover(r.c, im, x, y, w, h, zoom, px, py);
    return;
  }
  drawEditorialPlaceholder(r.c, r.P, x, y, w, h, placeholderLabel);
}

function photo(r: R, x: number, y: number, w: number, h: number) {
  photoSlot(r, r.s.img, x, y, w, h, r.s.zoom, r.s.px, r.s.py);
}

/** Render visual utama: bila Mode Cutout aktif, tampilkan studio background + subjek terpotong rapi. */
function renderVisualLayer(r: R, x: number, y: number, w: number, h: number, bgFill?: string) {
  const { c, s, P } = r;
  if (s.isCutout && s.img) {
    const base = bgFill ?? P.bg;
    const g = c.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, base);
    g.addColorStop(1, rgba(P.accent, 0.45));
    c.fillStyle = base;
    c.fillRect(x, y, w, h);
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
    drawCutoutSubject(c, s.img, x, y, w, h, s.zoom, s.px, s.py);
    return;
  }
  photo(r, x, y, w, h);
}

/** Gradasi warna brand multi-stop agar foto melebur mulus ke warna solid tanpa garis kasar. */
function colorGradient(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  hex: string,
  fromAlpha: number,
  toAlpha: number,
  dir: 'down' | 'up' = 'down',
) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  const stops = [0, 0.24, 0.48, 0.72, 0.88, 1];
  for (const t of stops) {
    if (dir === 'down') {
      const eased = t * t * (0.35 + 0.65 * t);
      const a = fromAlpha + (toAlpha - fromAlpha) * eased;
      g.addColorStop(t, rgba(hex, a));
    } else {
      const u = 1 - t;
      const eased = u * u * (0.35 + 0.65 * u);
      const a = toAlpha + (fromAlpha - toAlpha) * eased;
      g.addColorStop(t, rgba(hex, a));
    }
  }
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
}

function shade(c: C, alpha: number) {
  c.fillStyle = `rgba(0,0,0,${alpha})`;
  c.fillRect(0, 0, W, H);
}

/** Pill label modern membulat halus. align 'center' → x adalah titik tengah. */
function pill(r: R, text: string, x: number, y: number, bg: string, fg: string, align: 'left' | 'center' = 'left') {
  const c = r.c;
  c.font = fMeta(r, 700, 24);
  const w = c.measureText(text).width + 42;
  const h = 46;
  const px = align === 'center' ? x - w / 2 : x;
  fillRoundRect(c, px, y, w, h, 999, bg);
  c.fillStyle = fg;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText(text, px + 21, y + h / 2 + 1);
  c.textBaseline = 'alphabetic';
}

/* ---------------- ornamen editorial modern ---------------- */
function drawHandleBadge(r: R, forceDark = true) {
  if (!r.s.showHandleBadge) return;
  const text = r.s.handle.trim();
  if (!text) return;

  const { c, P, b, s } = r;
  const logoAtTr = Boolean(b.show && b.logo && s.logoPos === 'tr');

  c.font = fMeta(r, 700, 22);
  const tw = c.measureText(text).width;
  const padX = 18;
  const bw = tw + padX * 2;
  const bh = 42;
  const bx = logoAtTr ? PAD : W - PAD - bw;
  const by = 52;
  const bg = forceDark ? 'rgba(12, 12, 14, 0.88)' : rgba(P.bg, 0.9);
  const fg = forceDark ? '#ffffff' : onColor(P.bg);

  fillRoundRect(c, bx, by, bw, bh, 7, bg);
  c.fillStyle = fg;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, bx + bw / 2, by + bh / 2 + 1);
  c.textBaseline = 'alphabetic';
}

function drawVerticalCredit(r: R, text: string, x: number, yBottom: number, color: string) {
  const clean = text.trim();
  if (!clean) return;
  const { c } = r;
  c.save();
  c.translate(x, yBottom);
  c.rotate(-Math.PI / 2);
  c.font = fMeta(r, 600, 18);
  c.fillStyle = color;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText(clean, 0, 0);
  c.restore();
}

function drawSwipeArrow(r: R, color: string) {
  const { c } = r;
  const xEnd = W - PAD;
  const xStart = xEnd - 54;
  const y = H - 54;
  c.save();
  c.strokeStyle = color;
  c.lineWidth = 3.6;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(xStart, y);
  c.lineTo(xEnd, y);
  c.moveTo(xEnd - 15, y - 13);
  c.lineTo(xEnd, y);
  c.lineTo(xEnd - 15, y + 13);
  c.stroke();
  c.restore();
}

function drawSportBg(c: C, P: Palette) {
  const g = c.createLinearGradient(0, 0, W, H);
  if (P.id === 'arena') {
    g.addColorStop(0, '#00d9ff');
    g.addColorStop(0.52, '#35f2a2');
    g.addColorStop(1, '#eaff00');
  } else {
    g.addColorStop(0, P.bg);
    g.addColorStop(0.65, rgba(P.accent, 0.85));
    g.addColorStop(1, P.accent);
  }
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);

  // Aksen geometris chevron miring untuk kedalaman siaran sport/modern
  c.save();
  c.fillStyle = P.mode === 'light' ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.06)';
  c.beginPath();
  c.moveTo(0, 140);
  c.lineTo(W * 0.62, 560);
  c.lineTo(0, 980);
  c.closePath();
  c.fill();

  c.fillStyle = P.mode === 'light' ? 'rgba(0,0,0,0.05)' : 'rgba(0,0,0,0.14)';
  c.beginPath();
  c.moveTo(W, 220);
  c.lineTo(W * 0.44, 690);
  c.lineTo(W, 1180);
  c.closePath();
  c.fill();
  c.restore();
}

function drawTopBrandPill(r: R) {
  const { c, s, b, P } = r;

  // Kiri atas: badge topik/sekunder opsional atau kicker
  if (s.badgeImg) {
    const k = Math.min(160 / s.badgeImg.width, 108 / s.badgeImg.height);
    const dw = s.badgeImg.width * k;
    const dh = s.badgeImg.height * k;
    c.drawImage(s.badgeImg, PAD, 42, dw, dh);
  } else if (s.type === 'cover' && s.kicker.trim()) {
    pill(r, s.kicker.toUpperCase(), PAD, 56, ink(P), '#ffffff');
  }

  // Kanan atas: pill putih menempel tepi kanan (gaya siaran modern)
  const ph = 98;
  const py = 46;
  const ls = logoSize(b);
  let pillW = 240;

  if (ls) {
    pillW = Math.max(220, ls.w + 76);
  } else if (s.handle.trim()) {
    c.font = fMeta(r, 800, 26);
    pillW = Math.max(210, c.measureText(s.handle.trim()).width + 72);
  }

  fillRoundRect(c, W - pillW, py, pillW + 4, ph, { tl: ph / 2, bl: ph / 2, tr: 0, br: 0 }, '#ffffff', true);

  if (ls && b.logo) {
    const maxW = pillW - 56;
    const maxH = ph - 28;
    const k = Math.min(maxW / b.logo.width, maxH / b.logo.height);
    const dw = b.logo.width * k;
    const dh = b.logo.height * k;
    c.drawImage(b.logo, W - pillW + (pillW - dw) / 2, py + (ph - dh) / 2, dw, dh);
  } else {
    c.font = fMeta(r, 800, 26);
    c.fillStyle = P.fg;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(s.handle.trim() || '@articall', W - pillW / 2, py + ph / 2 + 1);
    c.textBaseline = 'alphabetic';
  }
}

/* ---------------- tabel kredit ---------------- */
const creditRows = (s: Slide) => s.credits.filter(r => r.name.trim()).slice(0, 4);
const ROW_H = 40;
const creditsH = (s: Slide) => creditRows(s).length * ROW_H;

function drawCredits(r: R, x: number, y: number, roleCol: string, nameCol: string, align: 'left' | 'center' = 'left') {
  const c = r.c;
  creditRows(r.s).forEach((row, i) => {
    const yy = y + i * ROW_H;
    c.textBaseline = 'top';
    if (align === 'left') {
      c.textAlign = 'left';
      c.font = fMeta(r, 700, 20);
      c.fillStyle = roleCol;
      c.fillText(row.role.toUpperCase(), x, yy + 4);
      c.font = fMeta(r, 500, 25);
      c.fillStyle = nameCol;
      c.fillText(row.name, x + 176, yy);
    } else {
      c.textAlign = 'center';
      c.font = fMeta(r, 500, 24);
      c.fillStyle = nameCol;
      c.fillText(`${row.role.toUpperCase()}  ·  ${row.name}`, x, yy);
    }
  });
}

/* ---------------- logo ---------------- */
function logoSize(b: Brand) {
  if (!b.show || !b.logo) return null;
  const k = Math.min(LOGO_MAX_W / b.logo.width, LOGO_MAX_H / b.logo.height);
  return { w: b.logo.width * k, h: b.logo.height * k };
}

/** Atas: menempel di sudut atas. Bawah: berada tepat DI ATAS blok judul (blockTop). */
function drawLogo(r: R, blockTop: number) {
  const d = logoSize(r.b);
  if (!d) return;
  const x = r.s.logoPos.endsWith('l') ? LOGO_M : W - LOGO_M - d.w;
  const y = r.s.logoPos.startsWith('t') ? LOGO_M : Math.max(24, blockTop - LOGO_GAP - d.h);
  r.c.drawImage(r.b.logo!, x, y, d.w, d.h);
}

/** Batas atas konten untuk layout yang teksnya mulai dari atas (menyisakan ruang logo/badge). */
const contentTop = (r: R) => (logoSize(r.b) ? 52 + LOGO_MAX_H + LOGO_GAP : r.s.showHandleBadge && r.s.handle.trim() ? 124 : 92);

/* ---------------- COVER ---------------- */
function coverFotoBawah(r: R) {
  const { c, s, P } = r;
  const a = s.grad / 100;
  const photoEnd = Math.round(H * 0.77);
  const fadeSpan = Math.round(240 + a * 340);
  const fadeStart = Math.max(120, photoEnd - fadeSpan);

  c.fillStyle = P.bg;
  c.fillRect(0, 0, W, H);
  renderVisualLayer(r, 0, 0, W, photoEnd, P.bg);
  colorGradient(c, 0, fadeStart, W, photoEnd - fadeStart + 2, P.bg, 0, 1, 'down');

  const t = block(r, s.title, fTitle(r, 800, 72), 72, 1.14, TW, 5);
  const kH = s.kicker.trim() ? 46 + 22 : 0;
  const cr = creditsH(s);
  const total = kH + t.h + (cr ? 36 + cr : 0);
  let y = H - PAD - total;
  const top = y;

  if (kH) {
    pill(r, s.kicker.toUpperCase(), PAD, y, P.accent, onColor(P.accent));
    y += kH;
  }
  draw(r, t, PAD, y, overlayFg(r, P.fg));
  y += t.h;

  if (cr) {
    y += 18;
    c.fillStyle = rgba(P.fg, 0.35);
    c.fillRect(PAD, y, 56, 3);
    y += 18;
    drawCredits(r, PAD, y, rgba(P.fg, 0.72), overlaySub(r, P.sub));
  }

  drawVerticalCredit(r, s.photoCredit, 38, photoEnd - 150, 'rgba(255,255,255,0.75)');
  drawHandleBadge(r);
  drawLogo(r, top);
}

function coverFormalNews(r: R) {
  const { c, s, P } = r;
  const imgX = 78;
  const imgY = 10;
  const imgW = W - imgX;
  const imgH = 650;

  c.fillStyle = P.bg;
  c.fillRect(0, 0, W, H);
  c.fillStyle = P.accent;
  c.fillRect(0, 0, W, 10);

  renderVisualLayer(r, imgX, imgY, imgW, imgH, P.bg);
  drawVerticalCredit(r, s.photoCredit, 44, imgY + imgH - 24, rgba(P.fg, 0.72));

  const ls = logoSize(r.b);
  if (ls && r.b.logo) {
    const k = Math.min(150 / r.b.logo.width, 64 / r.b.logo.height);
    const dw = r.b.logo.width * k;
    const dh = r.b.logo.height * k;
    c.drawImage(r.b.logo, W - 38 - dw, imgY + imgH - 28 - dh, dw, dh);
  }

  let y = 696;
  if (s.kicker.trim()) {
    c.font = fMeta(r, 800, 22);
    c.fillStyle = P.accent;
    c.textAlign = 'left';
    c.textBaseline = 'top';
    c.fillText(s.kicker.toUpperCase(), PAD, y);
    y += 22 + 16;
  }

  const t = block(r, s.title, fTitle(r, 800, 56), 56, 1.14, TW, 4);
  draw(r, t, PAD, y, P.fg);

  drawCredits(r, PAD, H - 56 - creditsH(s), P.accent, P.sub);
  drawSwipeArrow(r, P.id === 'sage-red' ? '#ffffff' : P.accent);
}

function coverKolaseTiga(r: R) {
  const { c, s, P } = r;
  const gap = 12;
  const topH = 384;
  const botH = 368;
  const halfW = (W - gap) / 2;
  const botY = topH + gap;
  const panelY = botY + botH;

  c.fillStyle = P.bg;
  c.fillRect(0, 0, W, H);

  photoSlot(r, s.img, 0, 0, W, topH, s.zoom, s.px, s.py, 'Foto 1 (Atas)');
  photoSlot(r, s.img2, 0, botY, halfW, botH, 1, 0, 0, 'Foto 2 (Kiri)');
  photoSlot(r, s.img3, halfW + gap, botY, halfW, botH, 1, 0, 0, 'Foto 3 (Kanan)');

  c.fillStyle = P.bg;
  c.fillRect(0, panelY, W, H - panelY);

  const cr = creditsH(s);
  const t = block(r, s.title, fTitle(r, 800, 68), 68, 1.14, TW, 4);
  const availH = H - panelY - 52 - (cr ? cr + 24 : 0);
  const ty = panelY + Math.max(44, (availH - t.h) / 2);
  draw(r, t, W / 2, ty, P.fg, 'center');

  if (cr) {
    drawCredits(r, W / 2, H - 44 - cr, rgba(P.fg, 0.72), P.sub, 'center');
  }

  drawHandleBadge(r);
  drawLogo(r, panelY + 28);
}

function coverArenaSport(r: R) {
  const { c, s, P } = r;
  drawSportBg(c, P);
  drawTopBrandPill(r);

  let y = 178;
  const t = block(r, s.title.toUpperCase(), fTitle(r, 900, 74), 74, 1.06, TW, 4);
  draw(r, t, PAD, y, P.fg);
  y += t.h;

  if (s.body.trim()) {
    y += 18;
    const b = block(r, s.body, fBody(r, 500, 32), 32, 1.4, TW, 4);
    draw(r, b, PAD, y, P.sub);
    y += b.h;
  }

  const subY = Math.max(y + 24, 560);
  const subH = H - subY;
  if (s.img) {
    if (s.isCutout) {
      drawCutoutSubject(c, s.img, 16, subY, W - 32, subH, s.zoom, s.px, s.py);
    } else {
      drawFeatheredPhoto(c, s.img, 0, subY, W, subH, s.zoom, s.px, s.py, 130);
    }
  } else {
    drawEditorialPlaceholder(c, P, PAD, subY + 24, TW, subH - 64, 'Unggah Foto / Klik AI Cutout');
  }
}

function coverFotoTengah(r: R) {
  const { c, s, P } = r;
  const a = s.grad / 100;
  const cx = W / 2;

  c.fillStyle = P.bg;
  c.fillRect(0, 0, W, H);
  renderVisualLayer(r, 0, 0, W, H, P.bg);
  shade(c, 0.24 + a * 0.56);

  const t = block(r, s.title, fTitle(r, 800, 86), 86, 1.1, TW, 6);
  const kH = s.kicker.trim() ? 46 + 26 : 0;
  const cr = creditsH(s);
  const total = kH + t.h + (cr ? 54 + cr : 0);
  let y = (H - total) / 2 + 16;
  const top = y;

  if (kH) {
    pill(r, s.kicker.toUpperCase(), cx, y, P.accent, onColor(P.accent), 'center');
    y += kH;
  }
  draw(r, t, cx, y, overlayFg(r, '#fff'), 'center');
  y += t.h;
  if (cr) {
    y += 24;
    c.fillStyle = P.accent;
    c.fillRect(cx - 32, y, 64, 4);
    y += 24;
    drawCredits(r, cx, y, P.accent, overlaySub(r, '#e5e7eb'), 'center');
  }

  drawVerticalCredit(r, s.photoCredit, 38, H - 72, 'rgba(255,255,255,0.7)');
  drawHandleBadge(r);
  drawLogo(r, top);
}

function coverBlokWarna(r: R) {
  const { c, s, P } = r;
  const py = 740;
  const onA = onColor(P.accent);

  c.fillStyle = P.accent;
  c.fillRect(0, 0, W, H);
  renderVisualLayer(r, 0, 0, W, py, P.bg);
  colorGradient(c, 0, py - 150, W, 150, P.accent, 0, 0.9, 'down');

  let y = py + 48;
  const top = y;
  if (s.kicker.trim()) {
    pill(r, s.kicker.toUpperCase(), PAD, y, rgba(onA, 0.14), overlayFg(r, onA));
    y += 46 + 20;
  }
  const t = block(r, s.title, fTitle(r, 800, 68), 68, 1.1, TW, 4);
  draw(r, t, PAD, y, overlayFg(r, onA));
  drawCredits(r, PAD, H - 52 - creditsH(s), overlaySub(r, onA), overlaySub(r, onA));

  drawVerticalCredit(r, s.photoCredit, 38, py - 40, 'rgba(255,255,255,0.75)');
  drawHandleBadge(r);
  drawLogo(r, top);
}

function coverBingkai(r: R) {
  const { c, s, P } = r;
  const imgX = 80;
  const imgY = 86;
  const imgW = W - imgX * 2;
  const imgH = 720;

  c.fillStyle = P.bg;
  c.fillRect(0, 0, W, H);
  c.fillStyle = P.accent;
  c.fillRect(0, 0, W, 10);

  c.save();
  c.shadowColor = 'rgba(0,0,0,0.2)';
  c.shadowBlur = 32;
  c.shadowOffsetY = 12;
  roundRectPath(c, imgX, imgY, imgW, imgH, 24);
  c.fillStyle = '#181a20';
  c.fill();
  c.restore();

  c.save();
  roundRectPath(c, imgX, imgY, imgW, imgH, 24);
  c.clip();
  renderVisualLayer(r, imgX, imgY, imgW, imgH, P.bg);
  c.restore();

  let y = imgY + imgH + 46;
  const top = y;
  if (s.kicker.trim()) {
    c.font = fMeta(r, 700, 24);
    c.fillStyle = P.accent;
    c.textAlign = 'left';
    c.textBaseline = 'top';
    c.fillText(s.kicker.toUpperCase(), PAD, y);
    y += 24 + 14;
  }
  const t = block(r, s.title, fTitle(r, 800, 64), 64, 1.12, TW, 3);
  draw(r, t, PAD, y, P.fg);
  drawCredits(r, PAD, H - 54 - creditsH(s), P.accent, P.sub);

  drawVerticalCredit(r, s.photoCredit, 44, imgY + imgH - 20, rgba(P.fg, 0.72));
  drawHandleBadge(r);
  drawLogo(r, top);
}

function coverPoster(r: R) {
  const { c, s, P } = r;
  const a = s.grad / 100;
  const onA = onColor(P.accent);

  c.fillStyle = P.accent;
  c.fillRect(0, 0, W, H);
  renderVisualLayer(r, 0, 820, W, H - 820, P.bg);
  colorGradient(c, 0, 820, W, 240, P.accent, 1, 0, 'up');
  colorGradient(c, 0, H - 280, W, 280, '#000000', 0, a * 0.7, 'down');

  let y = 175;
  const top = y;
  if (s.kicker.trim()) {
    pill(r, s.kicker.toUpperCase(), PAD, y, ink(P), '#ffffff');
    y += 46 + 24;
  }
  const t = block(r, s.title, fTitle(r, 900, 94), 94, 1.06, TW, 5);
  draw(r, t, PAD, y, overlayFg(r, onA));
  drawCredits(r, PAD, H - 52 - creditsH(s), overlaySub(r, '#ffffff'), overlaySub(r, '#ffffff'));

  drawHandleBadge(r);
  drawLogo(r, top);
}

/* ---------------- ISI BERITA ---------------- */
function isiFotoBawahFade(r: R) {
  const { c, s, P } = r;
  const a = s.grad / 100;
  const top = contentTop(r);
  const photoTop = 460;

  c.fillStyle = P.bg;
  c.fillRect(0, 0, W, H);

  renderVisualLayer(r, 0, photoTop, W, H - photoTop, P.bg);
  c.fillStyle = rgba(P.bg, 0.28 + a * 0.16);
  c.fillRect(0, photoTop, W, H - photoTop);
  colorGradient(c, 0, photoTop - 10, W, 340, P.bg, 1, 0, 'up');

  let y = top + 20;
  if (s.title.trim()) {
    const t = block(r, s.title, fTitle(r, 800, 44), 44, 1.15, TW, 2);
    draw(r, t, PAD, y, P.fg);
    y += t.h + 18;
  }
  const b = block(r, s.body, fBody(r, 500, 36), 36, 1.46, TW, fits(570 - y, 36 * 1.46));
  draw(r, b, PAD, y, P.fg);

  drawVerticalCredit(r, s.photoCredit, 38, H - 72, 'rgba(255,255,255,0.72)');
  drawHandleBadge(r);
  drawLogo(r, top);
}

function isiBeritaPenuh(r: R) {
  const { c, s, P } = r;
  const a = Math.max(0.45, s.grad / 100);
  const fadeStart = Math.round(H * 0.36);

  c.fillStyle = P.bg;
  c.fillRect(0, 0, W, H);
  renderVisualLayer(r, 0, 0, W, H, P.bg);
  colorGradient(c, 0, fadeStart, W, H - fadeStart, P.bg, 0, Math.min(1, 0.8 + a * 0.2), 'down');

  const hasTitle = s.title.trim().length > 0;
  const t = hasTitle ? block(r, s.title, fTitle(r, 800, 44), 44, 1.15, TW, 2) : null;
  const b = block(r, s.body, fBody(r, 500, 34), 34, 1.45, TW, 10);
  const gap = t && t.h && b.h ? 18 : 0;
  const total = (t?.h ?? 0) + gap + b.h;
  let y = H - PAD - total;
  const top = y;

  if (t && t.h) {
    draw(r, t, PAD, y, P.fg);
    y += t.h + gap;
  }
  draw(r, b, PAD, y, overlayFg(r, P.fg));

  drawVerticalCredit(r, s.photoCredit, 38, H - PAD - total - 28, 'rgba(255,255,255,0.72)');
  drawHandleBadge(r);
  drawLogo(r, top);
}

function isiRedaksiAsimetris(r: R) {
  const { c, s, P } = r;
  const imgX = 78;
  const imgY = 10;
  const imgH = 620;

  c.fillStyle = P.bg;
  c.fillRect(0, 0, W, H);
  c.fillStyle = P.accent;
  c.fillRect(0, 0, W, 10);

  renderVisualLayer(r, imgX, imgY, W - imgX, imgH, P.bg);
  drawVerticalCredit(r, s.photoCredit, 44, imgY + imgH - 22, rgba(P.fg, 0.72));

  let y = imgY + imgH + 54;
  if (s.title.trim()) {
    const t = block(r, s.title, fTitle(r, 800, 40), 40, 1.18, TW, 2);
    draw(r, t, PAD, y, P.fg);
    y += t.h + 18;
  }
  const b = block(r, s.body, fBody(r, 700, 38), 38, 1.4, TW, fits(H - 110 - y, 38 * 1.4));
  draw(r, b, PAD, y, P.fg);

  drawSwipeArrow(r, P.id === 'sage-red' ? '#ffffff' : onColor(P.bg));
  drawLogo(r, y);
}

function isiKutipan(r: R) {
  const { c, s, P } = r;
  const imgX = 78;
  const imgY = 696;

  c.fillStyle = P.bg;
  c.fillRect(0, 0, W, H);
  c.fillStyle = P.accent;
  c.fillRect(0, 0, W, 10);

  // Tanda kutip menggantung di margin kiri (gaya editorial redaksi)
  c.fillStyle = P.fg;
  c.font = font(900, 138, SANS);
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillText('“', 48, 178);

  const qX = 128;
  const qW = W - qX - PAD;
  let y = 102;
  const q = block(r, s.body, fBody(r, 700, 46), 46, 1.3, qW, 7);
  draw(r, q, qX, y, P.fg);
  y += q.h + 28;

  if (s.title.trim()) {
    const who = block(r, s.title, fTitle(r, 600, 29), 29, 1.38, qW, 3);
    draw(r, who, qX, y, P.sub);
  }

  renderVisualLayer(r, imgX, imgY, W - imgX, H - imgY, P.bg);
  drawVerticalCredit(r, s.photoCredit, 44, H - 32, rgba(P.fg, 0.72));

  // Watermark logo di sudut kanan bawah foto bila tersedia
  const ls = logoSize(r.b);
  if (ls && r.b.logo) {
    const k = Math.min(140 / r.b.logo.width, 64 / r.b.logo.height);
    const dw = r.b.logo.width * k;
    const dh = r.b.logo.height * k;
    r.c.drawImage(r.b.logo, W - 44 - dw, H - 44 - dh, dw, dh);
  }
}

function isiArenaSport(r: R) {
  const { c, s, P } = r;
  drawSportBg(c, P);
  drawTopBrandPill(r);

  let y = 178;
  if (s.title.trim()) {
    const t = block(r, s.title.toUpperCase(), fTitle(r, 900, 62), 62, 1.08, TW, 3);
    draw(r, t, PAD, y, P.fg);
    y += t.h + 20;
  }

  const b = block(r, s.body, fBody(r, 500, 34), 34, 1.4, TW, 7);
  draw(r, b, PAD, y, P.sub);
  y += b.h;

  const subY = Math.max(y + 20, 660);
  const subH = H - subY;
  if (s.img) {
    if (s.isCutout) {
      drawCutoutSubject(c, s.img, 16, subY, W - 32, subH, s.zoom, s.px, s.py);
    } else {
      drawFeatheredPhoto(c, s.img, 0, subY, W, subH, s.zoom, s.px, s.py, 110);
    }
  } else {
    drawEditorialPlaceholder(c, P, PAD, subY + 18, TW, subH - 48, 'Unggah Foto / Klik AI Cutout');
  }
}

function isiFotoAtas(r: R) {
  const { c, s, P } = r;
  const a = s.grad / 100;
  const ph = 640;
  const fadeSpan = Math.round(140 + a * 200);

  c.fillStyle = P.bg;
  c.fillRect(0, 0, W, H);
  renderVisualLayer(r, 0, 0, W, ph, P.bg);
  colorGradient(c, 0, ph - fadeSpan, W, fadeSpan + 2, P.bg, 0, 1, 'down');

  c.fillStyle = P.accent;
  c.fillRect(PAD, ph + 32, 64, 4);

  const ty = ph + 62;
  const t = block(r, s.title, fTitle(r, 800, 52), 52, 1.15, TW, 3);
  draw(r, t, PAD, ty, P.fg);
  const by = ty + t.h + (t.h ? 24 : 0);
  const b = block(r, s.body, fBody(r, 400, 35), 35, 1.48, TW, fits(H - PAD - by, 35 * 1.48));
  draw(r, b, PAD, by, P.sub);

  drawVerticalCredit(r, s.photoCredit, 38, ph - 28, 'rgba(255,255,255,0.75)');
  drawHandleBadge(r);
  drawLogo(r, ph + 32);
}

function isiSantaiFoto(r: R) {
  const { c, s, P } = r;
  const top = contentTop(r);
  const imgX = PAD;
  const imgY = top + 8;
  const imgW = TW;
  const imgH = 550;

  c.fillStyle = P.bg;
  c.fillRect(0, 0, W, H);

  c.save();
  c.shadowColor = 'rgba(0,0,0,0.22)';
  c.shadowBlur = 28;
  c.shadowOffsetY = 10;
  roundRectPath(c, imgX, imgY, imgW, imgH, 22);
  c.fillStyle = '#181a20';
  c.fill();
  c.restore();

  c.save();
  roundRectPath(c, imgX, imgY, imgW, imgH, 22);
  c.clip();
  renderVisualLayer(r, imgX, imgY, imgW, imgH, P.bg);
  c.restore();

  drawVerticalCredit(r, s.photoCredit, 38, imgY + imgH - 18, rgba(P.fg, 0.72));

  let y = imgY + imgH + 34;
  if (s.title.trim()) {
    const t = block(r, s.title, fTitle(r, 800, 44), 44, 1.16, TW, 2);
    draw(r, t, PAD, y, P.fg);
    y += t.h + 18;
  }
  const b = block(r, s.body, fBody(r, 400, 35), 35, 1.48, TW, fits(H - 108 - y, 35 * 1.48));
  draw(r, b, PAD, y, P.sub);

  drawSwipeArrow(r, rgba(P.fg, 0.6));
  drawHandleBadge(r, P.mode === 'dark');
  drawLogo(r, top);
}

function isiTeks(r: R) {
  const { c, s, P } = r;
  const top = contentTop(r);

  c.fillStyle = P.bg;
  c.fillRect(0, 0, W, H);
  c.fillStyle = P.accent;
  c.fillRect(PAD, top, 64, 4);

  let y = top + 34;
  const t = block(r, s.title, fTitle(r, 800, 62), 62, 1.12, TW, 4);
  draw(r, t, PAD, y, P.fg);
  y += t.h + (t.h ? 32 : 0);
  const b = block(r, s.body, fBody(r, 400, 39), 39, 1.48, TW, fits(H - 110 - y, 39 * 1.48));
  draw(r, b, PAD, y, P.sub);

  drawSwipeArrow(r, P.accent);
  drawHandleBadge(r, P.mode === 'dark');
  drawLogo(r, top);
}

function isiFotoBawah(r: R) {
  const { c, s, P } = r;
  const a = s.grad / 100;
  const top = contentTop(r);
  const py = 780;
  const fadeSpan = Math.round(110 + a * 120);

  c.fillStyle = P.bg;
  c.fillRect(0, 0, W, H);
  renderVisualLayer(r, 0, py, W, H - py, P.bg);
  colorGradient(c, 0, py - 2, W, fadeSpan, P.bg, 1, 0, 'up');

  c.fillStyle = P.accent;
  c.fillRect(PAD, top, 64, 4);

  let y = top + 34;
  const t = block(r, s.title, fTitle(r, 800, 54), 54, 1.12, TW, 3);
  draw(r, t, PAD, y, P.fg);
  y += t.h + (t.h ? 24 : 0);
  const b = block(r, s.body, fBody(r, 400, 35), 35, 1.48, TW, fits(py - 40 - y, 35 * 1.48));
  draw(r, b, PAD, y, P.sub);

  drawVerticalCredit(r, s.photoCredit, 38, H - 36, 'rgba(255,255,255,0.75)');
  drawHandleBadge(r, P.mode === 'dark');
  drawLogo(r, top);
}

function isiPanel(r: R) {
  const { c, s, P } = r;
  const a = s.grad / 100;
  const iw = W - 112 - 96;

  c.fillStyle = P.bg;
  c.fillRect(0, 0, W, H);
  renderVisualLayer(r, 0, 0, W, H, P.bg);
  shade(c, a * 0.35);

  const t = block(r, s.title, fTitle(r, 800, 48), 48, 1.15, iw, 3);
  const b = block(r, s.body, fBody(r, 400, 34), 34, 1.48, iw, 9);
  const gap = t.h && b.h ? 22 : 0;
  const cardH = 44 + t.h + gap + b.h + 48;
  const cy = H - 56 - cardH;

  fillRoundRect(c, 56, cy, W - 112, cardH, 24, rgba(P.bg, 0.94), true);
  fillRoundRect(c, 56 + 48, cy + 30, 56, 5, 3, P.accent);

  draw(r, t, 56 + 48, cy + 52, P.fg);
  draw(r, b, 56 + 48, cy + 52 + t.h + gap, P.sub);

  drawVerticalCredit(r, s.photoCredit, 38, cy - 28, 'rgba(255,255,255,0.75)');
  drawHandleBadge(r);
  drawLogo(r, cy);
}

function isiDuaKolom(r: R) {
  const { c, s, P } = r;
  const top = contentTop(r);
  const gap = 48;
  const colW = (TW - gap) / 2;

  c.fillStyle = P.bg;
  c.fillRect(0, 0, W, H);
  c.fillStyle = P.accent;
  c.fillRect(PAD, top, 64, 4);

  let y = top + 34;
  const t = block(r, s.title, fTitle(r, 800, 58), 58, 1.1, TW, 3);
  draw(r, t, PAD, y, P.fg);
  y += t.h + (t.h ? 34 : 0);

  const b = block(r, s.body, fBody(r, 400, 30), 30, 1.48, colW, 9999);
  const per = fits(H - 110 - y, b.lh);
  const cols = [b.lines.slice(0, per), b.lines.slice(per, per * 2)];
  if (b.lines.length > per * 2) {
    r.over = true;
    let l = cols[1][cols[1].length - 1] ?? '';
    c.font = b.font;
    while (l.length > 1 && c.measureText(l + '…').width > colW) l = l.slice(0, -1);
    cols[1][cols[1].length - 1] = l.trimEnd() + '…';
  }
  cols.forEach((ls, i) => draw(r, { ...b, lines: ls, h: ls.length * b.lh }, PAD + i * (colW + gap), y, P.sub));

  drawSwipeArrow(r, P.accent);
  drawHandleBadge(r, P.mode === 'dark');
  drawLogo(r, top);
}

/* ---------------- PENUTUP ---------------- */
function qrBox(r: R, cx: number, y: number, size: number) {
  const { c, s } = r;
  const x = cx - size / 2;
  fillRoundRect(c, x - 22, y - 22, size + 44, size + 44, 24, '#ffffff', true);
  if (s.qr) {
    c.drawImage(s.qr, x, y, size, size);
  } else {
    c.fillStyle = '#8b93a1';
    c.font = font(600, 24);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('Unggah QR', cx, y + size / 2);
    c.textBaseline = 'alphabetic';
  }
}

function penutupQr(r: R) {
  const { c, s, P } = r;
  const a = s.grad / 100;
  const cx = W / 2;
  const top = Math.max(contentTop(r), 148);

  c.fillStyle = P.bg;
  c.fillRect(0, 0, W, H);
  if (s.img) {
    renderVisualLayer(r, 0, 0, W, H, P.bg);
    shade(c, 0.36 + a * 0.5);
  }

  const fg = s.img ? overlayFg(r, '#fff') : P.fg;
  const sub = s.img ? overlaySub(r, '#d6dbe3') : P.sub;
  const t = block(r, s.title, fTitle(r, 800, 74), 74, 1.12, TW, 3);
  draw(r, t, cx, top, fg, 'center');
  const b = block(r, s.body, fBody(r, 400, 34), 34, 1.45, TW - 80, 3);
  draw(r, b, cx, top + t.h + 24, sub, 'center');
  const qy = Math.max(top + t.h + 24 + b.h + 56, 690);
  qrBox(r, cx, qy, 380);
  if (s.handle.trim()) {
    c.font = fMeta(r, 800, 38);
    c.fillStyle = P.accent;
    c.textAlign = 'center';
    c.textBaseline = 'top';
    c.fillText(s.handle, cx, qy + 380 + 54);
  }
  drawLogo(r, top);
}

function penutupCta(r: R) {
  const { c, s, P } = r;
  const a = Math.max(0.4, s.grad / 100);

  c.fillStyle = P.bg;
  c.fillRect(0, 0, W, H);
  renderVisualLayer(r, 0, 0, W, H, P.bg);
  colorGradient(c, 0, H * 0.25, W, H * 0.75, P.bg, 0, Math.min(1, 0.65 + a * 0.35), 'down');

  const t = block(r, s.title, fTitle(r, 800, 80), 80, 1.1, TW, 3);
  const b = block(r, s.body, fBody(r, 400, 36), 36, 1.45, TW, 3);
  const hasH = s.handle.trim().length > 0;
  const total = t.h + (b.h ? 22 + b.h : 0) + (hasH ? 38 + 60 : 0);
  let y = H - PAD - total;
  const top = y;

  draw(r, t, PAD, y, overlayFg(r, P.fg));
  y += t.h;
  if (b.h) {
    y += 22;
    draw(r, b, PAD, y, overlaySub(r, P.sub));
    y += b.h;
  }
  if (hasH) {
    y += 38;
    c.font = fMeta(r, 800, 32);
    const w = c.measureText(s.handle).width + 58;
    fillRoundRect(c, PAD, y, w, 60, 999, P.accent, true);
    c.fillStyle = onColor(P.accent);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(s.handle, PAD + 29, y + 31);
    c.textBaseline = 'alphabetic';
  }
  drawHandleBadge(r);
  drawLogo(r, top);
}

function penutupMinimal(r: R) {
  const { c, s, P } = r;
  const cx = W / 2;
  const onA = onColor(P.accent);
  const top = Math.max(contentTop(r), 148) + 50;

  c.fillStyle = P.accent;
  c.fillRect(0, 0, W, H);
  const t = block(r, s.title, fTitle(r, 900, 102), 102, 1.05, TW, 3);
  draw(r, t, cx, top, overlayFg(r, onA), 'center');
  let y = top + t.h + 32;
  const b = block(r, s.body, fBody(r, 400, 38), 38, 1.45, TW - 80, 3);
  draw(r, b, cx, y, overlaySub(r, onA), 'center');
  y += b.h + 48;

  if (s.handle.trim()) {
    c.font = fMeta(r, 800, 38);
    const w = c.measureText(s.handle).width + 76;
    fillRoundRect(c, cx - w / 2, y, w, 78, 999, ink(P), true);
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(s.handle, cx, y + 40);
    c.textBaseline = 'alphabetic';
    y += 78 + 56;
  }
  if (s.qr) {
    const q = 260;
    fillRoundRect(c, cx - q / 2 - 18, y - 18, q + 36, q + 36, 22, '#fff', true);
    c.drawImage(s.qr, cx - q / 2, y, q, q);
  }
  drawLogo(r, top);
}

function penutupBanner(r: R) {
  const { c, s, P } = r;
  const top = contentTop(r);
  const q = 300;

  c.fillStyle = P.bg;
  c.fillRect(0, 0, W, H);
  c.fillStyle = P.accent;
  c.fillRect(PAD, top, 64, 4);

  let y = top + 34;
  const t = block(r, s.title, fTitle(r, 800, 82), 82, 1.08, TW, 3);
  draw(r, t, PAD, y, P.fg);
  y += t.h + 26;
  const bandY = H - PAD - q - 40;
  const b = block(r, s.body, fBody(r, 400, 38), 38, 1.48, TW, fits(bandY - 40 - y, 38 * 1.48));
  draw(r, b, PAD, y, P.sub);

  c.fillStyle = P.accent;
  c.fillRect(0, bandY - 40, W, 4);
  const textW = TW - q - 80;
  c.textAlign = 'left';
  c.textBaseline = 'top';
  c.font = fMeta(r, 700, 22);
  c.fillStyle = P.accent;
  c.fillText('IKUTI KAMI', PAD, bandY + 50);
  const h = block(r, s.handle, fMeta(r, 800, 44), 44, 1.2, textW, 3);
  draw(r, h, PAD, bandY + 90, P.fg);
  qrBox(r, W - PAD - q / 2 - 20, bandY + 20, q - 40);
  drawLogo(r, top);
}

const TABLE: Record<string, Record<string, (r: R) => void>> = {
  cover: {
    'foto-bawah': coverFotoBawah,
    'formal-cover': coverFormalNews,
    'kolase-tiga': coverKolaseTiga,
    'arena-sport': coverArenaSport,
    'foto-tengah': coverFotoTengah,
    'blok-warna': coverBlokWarna,
    bingkai: coverBingkai,
    poster: coverPoster,
  },
  isi: {
    'foto-bawah-fade': isiFotoBawahFade,
    'berita-penuh': isiBeritaPenuh,
    'redaksi-asimetris': isiRedaksiAsimetris,
    kutipan: isiKutipan,
    'arena-isi': isiArenaSport,
    'foto-atas': isiFotoAtas,
    'santai-foto': isiSantaiFoto,
    'foto-bawah': isiFotoBawah,
    panel: isiPanel,
    teks: isiTeks,
    'dua-kolom': isiDuaKolom,
  },
  penutup: {
    'qr-tengah': penutupQr,
    'cta-foto': penutupCta,
    minimal: penutupMinimal,
    banner: penutupBanner,
  },
};

/** Render satu slide ke canvas 1080x1350. Dipakai preview, thumbnail, dan ekspor. */
export function renderSlide(c: C, s: Slide, brand: Brand): { over: boolean } {
  const r: R = { c, s, P: getPalette(s.palette, s.custom), b: brand, over: false };
  c.clearRect(0, 0, W, H);
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  const fn = TABLE[s.type]?.[s.template] ?? Object.values(TABLE[s.type])[0];
  fn(r);
  return { over: r.over };
}
