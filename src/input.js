// Keyboard + mouse/pointer-lock input manager.
export class Input {
  constructor(domElement) {
    this.el = domElement;
    this.keys = new Set();
    this.mouseDown = false;
    this.yaw = 0;
    this.pitch = 0.18;
    this.sensitivity = 0.0022;
    this.locked = false;

    this._onKeyDown = (e) => {
      this.keys.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
    };
    this._onKeyUp = (e) => this.keys.delete(e.code);
    this._onMouseMove = (e) => {
      if (!this.locked) return;
      this.yaw -= e.movementX * this.sensitivity;
      this.pitch -= e.movementY * this.sensitivity;
      this.pitch = Math.max(-0.35, Math.min(0.9, this.pitch));
    };
    this._onMouseDown = (e) => { if (e.button === 0) this.mouseDown = true; };
    this._onMouseUp = (e) => { if (e.button === 0) this.mouseDown = false; };
    this._onLockChange = () => {
      this.locked = document.pointerLockElement === this.el;
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    document.addEventListener('pointerlockchange', this._onLockChange);
  }

  requestLock() {
    if (this.el.requestPointerLock) this.el.requestPointerLock();
  }

  isDown(code) { return this.keys.has(code); }

  // just-pressed edge detection
  consumePress(code) {
    if (this.keys.has(code) && !this._consumed?.has(code)) {
      (this._consumed ||= new Set()).add(code);
      return true;
    }
    if (!this.keys.has(code)) this._consumed?.delete(code);
    return false;
  }
}
