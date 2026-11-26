export class PerformanceHud {
  constructor(parent) {
    this.element = document.createElement("pre");
    this.element.className = "performance-hud";
    this.element.hidden = true;
    parent.append(this.element);
  }

  toggle() {
    this.element.hidden = !this.element.hidden;
    this.element.textContent = "F3 · RENDIMIENTO";
    this.reset();
  }

  reset() {
    this.frames = 0;
    this.elapsed = 0;
    this.peak = 0;
    this.updateMs = 0;
    this.renderMs = 0;
  }

  sample(frameMs, updateMs, renderMs, { calls, triangles }) {
    if (frameMs <= 0 || frameMs > 1000) return;
    this.frames++;
    this.elapsed += frameMs;
    this.peak = Math.max(this.peak, frameMs);
    this.updateMs += updateMs;
    this.renderMs += renderMs;
    if (this.elapsed < 500) return;

    const average = (ms) => (ms / this.frames).toFixed(1);
    this.element.textContent = [
      "F3 · RENDIMIENTO",
      `${Math.round((1000 * this.frames) / this.elapsed)} FPS · ${average(this.elapsed)} ms/fotograma`,
      `Pico · ${this.peak.toFixed(1)} ms`,
      `Juego · ${average(this.updateMs)} ms`,
      `Render (CPU) · ${average(this.renderMs)} ms`,
      `${calls} llamadas de dibujo · ${triangles} triángulos`,
    ].join("\n");
    this.reset();
  }
}
