import * as THREE from "three";
export class GameRenderer {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.32;
  }
  render(scene, camera) {
    this.renderer.render(scene, camera);
  }
  get info() {
    return this.renderer.info;
  }
  resize(width, height) {
    this.renderer.setSize(width, height, false);
  }
}
