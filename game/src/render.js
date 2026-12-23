// Pseudo-3D segment-projection renderer: wet neon street, lantern
// roadside, rival karts on the grid, item boxes, HUD with lap counter
// and minimap. Painter's algorithm far-to-near; kart sprites and the
// Tang-street panorama are concept-derived local assets (kart-art.js /
// scenery.js, procedural fallback while loading), so the game runs
// offline from static files with zero network requests.

import { SEG_LEN, RUMBLE, TRACK_WIDTH, LAPS, PALETTE, segmentAt, minimapPoints, clamp } from './track.js';
import { drawKart, hexA } from './kart-art.js';
import { drawBackground, drawRoadside, drawArch, drawItemBox, drawBanana } from './scenery.js';
import { MAX_SPEED, positionOf, formatTime } from './race.js';

const CAM_H = 1180;
const CAM_DEPTH = 0.84;
const DRAW_DIST = 150;
const FOG_DENSITY = 4.2;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.w = 1280;
    this.h = 720;
    this.skyOffset = 0;
    this.hillOffset = 0;
    this.particles = [];
    this.rain = [];
    this.minimap = null;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.floor(this.w * dpr);
    this.canvas.height = Math.floor(this.h * dpr);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    this.dpr = dpr;
    this.rain = Array.from({ length: Math.floor(this.w / 9) }, (_, i) => ({
      x: (i * 137.5) % this.w, y: (i * 89.3) % this.h, v: 620 + (i % 7) * 90, l: 12 + (i % 5) * 5,
    }));
  }

  burst(x, y, colors, n = 26, speed = 340) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.9);
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 130,
        life: 0.55 + Math.random() * 0.6, age: 0,
        color: colors[i % colors.length], size: 2.5 + Math.random() * 4.5,
      });
    }
  }

  confetti() {
    const colors = [PALETTE.accent, PALETTE.jade, '#FFD166', PALETTE.hero, '#FF8FAB'];
    for (let i = 0; i < 130; i++) {
      this.particles.push({
        x: Math.random() * this.w, y: -20 - Math.random() * this.h * 0.4,
        vx: (Math.random() - 0.5) * 130, vy: 130 + Math.random() * 190,
        life: 2.6 + Math.random(), age: 0,
        color: colors[i % colors.length], size: 4 + Math.random() * 6, rect: true,
        rot: Math.random() * Math.PI,
      });
    }
  }

  project(seg, cameraX, cameraY, cameraZ, loopOffset) {
    const { w, h } = this;
    for (const p of [seg.p1, seg.p2]) {
      p.camera.x = (p.world.x || 0) - cameraX;
      p.camera.y = p.world.y - cameraY;
      p.camera.z = p.world.z + loopOffset - cameraZ;
      p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
      p.screen.x = Math.round(w / 2 + (p.screen.scale * p.camera.x * w) / 2);
      p.screen.y = Math.round(h / 2 - (p.screen.scale * p.camera.y * h) / 2);
      p.screen.w = Math.round((p.screen.scale * TRACK_WIDTH * w) / 2);
    }
  }

  draw(race, view) {
    const { ctx, w, h } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const player = race.player;
    const track = race.track;
    if (!this.minimap) this.minimap = minimapPoints(track);

    const playerSeg = segmentAt(track, player.total);
    const speedPct = Math.abs(player.speed) / MAX_SPEED;
    // Parallax accumulators follow curve and elevation like the road.
    this.skyOffset += playerSeg.curve * speedPct * view.dt * 26;
    this.hillOffset += ((playerSeg.y2 - playerSeg.y1) / SEG_LEN) * speedPct * view.dt * 60;
    this.hillOffset *= 0.985;

    drawBackground(ctx, w, h, this.skyOffset, this.hillOffset, view.time);

    // --- Project the visible segment window ---
    // Normalise into the loop: the grid sits before the line and laps
    // run past it, both must project like any other stretch of road.
    const cameraZ = ((player.total - CAM_H * CAM_DEPTH) % track.length + track.length) % track.length;
    const baseSeg = segmentAt(track, cameraZ);
    const basePct = ((cameraZ % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
    const playerY = playerSeg.y1 + (playerSeg.y2 - playerSeg.y1) * (((player.total % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN);
    const cameraY = CAM_H + playerY;
    const maxY = h;
    let x = 0;
    let dx = -(baseSeg.curve * basePct);
    const projected = [];
    for (let n = 0; n < DRAW_DIST; n++) {
      const seg = track.segments[(baseSeg.index + n) % track.segments.length];
      const looped = seg.index < baseSeg.index;
      const loopOffset = looped ? track.length : 0;
      seg.fog = Math.exp(-FOG_DENSITY * (n / DRAW_DIST) ** 2) * 0.92;
      seg.clip = maxY;
      seg.p1.world.x = x;
      seg.p2.world.x = x + dx;
      this.project(seg, player.x * TRACK_WIDTH, cameraY, cameraZ, loopOffset);
      x += dx;
      dx += seg.curve;
      seg.loopOffset = loopOffset;
      if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y) continue;
      projected.push(seg);
    }

    // --- Road surface, far to near ---
    for (let i = projected.length - 1; i >= 0; i--) {
      this.drawSegment(projected[i], view.time);
    }

    // --- Objects, far to near, interleaved by segment ---
    const kartBySegment = new Map();
    for (const r of race.racers) {
      if (r.isPlayer) continue;
      const rel = r.total - player.total;
      if (rel < -SEG_LEN * 2 || rel > SEG_LEN * (DRAW_DIST - 4)) continue;
      const idx = segmentAt(track, r.total).index;
      if (!kartBySegment.has(idx)) kartBySegment.set(idx, []);
      kartBySegment.get(idx).push(r);
    }
    const bananaBySegment = new Map();
    for (const ban of race.bananas) {
      const lapBase = Math.floor(player.total / track.length) * track.length;
      const banZ = lapBase + (((ban.total % track.length) + track.length) % track.length);
      const rel = banZ - player.total;
      if (rel < -SEG_LEN || rel > SEG_LEN * DRAW_DIST) continue;
      const idx = segmentAt(track, banZ).index;
      if (!bananaBySegment.has(idx)) bananaBySegment.set(idx, []);
      bananaBySegment.get(idx).push(ban);
    }

    for (let i = projected.length - 1; i >= 0; i--) {
      const seg = projected[i];
      const scale = seg.p1.screen.scale;
      const roadW = seg.p1.screen.w;
      const sx = seg.p1.screen.x;
      const sy = seg.p1.screen.y;
      // Start/finish arch spans the road at segment 0.
      if (seg.index === 0) drawArch(ctx, sx, sy, roadW * 2.75, view.time);
      for (const spr of seg.sprites) {
        // Panorama backdrop carries buildings/cherry blossom now;
        // flat procedural versions would clash with the concept art.
        if (spr.kind === 'building' || spr.kind === 'cherry') continue;
        const spriteScale = scale * TRACK_WIDTH * (w / 2) / TRACK_WIDTH;
        const destX = sx + (scale * spr.x * TRACK_WIDTH * w) / 2;
        const kindScale = { building: 1.3, lantern: 0.6, 'neon-sign': 0.72, lion: 0.52, cherry: 0.62 }[spr.kind] || 0.7;
        const size = Math.min(kindScale * roadW * spr.scale, h * 0.58);
        if (destX > -size * 2 && destX < w + size * 2 && size > 4) {
          drawRoadside(ctx, spr.kind, destX, sy, size, { flip: spr.flip, seed: spr.seed || 0, time: view.time });
        }
        void spriteScale;
      }
      for (const box of seg.items) {
        if (box.taken > 0) continue;
        const destX = sx + box.x * roadW;
        drawItemBox(ctx, destX, sy, Math.max(7, roadW * 0.48), view.time, box.spin);
      }
      const bananas = bananaBySegment.get(seg.index);
      if (bananas) {
        for (const ban of bananas) {
          drawBanana(ctx, sx + ban.x * roadW, sy, Math.max(5, roadW * 0.3));
        }
      }
      const karts = kartBySegment.get(seg.index);
      if (karts) {
        for (const r of karts) {
          const destX = sx + r.x * roadW;
          const kartW = Math.max(8, roadW * 0.37);
          const spin = r.spinTime > 0 ? (0.95 - r.spinTime) / 0.95 * Math.PI * 2 : 0;
          drawKart(ctx, r.look, destX, sy, kartW, {
            steer: r.steerVis, drift: r.drift ? Math.sign(r.drift) * 0.8 : 0,
            boost: r.boostTime > 0 ? 1 : 0, spin,
            bob: Math.sin(view.time * 14 + r.total * 0.01) * kartW * 0.008,
            shield: r.shieldTime > 0, time: view.time,
          });
          if (r.drift) this.emitSparks(destX, sy, kartW, 2, 2);
        }
      }
      // Fog wash so the street melts into the night.
      if (seg.fog < 0.98) {
        ctx.fillStyle = `rgba(13,22,40,${(1 - seg.fog) * 0.85})`;
        const y1 = seg.p2.screen.y;
        ctx.fillRect(0, y1, w, Math.max(0, seg.p1.screen.y - y1 + 1));
      }
    }

    this.drawPlayerKart(race, view);
    this.drawParticles(view.dt);
    this.drawRain(view.dt, speedPct);
    if (player.boostTime > 0) this.drawSpeedLines(view.time);
    if (view.hud !== false) this.drawHud(race, view);
  }

  drawSegment(seg, time) {
    const { ctx, w } = this;
    const p1 = seg.p1.screen;
    const p2 = seg.p2.screen;
    const alt = Math.floor(seg.index / RUMBLE) % 2 === 0;
    // Stone street sides.
    ctx.fillStyle = alt ? '#16233d' : '#121e34';
    ctx.fillRect(0, p2.y, w, p1.y - p2.y + 1);
    // Wet reflection streaks on the side stone.
    const hash = ((seg.index * 2654435761) >>> 0) % 100 / 100;
    if (hash > 0.55 && p1.y - p2.y > 2) {
      ctx.fillStyle = hash > 0.8 ? 'rgba(230,57,70,0.16)' : 'rgba(0,245,212,0.14)';
      const rx = p1.x + (hash - 0.5) * p1.w * 3.4;
      ctx.fillRect(rx, p2.y, Math.max(2, p1.w * 0.05), p1.y - p2.y);
    }
    // Rumble curbs: red/white blocks with a jade neon edge line.
    this.poly(p1.x - p1.w * 1.14, p1.y, p1.x + p1.w * 1.14, p1.y,
      p2.x + p2.w * 1.14, p2.y, p2.x - p2.w * 1.14, p2.y,
      alt ? '#C1272D' : PALETTE.hero);
    // Road surface: wet blue-grey asphalt, alternating sheen.
    this.poly(p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y,
      seg.start ? '#454f74' : alt ? '#35426a' : '#2c3860');
    // Jade neon edge lines glowing on the wet road.
    ctx.strokeStyle = 'rgba(0,245,212,0.85)';
    ctx.lineWidth = Math.max(1, p1.w * 0.022);
    ctx.beginPath();
    ctx.moveTo(p1.x - p1.w * 0.985, p1.y); ctx.lineTo(p2.x - p2.w * 0.985, p2.y);
    ctx.moveTo(p1.x + p1.w * 0.985, p1.y); ctx.lineTo(p2.x + p2.w * 0.985, p2.y);
    ctx.stroke();
    // Lane dashes.
    if (alt && !seg.start) {
      for (const laneX of [-0.34, 0.34]) {
        this.poly(p1.x + laneX * p1.w - p1.w * 0.018, p1.y, p1.x + laneX * p1.w + p1.w * 0.018, p1.y,
          p2.x + laneX * p2.w + p2.w * 0.018, p2.y, p2.x + laneX * p2.w - p2.w * 0.018, p2.y,
          'rgba(255,245,228,0.55)');
      }
    }
    // Checkered start/finish band.
    if (seg.start) {
      const cols = 10;
      for (let c = 0; c < cols; c++) {
        const fx1 = -1 + (c / cols) * 2;
        const fx2 = -1 + ((c + 1) / cols) * 2;
        const rowAlt = (c + seg.index) % 2 === 0;
        this.poly(p1.x + fx1 * p1.w, p1.y, p1.x + fx2 * p1.w, p1.y,
          p2.x + fx2 * p2.w, p2.y, p2.x + fx1 * p2.w, p2.y,
          rowAlt ? PALETTE.hero : '#0B0F19');
      }
    }
    // Wet-road reflections: lantern red pooling at the kerbs, jade
    // neon streaks near the edges, pale sky sheen down the middle.
    if (p1.y - p2.y > 2) {
      const sheen = ctx.createLinearGradient(p1.x - p1.w, 0, p1.x + p1.w, 0);
      sheen.addColorStop(0, 'rgba(255,90,60,0.30)');
      sheen.addColorStop(0.22, 'rgba(0,245,212,0.13)');
      sheen.addColorStop(0.5, 'rgba(160,200,255,0.10)');
      sheen.addColorStop(0.78, 'rgba(0,245,212,0.13)');
      sheen.addColorStop(1, 'rgba(255,90,60,0.30)');
      ctx.fillStyle = sheen;
      ctx.fillRect(p1.x - p1.w, p2.y, p1.w * 2, p1.y - p2.y);
    }
    void time;
  }

  poly(x1, y1, x2, y2, x3, y3, x4, y4, color) {
    const { ctx } = this;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
    ctx.closePath();
    ctx.fill();
  }

  emitSparks(x, y, kartW, tier, n) {
    const colors = tier >= 3 ? ['#FFD166', '#E63946', '#FFF5E4']
      : tier === 2 ? ['#00F5D4', '#D8FFF6'] : ['#7BD3FF', '#FFF5E4'];
    for (let i = 0; i < n; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      this.particles.push({
        x: x + side * kartW * 0.42, y: y - kartW * 0.04,
        vx: side * (120 + Math.random() * 260), vy: -(40 + Math.random() * 160),
        life: 0.32 + Math.random() * 0.3, age: 0,
        color: colors[i % colors.length], size: 2 + Math.random() * 3.4,
        gravity: 520,
      });
    }
  }

  drawPlayerKart(race, view) {
    const { ctx, w, h } = this;
    const p = race.player;
    const kartW = clamp(w * 0.3, 175, 392);
    const bounce = Math.sin(view.time * 17) * Math.min(1, Math.abs(p.speed) / MAX_SPEED) * 3;
    const x = w / 2 + p.steerVis * w * 0.012 + (p.drift ? p.drift * w * 0.014 : 0);
    const y = h * 0.985 + bounce;
    const spin = p.spinTime > 0 ? (0.95 - p.spinTime) / 0.95 * Math.PI * 2 : 0;
    // Spray off the wet road at speed.
    if (Math.abs(p.speed) > MAX_SPEED * 0.3 && race.state === 'racing') {
      for (let i = 0; i < 3; i++) {
        const side = Math.random() < 0.5 ? -1 : 1;
        this.particles.push({
          x: x + side * kartW * 0.44, y: y - 4,
          vx: side * (40 + Math.random() * 90), vy: -(30 + Math.random() * 90),
          life: 0.4, age: 0, color: 'rgba(190,230,255,0.75)', size: 2 + Math.random() * 3,
          gravity: 300,
        });
      }
    }
    if (p.drift) this.emitSparks(x, y, kartW, Math.max(1, p.driftTier), 5);
    drawKart(ctx, p.look, x, y, kartW, {
      steer: p.steerVis,
      drift: p.drift ? p.drift : 0,
      boost: p.boostTime > 0 ? Math.min(1, p.boostTime) : 0,
      spin, shield: p.shieldTime > 0, time: view.time,
    });
    this.playerScreen = { x, y, w: kartW };
  }

  drawParticles(dt) {
    const { ctx } = this;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.age += dt;
      if (pt.age >= pt.life) { this.particles.splice(i, 1); continue; }
      pt.vy += (pt.gravity || 240) * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      ctx.globalAlpha = 1 - pt.age / pt.life;
      ctx.fillStyle = pt.color;
      if (pt.rect) {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate((pt.rot || 0) + pt.age * 6);
        ctx.fillRect(-pt.size / 2, -pt.size / 4, pt.size, pt.size / 2);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  drawRain(dt, speedPct) {
    const { ctx, w, h } = this;
    ctx.strokeStyle = 'rgba(180,220,255,0.2)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    const slant = 90 + speedPct * 160;
    for (const drop of this.rain) {
      drop.y += drop.v * dt;
      drop.x -= slant * dt;
      if (drop.y > h) { drop.y = -16; drop.x = Math.random() * (w + 120); }
      if (drop.x < -20) drop.x = w + 10;
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x + drop.l * 0.32, drop.y + drop.l);
    }
    ctx.stroke();
  }

  drawSpeedLines(time) {
    const { ctx, w, h } = this;
    ctx.strokeStyle = 'rgba(216,255,246,0.5)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + Math.sin(time * 9 + i) * 0.05;
      const r1 = Math.min(w, h) * (0.42 + ((i * 37) % 10) / 40);
      const r2 = r1 + 46 + ((i * 53) % 60);
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.cos(a) * r1, h / 2 + Math.sin(a) * r1);
      ctx.lineTo(w / 2 + Math.cos(a) * r2, h / 2 + Math.sin(a) * r2);
      ctx.stroke();
    }
  }

  drawHud(race, view) {
    const { ctx, w, h } = this;
    const p = race.player;
    const zh = view.lang === 'zh';
    const pos = positionOf(race, p);
    const lap = clamp(p.lap, 1, LAPS);
    const ui = clamp(Math.min(w, h) / 720, 0.5, 1.15);
    const narrow = w < 620;

    ctx.save();
    ctx.textBaseline = 'top';
    // Lap counter + position, top-left, readable at a glance.
    this.hudPanel(14, 14, 196 * ui, 92 * ui);
    ctx.fillStyle = PALETTE.jade;
    ctx.font = `800 ${17 * ui}px system-ui, "Noto Sans TC", sans-serif`;
    ctx.fillText(zh ? '圈數 LAP' : 'LAP', 28, 24);
    ctx.fillStyle = PALETTE.hero;
    ctx.font = `900 ${44 * ui}px system-ui, sans-serif`;
    ctx.fillText(`${lap}/${LAPS}`, 26, 42 * ui + 8);
    ctx.fillStyle = pos === 1 ? '#FFD166' : PALETTE.hero;
    ctx.font = `900 ${30 * ui}px system-ui, sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(`${pos}${['st', 'nd', 'rd'][pos - 1] || 'th'}`, 196 * ui, 30);
    ctx.font = `700 ${14 * ui}px system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(255,245,228,0.75)';
    ctx.fillText(`/ ${race.racers.length}`, 196 * ui, 64 * ui + 4);
    ctx.textAlign = 'left';

    // Race clock, current lap and best lap, top-centre.
    const best = p.lapTimes.length ? Math.min(...p.lapTimes) : null;
    const curLap = race.state === 'racing' || race.state === 'finished' ? race.time - p.lapStart : 0;
    const clockY = narrow ? 116 * ui + 10 : 14;
    this.hudPanel(w / 2 - 128 * ui, clockY, 256 * ui, 66 * ui);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hero;
    ctx.font = `900 ${30 * ui}px ui-monospace, monospace`;
    ctx.fillText(formatTime(race.time), w / 2, clockY + 6);
    ctx.font = `700 ${14.5 * ui}px ui-monospace, monospace`;
    ctx.fillStyle = 'rgba(255,245,228,0.85)';
    ctx.fillText(`${zh ? '本圈' : 'LAP'} ${formatTime(curLap)}   ${zh ? '最佳' : 'BEST'} ${formatTime(best ?? view.bestLap)}`, w / 2, clockY + 40 * ui);
    ctx.textAlign = 'left';

    this.drawMinimap(race, w - 158 * ui, 66, 144 * ui, 118 * ui);

    // Speed + item slot, bottom-right (above touch buttons on phones).
    const speedKmh = Math.round(Math.abs(p.speed) / MAX_SPEED * 168);
    ctx.textAlign = 'right';
    ctx.fillStyle = p.boostTime > 0 ? PALETTE.jade : PALETTE.hero;
    ctx.font = `900 ${40 * ui}px system-ui, sans-serif`;
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 8;
    // Touch lifts clear the button clusters with margin at both
    // phone shapes: portrait 390x844 buttons start y=706, landscape
    // 844x390 buttons start y=308 (ui=0.542 in both). Portrait speed
    // top ~660 / item bottom ~636; landscape speed top ~265 / item
    // bottom ~247 — zero overlap with buttons or each other.
    const touchLift = view.touch ? (narrow ? 340 : 230) : 96;
    ctx.fillText(`${speedKmh}`, w - 58 * ui, h - touchLift * ui);
    ctx.font = `700 ${15 * ui}px system-ui, sans-serif`;
    ctx.fillText('km/h', w - 16, h - (touchLift - 18) * ui);
    ctx.shadowBlur = 0;
    ctx.textAlign = 'left';
    this.drawItemSlot(race, w - 92 * ui, h - (view.touch ? (narrow ? 460 : 340) : 180) * ui, 76 * ui, zh);

    // Drift charge bar, bottom-left.
    if (p.drift || p.driftTier > 0) {
      const bw = 190 * ui;
      // Clear the left touch buttons too (portrait top y=706,
      // landscape top y=308 at ui=0.542).
      const by = h - (view.touch ? (narrow ? 300 : 210) : 64) * ui;
      this.hudPanel(14, by, bw + 24, 44 * ui);
      ctx.fillStyle = PALETTE.hero;
      ctx.font = `800 ${14 * ui}px system-ui, "Noto Sans TC", sans-serif`;
      ctx.fillText(zh ? '漂移蓄力' : 'DRIFT', 26, by + 6);
      const frac = clamp(p.driftCharge / 2.1, 0, 1);
      ctx.fillStyle = 'rgba(255,245,228,0.2)';
      ctx.fillRect(26, by + 26 * ui, bw, 9 * ui);
      ctx.fillStyle = p.driftTier >= 3 ? '#FFD166' : p.driftTier === 2 ? PALETTE.jade : '#7BD3FF';
      ctx.fillRect(26, by + 26 * ui, bw * frac, 9 * ui);
      for (const t of [0.65 / 2.1, 1.35 / 2.1]) {
        ctx.fillStyle = PALETTE.hero;
        ctx.fillRect(26 + bw * t, by + 24 * ui, 2, 13 * ui);
      }
    }

    // Centre banners: countdown, lap calls, wrong way, GO.
    let banner = '';
    let bannerColor = PALETTE.hero;
    if (race.state === 'countdown') {
      banner = String(Math.max(1, Math.ceil(race.countTime)));
      bannerColor = PALETTE.accent;
    } else if (view.goTime > 0) {
      banner = 'GO!';
      bannerColor = PALETTE.jade;
    } else if (p.speed < -MAX_SPEED * 0.06) {
      banner = zh ? '逆行! WRONG WAY' : 'WRONG WAY!';
      bannerColor = PALETTE.accent;
    } else if (race.bannerTime > 0) {
      banner = race.banner === 'FINAL LAP!' && zh ? '最後一圈 FINAL LAP!' : race.banner;
      bannerColor = '#FFD166';
    } else if (Math.abs(p.x) > 1.15 && race.state === 'racing') {
      banner = zh ? '出界減速 · R 重置' : 'OFF TRACK · R TO RESET';
      bannerColor = 'rgba(255,245,228,0.9)';
    }
    if (banner) {
      ctx.textAlign = 'center';
      const big = race.state === 'countdown' || view.goTime > 0;
      ctx.font = `900 ${(big ? 118 : 42) * ui}px system-ui, "Noto Sans TC", sans-serif`;
      ctx.shadowColor = 'rgba(0,0,0,0.75)';
      ctx.shadowBlur = 18;
      ctx.fillStyle = bannerColor;
      ctx.fillText(banner, w / 2, h * (big ? 0.3 : 0.2));
      ctx.shadowBlur = 0;
      ctx.textAlign = 'left';
    }
    ctx.restore();
  }

  hudPanel(x, y, w, h) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(11,15,25,0.62)';
    ctx.strokeStyle = 'rgba(0,245,212,0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.stroke();
  }

  drawItemSlot(race, x, y, size, zh) {
    const { ctx } = this;
    const item = race.player.item;
    this.hudPanel(x, y, size, size);
    ctx.textAlign = 'center';
    if (!item) {
      ctx.fillStyle = 'rgba(255,245,228,0.45)';
      ctx.font = `900 ${size * 0.44}px system-ui, sans-serif`;
      ctx.fillText('?', x + size / 2, y + size * 0.16);
      ctx.font = `700 ${size * 0.17}px system-ui, "Noto Sans TC", sans-serif`;
      ctx.fillText(zh ? '道具' : 'ITEM', x + size / 2, y + size * 0.72);
    } else if (item === 'boost') {
      ctx.fillStyle = PALETTE.jade;
      ctx.beginPath(); // lightning boost bolt
      const cx = x + size / 2, cy = y + size * 0.42, s = size * 0.3;
      ctx.moveTo(cx + s * 0.35, cy - s);
      ctx.lineTo(cx - s * 0.55, cy + s * 0.25);
      ctx.lineTo(cx - s * 0.02, cy + s * 0.25);
      ctx.lineTo(cx - s * 0.35, cy + s);
      ctx.lineTo(cx + s * 0.6, cy - s * 0.3);
      ctx.lineTo(cx + s * 0.05, cy - s * 0.3);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = PALETTE.hero;
      ctx.font = `800 ${size * 0.19}px system-ui, "Noto Sans TC", sans-serif`;
      ctx.fillText(zh ? '加速 E' : 'BOOST E', cx, y + size * 0.74);
    } else if (item === 'banana') {
      drawBanana(ctx, x + size / 2, y + size * 0.58, size * 0.52);
      ctx.fillStyle = PALETTE.hero;
      ctx.font = `800 ${size * 0.19}px system-ui, "Noto Sans TC", sans-serif`;
      ctx.fillText(zh ? '香蕉皮 E' : 'BANANA E', x + size / 2, y + size * 0.74);
    } else {
      ctx.strokeStyle = PALETTE.jade;
      ctx.lineWidth = size * 0.07;
      ctx.fillStyle = 'rgba(0,245,212,0.2)';
      ctx.beginPath();
      ctx.arc(x + size / 2, y + size * 0.4, size * 0.27, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = PALETTE.hero;
      ctx.font = `800 ${size * 0.19}px system-ui, "Noto Sans TC", sans-serif`;
      ctx.fillText(zh ? '護盾 E' : 'SHIELD E', x + size / 2, y + size * 0.74);
    }
    ctx.textAlign = 'left';
  }

  drawMinimap(race, x, y, w, h) {
    const { ctx } = this;
    this.hudPanel(x, y, w, h);
    const pts = this.minimap;
    if (!pts || !pts.length) return;
    ctx.strokeStyle = 'rgba(255,245,228,0.75)';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((pt, i) => {
      const px = x + pt.x * w;
      const py = y + pt.y * h;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    // Start line tick.
    ctx.fillStyle = PALETTE.accent;
    ctx.fillRect(x + pts[0].x * w - 3, y + pts[0].y * h - 3, 6, 6);
    const total = race.track.segCount;
    for (const r of race.racers) {
      const frac = (((r.total / SEG_LEN) % total) + total) % total / total;
      const pt = pts[Math.floor(frac * pts.length) % pts.length];
      ctx.fillStyle = r.look.kart;
      ctx.beginPath();
      ctx.arc(x + pt.x * w, y + pt.y * h, r.isPlayer ? 5 : 3.6, 0, Math.PI * 2);
      ctx.fill();
      if (r.isPlayer) {
        ctx.strokeStyle = PALETTE.hero;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }
}
