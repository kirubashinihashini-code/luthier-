(function () {
  "use strict";

  const SCROLL_KEYS = new Set([
    "Space",
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "PageUp",
    "PageDown",
    "Home",
    "End"
  ]);

  const DEFAULT_BINDINGS = {
    moveUp: ["KeyW", "ArrowUp"],
    moveDown: ["KeyS", "ArrowDown"],
    moveLeft: ["KeyA", "ArrowLeft"],
    moveRight: ["KeyD", "ArrowRight"],
    dash: ["ShiftLeft", "ShiftRight", "KeyC"],
    interact: ["KeyE", "Enter"],
    pluck: ["Space", "KeyZ", "KeyJ"],
    harmonic: ["KeyF", "KeyK", "KeyX"],
    overdrive: ["KeyE", "ShiftLeft", "ShiftRight"],
    pause: ["KeyP", "Escape"],
    mute: ["KeyM"]
  };

  /**
   * Centralized keyboard and mouse/pointer input manager.
   * Tracks presses, holds, releases, canvas mouse coordinates/clicks,
   * prevents unwanted browser scrolling, and exposes semantic actions
   * for movement, dashing, interaction, and rhythm controls.
   */
  class InputManager {
    constructor(canvas, options) {
      const opts = options || {};
      this.canvas = canvas;
      this.bindings = opts.bindings || DEFAULT_BINDINGS;

      this.onKeyDownCb = typeof opts.onKeyDown === "function" ? opts.onKeyDown : null;
      this.onKeyUpCb = typeof opts.onKeyUp === "function" ? opts.onKeyUp : null;
      this.onPointerDownCb = typeof opts.onPointerDown === "function" ? opts.onPointerDown : null;
      this.onPointerUpCb = typeof opts.onPointerUp === "function" ? opts.onPointerUp : null;
      this.onPointerMoveCb = typeof opts.onPointerMove === "function" ? opts.onPointerMove : null;

      // Keyboard state
      this.keysDown = new Set();
      this.keysPressed = new Set();
      this.keysReleased = new Set();

      // Canvas mouse/pointer state
      this.mouse = {
        x: 0,
        y: 0,
        inside: false,
        buttonsDown: new Set(),
        buttonsPressed: new Set(),
        buttonsReleased: new Set()
      };

      this._attached = false;
      this._handleKeyDown = this._handleKeyDown.bind(this);
      this._handleKeyUp = this._handleKeyUp.bind(this);
      this._handleBlur = this._handleBlur.bind(this);
      this._handlePointerMove = this._handlePointerMove.bind(this);
      this._handlePointerDown = this._handlePointerDown.bind(this);
      this._handlePointerUp = this._handlePointerUp.bind(this);
      this._handlePointerEnter = this._handlePointerEnter.bind(this);
      this._handlePointerLeave = this._handlePointerLeave.bind(this);
      this._handleContextMenu = this._handleContextMenu.bind(this);
    }

    attach() {
      if (this._attached) return;
      this._attached = true;

      window.addEventListener("keydown", this._handleKeyDown, { passive: false });
      window.addEventListener("keyup", this._handleKeyUp);
      window.addEventListener("blur", this._handleBlur);
      window.addEventListener("pointerup", this._handlePointerUp);

      if (this.canvas) {
        this.canvas.addEventListener("pointermove", this._handlePointerMove);
        this.canvas.addEventListener("pointerdown", this._handlePointerDown);
        this.canvas.addEventListener("pointerenter", this._handlePointerEnter);
        this.canvas.addEventListener("pointerleave", this._handlePointerLeave);
        this.canvas.addEventListener("contextmenu", this._handleContextMenu);
      }
    }

    detach() {
      if (!this._attached) return;
      this._attached = false;

      window.removeEventListener("keydown", this._handleKeyDown);
      window.removeEventListener("keyup", this._handleKeyUp);
      window.removeEventListener("blur", this._handleBlur);
      window.removeEventListener("pointerup", this._handlePointerUp);

      if (this.canvas) {
        this.canvas.removeEventListener("pointermove", this._handlePointerMove);
        this.canvas.removeEventListener("pointerdown", this._handlePointerDown);
        this.canvas.removeEventListener("pointerenter", this._handlePointerEnter);
        this.canvas.removeEventListener("pointerleave", this._handlePointerLeave);
        this.canvas.removeEventListener("contextmenu", this._handleContextMenu);
      }
    }

    /** Clear single-frame press/release buffers at the end of an update tick. */
    endFrame() {
      this.keysPressed.clear();
      this.keysReleased.clear();
      this.mouse.buttonsPressed.clear();
      this.mouse.buttonsReleased.clear();
    }

    isKeyHeld(code) {
      return this.keysDown.has(code);
    }

    isKeyPressed(code) {
      return this.keysPressed.has(code);
    }

    isKeyReleased(code) {
      return this.keysReleased.has(code);
    }

    isActionHeld(action) {
      const codes = this.bindings[action];
      if (!codes) return false;
      for (let i = 0; i < codes.length; i++) {
        if (this.keysDown.has(codes[i])) return true;
      }
      return false;
    }

    isActionPressed(action) {
      const codes = this.bindings[action];
      if (!codes) return false;
      for (let i = 0; i < codes.length; i++) {
        if (this.keysPressed.has(codes[i])) return true;
      }
      return false;
    }

    isActionReleased(action) {
      const codes = this.bindings[action];
      if (!codes) return false;
      for (let i = 0; i < codes.length; i++) {
        if (this.keysReleased.has(codes[i])) return true;
      }
      return false;
    }

    /**
     * Normalized 2D movement vector from WASD / Arrow keys.
     * Ready for character or cursor movement mechanics.
     */
    getMovementVector() {
      let x = 0;
      let y = 0;
      if (this.isActionHeld("moveLeft")) x -= 1;
      if (this.isActionHeld("moveRight")) x += 1;
      if (this.isActionHeld("moveUp")) y -= 1;
      if (this.isActionHeld("moveDown")) y += 1;

      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.SQRT2;
        x *= inv;
        y *= inv;
      }
      return { x, y };
    }

    isMouseButtonHeld(button) {
      return this.mouse.buttonsDown.has(button === undefined ? 0 : button);
    }

    isMouseButtonPressed(button) {
      return this.mouse.buttonsPressed.has(button === undefined ? 0 : button);
    }

    isMouseButtonReleased(button) {
      return this.mouse.buttonsReleased.has(button === undefined ? 0 : button);
    }

    _updatePointerCoords(ev) {
      if (!this.canvas) return;
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = ev.clientX - rect.left;
      this.mouse.y = ev.clientY - rect.top;
    }

    _handleKeyDown(ev) {
      const tag = ev.target && ev.target.tagName;
      const isEditable = tag === "INPUT" || tag === "TEXTAREA" || (ev.target && ev.target.isContentEditable);

      if (!isEditable && SCROLL_KEYS.has(ev.code)) {
        ev.preventDefault();
      }
      if (ev.repeat) return;

      if (!this.keysDown.has(ev.code)) {
        this.keysDown.add(ev.code);
        this.keysPressed.add(ev.code);
      }

      if (this.onKeyDownCb) {
        this.onKeyDownCb(ev.code, ev);
      }
    }

    _handleKeyUp(ev) {
      if (this.keysDown.has(ev.code)) {
        this.keysDown.delete(ev.code);
        this.keysReleased.add(ev.code);
      }

      if (this.onKeyUpCb) {
        this.onKeyUpCb(ev.code, ev);
      }
    }

    _handleBlur() {
      this.keysDown.clear();
      this.keysPressed.clear();
      this.keysReleased.clear();
      this.mouse.buttonsDown.clear();
      this.mouse.buttonsPressed.clear();
      this.mouse.buttonsReleased.clear();
    }

    _handlePointerMove(ev) {
      this._updatePointerCoords(ev);
      if (this.onPointerMoveCb) {
        this.onPointerMoveCb({ x: this.mouse.x, y: this.mouse.y, inside: this.mouse.inside }, ev);
      }
    }

    _handlePointerDown(ev) {
      this._updatePointerCoords(ev);
      this.mouse.inside = true;
      if (!this.mouse.buttonsDown.has(ev.button)) {
        this.mouse.buttonsDown.add(ev.button);
        this.mouse.buttonsPressed.add(ev.button);
      }
      if (this.onPointerDownCb) {
        this.onPointerDownCb({ x: this.mouse.x, y: this.mouse.y, button: ev.button }, ev);
      }
    }

    _handlePointerUp(ev) {
      this._updatePointerCoords(ev);
      if (this.mouse.buttonsDown.has(ev.button)) {
        this.mouse.buttonsDown.delete(ev.button);
        this.mouse.buttonsReleased.add(ev.button);
      }
      if (this.onPointerUpCb) {
        this.onPointerUpCb({ x: this.mouse.x, y: this.mouse.y, button: ev.button }, ev);
      }
    }

    _handlePointerEnter(ev) {
      this._updatePointerCoords(ev);
      this.mouse.inside = true;
    }

    _handlePointerLeave() {
      this.mouse.inside = false;
    }

    _handleContextMenu(ev) {
      ev.preventDefault();
    }
  }

  window.LuthierInputManager = InputManager;
})();
