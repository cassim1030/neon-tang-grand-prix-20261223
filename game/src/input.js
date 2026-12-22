// Unified input: keyboard (WASD/arrows, Shift/Space drift, E/Enter
// item, P/Esc pause, R reset, M mute), mouse hold-to-steer on the
// canvas, and on-screen touch buttons (>=44px) for phones in both
// orientations. Produces the plain input object race.js consumes.

export class KartInput {
  constructor(canvas, touchRoot, callbacks = {}) {
    this.state = { gas: false, brake: false, left: false, right: false, drift: false, item: false, reset: false };
    this.itemQueued = false;
    this.callbacks = callbacks;
    this.keys = new Set();
    this.touch = new Set();
    this.mouseSteer = 0;
    this.mouseGas = false;

    const keyMap = {
      KeyW: 'gas', ArrowUp: 'gas',
      KeyS: 'brake', ArrowDown: 'brake',
      KeyA: 'left', ArrowLeft: 'left',
      KeyD: 'right', ArrowRight: 'right',
      ShiftLeft: 'drift', ShiftRight: 'drift', Space: 'drift',
      KeyR: 'reset',
    };
    window.addEventListener('keydown', (e) => {
      if (e.repeat) { if (keyMap[e.code] || e.code === 'Space') e.preventDefault(); return; }
      const action = keyMap[e.code];
      if (action) { this.keys.add(action); e.preventDefault(); }
      if (e.code === 'KeyE' || e.code === 'Enter') { this.itemQueued = true; e.preventDefault(); }
      if (e.code === 'KeyP' || e.code === 'Escape') this.callbacks.onPause?.();
      if (e.code === 'KeyM') this.callbacks.onMute?.();
      if (e.code === 'KeyH') this.callbacks.onHelp?.();
    });
    window.addEventListener('keyup', (e) => {
      const action = keyMap[e.code];
      if (action) this.keys.delete(action);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.touch.clear();
      this.mouseSteer = 0;
      this.mouseGas = false;
      this.callbacks.onBlur?.();
    });

    // Mouse: hold left/right third of the canvas to steer, middle to
    // accelerate — keyboard-and-mouse play without touching menus.
    const mouseAt = (e) => {
      const rect = canvas.getBoundingClientRect();
      const fx = (e.clientX - rect.left) / rect.width;
      this.mouseSteer = fx < 0.38 ? -1 : fx > 0.62 ? 1 : 0;
      this.mouseGas = fx >= 0.38 && fx <= 0.62;
    };
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') mouseAt(e);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && e.buttons > 0) mouseAt(e);
    });
    const mouseUp = () => { this.mouseSteer = 0; this.mouseGas = false; };
    canvas.addEventListener('pointerup', mouseUp);
    canvas.addEventListener('pointerleave', mouseUp);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Touch buttons: each carries data-action; multi-touch tracked by
    // pointer id so gas + steer + drift can be held together.
    if (touchRoot) {
      const active = new Map();
      touchRoot.querySelectorAll('[data-action]').forEach((btn) => {
        const action = btn.dataset.action;
        const down = (e) => {
          e.preventDefault();
          btn.setPointerCapture?.(e.pointerId);
          active.set(e.pointerId, action);
          if (action === 'item') this.itemQueued = true;
          else this.touch.add(action);
          btn.classList.add('held');
        };
        const up = (e) => {
          if (active.get(e.pointerId) === action) active.delete(e.pointerId);
          if (![...active.values()].includes(action)) this.touch.delete(action);
          btn.classList.remove('held');
        };
        btn.addEventListener('pointerdown', down);
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointercancel', up);
        btn.addEventListener('lostpointercapture', up);
      });
    }
  }

  // Snapshot for one simulation step; item is edge-triggered.
  poll() {
    const s = this.state;
    s.gas = this.keys.has('gas') || this.touch.has('gas') || this.mouseGas;
    s.brake = this.keys.has('brake') || this.touch.has('brake');
    s.left = this.keys.has('left') || this.touch.has('left') || this.mouseSteer < 0;
    s.right = this.keys.has('right') || this.touch.has('right') || this.mouseSteer > 0;
    s.drift = this.keys.has('drift') || this.touch.has('drift');
    s.reset = this.keys.has('reset') || this.touch.has('reset');
    s.item = this.itemQueued;
    this.itemQueued = false;
    return s;
  }

  queueItem() {
    this.itemQueued = true;
  }
}
