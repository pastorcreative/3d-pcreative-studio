import * as THREE from "three";
export class IsoCamera {
  constructor(canvas) {
    this.canvas = canvas;
    this.camera = new THREE.OrthographicCamera(-16, 16, 10, -10, 0.1, 150);
    this.offset = new THREE.Vector3(20, 27, 20);
  }
  follow(target) {
    this.camera.position.copy(target.position).add(this.offset);
    this.camera.lookAt(target.position.x, 0, target.position.z);
  }
  resize(renderer) {
    const w = Math.max(1, this.canvas.clientWidth),
      h = Math.max(1, this.canvas.clientHeight),
      hh = 10,
      hw = (hh * w) / h;
    renderer.resize(w, h);
    this.camera.left = -hw;
    this.camera.right = hw;
    this.camera.top = hh;
    this.camera.bottom = -hh;
    this.camera.updateProjectionMatrix();
  }
}
