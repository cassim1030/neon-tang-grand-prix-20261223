// Neon Tang Grand Prix — screen flow and game loop.
// Title (bilingual manual) -> Countdown -> Race -> Pause/Resume ->
// Finish -> Podium -> Restart/Title. Fixed-step simulation decoupled
// from rendering; storage wrapped in try/catch with a memory fallback
// so the game runs inside sandboxed iframes.

import { createRace, stepRace, standings, positionOf, autopilotInput, formatTime, MAX_SPEED } from './race.js';
import { Renderer } from './render.js';
import { KartInput } from './input.js';
import { KartAudio } from './audio.js';
import { LAPS } from './track.js';

// --- Storage with memory fallback (sandboxed iframe safe) ---
const memoryStore = new Map();
const store = {
  get(key) {
    try { return window.localStorage.getItem(key); }
    catch { return memoryStore.get(key) ?? null; }
  },
  set(key, value) {
    try { window.localStorage.setItem(key, value); }
    catch { memoryStore.set(key, value); }
  },
};

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261223;
const shot = params.get('shot'); // grid | race | drift | podium (screenshot staging)
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) document.body.classList.add('touch');

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const audio = new KartAudio();
let lang = store.get('ntgp-lang') || (params.get('lang') === 'en' ? 'en' : 'zh');
let muted = store.get('ntgp-muted') === '1';
let bestLap = Number(store.get('ntgp-best-lap')) || null;
audio.setMuted(muted);

let race = createRace(seed);
let screen = 'title'; // title | racing | paused | podium
let goTime = 0;
let simSpeed = 1;     // test hook multiplier; physics steps unchanged
let autopilot = false;
let elapsed = 0;

const el = (id) => document.getElementById(id);
const titleScreen = el('titleScreen');
const howScreen = el('howScreen');
const pauseScreen = el('pauseScreen');
const podiumScreen = el('podiumScreen');
const touchControls = el('touchControls');
const status = el('status');

function applyLang() {
  document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en';
  document.title = lang === 'zh' ? '霓虹唐城大獎賽 NEON TANG GRAND PRIX' : 'Neon Tang Grand Prix';
  document.querySelectorAll('[data-zh]').forEach((node) => {
    node.textContent = lang === 'zh' ? node.dataset.zh : node.dataset.en;
  });
  el('bestLine').textContent = bestLap
    ? (lang === 'zh' ? `最佳圈速 BEST LAP ${formatTime(bestLap)}` : `BEST LAP ${formatTime(bestLap)}`)
    : '';
  el('muteBtn').classList.toggle('muted', muted);
}

function announce(text) {
  status.textContent = text;
}

function showScreen(next) {
  screen = next;
  titleScreen.classList.toggle('hidden', next !== 'title');
  pauseScreen.classList.toggle('hidden', next !== 'paused');
  podiumScreen.classList.toggle('hidden', next !== 'podium');
  touchControls.classList.toggle('racing', next === 'racing');
  el('pauseBtn').style.visibility = next === 'racing' || next === 'paused' ? 'visible' : 'hidden';
}

function startRace() {
  race = createRace(seed);
  goTime = 0;
  showScreen('racing');
  audio.ensure();
  audio.startBgm();
  audio.startEngine();
  announce(lang === 'zh' ? '比賽開始倒數' : 'Race countdown');
}

function toTitle() {
  race = createRace(seed);
  showScreen('title');
  audio.stopBgm();
  audio.setDrift(false);
  audio.updateEngine(0, false, false);
  applyLang();
}

function togglePause(force) {
  if (screen === 'racing' && force !== false) {
    showScreen('paused');
    audio.setDrift(false);
    audio.updateEngine(0, false, false);
  } else if (screen === 'paused' && force !== true) {
    showScreen('racing');
    audio.ensure();
  }
}

function toggleMute() {
  muted = !muted;
  audio.setMuted(muted);
  store.set('ntgp-muted', muted ? '1' : '0');
  applyLang();
}

function finishToPodium() {
  const order = standings(race);
  const pos = positionOf(race, race.player);
  const zh = lang === 'zh';
  el('podiumKicker').textContent = zh ? '完賽 FINISH' : 'FINISH';
  el('podiumTitle').textContent = pos === 1
    ? (zh ? '🏆 冠軍!衝線第一!' : '🏆 Champion! First across!')
    : pos <= 3
      ? (zh ? `${pos === 2 ? '🥈' : '🥉'} 第 ${pos} 名,站上頒獎台!` : `${pos === 2 ? '🥈' : '🥉'} P${pos} — on the podium!`)
      : (zh ? `第 ${pos} 名完賽` : `Finished P${pos}`);
  const laps = race.player.lapTimes;
  const best = laps.length ? Math.min(...laps) : null;
  if (best && (!bestLap || best < bestLap)) {
    bestLap = best;
    store.set('ntgp-best-lap', String(best));
  }
  el('podiumStats').textContent = zh
    ? `總時間 ${formatTime(race.player.finishTime)} · 最佳圈 ${formatTime(best)} · 圈速 ${laps.map(formatTime).join(' / ')}`
    : `Total ${formatTime(race.player.finishTime)} · Best lap ${formatTime(best)} · Laps ${laps.map(formatTime).join(' / ')}`;
  el('standings').innerHTML = order.map((r, i) => {
    const when = r.finished ? formatTime(r.finishTime)
      : (zh ? `落後 ${Math.max(0, Math.round((race.player.total - r.total) / 200))} 段` : `+${Math.max(0, Math.round((race.player.total - r.total) / 200))} seg`);
    const who = r.isPlayer ? (zh ? `${r.look.name}(你)` : `${r.look.nameEn} (You)`)
      : (zh ? r.look.name : r.look.nameEn);
    return `<li class="${r.isPlayer ? 'you' : ''}"><span class="place">${i + 1}</span>`
      + `<span class="dot" style="background:${r.look.kart}"></span>`
      + `<span class="who">${who}</span><span class="when">${when}</span></li>`;
  }).join('');
  showScreen('podium');
  renderer.confetti();
  audio.fanfare();
  audio.setDrift(false);
  audio.updateEngine(0, false, false);
  announce(el('podiumTitle').textContent);
}

function handleEvents(events) {
  for (const ev of events) {
    const mine = ev.racer?.isPlayer;
    if (ev.type === 'count') audio.countBeep(false);
    else if (ev.type === 'go') { audio.countBeep(true); goTime = 1.1; }
    else if (ev.type === 'pickup' && mine) {
      audio.pickup();
      const ps = renderer.playerScreen;
      if (ps) renderer.burst(ps.x, ps.y - ps.w * 0.7, ['#00F5D4', '#FFF5E4', '#FFD166'], 22, 300);
      announce(lang === 'zh' ? '取得道具,按 E 使用' : 'Item picked up, press E');
    } else if (ev.type === 'boost' && mine) audio.boost();
    else if (ev.type === 'drift-boost' && mine) audio.boost();
    else if (ev.type === 'shield' && mine) audio.shield();
    else if (ev.type === 'banana-drop' && mine) audio.banana();
    else if (ev.type === 'spin' && mine) { audio.spin(); announce(lang === 'zh' ? '打滑轉圈!' : 'Spun out!'); }
    else if (ev.type === 'shield-block' && mine) audio.shield();
    else if (ev.type === 'bump' && mine) audio.bump();
    else if (ev.type === 'wall' && mine) audio.wall();
    else if (ev.type === 'lap' && mine) {
      audio.lap(ev.lap === LAPS);
      announce(lang === 'zh' ? `第 ${ev.lap} 圈` : `Lap ${ev.lap}`);
    } else if (ev.type === 'finish' && mine) {
      finishToPodium();
    }
  }
}

// Opening the manual mid-race pauses first, so reading the rules
// never costs a crash.
function openHelp() {
  if (screen === 'racing') togglePause(true);
  howScreen.classList.remove('hidden');
}

const input = new KartInput(canvas, touchControls, {
  onPause: () => { if (screen === 'racing' || screen === 'paused') togglePause(); },
  onMute: toggleMute,
  onHelp: () => {
    if (howScreen.classList.contains('hidden')) openHelp();
    else howScreen.classList.add('hidden');
  },
  onBlur: () => { if (screen === 'racing') togglePause(true); },
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'racing') togglePause(true);
});

el('startBtn').addEventListener('click', () => { audio.click(); startRace(); });
el('howBtn').addEventListener('click', () => { audio.ensure(); audio.click(); openHelp(); });
el('helpBtn').addEventListener('click', () => { audio.ensure(); audio.click(); openHelp(); });
el('howCloseBtn').addEventListener('click', () => { audio.click(); howScreen.classList.add('hidden'); });
el('langBtn').addEventListener('click', () => {
  lang = lang === 'zh' ? 'en' : 'zh';
  store.set('ntgp-lang', lang);
  applyLang();
});
el('muteBtn').addEventListener('click', toggleMute);
el('pauseBtn').addEventListener('click', () => togglePause());
el('resumeBtn').addEventListener('click', () => togglePause(false));
el('restartBtn').addEventListener('click', startRace);
el('quitBtn').addEventListener('click', toTitle);
el('againBtn').addEventListener('click', startRace);
el('podiumTitleBtn').addEventListener('click', toTitle);

// Screenshot staging: deterministic real-render states for the cover
// (grid + arch + item row + lap HUD in one frame) and friends. These
// only position the same simulation a player would reach.
function stageShot(name) {
  startRace();
  const step = (inp, seconds) => {
    const n = Math.round(seconds * 60);
    for (let i = 0; i < n; i++) stepRace(race, inp, 1 / 60);
  };
  const idle = { gas: false, brake: false, left: false, right: false, drift: false, item: false, reset: false };
  if (name === 'grid') {
    race.countTime = 2.4; // frozen on the grid, arch + items ahead
  } else if (name === 'race') {
    step(idle, 3.7);
    for (let i = 0; i < 60 * 5.5; i++) stepRace(race, autopilotInput(race), 1 / 60);
  } else if (name === 'drift') {
    step(idle, 3.7);
    // Drive until on-road at speed past the lantern bends, then stage
    // the drift with sparks charged (same state a player reaches).
    for (let i = 0; i < 60 * 45; i++) {
      stepRace(race, autopilotInput(race), 1 / 60);
      if (i > 60 * 17 && Math.abs(race.player.x) < 0.65
        && race.player.speed > MAX_SPEED * 0.62 && race.player.spinTime <= 0) break;
    }
    race.player.speed = Math.max(race.player.speed, MAX_SPEED * 0.78);
    race.player.spinTime = 0;
    race.player.drift = 1;
    race.player.driftCharge = 1.8;
    race.player.driftTier = 2;
    race.player.item = 'boost';
  } else if (name === 'podium') {
    step(idle, 3.7);
    let guard = 0;
    while (race.state === 'racing' && guard++ < 60 * 240) {
      stepRace(race, autopilotInput(race), 1 / 60);
    }
    finishToPodium();
  }
  race.events.length = 0;
}

// Test hook for headless verification: read state, drive by autopilot
// through the normal input path, fast-forward fixed steps.
window.__kart = () => ({
  screen,
  state: race.state,
  time: race.time,
  lap: Math.min(race.player.lap, LAPS),
  position: positionOf(race, race.player),
  speed: race.player.speed,
  total: race.player.total,
  item: race.player.item,
  finished: race.player.finished,
  finishTime: race.player.finishTime,
  lapTimes: [...race.player.lapTimes],
  racers: race.racers.map((r) => ({ id: r.look.id, total: Math.round(r.total), lap: r.lap, finished: r.finished })),
});
window.__kartDrive = (on) => { autopilot = !!on; };
window.__kartFast = (n) => { simSpeed = Math.max(1, Math.min(24, n | 0)); };
window.__kartStart = () => startRace();

applyLang();
if (shot) stageShot(shot);
else showScreen('title');

// Fixed-step loop: simulation at 60Hz regardless of display rate.
let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  elapsed += dt;
  if (goTime > 0) goTime -= dt;

  if (screen === 'racing' && !shot) {
    accumulator += dt * simSpeed;
    let steps = 0;
    while (accumulator >= STEP && steps < 60 * simSpeed) {
      const inp = autopilot ? autopilotInput(race) : input.poll();
      const events = stepRace(race, inp, STEP);
      handleEvents(events);
      accumulator -= STEP;
      steps++;
      if (screen !== 'racing') break;
    }
    const p = race.player;
    audio.updateEngine(Math.abs(p.speed) / MAX_SPEED, p.boostTime > 0, race.state === 'racing');
    audio.setDrift(!!p.drift && screen === 'racing');
  }

  renderer.draw(race, {
    dt, time: elapsed, lang, goTime, bestLap, touch: isTouch,
    hud: screen === 'racing' || screen === 'paused',
  });
}
requestAnimationFrame(frame);
