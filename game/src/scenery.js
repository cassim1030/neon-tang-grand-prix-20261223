// Neon Tang scenery: rain-night sky, moonlit pagoda, lantern streets
// and jade neon signs, drawn procedurally in palette V2-05 so the
// in-game scene matches the approved chibi concept — red lanterns,
// jade neon, wet reflections, checkered paifang arch, pagoda moon.

import { PALETTE } from './track.js';
import { shade, hexA } from './kart-art.js';

function rr(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

// Layered night sky with parallax: sky gradient, stars, moon, pagoda
// silhouette, distant lantern-lit rooftops. skyOffset/ hillOffset are
// accumulated from curves and elevation by the renderer.
const bgImg = typeof Image !== 'undefined' ? new Image() : null;
if (bgImg) bgImg.src = 'assets/bg-street.webp';

export function drawBackground(ctx, w, h, skyOffset, hillOffset, time) {
  const horizon = h * 0.52;
  // Concept-derived Tang street panorama (lanterns, jade neon signs,
  // paifang, pagoda, moon, cherry blossom) with slow parallax wrap;
  // procedural sky below remains the loading fallback.
  if (bgImg && bgImg.complete && bgImg.naturalWidth) {
    const scale = Math.max(w / bgImg.naturalWidth, (h * 0.72) / bgImg.naturalHeight) * 1.12;
    const dw = bgImg.naturalWidth * scale;
    const dh = bgImg.naturalHeight * scale;
    const bottom = horizon + h * 0.1 + hillOffset * 0.2;
    const off = ((skyOffset * 0.55) % dw + dw) % dw;
    // Plain tiled wrap (no mirroring, so neon sign text never reads
    // reversed); the horizon fade hides the tile seam.
    for (let bx = -off; bx < w; bx += dw) {
      ctx.drawImage(bgImg, bx, bottom - dh, dw, dh);
    }
    const fade = ctx.createLinearGradient(0, horizon - h * 0.06, 0, horizon + h * 0.16);
    fade.addColorStop(0, 'rgba(11,15,25,0)');
    fade.addColorStop(1, 'rgba(11,15,25,0.92)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, horizon - h * 0.06, w, h * 0.22);
    const gnd = ctx.createLinearGradient(0, horizon, 0, h);
    gnd.addColorStop(0, '#132238');
    gnd.addColorStop(1, PALETTE.ground);
    ctx.fillStyle = gnd;
    ctx.fillRect(0, horizon + h * 0.1, w, h - horizon);
    return;
  }
  const sky = ctx.createLinearGradient(0, 0, 0, horizon * 1.15);
  sky.addColorStop(0, '#070d24');
  sky.addColorStop(0.55, PALETTE.mid);
  sky.addColorStop(1, '#274b63');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon * 1.2);

  // Stars (fixed pseudo-random field, slow parallax).
  ctx.fillStyle = 'rgba(255,245,228,0.8)';
  for (let i = 0; i < 90; i++) {
    const sx = ((i * 173.3 - skyOffset * 0.12) % w + w) % w;
    const sy = (i * 97.7) % (horizon * 0.75);
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.3 + i));
    ctx.globalAlpha = tw * 0.8;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;

  // Moon with halo, drifting slowly against the sky layer. Wrapped
  // with a positive modulo so long races never slide it off-screen
  // for good; it re-enters from the right.
  const wrapX = (x, period) => ((x % period) + period) % period;
  const moonX = wrapX(w * 0.87 - skyOffset * 0.05, w * 1.3) - w * 0.15;
  const moonY = h * 0.13 + hillOffset * 0.1;
  const halo = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, h * 0.22);
  halo.addColorStop(0, 'rgba(255,245,228,0.5)');
  halo.addColorStop(1, 'rgba(255,245,228,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(moonX - h * 0.22, moonY - h * 0.22, h * 0.44, h * 0.44);
  ctx.fillStyle = PALETTE.hero;
  ctx.beginPath(); ctx.arc(moonX, moonY, h * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(29,45,68,0.18)';
  ctx.beginPath(); ctx.arc(moonX - h * 0.015, moonY - h * 0.01, h * 0.012, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(moonX + h * 0.018, moonY + h * 0.016, h * 0.009, 0, Math.PI * 2); ctx.fill();

  // Both pagodas wrap on the same 1.4w period, keeping their spacing.
  drawPagoda(ctx, wrapX(w * 0.94 - skyOffset * 0.18, w * 1.4) - w * 0.2, horizon, h * 0.46, time);
  drawPagoda(ctx, wrapX(w * 1.26 - skyOffset * 0.18, w * 1.4) - w * 0.2, horizon, h * 0.3, time);

  // Distant rooftops with warm windows and lantern dots.
  const base = horizon + hillOffset * 0.35;
  ctx.fillStyle = '#101a30';
  const off = ((skyOffset * 0.45) % 180 + 180) % 180;
  for (let x = -180; x < w + 180; x += 90) {
    const bx = x - off;
    const hash = ((x * 2654435761) >>> 0) % 100 / 100;
    const bh = 34 + hash * 86;
    const bw = 66 + ((x * 37) % 40 + 40) % 40;
    ctx.fillStyle = hash > 0.6 ? '#14213c' : '#101a30';
    ctx.fillRect(bx, base - bh, bw, bh + 30);
    ctx.beginPath(); // tiled roof with upturned eaves
    ctx.moveTo(bx - 9, base - bh);
    ctx.quadraticCurveTo(bx + bw / 2, base - bh - 24, bx + bw + 9, base - bh);
    ctx.lineTo(bx + bw, base - bh + 8);
    ctx.lineTo(bx, base - bh + 8);
    ctx.closePath(); ctx.fill();
    for (let i = 0; i < 7; i++) {
      const wx = bx + 8 + ((i * 29 + x) % Math.max(20, bw - 18) + bw) % Math.max(20, bw - 18);
      const wy = base - bh + 14 + (i % 3) * 17;
      if (wy > base - 12) continue;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(0,245,212,0.75)' : 'rgba(255,178,84,0.85)';
      ctx.fillRect(wx, wy, 5, 7);
    }
    if (hash > 0.45) drawLantern(ctx, bx + bw * 0.5, base - bh - 4, 6);
  }
  // Ground haze below horizon; the road polygons paint over the middle.
  const gnd = ctx.createLinearGradient(0, horizon, 0, h);
  gnd.addColorStop(0, '#132238');
  gnd.addColorStop(1, PALETTE.ground);
  ctx.fillStyle = gnd;
  ctx.fillRect(0, horizon, w, h - horizon);
}

// Multi-tier pagoda silhouette with jade-lit eaves and warm windows.
function drawPagoda(ctx, cx, baseY, height, time) {
  const tiers = 5;
  const tierH = height / tiers;
  ctx.save();
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const tw = height * (0.52 - t * 0.3);
    const y = baseY - i * tierH;
    ctx.fillStyle = i % 2 ? '#16233d' : '#1b2c4a';
    ctx.fillRect(cx - tw * 0.32, y - tierH, tw * 0.64, tierH);
    // Warm window row.
    ctx.fillStyle = 'rgba(255,178,84,0.9)';
    const wins = 3 - Math.floor(t * 2);
    for (let k = 0; k < wins; k++) {
      ctx.fillRect(cx - tw * 0.2 + k * tw * 0.2, y - tierH * 0.68, tw * 0.09, tierH * 0.34);
    }
    // Roof with upturned corners and a jade neon edge.
    ctx.fillStyle = '#0d1626';
    ctx.beginPath();
    ctx.moveTo(cx - tw / 2, y - tierH * 0.82);
    ctx.quadraticCurveTo(cx, y - tierH * 1.28, cx + tw / 2, y - tierH * 0.82);
    ctx.quadraticCurveTo(cx + tw * 0.36, y - tierH * 0.94, cx + tw * 0.3, y - tierH * 0.8);
    ctx.lineTo(cx - tw * 0.3, y - tierH * 0.8);
    ctx.quadraticCurveTo(cx - tw * 0.36, y - tierH * 0.94, cx - tw / 2, y - tierH * 0.82);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,245,212,0.65)';
    ctx.lineWidth = Math.max(1, height * 0.006);
    ctx.beginPath();
    ctx.moveTo(cx - tw / 2, y - tierH * 0.82);
    ctx.quadraticCurveTo(cx, y - tierH * 1.28, cx + tw / 2, y - tierH * 0.82);
    ctx.stroke();
  }
  // Finial with a blinking beacon.
  const topY = baseY - height;
  ctx.strokeStyle = '#0d1626';
  ctx.lineWidth = Math.max(2, height * 0.012);
  ctx.beginPath(); ctx.moveTo(cx, topY); ctx.lineTo(cx, topY - height * 0.09); ctx.stroke();
  ctx.fillStyle = Math.sin(time * 3) > 0 ? PALETTE.accent : 'rgba(230,57,70,0.35)';
  ctx.beginPath(); ctx.arc(cx, topY - height * 0.1, Math.max(2, height * 0.014), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// One roadside sprite at screen (x, y=ground), drawn `size` px tall.
export function drawRoadside(ctx, kind, x, y, size, opts = {}) {
  if (size < 3) return;
  ctx.save();
  ctx.translate(x, y);
  // Never mirror text-bearing signs (would render reversed glyphs).
  if (opts.flip && kind !== 'neon-sign') ctx.scale(-1, 1);
  const s = size / 100;
  if (kind === 'lantern') drawLanternPost(ctx, s, opts.time || 0);
  else if (kind === 'neon-sign') drawNeonSign(ctx, s, opts.seed || 0, opts.time || 0);
  else if (kind === 'building') drawShophouse(ctx, s, opts.seed || 0);
  else if (kind === 'lion') drawStoneLion(ctx, s);
  else if (kind === 'cherry') drawCherry(ctx, s, opts.seed || 0);
  ctx.restore();
}

function drawLanternPost(ctx, s, time) {
  ctx.fillStyle = '#1a2338';
  ctx.fillRect(-2.2 * s, -96 * s, 4.4 * s, 96 * s);
  ctx.fillRect(-14 * s, -100 * s, 28 * s, 4 * s); // cross arm
  ctx.fillStyle = '#0d1626';
  ctx.beginPath(); // little tiled cap
  ctx.moveTo(-20 * s, -100 * s);
  ctx.quadraticCurveTo(0, -112 * s, 20 * s, -100 * s);
  ctx.lineTo(14 * s, -97 * s); ctx.lineTo(-14 * s, -97 * s);
  ctx.closePath(); ctx.fill();
  for (const dx of [-11, 0, 11]) {
    const sway = Math.sin(time * 2 + dx) * 1.2 * s;
    drawLantern(ctx, dx * s + sway, -84 * s, 9.5 * s);
  }
  // Warm pool of light on the wet stone.
  const pool = ctx.createRadialGradient(0, 0, 2, 0, 0, 42 * s);
  pool.addColorStop(0, 'rgba(255,120,70,0.4)');
  pool.addColorStop(1, 'rgba(255,120,70,0)');
  ctx.fillStyle = pool;
  ctx.beginPath(); ctx.ellipse(0, 2 * s, 42 * s, 10 * s, 0, 0, Math.PI * 2); ctx.fill();
}

export function drawLantern(ctx, x, y, r) {
  const glow = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 2.6);
  glow.addColorStop(0, 'rgba(255,110,60,0.55)');
  glow.addColorStop(1, 'rgba(255,110,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, Math.PI * 2); ctx.fill();
  const body = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r * 1.15);
  body.addColorStop(0, '#FFB35C');
  body.addColorStop(0.55, '#F2542D');
  body.addColorStop(1, '#C1272D');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.92, r, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(120,20,20,0.5)';
  ctx.lineWidth = Math.max(0.6, r * 0.07);
  for (const t of [-0.55, -0.28, 0, 0.28, 0.55]) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.abs(t) * r + r * 0.12, r, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#FFD166';
  ctx.fillRect(x - r * 0.32, y - r * 1.12, r * 0.64, r * 0.2);
  ctx.fillRect(x - r * 0.32, y + r * 0.92, r * 0.64, r * 0.2);
  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = Math.max(0.8, r * 0.09);
  ctx.beginPath(); ctx.moveTo(x, y + r * 1.1); ctx.lineTo(x, y + r * 1.55); ctx.stroke();
}

const NEON_GLYPHS = ['唐', '麺', '茶', '龍', '鯊', '夜', '市', '燈'];
function drawNeonSign(ctx, s, seed, time) {
  const flicker = (Math.sin(time * 23 + seed * 40) > 0.96) ? 0.35 : 1;
  ctx.fillStyle = '#141f36';
  ctx.fillRect(-3 * s, -70 * s, 6 * s, 70 * s);
  const w = 34 * s, h = 62 * s, x = -w / 2, y = -138 * s;
  ctx.fillStyle = 'rgba(11,15,25,0.92)';
  rr(ctx, x, y, w, h, 6 * s); ctx.fill();
  ctx.save();
  ctx.globalAlpha = flicker;
  ctx.shadowColor = PALETTE.jade;
  ctx.shadowBlur = 16 * s;
  ctx.strokeStyle = PALETTE.jade;
  ctx.lineWidth = Math.max(1.2, 2.4 * s);
  rr(ctx, x, y, w, h, 6 * s); ctx.stroke();
  ctx.fillStyle = '#D8FFF6';
  ctx.font = `700 ${26 * s}px "Noto Sans TC", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const g1 = NEON_GLYPHS[Math.floor(seed * 8) % 8];
  const g2 = NEON_GLYPHS[Math.floor(seed * 31 + 3) % 8];
  ctx.fillText(g1, 0, y + h * 0.28);
  ctx.fillText(g2, 0, y + h * 0.72);
  ctx.restore();
  const pool = ctx.createRadialGradient(0, 0, 2, 0, 0, 46 * s);
  pool.addColorStop(0, 'rgba(0,245,212,0.32)');
  pool.addColorStop(1, 'rgba(0,245,212,0)');
  ctx.fillStyle = pool;
  ctx.beginPath(); ctx.ellipse(0, 2 * s, 46 * s, 11 * s, 0, 0, Math.PI * 2); ctx.fill();
}

function drawShophouse(ctx, s, seed) {
  const w = 120 * s, h = (120 + seed * 70) * s;
  const wall = ctx.createLinearGradient(0, -h, 0, 0);
  wall.addColorStop(0, '#22345a');
  wall.addColorStop(1, '#141f36');
  ctx.fillStyle = wall;
  ctx.fillRect(-w / 2, -h, w, h);
  // Timber frame lines.
  ctx.strokeStyle = 'rgba(92,52,33,0.85)';
  ctx.lineWidth = 3.4 * s;
  for (const fx of [-0.5, -0.17, 0.17, 0.5]) {
    ctx.beginPath(); ctx.moveTo(fx * w, -h); ctx.lineTo(fx * w, 0); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(-w / 2, -h * 0.55); ctx.lineTo(w / 2, -h * 0.55); ctx.stroke();
  // Lit windows with lattice.
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const wx = -w * 0.38 + col * w * 0.27;
      const wy = -h + 14 * s + row * h * 0.42;
      const lit = ((seed * 97 + row * 3 + col) % 1) > 0.3;
      ctx.fillStyle = lit ? 'rgba(255,190,100,0.92)' : 'rgba(20,32,54,0.9)';
      ctx.fillRect(wx, wy, w * 0.19, h * 0.26);
      ctx.strokeStyle = 'rgba(60,34,20,0.8)';
      ctx.lineWidth = 1.4 * s;
      ctx.strokeRect(wx, wy, w * 0.19, h * 0.26);
      ctx.beginPath();
      ctx.moveTo(wx + w * 0.095, wy); ctx.lineTo(wx + w * 0.095, wy + h * 0.26);
      ctx.moveTo(wx, wy + h * 0.13); ctx.lineTo(wx + w * 0.19, wy + h * 0.13);
      ctx.stroke();
    }
  }
  // Tiled roof, upturned eaves, jade edge light.
  ctx.fillStyle = '#0d1626';
  ctx.beginPath();
  ctx.moveTo(-w * 0.62, -h);
  ctx.quadraticCurveTo(0, -h - 34 * s, w * 0.62, -h);
  ctx.quadraticCurveTo(w * 0.4, -h - 10 * s, w * 0.34, -h + 4 * s);
  ctx.lineTo(-w * 0.34, -h + 4 * s);
  ctx.quadraticCurveTo(-w * 0.4, -h - 10 * s, -w * 0.62, -h);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,245,212,0.5)';
  ctx.lineWidth = Math.max(1, 1.8 * s);
  ctx.beginPath();
  ctx.moveTo(-w * 0.62, -h);
  ctx.quadraticCurveTo(0, -h - 34 * s, w * 0.62, -h);
  ctx.stroke();
  // Hanging lantern pair by the door.
  drawLantern(ctx, -w * 0.34, -34 * s, 8 * s);
  drawLantern(ctx, w * 0.34, -34 * s, 8 * s);
}

function drawStoneLion(ctx, s) {
  ctx.fillStyle = '#2a3852';
  rr(ctx, -26 * s, -16 * s, 52 * s, 16 * s, 4 * s); ctx.fill(); // plinth
  ctx.fillStyle = '#3b4c6e';
  ctx.beginPath(); ctx.ellipse(0, -44 * s, 24 * s, 30 * s, 0, 0, Math.PI * 2); ctx.fill(); // body
  ctx.beginPath(); ctx.arc(0, -82 * s, 21 * s, 0, Math.PI * 2); ctx.fill(); // mane head
  ctx.fillStyle = '#2a3852';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 19 * s, -82 * s + Math.sin(a) * 19 * s, 6.5 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#4a5f86';
  ctx.beginPath(); ctx.ellipse(0, -80 * s, 13 * s, 12 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.jade; // guardian eyes glow
  ctx.beginPath(); ctx.arc(-5 * s, -84 * s, 2.2 * s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(5 * s, -84 * s, 2.2 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3b4c6e';
  rr(ctx, -22 * s, -34 * s, 13 * s, 20 * s, 5 * s); ctx.fill();
  rr(ctx, 9 * s, -34 * s, 13 * s, 20 * s, 5 * s); ctx.fill();
}

function drawCherry(ctx, s, seed) {
  ctx.strokeStyle = '#2c1e24';
  ctx.lineWidth = 7 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(6 * s, -50 * s, -4 * s, -86 * s);
  ctx.stroke();
  ctx.lineWidth = 4 * s;
  ctx.beginPath(); ctx.moveTo(-2 * s, -70 * s); ctx.quadraticCurveTo(-30 * s, -92 * s, -44 * s, -104 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -78 * s); ctx.quadraticCurveTo(28 * s, -96 * s, 42 * s, -108 * s); ctx.stroke();
  for (let i = 0; i < 26; i++) {
    const a = seed * 20 + i * 2.4;
    const r = (14 + ((i * 37) % 34)) * s;
    const cx = Math.cos(a) * r * 1.25;
    const cy = -108 * s + Math.sin(a) * r * 0.62;
    ctx.fillStyle = i % 3 ? 'rgba(255,150,180,0.75)' : 'rgba(255,190,210,0.85)';
    ctx.beginPath(); ctx.arc(cx, cy, (8 + (i % 5) * 2.4) * s, 0, Math.PI * 2); ctx.fill();
  }
}

// The paifang start/finish arch: red pillars, checkered beam, jade
// wave medallion, hanging lanterns. (x, y) ground centre, w = span.
export function drawArch(ctx, x, y, w, time) {
  if (w < 24) return;
  const h = w * 0.52;
  ctx.save();
  ctx.translate(x, y);
  const pillarW = w * 0.055;
  for (const s of [-1, 1]) {
    const px = s * w * 0.46;
    const grad = ctx.createLinearGradient(px - pillarW, 0, px + pillarW, 0);
    grad.addColorStop(0, '#7c1d24');
    grad.addColorStop(0.5, '#C1272D');
    grad.addColorStop(1, '#7c1d24');
    ctx.fillStyle = grad;
    ctx.fillRect(px - pillarW / 2, -h, pillarW, h);
    ctx.fillStyle = '#2a3852';
    ctx.fillRect(px - pillarW * 0.9, -h * 0.06, pillarW * 1.8, h * 0.06);
    drawLantern(ctx, px, -h * 0.78, w * 0.028);
  }
  // Main beam with checkered panels.
  const beamY = -h, beamH = h * 0.2;
  ctx.fillStyle = '#17352f';
  ctx.fillRect(-w * 0.54, beamY, w * 1.08, beamH);
  const cell = beamH / 2;
  for (let i = 0; i < Math.floor(w * 1.08 / cell); i++) {
    for (let r = 0; r < 2; r++) {
      if ((i + r) % 2 === 0) {
        ctx.fillStyle = PALETTE.hero;
        ctx.fillRect(-w * 0.54 + i * cell, beamY + r * cell, cell, cell);
      } else {
        ctx.fillStyle = '#0B0F19';
        ctx.fillRect(-w * 0.54 + i * cell, beamY + r * cell, cell, cell);
      }
    }
  }
  // Roof ridge with upturned ends and jade neon trim.
  ctx.fillStyle = '#0d2b26';
  ctx.beginPath();
  ctx.moveTo(-w * 0.6, beamY);
  ctx.quadraticCurveTo(-w * 0.56, beamY - h * 0.16, -w * 0.44, beamY - h * 0.13);
  ctx.quadraticCurveTo(0, beamY - h * 0.24, w * 0.44, beamY - h * 0.13);
  ctx.quadraticCurveTo(w * 0.56, beamY - h * 0.16, w * 0.6, beamY);
  ctx.quadraticCurveTo(0, beamY - h * 0.07, -w * 0.6, beamY);
  ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.shadowColor = PALETTE.jade;
  ctx.shadowBlur = w * 0.02;
  ctx.strokeStyle = PALETTE.jade;
  ctx.lineWidth = Math.max(1.4, w * 0.006);
  ctx.beginPath();
  ctx.moveTo(-w * 0.6, beamY);
  ctx.quadraticCurveTo(0, beamY - h * 0.2, w * 0.6, beamY);
  ctx.stroke();
  // Wave medallion, glowing jade like the concept arch.
  const mr = h * 0.17, my = beamY + beamH * 0.5;
  ctx.fillStyle = 'rgba(4,40,36,0.95)';
  ctx.beginPath(); ctx.arc(0, my, mr, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.jade;
  ctx.lineWidth = Math.max(1.6, w * 0.008);
  ctx.beginPath(); ctx.arc(0, my, mr, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(-mr * 0.12, my, mr * 0.58, Math.PI * 0.1, Math.PI * 1.55); ctx.stroke();
  ctx.beginPath(); ctx.arc(mr * 0.16, my + mr * 0.08, mr * 0.34, Math.PI * 1.05, Math.PI * 2.5); ctx.stroke();
  ctx.restore();
  // Banners either side of the medallion, on dark plaques so the
  // characters read against the checkered beam.
  ctx.font = `700 ${Math.max(9, h * 0.13)}px "Noto Sans TC", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [text, bx] of [['霓 虹 唐 城', -w * 0.27], ['大 獎 賽', w * 0.27]]) {
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(7,32,28,0.92)';
    rr(ctx, bx - tw / 2 - w * 0.018, beamY + beamH * 0.14, tw + w * 0.036, beamH * 0.72, beamH * 0.18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,245,212,0.8)';
    ctx.lineWidth = Math.max(1, w * 0.003);
    ctx.stroke();
    ctx.fillStyle = PALETTE.hero;
    ctx.fillText(text, bx, beamY + beamH * 0.52);
  }
  ctx.restore();
}

// Floating item box: translucent jade cube with a glowing "?" — reads
// as pickable at a glance, bobs and spins.
export function drawItemBox(ctx, x, y, size, time, spin) {
  if (size < 4) return;
  const bob = Math.sin(time * 3 + spin) * size * 0.08;
  const cy = y - size * 0.98 + bob;
  const wob = Math.sin(time * 2.2 + spin) * 0.16;
  ctx.save();
  ctx.translate(x, cy);
  ctx.rotate(wob);
  const glow = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 1.15);
  glow.addColorStop(0, 'rgba(0,245,212,0.5)');
  glow.addColorStop(1, 'rgba(0,245,212,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, size * 1.15, 0, Math.PI * 2); ctx.fill();
  const s = size / 2;
  ctx.fillStyle = 'rgba(0,184,169,0.55)';
  rr(ctx, -s, -s, size, size, size * 0.18); ctx.fill();
  ctx.fillStyle = 'rgba(216,255,246,0.35)';
  ctx.beginPath(); // top facet
  ctx.moveTo(-s, -s + size * 0.18);
  ctx.lineTo(-s + size * 0.22, -s - size * 0.14);
  ctx.lineTo(s + size * 0.22, -s - size * 0.14);
  ctx.lineTo(s, -s + size * 0.18);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#D8FFF6';
  ctx.lineWidth = Math.max(1.2, size * 0.05);
  rr(ctx, -s, -s, size, size, size * 0.18); ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = PALETTE.jade;
  ctx.shadowBlur = size * 0.22;
  ctx.font = `900 ${size * 0.72}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, size * 0.04);
  ctx.restore();
  // Reflection streak on the wet road.
  ctx.fillStyle = 'rgba(0,245,212,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + size * 0.16, size * 0.42, size * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Dropped banana peel hazard.
export function drawBanana(ctx, x, y, size) {
  if (size < 3) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(0, size * 0.06, size * 0.5, size * 0.14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#FFD60A';
  ctx.lineWidth = Math.max(1.6, size * 0.2);
  ctx.lineCap = 'round';
  for (const a of [-0.9, -0.3, 0.35, 0.95]) {
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.12);
    ctx.quadraticCurveTo(Math.sin(a) * size * 0.55, -size * 0.5, Math.sin(a) * size * 0.72, -size * 0.08);
    ctx.stroke();
  }
  ctx.fillStyle = '#FFF3B0';
  ctx.beginPath(); ctx.arc(0, -size * 0.14, size * 0.16, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export { hexA, shade };
