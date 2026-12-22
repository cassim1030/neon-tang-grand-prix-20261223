// Neon Tang Grand Prix — track data model, decoupled from the engine.
// Eight-step level method, scaled down: (1) segment data model below,
// (2) strategy library (SECTION kinds), (3) fixed-seed generation,
// (4) AI auto-simulation in the validator, (5) difficulty from curve /
// grip / item risk, (6) screening of impossible sections in the
// validator, (7) difficulty curve teaching straight -> lantern bends
// -> arch hairpin -> pagoda descent -> finish sprint, (8) reset /
// off-road counters kept in race state for post-race calibration.

export const SEG_LEN = 200;          // world units per segment
export const RUMBLE = 3;             // segments per rumble strip
export const TRACK_WIDTH = 2100;     // half-width of the road surface
export const LAPS = 3;

// Palette V2-05 "Neon Tang" — used as a set, never mixed ad hoc.
export const PALETTE = {
  hero: '#FFF5E4', jade: '#00F5D4', mid: '#1D2D44',
  ground: '#0B0F19', accent: '#E63946',
};

// Strategy library: each section names the driving problem it poses.
// curve: signed bend strength, hill: elevation change over the section,
// grip: surface grip multiplier (wet stone < 1), items: item-box rows.
export const SECTIONS = [
  { name: 'grid-straight',   strategy: 'launch',        enter: 25, hold: 35, leave: 25, curve: 0,    hill: 0,    grip: 1,    items: [0.14] },
  { name: 'lantern-right',   strategy: 'drift-gentle',  enter: 30, hold: 35, leave: 30, curve: 1.3,  hill: 6,    grip: 1,    items: [] },
  { name: 'neon-straight',   strategy: 'item-line',     enter: 20, hold: 25, leave: 20, curve: 0,    hill: 0,    grip: 1,    items: [0.5] },
  { name: 'lantern-left',    strategy: 'drift-gentle',  enter: 30, hold: 35, leave: 30, curve: -1.9, hill: -4,   grip: 1,    items: [] },
  { name: 'arch-hairpin',    strategy: 'brake-hard',    enter: 25, hold: 30, leave: 25, curve: 3.3,  hill: 10,   grip: 1,    items: [0.85] },
  { name: 'pagoda-descent',  strategy: 'boost-run',     enter: 25, hold: 35, leave: 25, curve: -0.6, hill: -26,  grip: 1,    items: [] },
  { name: 'pagoda-s-left',   strategy: 'line-choice',   enter: 28, hold: 30, leave: 28, curve: -2.3, hill: 8,    grip: 1,    items: [0.4] },
  { name: 'pagoda-s-right',  strategy: 'line-choice',   enter: 28, hold: 30, leave: 28, curve: 2.3,  hill: 6,    grip: 1,    items: [] },
  { name: 'wet-market',      strategy: 'wet-low-grip',  enter: 35, hold: 45, leave: 35, curve: 1.6,  hill: -6,   grip: 0.78, items: [0.3, 0.75] },
  { name: 'boost-alley',     strategy: 'boost-run',     enter: 20, hold: 30, leave: 20, curve: 0,    hill: 0,    grip: 1,    items: [0.45] },
  { name: 'lion-hairpin',    strategy: 'brake-hard',    enter: 25, hold: 28, leave: 25, curve: -3.4, hill: 12,   grip: 1,    items: [] },
  { name: 'lantern-sweep',   strategy: 'drift-gentle',  enter: 30, hold: 35, leave: 30, curve: 1.5,  hill: -10,  grip: 1,    items: [0.55] },
  { name: 'finish-sprint',   strategy: 'sprint',        enter: 25, hold: 40, leave: 25, curve: -0.4, hill: -4,   grip: 1,    items: [] },
];

// Deterministic RNG so every seed builds the same circuit furniture.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Roadside furniture kinds the renderer knows how to draw.
const ROADSIDE = ['lantern', 'neon-sign', 'building', 'lantern', 'lion', 'cherry', 'neon-sign', 'lantern'];

// Build the segment list. A segment: index, curve, grip, section name,
// world y at both ends, roadside sprites, item boxes, start/finish flag.
export function buildTrack(seed = 20261223) {
  const rng = makeRng(seed);
  const segments = [];
  let y = 0;
  const lastY = () => (segments.length ? segments[segments.length - 1].y2 : 0);

  function addSegment(curve, grip, section, y1, y2) {
    const n = segments.length;
    segments.push({
      index: n, curve, grip, section, y1, y2,
      z1: n * SEG_LEN, z2: (n + 1) * SEG_LEN,
      sprites: [], items: [], start: false, fog: 0,
      looped: false, clip: 0,
      p1: { world: { y: y1, z: n * SEG_LEN }, camera: {}, screen: {} },
      p2: { world: { y: y2, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    });
  }

  function addSection(sec) {
    const startY = lastY();
    const endY = startY + sec.hill * SEG_LEN * 0.14;
    const total = sec.enter + sec.hold + sec.leave;
    for (let n = 0; n < sec.enter; n++) {
      addSegment(easeIn(0, sec.curve, n / sec.enter), sec.grip, sec.name,
        easeInOut(startY, endY, n / total), easeInOut(startY, endY, (n + 1) / total));
    }
    for (let n = 0; n < sec.hold; n++) {
      addSegment(sec.curve, sec.grip, sec.name,
        easeInOut(startY, endY, (sec.enter + n) / total),
        easeInOut(startY, endY, (sec.enter + n + 1) / total));
    }
    for (let n = 0; n < sec.leave; n++) {
      addSegment(easeInOut(sec.curve, 0, n / sec.leave), sec.grip, sec.name,
        easeInOut(startY, endY, (sec.enter + sec.hold + n) / total),
        easeInOut(startY, endY, (sec.enter + sec.hold + n + 1) / total));
    }
    // Item-box rows: five boxes across the road, respawn handled in race.
    for (const frac of sec.items) {
      const at = segments.length - total + Math.floor(total * frac);
      if (segments[at]) {
        for (const x of [-0.72, -0.36, 0, 0.36, 0.72]) {
          segments[at].items.push({ x, taken: 0, spin: rng() * Math.PI * 2 });
        }
      }
    }
    y = endY;
  }

  for (const sec of SECTIONS) addSection(sec);

  // Close the loop vertically: ease the last stretch back to y=0 so the
  // start/finish arch sits on flat ground every lap.
  const tail = 60;
  for (let i = 0; i < tail; i++) {
    const seg = segments[segments.length - tail + i];
    const t = i / tail;
    seg.y1 = seg.y1 * (1 - t * t);
    seg.y2 = seg.y2 * (1 - ((i + 1) / tail) ** 2);
    seg.p1.world.y = seg.y1;
    seg.p2.world.y = seg.y2;
  }

  // Roadside furniture: lanterns hug both edges, buildings sit back.
  for (let n = 0; n < segments.length; n++) {
    const seg = segments[n];
    if (n % 6 === 0) {
      seg.sprites.push({ kind: 'lantern', x: -1.38, scale: 0.92 });
      seg.sprites.push({ kind: 'lantern', x: 1.38, scale: 0.92 });
    }
    if (n % 9 === 4) {
      const kind = ROADSIDE[Math.floor(rng() * ROADSIDE.length)];
      const side = rng() < 0.5 ? -1 : 1;
      seg.sprites.push({ kind, x: side * (2.1 + rng() * 0.9), scale: 0.9 + rng() * 0.7, flip: side < 0, seed: rng() });
    }
    if (n % 17 === 7) {
      seg.sprites.push({ kind: 'building', x: -4.3 - rng(), scale: 1.05 + rng() * 0.7, seed: rng() });
      seg.sprites.push({ kind: 'building', x: 4.3 + rng(), scale: 1.05 + rng() * 0.7, flip: true, seed: rng() });
    }
  }

  // Start/finish: segment 0 carries the checkered line and the arch.
  segments[0].start = true;
  segments[1].start = true;

  return {
    segments,
    length: segments.length * SEG_LEN,
    segCount: segments.length,
    seed,
  };
}

export function segmentAt(track, z) {
  const n = track.segments.length;
  const idx = ((Math.floor(z / SEG_LEN) % n) + n) % n;
  return track.segments[idx];
}

// Minimap outline: a readable schematic loop whose bends echo the
// section order (hairpins pinch in, straights bulge out). Progress
// fraction maps straight onto the loop; start/finish at the top.
export function minimapPoints(track) {
  const pts = [];
  const N = 160;
  for (let i = 0; i < N; i++) {
    const t = i / N;
    const a = -Math.PI / 2 + t * Math.PI * 2;
    const r = 0.37
      + 0.075 * Math.sin(a * 3 + 0.9)
      + 0.045 * Math.sin(a * 5 - 1.4)
      - 0.05 * Math.exp(-((t - 0.42) ** 2) / 0.004)   // arch hairpin pinch
      - 0.05 * Math.exp(-((t - 0.78) ** 2) / 0.004);  // lion hairpin pinch
    pts.push({
      x: 0.5 + Math.cos(a) * r * 1.12,
      y: 0.5 + Math.sin(a) * r * 0.94,
      seg: Math.floor(t * track.segCount),
    });
  }
  return pts;
}

// Difficulty read-out per section for the validator / handover notes:
// effective choices (lines through the bend), decision load (curve x
// length), error cost (grip), item risk. Not just bend count.
export function sectionDifficulty() {
  return SECTIONS.map((s) => {
    const len = s.enter + s.hold + s.leave;
    const score = Math.abs(s.curve) * 2.2 + (1 - s.grip) * 6 + s.items.length * 0.8;
    return { name: s.name, strategy: s.strategy, segments: len, curve: s.curve, grip: s.grip, score: Math.round(score * 10) / 10 };
  });
}

export { clamp };
