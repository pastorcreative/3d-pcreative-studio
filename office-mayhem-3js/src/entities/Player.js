import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// Construye la jerarquía visual del personaje. El movimiento y la puntería
// se controlan desde los sistemas de juego correspondientes.
export class Player {
  constructor(THREE, world, kit) {
    this.THREE = THREE;
    const { box, cylinder, mat, materials } = kit;
    const { bodyMat, pantsMat, skinMat, hairMat, bootMat } = materials;
    // Modelo sencillo de formas poligonales para mantener al personaje legible.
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
    const leftArm = new THREE.Group();
    leftArm.name = "leftArmPivot";
    leftArm.position.set(-0.35, 1.25, 0.02);
    visual.add(leftArm);
    box(leftArm, 0, -0.25, 0, 0.18, 0.5, 0.18, bodyMat);
    box(leftArm, 0, -0.52, 0.025, 0.15, 0.15, 0.15, skinMat);
    const rightArm = new THREE.Group();
    rightArm.name = "rightArmPivot";
    rightArm.position.set(0.35, 1.25, 0.02);
    visual.add(rightArm);
    box(rightArm, 0, -0.25, 0, 0.18, 0.5, 0.18, bodyMat);
    box(rightArm, 0, -0.52, 0.025, 0.15, 0.15, 0.15, skinMat);

    const weapon = new THREE.Group();
    weapon.position.set(0.37, 1.24, 0.57);
    weapon.visible = false;
    visual.add(weapon);
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.1, 0.3);
    weapon.add(muzzle);
    new GLTFLoader().load(
      `${import.meta.env.BASE_URL}long_slide_magnum_pistol.glb`,
      ({ scene: model }) => {
        // Estos puntos corresponden a las coordenadas originales del archivo GLB.
        const grip = new THREE.Vector3(-0.24, -0.08, -0.36);
        const bore = new THREE.Vector3(0.26, 0.21, 0.41);
        model.rotation.y = -Math.atan2(bore.x - grip.x, bore.z - grip.z);
        model.scale.setScalar(0.34);
        model.position
          .copy(grip)
          .applyEuler(model.rotation)
          .multiplyScalar(-model.scale.x);
        model.updateMatrix();
        muzzle.position.copy(bore).applyMatrix4(model.matrix);
        weapon.add(model);
      },
      undefined,
      (error) => console.error("No se pudo cargar la pistola GLB.", error),
    );

    const extinguisher = new THREE.Group();
    extinguisher.position.set(0, -0.59, 0.025);
    extinguisher.visible = false;
    rightArm.add(extinguisher);
    const red = mat("#b9362b", 0.48, { metalness: 0.24 });
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.13, 0.62, 12),
      red,
    );
    tank.position.y = -0.18;
    tank.castShadow = true;
    extinguisher.add(tank);
    const handle = box(
      extinguisher,
      0,
      0.14,
      0,
      0.2,
      0.08,
      0.12,
      materials.metal,
    );
    box(extinguisher, 0, 0.16, -0.08, 0.08, 0.12, 0.08, materials.metal);
    box(
      extinguisher,
      0,
      -0.18,
      0.14,
      0.035,
      0.09,
      0.035,
      materials.paper,
      false,
    );

    // En coordenadas de planta, x negativo es oeste y z positivo es sur.
    // Así el jugador comienza en la esquina suroeste, al otro lado de Z1.
    player.position.set(-14, 0, 10.7);
    player.rotation.y = Math.PI;

    this.group = player;
    this.visual = visual;
    this.weapon = weapon;
    this.extinguisher = extinguisher;
    this.rightArm = rightArm;
    this.leftArm = leftArm;
    this.equippedWeapon = null;
    this.muzzle = muzzle;
    this.radius = 0.31;
    this.limbs = visual.children.filter((child) => child.name.endsWith("Leg"));
  }

  /** Muestra el arma seleccionada y coloca el brazo en la postura correcta. */
  equip(name) {
    this.equippedWeapon = name;
    this.weapon.visible = name === "pistol";
    this.extinguisher.visible = name === "extinguisher";
    this.rightArm.rotation.set(name === "pistol" ? -Math.PI / 2 : 0, 0, 0);
    this.leftArm.rotation.set(0, 0, 0);
  }
}
