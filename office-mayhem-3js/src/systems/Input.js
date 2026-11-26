export class Input {
  constructor(canvas, crosshair) {
    this.crosshair = crosshair;
    this.keys = new Set();
    this.justPressed = new Set();
    this.pointer = { x: 0, y: 0, active: false };
    window.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      if (!e.repeat && !this.keys.has(k) && (k === "f" || k === " "))
        this.justPressed.add(k);
      this.keys.add(k);
      if (
        [
          "w",
          "a",
          "s",
          "d",
          "c",
          "control",
          " ",
          "f",
          "l",
          "arrowup",
          "arrowdown",
          "arrowleft",
          "arrowright",
        ].includes(k)
      )
        e.preventDefault();
    });
    window.addEventListener("keyup", (e) =>
      this.keys.delete(e.key.toLowerCase()),
    );
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.justPressed.clear();
    });
    canvas.addEventListener("pointermove", (e) => {
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
      this.pointer.active = true;
      crosshair.classList.add("aiming");
    });
    canvas.addEventListener("pointerleave", () => {
      this.pointer.active = false;
      crosshair.classList.remove("aiming");
    });
    window.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  get movement() {
    return {
      x:
        Number(this.keys.has("d") || this.keys.has("arrowright")) -
        Number(this.keys.has("a") || this.keys.has("arrowleft")),
      z:
        Number(this.keys.has("s") || this.keys.has("arrowdown")) -
        Number(this.keys.has("w") || this.keys.has("arrowup")),
      running: this.keys.has("shift"),
    };
  }

  consumePress(key) {
    const pressed = this.justPressed.has(key);
    this.justPressed.delete(key);
    return pressed;
  }
}
