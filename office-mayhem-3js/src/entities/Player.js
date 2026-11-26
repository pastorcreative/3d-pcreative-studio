import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// Builds the player mesh hierarchy. Movement and aiming live in their own systems.
export class Player {
  constructor(THREE, world, kit) {
    this.THREE = THREE;
    const { box, cylinder, mat, materials } = kit;
    const { bodyMat, pantsMat, skinMat, hairMat, bootMat, weaponMat, metal } =
      materials;
    // player, built from simple readable low-poly forms
    const player = new THREE.Group();
    world.add(player);
    const visual = new THREE.Group();
    player.add(visual);
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.34, 0.74, 8),
      bodyMat,
    );
    torso.position.y = 0.98;
    torso.castShadow = true;
    visual.add(torso);
    const jacket = box(visual, 0, 0.97, 0, 0.58, 0.64, 0.39, bodyMat);
    jacket.rotation.z = -0.035;
    const head = cylinder(visual, 0, 1.55, 0, 0.205, 0.23, 0.38, skinMat, 9);
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat,
    );
    hair.position.set(0, 1.71, -0.025);
    hair.scale.set(1, 0.8, 1);
    visual.add(hair);
    const face = box(visual, 0, 1.52, 0.18, 0.19, 0.15, 0.055, skinMat, false);
    const eyes = mat("#292b27");
    for (const x of [-0.065, 0.065])
      box(visual, x, 1.58, 0.211, 0.025, 0.025, 0.012, eyes, false);
    for (const x of [-0.16, 0.16]) {
      const leg = box(visual, x, 0.4, 0, 0.2, 0.64, 0.23, pantsMat);
      leg.name = x < 0 ? "leftLeg" : "rightLeg";
      box(visual, x, 0.11, 0.045, 0.22, 0.16, 0.35, bootMat);
    }
    for (const x of [-0.37, 0.37]) {
      const arm = box(visual, x, 1.06, 0.05, 0.18, 0.52, 0.19, bodyMat);
      arm.rotation.z = x < 0 ? -0.16 : 0.16;
      arm.name = x < 0 ? "leftArm" : "rightArm";
    }
    // weapon sits forward in right hand
    const weapon = new THREE.Group();
    weapon.position.set(0.35, 1.12, 0.48);
    visual.add(weapon);
    const placeholder = new THREE.Group();
    weapon.add(placeholder);
    box(placeholder, 0, 0, 0.05, 0.13, 0.13, 0.47, weaponMat);
    box(placeholder, 0, -0.13, -0.01, 0.1, 0.23, 0.12, weaponMat);
    box(placeholder, 0, 0.07, 0.21, 0.055, 0.045, 0.2, metal, false);
    box(
      placeholder,
      0,
      0.085,
      0.01,
      0.045,
      0.025,
      0.23,
      mat("#91a46a", 0.4, { emissive: "#4e612a", emissiveIntensity: 0.6 }),
      false,
    );

    // The model is centered and scaled to fit the hand pivot. Its muzzle faces +Z.
    new GLTFLoader().load(
      "/long_slide_magnum_pistol.glb",
      (gltf) => {
        const model = gltf.scene;
        const bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const scale = 0.78 / Math.max(size.x, size.y, size.z);
        model.scale.setScalar(scale);
        model.position.set(
          -center.x * scale,
          -center.y * scale,
          -center.z * scale,
        );
        weapon.add(model);
        placeholder.visible = false;
      },
      undefined,
      (error) => console.error("No se pudo cargar la pistola GLB.", error),
    );
    player.position.set(-1, 0, 9.8);
    player.rotation.y = Math.PI;

    this.group = player;
    this.visual = visual;
    this.weapon = weapon;
    this.radius = 0.31;
    this.limbs = visual.children.filter(
      (child) => child.name.endsWith("Leg") || child.name.endsWith("Arm"),
    );
  }
}
