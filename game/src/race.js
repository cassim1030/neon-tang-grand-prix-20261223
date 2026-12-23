// Race simulation: player physics, drift charge, items, AI rivals
// with rubber-banding, laps, positions and finish order. DOM-free so
// the validator can simulate whole races in Node with the same code
// the browser runs. Input arrives as a plain object each step.

import { SEG_LEN, LAPS, buildTrack, segmentAt, makeRng, clamp } from './track.js';
import { RACER_LOOKS } from './kart-art.js';

export const MAX_SPEED = SEG_LEN * 58;        // world units / second
export const BOOST_SPEED = MAX_SPEED * 1.42;
const ACCEL = MAX_SPEED / 3.4;
const BRAKE = MAX_SPEED / 1.1;
const DECEL = MAX_SPEED / 5.5;
const OFFROAD_LIMIT = MAX_SPEED * 0.32;
const CENTRIFUGAL = 0.255;
export const ITEMS = ['boost', 'banana', 'shield'];

export function createRace(seed = 20261223) {
  const track = buildTrack(seed);
  const rng = makeRng(seed * 7 + 13);
  const racers = RACER_LOOKS.map((look, i) => ({
    look, isPlayer: i === 0,
    // Starting grid: two columns behind the line, player last (8th)
    // so the whole field, arch and item row read in the cover shot.
    total: -SEG_LEN * 2 - Math.floor(i / 2) * SEG_LEN * 6 - (i % 2) * SEG_LEN * 1.6,
    prevTotal: 0, // set below; swept hazard checks read prevTotal->total
    x: i % 2 === 0 ? -0.42 : 0.42,
    speed: 0, steerVis: 0, drift: 0, driftCharge: 0, driftTier: 0,
    boostTime: 0, shieldTime: 0, spinTime: 0, invulnTime: 0,
    item: null, lap: 1, lapStart: 0, lapTimes: [], finished: false,
    finishTime: 0, skill: i === 0 ? 1 : 0.855 + rng() * 0.115,
    laneBias: (rng() - 0.5) * 0.9, think: rng() * 2,
    resets: 0, offroadTime: 0,
  }));
  // Player starts 8th but centred for a clean third-person frame.
  racers[0].x = 0;
  racers[0].total = -SEG_LEN * 23.5;
  for (const r of racers) r.prevTotal = r.total;
  return {
    track, racers, player: racers[0], rng,
    state: 'countdown', countTime: 3.6, time: 0,
    bananas: [], events: [], seed,
    banner: '', bannerTime: 0,
  };
}

function emit(race, type, data = {}) {
  race.events.push({ type, ...data });
}

export function positionOf(race, racer) {
  const sorted = [...race.racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.total - a.total;
  });
  return sorted.indexOf(racer) + 1;
}

export function standings(race) {
  return [...race.racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.total - a.total;
  });
}

function rollItem(race, racer) {
  // Comeback weighting: leaders mostly get bananas/shields, the back
  // of the field gets boosts — items create comebacks, not runaways.
  const pos = positionOf(race, racer);
  const r = race.rng();
  if (pos <= 2) return r < 0.55 ? 'banana' : r < 0.85 ? 'shield' : 'boost';
  if (pos <= 5) return r < 0.4 ? 'boost' : r < 0.7 ? 'banana' : 'shield';
  return r < 0.62 ? 'boost' : r < 0.82 ? 'shield' : 'banana';
}

function useItem(race, racer) {
  if (!racer.item || racer.spinTime > 0) return;
  const item = racer.item;
  racer.item = null;
  if (item === 'boost') {
    racer.boostTime = Math.max(racer.boostTime, 1.6);
    emit(race, 'boost', { racer });
  } else if (item === 'shield') {
    racer.shieldTime = 8;
    emit(race, 'shield', { racer });
  } else if (item === 'banana') {
    race.bananas.push({ total: racer.total - SEG_LEN * 1.6, x: racer.x, owner: racer, age: 0 });
    emit(race, 'banana-drop', { racer });
  }
}

function hitHazard(race, racer) {
  if (racer.invulnTime > 0 || racer.spinTime > 0) return false;
  if (racer.shieldTime > 0) {
    racer.shieldTime = 0;
    racer.invulnTime = 1.2;
    emit(race, 'shield-block', { racer });
    return true;
  }
  // Hits spin you exactly once: one full spin, speed cut, then brief
  // invulnerability so a second banana cannot chain-stun.
  racer.spinTime = 0.95;
  racer.speed *= 0.32;
  racer.boostTime = 0;
  racer.drift = 0;
  racer.driftCharge = 0;
  racer.invulnTime = 2.2;
  emit(race, 'spin', { racer });
  return true;
}

// Advance one fixed step. input: {gas, brake, left, right, drift, item, reset}
export function stepRace(race, input, dt) {
  race.events.length = 0;
  if (race.state === 'countdown') {
    race.countTime -= dt;
    if (race.countTime <= 0) {
      race.state = 'racing';
      race.time = 0;
      for (const r of race.racers) r.lapStart = 0;
      emit(race, 'go');
    } else {
      const whole = Math.ceil(race.countTime);
      if (whole !== race.lastCount) {
        race.lastCount = whole;
        emit(race, 'count', { n: whole });
      }
    }
    return race.events;
  }
  if (race.state !== 'racing') return race.events;

  race.time += dt;
  if (race.bannerTime > 0) race.bannerTime -= dt;
  const p = race.player;
  const trackLen = race.track.length;

  // --- Player physics ---
  const seg = segmentAt(race.track, p.total);
  const speedPct = Math.abs(p.speed) / MAX_SPEED;
  const grip = seg.grip;
  const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  p.steerVis += (steer - p.steerVis) * Math.min(1, dt * 10);

  // R resets any time while racing (countdown/finish never reach
  // here): reversing or off-track at speed is exactly when a player
  // needs the escape, so there is no speed gate. A short cooldown
  // stops a held key from machine-gunning resets.
  if (input.reset && race.time - (p.lastResetAt ?? -9) > 0.6) {
    p.lastResetAt = race.time;
    p.x = 0; p.speed = MAX_SPEED * 0.18; p.resets++;
    p.drift = 0; p.driftCharge = 0; p.driftTier = 0;
    emit(race, 'reset', { racer: p });
  }

  // Drift: hold drift + steer at speed to charge three spark tiers;
  // releasing fires a boost scaled by the tier reached.
  const wantDrift = input.drift && steer !== 0 && p.speed > MAX_SPEED * 0.38 && p.spinTime <= 0;
  if (wantDrift) {
    if (p.drift === 0) { p.drift = steer; p.driftCharge = 0; }
    if (steer === p.drift) p.driftCharge += dt;
    p.driftTier = p.driftCharge >= 2.1 ? 3 : p.driftCharge >= 1.35 ? 2 : p.driftCharge >= 0.65 ? 1 : 0;
  } else if (p.drift !== 0) {
    if (p.driftTier > 0 && p.spinTime <= 0) {
      p.boostTime = Math.max(p.boostTime, [0, 0.7, 1.25, 1.9][p.driftTier]);
      emit(race, 'drift-boost', { racer: p, tier: p.driftTier });
    }
    p.drift = 0; p.driftCharge = 0; p.driftTier = 0;
  }

  const dx = dt * 2.05 * Math.min(1, speedPct * 1.6 + 0.12) * (p.drift ? 1.35 : 1);
  if (p.spinTime <= 0) {
    p.x += steer * dx * grip;
    if (p.drift) p.x += p.drift * dx * 0.34;
  }
  // Centrifugal push on bends; wet stone pushes harder (low grip).
  p.x -= dx * speedPct * seg.curve * CENTRIFUGAL * (2 - grip);

  const boosting = p.boostTime > 0;
  const topSpeed = boosting ? BOOST_SPEED : MAX_SPEED;
  if (p.spinTime > 0) {
    p.spinTime -= dt;
    p.speed = Math.max(0, p.speed - DECEL * 1.6 * dt);
  } else if (input.gas) {
    p.speed += ACCEL * (boosting ? 1.5 : 1) * dt;
  } else if (input.brake) {
    p.speed -= (p.speed > 0 ? BRAKE : ACCEL * 0.55) * dt; // brake, then reverse
  } else {
    p.speed -= DECEL * dt;
  }
  if (p.drift) p.speed -= MAX_SPEED * 0.055 * dt; // drifting scrubs a little speed
  const offroad = Math.abs(p.x) > 1;
  if (offroad && p.speed > OFFROAD_LIMIT) {
    p.speed -= DECEL * 2.4 * dt;
    p.offroadTime += dt;
  }
  // Walls: bounce back in, lose speed, never get stuck.
  if (Math.abs(p.x) > 2.15) {
    p.x = Math.sign(p.x) * 2.15;
    if (p.speed > MAX_SPEED * 0.25) emit(race, 'wall', { racer: p });
    p.speed *= 0.72;
  }
  p.speed = clamp(p.speed, -MAX_SPEED * 0.22, topSpeed);
  if (!input.gas && !input.brake && Math.abs(p.speed) < 60) p.speed = 0;
  p.prevTotal = p.total;
  p.total += p.speed * dt;
  if (p.boostTime > 0) p.boostTime -= dt;
  if (p.shieldTime > 0) p.shieldTime -= dt;
  if (p.invulnTime > 0) p.invulnTime -= dt;
  if (input.item) useItem(race, p);

  // --- AI rivals ---
  for (const r of race.racers) {
    if (r.isPlayer) continue;
    stepAi(race, r, dt);
  }

  // --- Kart-to-kart contact: push apart, mild speed loss ---
  for (let i = 0; i < race.racers.length; i++) {
    for (let j = i + 1; j < race.racers.length; j++) {
      const a = race.racers[i], b = race.racers[j];
      const dz = Math.abs(a.total - b.total);
      const ddx = Math.abs(a.x - b.x);
      if (dz < SEG_LEN * 0.9 && ddx < 0.42) {
        const push = (0.42 - ddx) * 0.5 * Math.sign(a.x - b.x || 1);
        a.x = clamp(a.x + push, -2.1, 2.1);
        b.x = clamp(b.x - push, -2.1, 2.1);
        const slower = a.total < b.total ? a : b;
        if (slower.speed > MAX_SPEED * 0.3) slower.speed *= 0.985;
        if ((a.isPlayer || b.isPlayer) && race.time - (race.lastBump || -9) > 0.45) {
          race.lastBump = race.time;
          emit(race, 'bump', { racer: p });
        }
      }
    }
  }

  // --- Item boxes and bananas ---
  for (const r of race.racers) {
    const s = segmentAt(race.track, r.total);
    if (!r.item && r.speed > 0) {
      for (const box of s.items) {
        if (box.taken <= 0 && Math.abs(r.x - box.x) < 0.34) {
          box.taken = 6; // respawn seconds
          r.item = rollItem(race, r);
          emit(race, 'pickup', { racer: r, item: r.item });
          break;
        }
      }
    }
  }
  for (const segItem of race.track.segments) {
    for (const box of segItem.items) if (box.taken > 0) box.taken -= dt;
  }
  for (let i = race.bananas.length - 1; i >= 0; i--) {
    const ban = race.bananas[i];
    ban.age += dt;
    if (ban.age > 45) { race.bananas.splice(i, 1); continue; }
    for (const r of race.racers) {
      if (r === ban.owner && ban.age < 1.5) continue;
      // Compare along the loop, lap-aware, with a swept segment test:
      // at boost speed a kart moves ~274 units per step, wider than
      // the old ±110 point window, so bananas were tunnelled through
      // ~30% of the time. The banana counts as hit when this step's
      // prevTotal->total path crosses it (within the same tolerance).
      const lapBase = Math.floor(r.total / trackLen) * trackLen;
      const banPos = ((ban.total % trackLen) + trackLen) % trackLen;
      const tol = SEG_LEN * 0.55;
      const lo = Math.min(r.prevTotal ?? r.total, r.total) - tol;
      const hi = Math.max(r.prevTotal ?? r.total, r.total) + tol;
      for (const base of [lapBase - trackLen, lapBase, lapBase + trackLen]) {
        const target = base + banPos;
        if (target >= lo && target <= hi
          && Math.abs(r.x - ban.x) < 0.3 && r.speed > MAX_SPEED * 0.12) {
          if (hitHazard(race, r)) race.bananas.splice(i, 1);
          break;
        }
      }
      if (!race.bananas[i] || race.bananas[i] !== ban) break;
    }
  }

  // --- Laps and finish ---
  for (const r of race.racers) {
    if (r.finished) continue;
    const lapNow = Math.floor(r.total / trackLen) + 1;
    if (lapNow > r.lap && r.total > 0) {
      r.lapTimes.push(race.time - r.lapStart);
      r.lapStart = race.time;
      r.lap = lapNow;
      if (r.lap > LAPS) {
        r.finished = true;
        r.finishTime = race.time;
        emit(race, 'finish', { racer: r });
        if (r.isPlayer) {
          race.state = 'finished';
          race.playerPosition = positionOf(race, r);
        }
      } else if (r.isPlayer) {
        race.banner = r.lap === LAPS ? 'FINAL LAP!' : `LAP ${r.lap}`;
        race.bannerTime = 2.2;
        emit(race, 'lap', { racer: r, lap: r.lap });
      }
    }
  }
  return race.events;
}

function stepAi(race, r, dt) {
  const trackLen = race.track.length;
  const ahead = segmentAt(race.track, r.total + SEG_LEN * 14);
  const here = segmentAt(race.track, r.total);
  // Target speed from bend severity ahead, scaled by skill.
  const bend = Math.max(Math.abs(ahead.curve), Math.abs(here.curve));
  let target = MAX_SPEED * r.skill * clamp(1.04 - bend * 0.115, 0.52, 1);
  // Rubber-banding: keep the pack honest but beatable. Rivals far
  // ahead ease off a touch; rivals far behind find a little pace.
  const gap = (r.total - race.player.total) / SEG_LEN; // segments
  if (!race.player.finished) {
    if (gap > 55) target *= 0.94;
    else if (gap < -55) target *= 1.05;
  }
  if (r.boostTime > 0) { target = BOOST_SPEED * 0.96; r.boostTime -= dt; }
  if (r.shieldTime > 0) r.shieldTime -= dt;
  if (r.invulnTime > 0) r.invulnTime -= dt;
  if (r.spinTime > 0) {
    r.spinTime -= dt;
    r.speed = Math.max(0, r.speed - DECEL * 1.6 * dt);
  } else if (r.speed < target) {
    r.speed = Math.min(target, r.speed + ACCEL * 0.92 * dt);
  } else {
    r.speed = Math.max(target, r.speed - BRAKE * 0.8 * dt);
  }
  // Racing line: aim inside the bend, wander by lane bias, avoid walls.
  r.think -= dt;
  if (r.think <= 0) {
    r.think = 1.2 + race.rng() * 2.2;
    r.laneBias = clamp(r.laneBias + (race.rng() - 0.5) * 0.9, -0.72, 0.72);
    if (r.item && race.rng() < 0.42) useItem(race, r);
  }
  const lineX = clamp(-Math.sign(ahead.curve) * Math.min(0.55, Math.abs(ahead.curve) * 0.16) + r.laneBias * 0.55, -0.85, 0.85);
  const steerRate = 1.15 * here.grip;
  r.steerVis = clamp((lineX - r.x) * 1.6, -1, 1);
  r.x += clamp(lineX - r.x, -steerRate * dt, steerRate * dt);
  r.drift = Math.abs(ahead.curve) > 1.7 && r.speed > MAX_SPEED * 0.55 ? Math.sign(ahead.curve) : 0;
  r.prevTotal = r.total;
  r.total += r.speed * dt;
  if (r.total > trackLen * LAPS && !r.finished) {
    // Lap bookkeeping for AI finish is handled in the lap pass; this
    // guard only keeps totals sane if a step jumps the line.
    r.total = Math.min(r.total, trackLen * LAPS + SEG_LEN);
  }
}

// Autopilot used by the validator and headless test: drives through
// the same input object a human uses — no rank or physics shortcuts.
export function autopilotInput(race) {
  const p = race.player;
  const ahead = segmentAt(race.track, p.total + SEG_LEN * 16);
  const far = segmentAt(race.track, p.total + SEG_LEN * 34);
  const targetX = clamp(-Math.sign(ahead.curve) * Math.min(0.5, Math.abs(ahead.curve) * 0.15), -0.6, 0.6);
  const input = { gas: true, brake: false, left: false, right: false, drift: false, item: false, reset: false };
  if (p.x < targetX - 0.08) input.right = true;
  if (p.x > targetX + 0.08) input.left = true;
  const bend = Math.max(Math.abs(ahead.curve), Math.abs(far.curve));
  if (bend > 2.6 && p.speed > MAX_SPEED * 0.72) { input.gas = false; input.brake = true; }
  if (bend > 1.5 && bend <= 2.6 && p.speed > MAX_SPEED * 0.5) {
    input.drift = true;
    if (ahead.curve > 0) { input.right = true; input.left = false; }
    else { input.left = true; input.right = false; }
  }
  if (p.item) input.item = true;
  if (Math.abs(p.x) > 1.6 && p.speed < MAX_SPEED * 0.15) input.reset = true;
  return input;
}

export function formatTime(sec) {
  if (!isFinite(sec) || sec == null) return '--:--.-';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
