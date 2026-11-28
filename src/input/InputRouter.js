// Entrada por ações semânticas: teclado, mouse, toque (via HUD) e gamepad.
export const ACTIONS = [
  'atacar', 'defender', 'esquivar', 'pular', 'correr', 'travar', 'meditar', 'interagir',
  'hab1', 'hab2', 'hab3', 'hab4', 'sacar', 'menu',
  'item1', 'item2', 'item3', 'item4', 'item5', 'item6', 'item7', 'item8',
];

const KEYMAP = {
  KeyJ: 'atacar', KeyK: 'defender', ShiftLeft: 'esquivar', Space: 'pular',
  KeyR: 'correr', KeyT: 'travar', KeyM: 'meditar', KeyE: 'interagir', KeyH: 'sacar',
  Digit1: 'hab1', Digit2: 'hab2', Digit3: 'hab3', Digit4: 'hab4',
  KeyZ: 'item1', KeyX: 'item2', KeyC: 'item3', KeyV: 'item4', KeyB: 'item5', KeyN: 'item6', KeyQ: 'item7', KeyF: 'item8',
  Escape: 'menu', KeyI: 'menu',
};

export class InputRouter {
  constructor(canvas) {
    this.held = new Set();
    this.pressed = new Set(); // bordas de subida consumidas pela simulação
    this.buffer = new Map(); // ação -> tempo restante do buffer de entrada
    this.move = { x: 0, y: 0 }; // joystick virtual
    this.keys = new Set();
    this.look = { x: 0, y: 0 };
    this.sensitivity = 1;
    this.pointerLocked = false;

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      const a = KEYMAP[e.code];
      if (a) this.press(a);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      const a = KEYMAP[e.code];
      if (a) this.release(a);
    });
    window.addEventListener('blur', () => { this.keys.clear(); this.held.clear(); });

    // Mouse (PC): botão esquerdo ataca; arrastar com o botão direito gira a câmera.
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) this.press('atacar');
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.release('atacar');
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mousemove', (e) => {
      if (e.buttons & 6) this.addLook(e.movementX, e.movementY);
    });

    // Toque: arrastar em área livre da tela gira a câmera.
    this.lookTouch = null;
    canvas.addEventListener('touchstart', (e) => {
      for (const t of e.changedTouches) {
        if (this.lookTouch === null) this.lookTouch = { id: t.identifier, x: t.clientX, y: t.clientY };
      }
    }, { passive: true });
    canvas.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (this.lookTouch && t.identifier === this.lookTouch.id) {
          this.addLook((t.clientX - this.lookTouch.x) * 1.6, (t.clientY - this.lookTouch.y) * 1.6);
          this.lookTouch.x = t.clientX;
          this.lookTouch.y = t.clientY;
        }
      }
    }, { passive: true });
    const endTouch = (e) => {
      for (const t of e.changedTouches) if (this.lookTouch && t.identifier === this.lookTouch.id) this.lookTouch = null;
    };
    canvas.addEventListener('touchend', endTouch);
    canvas.addEventListener('touchcancel', endTouch);
  }

  addLook(dx, dy) {
    this.look.x += dx * this.sensitivity;
    this.look.y += dy * this.sensitivity;
  }

  press(action) {
    if (!this.held.has(action)) {
      this.pressed.add(action);
      this.buffer.set(action, 0.12);
    }
    this.held.add(action);
  }

  release(action) {
    this.held.delete(action);
  }

  isHeld(action) {
    return this.held.has(action);
  }

  /** Consome uma pressão (ou o buffer de entrada ainda válido). */
  consume(action) {
    if (this.pressed.has(action) || this.buffer.has(action)) {
      this.pressed.delete(action);
      this.buffer.delete(action);
      return true;
    }
    return false;
  }

  /** Vetor de movimento combinado (teclado + joystick + gamepad), magnitude ≤ 1. */
  moveVector() {
    let x = this.move.x;
    let y = this.move.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    const pad = navigator.getGamepads?.()[0];
    if (pad) {
      const dead = (v) => (Math.abs(v) < 0.18 ? 0 : v);
      x += dead(pad.axes[0]);
      y -= dead(pad.axes[1]);
      this.addLook(dead(pad.axes[2]) * 12, dead(pad.axes[3]) * 12);
      this.padButtons(pad);
    }
    const len = Math.hypot(x, y);
    return len > 1 ? { x: x / len, y: y / len } : { x, y };
  }

  padButtons(pad) {
    const map = { 0: 'pular', 1: 'esquivar', 2: 'atacar', 3: 'hab1', 4: 'defender', 5: 'hab2', 6: 'hab3', 7: 'hab4', 8: 'sacar', 9: 'menu', 11: 'travar' };
    this.padPrev ??= {};
    for (const [idx, action] of Object.entries(map)) {
      const down = pad.buttons[idx]?.pressed;
      if (down && !this.padPrev[idx]) this.press(action);
      if (!down && this.padPrev[idx]) this.release(action);
      this.padPrev[idx] = down;
    }
  }

  takeLook() {
    const l = { ...this.look };
    this.look.x = 0;
    this.look.y = 0;
    return l;
  }

  /** Chamado a cada tick: expira o buffer e limpa bordas não consumidas. */
  endTick(dt) {
    for (const [a, t] of this.buffer) {
      if (t - dt <= 0) this.buffer.delete(a);
      else this.buffer.set(a, t - dt);
    }
    this.pressed.clear();
  }
}
