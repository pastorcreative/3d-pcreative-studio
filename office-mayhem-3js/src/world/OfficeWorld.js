// Crea la geometría de la oficina y los rectángulos usados para colisionar.
export class OfficeWorld {
  /** Construye las habitaciones, el mobiliario y sus datos de colisión. */
  constructor(THREE, world, kit) {
    this.THREE = THREE;
    this.world = world;
    const {
      box,
      cylinder,
      pointLight,
      mat,
      materials,
      obstacles,
      wallOccluders,
    } = kit;
    // Guarda la huella de cada obstáculo para las colisiones del jugador y los zombis.
    const obstacle = (x, z, w, d) => obstacles.push({ x, z, w, d });
    const {
      floorMat,
      wallMat,
      darkWall,
      trimMat,
      deskMat,
      deskEdge,
      metal,
      chairMat,
      fabric,
      paper,
      screen,
      glassMat,
    } = materials;
    const solidWall = (x, y, z, w, h, d, material) => {
      const mesh = box(world, x, y, z, w, h, d, material);
      obstacle(x, z, w, d);
      wallOccluders.push({
        mesh,
        x,
        z,
        width: w,
        height: h,
        depth: d,
        baseY: y - h / 2,
        scale: 1,
      });
    };
    // Plano abierto de una sola planta; las puertas son huecos en los muros interiores.
    box(world, 0, -0.3, 0, 34, 0.6, 25, floorMat, false, true);
    // Muros exteriores.
    // Se deja una abertura en el extremo noroeste para marcar la salida del nivel.
    solidWall(-16.2, 2, -12.35, 1.6, 4, 0.7, wallMat);
    solidWall(2.2, 2, -12.35, 29.6, 4, 0.7, wallMat);
    solidWall(-15.4, 1.5, -12.35, 0.16, 3, 0.7, trimMat);
    solidWall(-12.6, 1.5, -12.35, 0.16, 3, 0.7, trimMat);
    box(world, -14, 3.08, -12.05, 2.8, 0.18, 0.24, trimMat, false);
    // La hoja queda abierta junto a la jamba para dejar libre el paso central.
    box(world, -15.28, 1.42, -10.95, 0.14, 2.84, 2.2, darkWall);
    box(world, -15.18, 1.42, -10.95, 0.025, 2.2, 1.1, deskEdge, false);
    const exitGlow = mat("#b9d66a", 0.35, {
      emissive: "#829d50",
      emissiveIntensity: 1.25,
    });
    box(world, -14, 3.34, -12.02, 1.7, 0.12, 0.14, exitGlow, false);
    const exitRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.035, 8, 28),
      exitGlow,
    );
    exitRing.rotation.x = -Math.PI / 2;
    exitRing.position.set(-14, 0.035, -11.25);
    world.add(exitRing);
    const exitLight = new THREE.PointLight("#b9d66a", 2.2, 4);
    exitLight.position.set(-14, 2.1, -11.75);
    world.add(exitLight);
    this.exitPosition = new THREE.Vector3(-14, 0, -11.25);
    solidWall(-16.65, 2, 0, 0.7, 4, 25, wallMat);
    solidWall(16.65, 2, 0, 0.7, 4, 25, wallMat);
    // Fachada sur dividida por ventanas, pilares y la entrada principal.
    solidWall(-12.9, 2, 12.35, 6.2, 4, 0.7, wallMat);
    solidWall(-4.35, 2, 12.35, 4.7, 4, 0.7, wallMat);
    solidWall(6.25, 2, 12.35, 8.9, 4, 0.7, wallMat);
    solidWall(15.7, 2, 12.35, 1.1, 4, 0.7, wallMat);
    // Cristales altos y travesaños metálicos de la fachada sur.
    for (const x of [-8.6, -5.9, -1.3, 1.3, 10.4, 13.1]) {
      box(world, x, 2, 12.32, 0.1, 3.55, 0.13, metal, false);
      box(world, x, 2, 12.27, 2.45, 0.09, 0.14, metal, false);
    }
    for (const x of [-7.25, 0, 11.75]) {
      box(world, x, 2, 12.55, 2.45, 3.5, 0.045, glassMat, false, false);
      obstacle(x, 12.55, 2.45, 0.045);
    }
    box(world, -7.25, 2, 12.22, 2.7, 0.12, 0.16, trimMat, false);
    box(world, 0, 2, 12.22, 2.7, 0.12, 0.16, trimMat, false);
    box(world, 11.75, 2, 12.22, 2.7, 0.12, 0.16, trimMat, false);
    // Muros transversales con huecos amplios para permitir el paso entre salas.
    solidWall(-5.35, 1.55, -7.95, 21.3, 3.1, 0.42, wallMat);
    solidWall(-5.35, 1.55, -1.65, 21.3, 3.1, 0.42, wallMat);
    // Este muro prolongado evita que se rodee el encuentro por el ala este.
    solidWall(10.45, 1.55, -7.05, 0.42, 3.1, 10.9, wallMat);
    solidWall(-5.5, 1.55, 4.1, 21, 3.1, 0.42, darkWall);
    // Remates de los muros y marcos de las puertas.
    for (const [x, z, w, d] of [
      [-15.9, -7.95, 0.6, 0.65],
      [5.2, -7.95, 0.6, 0.65],
      [-15.9, -1.65, 0.6, 0.65],
      [5.2, -1.65, 0.6, 0.65],
      [-15.8, 4.1, 0.65, 0.65],
      [5, 4.1, 0.65, 0.65],
    ])
      solidWall(x, 1.65, z, w, 3.3, d, trimMat);
    // Zonas de las habitaciones, diferenciadas con detalles discretos en el suelo.
    for (const [x, z, w, d] of [
      [-10, -5, 10.5, 5.1],
      [0, -5, 10.2, 5.1],
      [12.8, -5, 10.7, 5.1],
      [-10, 2, 10.4, 8.2],
      [0, 2, 10.2, 8.2],
      [11.5, 2, 9.8, 8.2],
      [0, 8.2, 31, 6],
    ]) {
      const decal = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        mat("#5a5547", 1, { side: THREE.DoubleSide }),
      );
      decal.rotation.x = -Math.PI / 2;
      decal.position.set(x, 0.012, z);
      world.add(decal);
    }
    // Luminarias del techo y puntos de luz cálida sobre algunas mesas.
    for (const [x, z] of [
      [-9, -6],
      [-1, -6],
      [8, -6],
      [-10, 2],
      [2, 2],
      [12, 2],
      [0, 9],
    ]) {
      box(
        world,
        x,
        3.65,
        z,
        2.6,
        0.055,
        0.22,
        mat("#c4d39b", 0.35, { emissive: "#829d50", emissiveIntensity: 1.4 }),
        false,
      );
      if (x === -9 || x === 8 || x === 2 || x === 0)
        pointLight(x, 3.35, z, "#d8e8b0", 16, 8);
    }
    // Mobiliario: mesas, monitores, sillas, papeles y algunos detalles de abandono.
    function makeDesk(x, z, rot = 0, clutter = true) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rot;
      world.add(g);
      box(g, 0, 1.13, 0, 2.45, 0.16, 1.15, deskMat);
      box(g, 0, 1.22, 0, 2.51, 0.045, 1.2, deskEdge, false);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          box(g, sx * 1.02, 0.53, sz * 0.42, 0.09, 1.02, 0.09, metal);
      box(g, 0, 0.66, -0.43, 2.1, 0.09, 0.12, metal);
      box(g, -0.42, 0.76, 0.34, 0.74, 0.48, 0.48, mat("#4a4b40"));
      box(g, -0.42, 0.78, 0.6, 0.67, 0.04, 0.025, metal, false);
      box(g, 0.19, 1.19, -0.29, 0.71, 0.49, 0.065, metal);
      box(
        g,
        0.19,
        1.2,
        -0.25,
        0.64,
        0.4,
        0.025,
        mat("#26302d", 0.35, { emissive: "#16201d", emissiveIntensity: 0.6 }),
        false,
      );
      box(g, 0.19, 1.2, -0.232, 0.57, 0.34, 0.008, screen, false);
      box(g, 0.19, 0.925, -0.26, 0.09, 0.035, 0.12, metal);
      box(g, 0.19, 0.9, -0.26, 0.34, 0.035, 0.22, metal);
      box(g, 0.2, 1.24, 0.2, 0.44, 0.025, 0.29, paper, false);
      box(g, 0.22, 1.26, 0.22, 0.28, 0.005, 0.015, mat("#89906b"), false);
      if (clutter) {
        cylinder(g, -0.77, 1.23, 0.34, 0.1, 0.075, 0.08, metal);
        cylinder(g, -0.77, 1.3, 0.34, 0.072, 0.06, 0.07, mat("#43382b"));
        box(g, -0.91, 1.23, 0.6, 0.42, 0.035, 0.25, paper, false);
      }
      // Silla de oficina: patas con ruedas, columna, asiento y respaldo acolchado.
      const chair = new THREE.Group();
      chair.position.set(0, 0, 2.12);
      g.add(chair);
      cylinder(chair, 0, 0.2, 0, 0.075, 0.095, 0.4, metal);
      box(chair, 0, 0.44, 0, 0.82, 0.16, 0.79, chairMat);
      box(chair, 0, 0.94, -0.32, 0.78, 0.94, 0.14, chairMat);
      box(chair, 0, 0.94, -0.235, 0.6, 0.73, 0.025, fabric, false);
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        box(
          chair,
          Math.cos(a) * 0.35,
          0.13,
          Math.sin(a) * 0.35,
          0.48,
          0.07,
          0.075,
          metal,
        );
      }
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        cylinder(
          chair,
          Math.cos(a) * 0.55,
          0.06,
          Math.sin(a) * 0.55,
          0.075,
          0.075,
          0.1,
          mat("#181c19"),
          10,
        );
      }
      return g;
    }
    // Puestos de trabajo en la oficina abierta y en las habitaciones.
    const deskSpecs = [
      [-11, 8.2, 0],
      [-7.4, 8.2, 0],
      [-3.8, 8.2, 0],
      [2.8, 8.2, 0],
      [6.4, 8.2, 0],
      [10, 8.2, 0],
      [13.5, 8.2, 0],
      [-12, 1.75, Math.PI / 2],
      [-8.3, 1.75, Math.PI / 2],
      [-4.7, 1.75, Math.PI / 2],
      [0, 1.65, Math.PI / 2],
      [3.6, 1.65, Math.PI / 2],
      [7.2, 1.65, Math.PI / 2],
      [13.2, -5.3, Math.PI / 2],
      [0, -5.2, Math.PI / 2],
      [-8.7, -5.3, Math.PI / 2],
    ];
    const deskGroups = [];
    for (const [x, z, r] of deskSpecs) {
      makeDesk(x, z, r, Math.random() > 0.28);
      obstacle(x, z, 1.28, 1.24);
    }
    // Separadores y archivadores alrededor de las zonas de trabajo.
    for (const [x, z, w, d] of [
      [-14.4, 7.1, 0.22, 1.8],
      [-5.7, 7.1, 0.22, 1.8],
      [1.5, 7.1, 0.22, 1.8],
      [9.2, 7.1, 0.22, 1.8],
      [-13, 3.2, 1.5, 0.18],
      [-6.6, 3.2, 1.5, 0.18],
      [1.2, 3.1, 1.5, 0.18],
      [8.4, 3.1, 1.5, 0.18],
      [14.8, -4, 1.4, 0.18],
    ]) {
      box(world, x, 1.04, z, w, 1.9, d, glassMat);
      box(world, x, 1.96, z, w, 0.07, d, metal);
      obstacle(x, z, w, d);
    }
    function cabinet(x, z) {
      box(world, x, 0.78, z, 1.05, 1.55, 0.85, mat("#42453e"));
      box(world, x, 0.8, z + 0.44, 0.87, 1.36, 0.035, metal);
      for (const y of [0.42, 0.82, 1.22])
        box(world, x, y, z + 0.47, 0.3, 0.025, 0.025, trimMat, false);
      obstacle(x, z, 1.12, 0.95);
    }
    cabinet(-14.5, -4.5);
    cabinet(4.7, -5.5);
    cabinet(14.4, 1.5);
    cabinet(-14.4, 1.7);
    // Mesa de reuniones y sillas en la sala del ala este.
    box(world, 12.85, 0.95, -5.35, 4.8, 0.15, 2.05, deskMat);
    box(world, 12.85, 1.03, -5.35, 4.9, 0.045, 2.15, deskEdge, false);
    for (const x of [11.2, 14.5])
      for (const z of [-5.95, -4.75])
        box(world, x, 0.46, z, 0.12, 0.88, 0.12, metal);
    for (const [x, z] of [
      [10, -5.35],
      [15.6, -5.35],
      [11.1, -7],
      [14.5, -7],
    ]) {
      box(world, x, 0.48, z, 0.65, 0.13, 0.65, chairMat);
      box(world, x, 0.86, z - 0.25, 0.62, 0.75, 0.12, chairMat);
      obstacle(x, z, 0.76, 0.8);
    }
    obstacle(12.85, -5.35, 2.65, 1.25);
    // Mostrador de recepción, fotocopiadora, escombros y plantas.
    box(world, -12.2, 1.12, -5.2, 4.6, 0.25, 1.05, deskMat);
    for (const x of [-14, -10.4])
      box(world, x, 0.52, -5.2, 0.12, 1.05, 0.12, metal);
    obstacle(-12.2, -5.2, 4.6, 1.1);
    box(world, -13.9, 0.85, -2.8, 1.1, 1.7, 0.9, mat("#343934"));
    box(world, -13.9, 1.75, -2.8, 0.95, 0.1, 0.75, trimMat);
    obstacle(-13.9, -2.8, 1.2, 1);
    function plant(x, z, scale = 1) {
      cylinder(
        world,
        x,
        0.27,
        z,
        0.42 * scale,
        0.33 * scale,
        0.54 * scale,
        mat("#686457"),
      );
      cylinder(
        world,
        x,
        0.56 * scale,
        z,
        0.34 * scale,
        0.4 * scale,
        0.08,
        mat("#353d2b"),
      );
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.04, 0.8 * scale, 6),
          mat("#4f6740"),
        );
        stem.position.set(
          x + Math.cos(a) * 0.19 * scale,
          0.94 * scale,
          z + Math.sin(a) * 0.19 * scale,
        );
        stem.rotation.z = Math.cos(a) * 0.55;
        stem.rotation.x = Math.sin(a) * 0.5;
        world.add(stem);
        const leaf = new THREE.Mesh(
          new THREE.SphereGeometry(0.21 * scale, 9, 6),
          mat(i % 2 ? "#687f43" : "#839451"),
        );
        leaf.scale.set(1, 0.4, 1.65);
        leaf.position.set(
          x + Math.cos(a) * 0.43 * scale,
          1.11 * scale,
          z + Math.sin(a) * 0.43 * scale,
        );
        world.add(leaf);
      }
      obstacle(x, z, 0.7 * scale, 0.7 * scale);
    }
    plant(-15, 10, 1.15);
    plant(15, 10, 1.05);
    plant(8.9, -10, 0.8);
    plant(-2, -9, 0.85);
    // Monitor apagado, papeles acumulados, cables del techo y lámparas cálidas.
    for (const [x, z] of [
      [-2, 10],
      [4, 10],
      [-9, -9],
    ]) {
      box(world, x, 0.16, z, 0.7, 0.24, 0.55, mat("#35382f"));
      box(world, x + 0.35, 0.19, z, 0.42, 0.07, 0.4, paper, false);
    }
    for (const [x, z] of [
      [-11, -6],
      [0, -6],
      [8, -6],
      [-10, 2],
      [2, 2],
      [12, 2],
    ]) {
      cylinder(
        world,
        x,
        2.82,
        z,
        0.065,
        0.065,
        0.48,
        mat("#d2b875", 0.4, { emissive: "#b98746", emissiveIntensity: 1.2 }),
        10,
      );
      const lamp = new THREE.PointLight("#ffd08a", 3.2, 4);
      lamp.position.set(x, 2.55, z);
      world.add(lamp);
    }

    this.deskSpecs = deskSpecs;
    this.obstacles = obstacles;
  }
}
