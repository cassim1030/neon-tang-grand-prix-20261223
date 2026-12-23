// Chibi kart art matching the approved concept (style 3, Q-version
// mobile): glossy 3D rear-view sprites derived from the concept art
// (assets/kart-<id>.webp, magenta-keyed, clean alpha) — cream big-head
// shark in a red race suit/red kart; the seven AI rivals are only the
// concept art's panda, fox and orange cat in kart-colour/accessory
// variants (no invented species). The procedural painter below stays
// as a fallback until
// each sprite image has loaded, so the game never shows a hole.

export const RACER_LOOKS = [
  { id: 'shark',   name: '鯊魚', nameEn: 'Shark',   kart: '#E63946', kartDark: '#A41623', suit: '#E63946', head: '#FFF5E4', ear: 'fin',   accent: '#00F5D4' },
  { id: 'panda',   name: '熊貓', nameEn: 'Panda',   kart: '#00B8A9', kartDark: '#00796B', suit: '#1D2D44', head: '#FFF5E4', ear: 'round', accent: '#0B0F19' },
  { id: 'fox',     name: '狐狸', nameEn: 'Fox',     kart: '#7B2CBF', kartDark: '#4A148C', suit: '#FF8FAB', head: '#FF9E4F', ear: 'point', accent: '#FF8FAB', scarf: '#FF5D8F' },
  { id: 'cat',     name: '橘貓', nameEn: 'Cat',     kart: '#FFC300', kartDark: '#C77D00', suit: '#1D2D44', head: '#FFB35C', ear: 'point', accent: '#E63946' },
  { id: 'panda2',  name: '熊貓·藍', nameEn: 'Panda Blue',  kart: '#2563EB', kartDark: '#1E3A8A', suit: '#1D2D44', head: '#FFF5E4', ear: 'round', accent: '#E63946', species: 'panda' },
  { id: 'fox2',    name: '狐狸·青', nameEn: 'Fox Jade',    kart: '#0E7C6B', kartDark: '#064E42', suit: '#7DD3FC', head: '#FF9E4F', ear: 'point', accent: '#FFC300', scarf: '#38BDF8', species: 'fox' },
  { id: 'cat2',    name: '橘貓·紫', nameEn: 'Cat Violet',  kart: '#9333EA', kartDark: '#581C87', suit: '#1D2D44', head: '#FFB35C', ear: 'point', accent: '#FF5D8F', species: 'cat' },
  { id: 'fox3',    name: '狐狸·粉', nameEn: 'Fox Coral',   kart: '#FB7185', kartDark: '#BE123C', suit: '#34D399', head: '#FF9E4F', ear: 'point', accent: '#FFF5E4', scarf: '#10B981', species: 'fox' },
];

const spriteImgs = {};
if (typeof Image !== 'undefined') {
  for (const look of RACER_LOOKS) {
    const img = new Image();
    img.src = `assets/kart-${look.id}.webp`;
    spriteImgs[look.id] = img;
  }
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function wheel(ctx, x, y, w, h, ring) {
  ctx.fillStyle = '#10131c';
  rr(ctx, x, y, w, h, w * 0.42); ctx.fill();
  ctx.fillStyle = '#232838';
  rr(ctx, x + w * 0.14, y + h * 0.08, w * 0.72, h * 0.84, w * 0.3); ctx.fill();
  ctx.strokeStyle = ring;
  ctx.lineWidth = Math.max(1.2, w * 0.13);
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h / 2, w * 0.26, h * 0.26, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#FFF5E4';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h / 2, w * 0.09, h * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawHead(ctx, look, cx, cy, r, steer) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(steer * 0.06);
  // Ears / fin / eyes behind the head silhouette.
  ctx.fillStyle = look.head;
  if (look.ear === 'fin') {
    ctx.fillStyle = '#8FA3B8';
    ctx.beginPath();
    ctx.moveTo(-r * 0.16, -r * 0.82);
    ctx.quadraticCurveTo(r * 0.05, -r * 1.55, r * 0.42, -r * 1.28);
    ctx.quadraticCurveTo(r * 0.3, -r * 0.9, r * 0.34, -r * 0.72);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); // side fin
    ctx.moveTo(-r * 0.92, r * 0.1);
    ctx.quadraticCurveTo(-r * 1.45, r * 0.42, -r * 1.28, r * 0.72);
    ctx.quadraticCurveTo(-r * 0.95, r * 0.62, -r * 0.8, r * 0.45);
    ctx.closePath(); ctx.fill();
  } else if (look.ear === 'round') {
    const earCol = (look.species || look.id) === 'panda' ? '#0B0F19' : look.head;
    ctx.fillStyle = earCol;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.arc(s * r * 0.72, -r * 0.72, r * 0.34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFC9D6';
      ctx.beginPath(); ctx.arc(s * r * 0.72, -r * 0.72, r * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = earCol;
    }
  } else if (look.ear === 'point') {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * r * 0.35, -r * 0.78);
      ctx.lineTo(s * r * 0.78, -r * 1.5);
      ctx.lineTo(s * r * 0.98, -r * 0.55);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFF5E4';
      ctx.beginPath();
      ctx.moveTo(s * r * 0.58, -r * 0.82);
      ctx.lineTo(s * r * 0.78, -r * 1.22);
      ctx.lineTo(s * r * 0.86, -r * 0.68);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = look.head;
    }
  } else if (look.ear === 'eyes') {
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.arc(s * r * 0.48, -r * 0.95, r * 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFF5E4';
      ctx.beginPath(); ctx.arc(s * r * 0.48, -r * 0.95, r * 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0B0F19';
      ctx.beginPath(); ctx.arc(s * r * 0.48, -r * 0.95, r * 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = look.head;
    }
  }
  // Big chibi head, seen from behind like the concept art.
  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.2, 0, 0, r * 1.25);
  grad.addColorStop(0, look.head);
  grad.addColorStop(1, shade(look.head, -28));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  // Species markings on the back of the head.
  if (look.id === 'shark') {
    ctx.fillStyle = '#9FB4C8'; // grey shark cap over the cream head
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.42, r * 0.94, r * 0.58, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(29,45,68,0.35)';
    ctx.lineWidth = Math.max(1, r * 0.05);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * r * 0.72, r * 0.05);
      ctx.quadraticCurveTo(s * r * 0.6, r * 0.3, s * r * 0.74, r * 0.5);
      ctx.stroke();
    }
    ctx.fillStyle = '#8FA3B8'; // small tail fin peeking at the seat
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, r * 0.95);
    ctx.lineTo(-r * 0.95, r * 1.45);
    ctx.lineTo(-r * 0.25, r * 1.25);
    ctx.closePath(); ctx.fill();
  } else if ((look.species || look.id) === 'panda') {
    ctx.fillStyle = '#00B8A9'; // jade helmet stripe
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.55, r * 0.55, r * 0.34, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  } else if ((look.species || look.id) === 'cat') {
    ctx.strokeStyle = 'rgba(11,15,25,0.55)';
    ctx.lineWidth = Math.max(1.2, r * 0.09);
    ctx.lineCap = 'round';
    for (const dx of [-0.4, 0, 0.4]) {
      ctx.beginPath();
      ctx.moveTo(dx * r, -r * 0.85);
      ctx.lineTo(dx * r * 1.15, -r * 0.45);
      ctx.stroke();
    }
    if ((look.species || look.id) === 'cat') { // cap like the concept cat
      ctx.fillStyle = '#E63946';
      ctx.beginPath();
      ctx.ellipse(r * 0.42, -r * 0.62, r * 0.42, r * 0.3, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// Lighten/darken a #rrggbb colour by an amount in [-60, 60].
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, v + amt));
  const r = c((n >> 16) & 255), g = c((n >> 8) & 255), b = c(n & 255);
  return `rgb(${r},${g},${b})`;
}

// Draw one kart from behind. (x, y) is the ground contact centre,
// w the kart width in pixels. opts: steer -1..1, drift -1..1,
// boost 0..1, spin radians, bob pixels, shield bool, player bool.
function drawKartProcedural(ctx, look, x, y, w, opts = {}) {
  const steer = opts.steer || 0;
  const drift = opts.drift || 0;
  const h = w * 0.94;
  ctx.save();
  ctx.translate(x, y + (opts.bob || 0));
  if (opts.spin) ctx.rotate(opts.spin);
  ctx.rotate(drift * 0.16 + steer * 0.03);
  ctx.scale(1 - Math.abs(drift) * 0.06, 1);

  // Wet-road reflection smear under the kart.
  const refl = ctx.createLinearGradient(0, 0, 0, h * 0.34);
  refl.addColorStop(0, hexA(look.kart, 0.4));
  refl.addColorStop(1, hexA(look.kart, 0));
  ctx.fillStyle = refl;
  ctx.beginPath();
  ctx.ellipse(0, h * 0.1, w * 0.52, h * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.5, h * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();

  const u = w / 100; // design units, kart is 100 wide
  // Rear wheels (big) and front wheels (small, peeking out).
  wheel(ctx, -50 * u, -34 * u, 17 * u, 34 * u, look.kart);
  wheel(ctx, 33 * u, -34 * u, 17 * u, 34 * u, look.kart);
  wheel(ctx, -46 * u, -26 * u, 12 * u, 24 * u, look.kart);
  wheel(ctx, 34 * u, -26 * u, 12 * u, 24 * u, look.kart);

  // Kart body: rear deck, side pods with shark-tooth skirt, nose hint.
  const bodyGrad = ctx.createLinearGradient(0, -52 * u, 0, -6 * u);
  bodyGrad.addColorStop(0, shade(look.kart, 26));
  bodyGrad.addColorStop(0.55, look.kart);
  bodyGrad.addColorStop(1, look.kartDark);
  ctx.fillStyle = bodyGrad;
  rr(ctx, -38 * u, -40 * u, 76 * u, 32 * u, 12 * u); ctx.fill();
  rr(ctx, -44 * u, -30 * u, 20 * u, 20 * u, 8 * u); ctx.fill();
  rr(ctx, 24 * u, -30 * u, 20 * u, 20 * u, 8 * u); ctx.fill();
  // Shark-tooth side skirts (white teeth on the hero kart, accent else).
  ctx.fillStyle = '#FFF5E4';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    const bx = side < 0 ? -44 * u : 44 * u;
    for (let i = 0; i < 4; i++) {
      const tx = bx - side * i * 5 * u;
      ctx.moveTo(tx, -16 * u);
      ctx.lineTo(tx - side * 2.6 * u, -8.5 * u);
      ctx.lineTo(tx - side * 5 * u, -16 * u);
    }
    ctx.fill();
  }
  // Exhausts + boost flames.
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#2b3040';
    rr(ctx, s * 13 * u - 4 * u, -14 * u, 8 * u, 7 * u, 3 * u); ctx.fill();
    if (opts.boost > 0) {
      const fl = (14 + opts.boost * 26) * u;
      const fg = ctx.createLinearGradient(0, -10 * u, 0, -10 * u + fl);
      fg.addColorStop(0, '#FFF5E4');
      fg.addColorStop(0.35, '#00F5D4');
      fg.addColorStop(1, 'rgba(0,245,212,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(s * 13 * u - 4.5 * u, -9 * u);
      ctx.quadraticCurveTo(s * 13 * u, -9 * u + fl, s * 13 * u + 4.5 * u, -9 * u);
      ctx.closePath(); ctx.fill();
    }
  }
  // Rear wing on twin struts — the concept hero's big spoiler.
  ctx.fillStyle = look.kartDark;
  rr(ctx, -30 * u, -58 * u, 7 * u, 22 * u, 3 * u); ctx.fill();
  rr(ctx, 23 * u, -58 * u, 7 * u, 22 * u, 3 * u); ctx.fill();
  const wingGrad = ctx.createLinearGradient(0, -72 * u, 0, -56 * u);
  wingGrad.addColorStop(0, shade(look.kart, 34));
  wingGrad.addColorStop(1, look.kartDark);
  ctx.fillStyle = wingGrad;
  rr(ctx, -44 * u, -69 * u, 88 * u, 9 * u, 4 * u); ctx.fill();
  ctx.fillStyle = 'rgba(255,245,228,0.85)';
  rr(ctx, -44 * u, -69 * u, 88 * u, 2.6 * u, 1.3 * u); ctx.fill();
  ctx.fillStyle = look.kartDark;
  rr(ctx, -47 * u, -73 * u, 5 * u, 17 * u, 2.5 * u); ctx.fill();
  rr(ctx, 42 * u, -73 * u, 5 * u, 17 * u, 2.5 * u); ctx.fill();
  ctx.fillStyle = look.accent;
  rr(ctx, -47 * u, -73 * u, 5 * u, 4 * u, 2 * u); ctx.fill();
  rr(ctx, 42 * u, -73 * u, 5 * u, 4 * u, 2 * u); ctx.fill();
  // Wave emblem on the rear deck.
  ctx.strokeStyle = 'rgba(255,245,228,0.9)';
  ctx.lineWidth = Math.max(1, 2.2 * u);
  ctx.beginPath();
  ctx.arc(0, -27 * u, 8 * u, Math.PI * 0.15, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(2 * u, -27 * u, 4.5 * u, Math.PI * 1.1, Math.PI * 2.4);
  ctx.stroke();

  // Driver: dark seat shell, suit torso, arms to the wheel.
  ctx.fillStyle = '#141a2a';
  rr(ctx, -21 * u, -66 * u, 42 * u, 36 * u, 15 * u); ctx.fill();
  ctx.fillStyle = look.suit;
  rr(ctx, -16 * u, -62 * u, 32 * u, 29 * u, 12 * u); ctx.fill();
  ctx.fillStyle = look.accent; // round back number patch
  ctx.beginPath(); ctx.arc(0, -50 * u, 5.6 * u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#FFF5E4';
  ctx.beginPath(); ctx.arc(0, -50 * u, 2.8 * u, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = look.suit;
  ctx.lineWidth = 9 * u;
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 14 * u, -56 * u);
    ctx.quadraticCurveTo(s * 26 * u, -50 * u, s * 24 * u, -40 * u);
    ctx.stroke();
    ctx.fillStyle = look.head; // paws on the wheel rim
    ctx.beginPath(); ctx.arc(s * 24 * u, -40 * u, 5 * u, 0, Math.PI * 2); ctx.fill();
  }
  if (look.scarf) {
    ctx.fillStyle = look.scarf;
    rr(ctx, -15 * u, -66 * u, 30 * u, 8 * u, 4 * u); ctx.fill();
    ctx.beginPath(); // scarf tail streaming with speed
    const sway = Math.sin((opts.time || 0) * 9) * 4 * u;
    ctx.moveTo(-13 * u, -62 * u);
    ctx.quadraticCurveTo(-30 * u + sway, -52 * u, -34 * u + sway, -38 * u);
    ctx.lineTo(-22 * u + sway, -40 * u);
    ctx.quadraticCurveTo(-18 * u, -52 * u, -6 * u, -58 * u);
    ctx.closePath(); ctx.fill();
  }

  drawHead(ctx, look, steer * 3 * u, -80 * u, 21.5 * u, steer);

  if (opts.shield) {
    ctx.strokeStyle = 'rgba(0,245,212,0.85)';
    ctx.lineWidth = Math.max(1.5, 2.4 * u);
    ctx.fillStyle = 'rgba(0,245,212,0.13)';
    ctx.beginPath();
    ctx.ellipse(0, -52 * u, 58 * u, 56 * u, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

// Sprite-first kart drawing: concept-derived glossy sprite with wet
// reflection, contact shadow, boost flames and shield ring painted
// around it; procedural fallback while the image loads.
export function drawKart(ctx, look, x, y, w, opts = {}) {
  const img = spriteImgs[look.id];
  if (!img || !img.complete || !img.naturalWidth) {
    drawKartProcedural(ctx, look, x, y, w, opts);
    return;
  }
  const steer = opts.steer || 0;
  const drift = opts.drift || 0;
  ctx.save();
  ctx.translate(x, y + (opts.bob || 0));
  if (opts.spin) ctx.rotate(opts.spin);
  ctx.rotate(drift * 0.14 + steer * 0.025);
  // Wet-road reflection smear + contact shadow.
  const refl = ctx.createLinearGradient(0, 0, 0, w * 0.3);
  refl.addColorStop(0, hexA(look.kart, 0.38));
  refl.addColorStop(1, hexA(look.kart, 0));
  ctx.fillStyle = refl;
  ctx.beginPath(); ctx.ellipse(0, w * 0.09, w * 0.52, w * 0.17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.5, w * 0.075, 0, 0, Math.PI * 2); ctx.fill();
  // Boost flames behind the exhausts.
  if (opts.boost > 0) {
    for (const s of [-1, 1]) {
      const fl = w * (0.16 + opts.boost * 0.3);
      const fg = ctx.createLinearGradient(0, -w * 0.08, 0, -w * 0.08 + fl);
      fg.addColorStop(0, '#FFF5E4');
      fg.addColorStop(0.35, '#00F5D4');
      fg.addColorStop(1, 'rgba(0,245,212,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(s * w * 0.13 - w * 0.045, -w * 0.07);
      ctx.quadraticCurveTo(s * w * 0.13, -w * 0.07 + fl, s * w * 0.13 + w * 0.045, -w * 0.07);
      ctx.closePath(); ctx.fill();
    }
  }
  // Fit sprite into w x 1.02w box, ground-aligned, aspect preserved.
  const scale = Math.min(w / img.naturalWidth, (w * 1.02) / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  ctx.drawImage(img, -dw / 2 + steer * w * 0.02, -dh, dw, dh);
  if (opts.shield) {
    ctx.strokeStyle = 'rgba(0,245,212,0.85)';
    ctx.lineWidth = Math.max(1.5, w * 0.012);
    ctx.fillStyle = 'rgba(0,245,212,0.13)';
    ctx.beginPath(); ctx.ellipse(0, -dh * 0.5, w * 0.58, dh * 0.56, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

export function hexA(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
