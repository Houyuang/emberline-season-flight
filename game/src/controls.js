// Keyboard state with edge-triggered presses for panel keys.
export class Controls {
  constructor() {
    this.down = new Set(); this.pressed = new Set();
    addEventListener("keydown", e => {
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
    });
    addEventListener("keyup", e => this.down.delete(e.code));
  }
  axis() {
    return {
      roll: (this.down.has("ArrowRight") ? 1 : 0) - (this.down.has("ArrowLeft") ? 1 : 0),
      pitch: (this.down.has("ArrowUp") ? 1 : 0) - (this.down.has("ArrowDown") ? 1 : 0),
      throttle: (this.down.has("KeyW") ? 1 : 0) - (this.down.has("KeyS") ? 1 : 0),
    };
  }
  hit(code) { return this.pressed.has(code); }
  endFrame() { this.pressed.clear(); }
}
