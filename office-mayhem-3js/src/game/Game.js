import * as THREE from "three";
import "../style.css";
import { OfficeWorld } from "../world/OfficeWorld.js";
import { createMaterials } from "../world/materials.js";
import { Player } from "../entities/Player.js";
import { GameRenderer } from "../systems/Renderer.js";
import { IsoCamera } from "../systems/IsoCamera.js";
import { Input } from "../systems/Input.js";
import { Minimap } from "../ui/Minimap.js";
import { PerformanceHud } from "../ui/PerformanceHud.js";
import { CombatSystem } from "../systems/CombatSystem.js";
import { GameState } from "./GameState.js";

/** Coordina el inicio y el orden de actualización de los sistemas de juego. */
export class Game {
  constructor() {
    this.canvas = document.querySelector("#game");
    this.state = new GameState();
    this.renderer = new GameRenderer(this.canvas);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#0d100d");
    // La niebla suaviza el fondo sin ocultar las habitaciones lejanas.
    this.scene.fog = new THREE.FogExp2("#10130f", 0.018);
    this.cameraRig = new IsoCamera(this.canvas);
    this.camera = this.cameraRig.camera;
    this.addLighting();
    this.world = new THREE.Group();
    this.scene.add(this.world);
    this.materials = createMaterials();
    this.obstacles = [];
    this.wallOccluders = [];
    const kit = this.createWorldKit();
    this.office = new OfficeWorld(THREE, this.world, kit);
    this.exitPosition = this.office.exitPosition;
    this.player = new Player(THREE, this.world, kit);
    this.addFlashlight();
    this.addTargets(kit);
    this.healthHud = {
      value: document.querySelector("#health-value-copy"),
      bar: document.querySelector("#health-bar-copy"),
    };
    this.combat = new CombatSystem(THREE, {
      world: this.world,
      player: this.player.group,
      visual: this.player.visual,
      camera: this.camera,
      canvas: this.canvas,
      obstacles: this.obstacles,
      state: this.state,
      showMessage: (text) => this.showMessage(text),
      onPlayerHealth: (health) => {
        this.healthHud.value.textContent = health + "%";
        this.healthHud.bar.style.width = health + "%";
      },
    });
    this.combat.activate("Z1");
    this.waves = { corridor: false, northwest: false };
    this.createPickups(kit);
    this.input = new Input(this.canvas, document.querySelector(".crosshair"));
    this.interactionPrompt = document.querySelector("#interaction-prompt");
    this.minimap = new Minimap(
      document.querySelector("#minimap"),
      this.office.deskSpecs,
      this.combat,
      this.exitPosition,
    );
    this.setupAim();
    this.performanceHud = new PerformanceHud(document.querySelector("#app"));
    this.setupHud();
    this.updateWeaponHud();
    this.lastFrame = null;
    this.shotPulse = 0;
    this.meleeAttack = null;
    this.punchAttack = null;
    this.guardBlend = 0;
    this.crouchBlend = 0;
    this.dodgeDirection = new THREE.Vector3();
    this.cameraRig.resize(this.renderer);
    window.addEventListener("resize", () =>
      this.cameraRig.resize(this.renderer),
    );
  }

  /** Añade la luz ambiental y las luces principales de la oficina. */
  addLighting() {
    this.scene.add(new THREE.HemisphereLight("#d4dfba", "#383329", 0.85));
    const key = new THREE.DirectionalLight("#ffe3ae", 0.72);
    key.position.set(-10, 24, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -25;
    key.shadow.camera.right = 25;
    key.shadow.camera.top = 25;
    key.shadow.camera.bottom = -25;
    key.shadow.bias = -0.00025;
    this.scene.add(key);
    const fill = new THREE.DirectionalLight("#a8bca0", 0.38);
    fill.position.set(8, 12, -15);
    this.scene.add(fill);
  }

  /** Crea la linterna del personaje y su punto de enfoque móvil. */
  addFlashlight() {
    this.flashlight = new THREE.SpotLight("#dce8c8", 42, 22, 0.72, 0.48, 1.2);
    this.flashlight.position.set(0, 1.72, 0.12);
    this.flashlight.castShadow = false;
    this.player.group.add(this.flashlight);
    const target = new THREE.Object3D();
    target.position.set(0, 0.82, 9);
    this.player.group.add(target);
    this.flashlight.target = target;
    this.flashlightTarget = target;
  }

  /** Prepara funciones y datos compartidos al construir el escenario. */
  createWorldKit() {
    const box = (
      parent,
      x,
      y,
      z,
      w,
      h,
      d,
      material,
      cast = true,
      receive = true,
    ) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      o.position.set(x, y, z);
      o.castShadow = cast;
      o.receiveShadow = receive;
      parent.add(o);
      return o;
    };
    const cylinder = (parent, x, y, z, r1, r2, h, material, segments = 12) => {
      const o = new THREE.Mesh(
        new THREE.CylinderGeometry(r1, r2, h, segments),
        material,
      );
      o.position.set(x, y, z);
      o.castShadow = true;
      o.receiveShadow = true;
      parent.add(o);
      return o;
    };
    const pointLight = (x, y, z, color, intensity, distance) => {
      const light = new THREE.PointLight(color, intensity * 0.72, distance, 2);
      light.position.set(x, y, z);
      this.world.add(light);
    };
    const mat = (color, roughness = 0.82, opts = {}) =>
      new THREE.MeshStandardMaterial({ color, roughness, ...opts });
    return {
      box,
      cylinder,
      pointLight,
      mat,
      materials: this.materials,
      obstacles: this.obstacles,
      wallOccluders: this.wallOccluders,
      state: this.state,
    };
  }

  /** Coloca elementos del escenario que pueden recibir impactos. */
  addTargets({ box }) {
    this.targets = [];
    for (const [x, z] of [
      [6.5, 6],
      [-2.8, 8],
      [9, -8.7],
    ]) {
      const group = new THREE.Group();
      group.position.set(x, 0, z);
      this.world.add(group);
      box(
        group,
        0,
        0.3,
        0,
        0.6,
        0.6,
        0.55,
        new THREE.MeshStandardMaterial({ color: "#4d493e" }),
      );
      box(group, 0, 0.64, 0, 0.66, 0.08, 0.6, this.materials.deskEdge);
      this.targets.push({ group, x, z, alive: true });
    }
  }

  /** Crea los objetos que el jugador puede recoger durante la partida. */
  createPickups({ box, cylinder, mat }) {
    this.pickups = [];
    const makePickup = (id, label, x, z) => {
      const group = new THREE.Group();
      group.position.set(x, 0, z);
      this.world.add(group);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.025, 6, 24),
        mat("#b9d66a", 0.35, {
          emissive: "#829d50",
          emissiveIntensity: 0.8,
        }),
      );

      if (id === "extinguisher") {
        // El aro queda en un plano vertical y el tablero representa el soporte mural.
        ring.position.set(0, 1.08, -0.025);
        group.add(ring);
        box(group, 0, 1.02, -0.12, 0.48, 1.02, 0.12, this.materials.metal);
        cylinder(group, 0, 1.02, 0.025, 0.16, 0.13, 0.72, mat("#b9362b", 0.48));
        box(group, 0, 1.43, 0.11, 0.22, 0.08, 0.12, this.materials.metal);
        box(group, 0, 1.49, 0.07, 0.08, 0.08, 0.08, this.materials.metal);
        box(group, 0, 0.79, 0.115, 0.36, 0.07, 0.08, this.materials.metal);
        box(group, 0, 1.25, 0.115, 0.36, 0.07, 0.08, this.materials.metal);
      } else {
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.035;
        group.add(ring);
        box(group, 0, 0.12, 0, 0.58, 0.2, 0.38, this.materials.metal);
        box(group, 0, 0.235, 0, 0.5, 0.035, 0.31, this.materials.deskEdge);
        box(
          group,
          0,
          0.31,
          0,
          0.28,
          0.04,
          0.12,
          mat("#b9d66a", 0.35, { emissive: "#829d50" }),
          false,
        );
      }
      this.pickups.push({ id, label, group, collected: false });
    };
    makePickup("extinguisher", "EXTINTOR", 4.2, 4.48);
    makePickup("pistol", "PISTOLA", 8.15, -7.05);
  }

  /** Busca objetos cercanos y procesa la acción de recoger con F. */
  updateInteractions() {
    let nearest = null;
    let nearestDistance = 1.6;
    for (const pickup of this.pickups) {
      if (
        pickup.collected ||
        (pickup.id === "pistol" && !this.state.ownsExtinguisher)
      )
        continue;
      const distance = Math.hypot(
        this.player.group.position.x - pickup.group.position.x,
        this.player.group.position.z - pickup.group.position.z,
      );
      if (distance < nearestDistance) {
        nearest = pickup;
        nearestDistance = distance;
      }
    }
    this.interactionPrompt.hidden = !nearest;
    if (nearest)
      this.interactionPrompt.textContent = `F · RECOGER ${nearest.label}`;

    if (!this.input.consumePress("f")) return;
    if (!nearest) {
      this.showMessage(
        this.state.ownsExtinguisher
          ? "ACÉRCATE A UN OBJETO PARA RECOGERLO"
          : "PRIMERO RECOGE EL EXTINTOR",
      );
      return;
    }
    nearest.collected = true;
    nearest.group.visible = false;
    if (nearest.id === "extinguisher") {
      this.state.ownsExtinguisher = true;
      this.state.equippedWeapon = "extinguisher";
      this.player.equip("extinguisher");
      this.setObjective(
        "01 / 03",
        "Supera a Z1",
        "El primer zombi ya te ha visto. Golpéalo con el extintor o esquiva su ataque.",
        12,
      );
      this.showMessage("EXTINTOR EQUIPADO · CLIC PARA GOLPEAR");
    } else {
      this.state.ownsPistol = true;
      this.state.ammo = this.state.pistolMagazineCapacity;
      this.state.equippedWeapon = "pistol";
      this.player.equip("pistol");
      this.setObjective(
        this.waves.northwest ? "03 / 03" : "02 / 03",
        this.waves.northwest ? "Llega a la salida" : "Cruza el pasillo",
        "La puerta de salida está en el extremo noroeste. Conserva munición y evita quedar rodeado.",
        this.waves.northwest ? 72 : 38,
      );
      this.showMessage("PISTOLA RECOGIDA · EXTINTOR: TECLA 1");
    }
    this.updateWeaponHud();
  }

  /** Actualiza el paso de misión, su descripción y la barra de progreso. */
  setObjective(step, title, description, progress) {
    document.querySelector(".objective-label span").textContent = step;
    document.querySelector("#objective-title").textContent = title;
    document.querySelector("#objective-copy").textContent = description;
    document.querySelector("#progress-value").textContent = `${progress}%`;
    document.querySelector("#progress-bar").style.width = `${progress}%`;
  }

  /** Activa cada grupo al entrar en su zona y comprueba si se llegó a la salida. */
  updateMissionProgress() {
    const position = this.player.group.position;

    if (
      !this.waves.corridor &&
      position.x > 5.4 &&
      position.x < 10.1 &&
      position.z < 1.5 &&
      position.z > -7.8
    ) {
      this.waves.corridor = true;
      this.combat.activate("Z2", "Z3", "Z4");
      this.setObjective(
        "02 / 03",
        "Cruza el pasillo",
        "Tres zombis bloquean el corredor. La salida está al noroeste.",
        38,
      );
      this.showMessage("CONTACTO · TRES HOSTILES EN EL PASILLO");
    }

    if (!this.waves.northwest && position.x < 4.8 && position.z < -8.25) {
      this.waves.northwest = true;
      this.combat.activate("Z5", "Z6", "Z7");
      this.setObjective(
        "03 / 03",
        "Llega a la salida",
        "La puerta está al fondo, en la esquina noroeste. Quedan tres zombis en la zona.",
        72,
      );
      this.showMessage("SALIDA A LA VISTA · TRES HOSTILES");
    }

    if (
      !this.state.levelComplete &&
      position.distanceTo(this.exitPosition) < 1.35
    ) {
      this.state.levelComplete = true;
      this.setObjective(
        "03 / 03",
        "Nivel completado",
        "Has alcanzado la puerta de salida.",
        100,
      );
      this.showMessage("NIVEL COMPLETADO · EVACUACIÓN CONSEGUIDA");
    }
  }

  /** Actualiza el nombre, icono y munición del arma equipada. */
  updateWeaponHud() {
    const panel = document.querySelector(".weapon");
    const name = document.querySelector("#weapon-name");
    const icon = document.querySelector(".weapon-icon");
    const key = document.querySelector(".weapon-key");
    const ammo = document.querySelector(".ammo");
    const equipped = this.state.equippedWeapon;
    panel.hidden = !equipped;
    document.querySelector("#attack-hint").textContent = equipped
      ? "ATACAR"
      : "PUÑETAZO";
    document.querySelector("#guard-control").hidden = Boolean(equipped);
    if (!equipped) return;
    name.textContent =
      equipped === "pistol" ? "PISTOLA DE SERVICIO" : "EXTINTOR";
    icon.textContent = equipped === "pistol" ? "⌁" : "▮";
    key.textContent = equipped === "pistol" ? "2" : "1";
    ammo.hidden = equipped !== "pistol";
    this.updateAmmoHud();
  }

  /** Refleja en pantalla la munición disponible para todo el nivel. */
  updateAmmoHud() {
    document.querySelector("#ammo-value").textContent = this.state.ammo;
    document.querySelector("#ammo-capacity").textContent = String(
      this.state.pistolMagazineCapacity,
    ).padStart(2, "0");
  }

  /** Inicia el ataque correspondiente al arma que lleva el jugador. */
  useEquippedWeapon() {
    if (this.state.playerDead || this.state.levelComplete) return;
    if (this.state.equippedWeapon === "extinguisher") {
      if (
        this.meleeAttack ||
        performance.now() < (this.state.meleeCooldownUntil ?? 0)
      )
        return;
      this.state.meleeCooldownUntil = performance.now() + 1350;
      this.meleeAttack = { elapsed: 0, hit: false };
      return;
    }
    if (this.state.equippedWeapon === "pistol") this.shoot();
    else this.punch();
  }

  /** Prepara un puñetazo breve cuando el personaje no lleva arma. */
  punch() {
    const now = performance.now();
    if (
      this.state.equippedWeapon ||
      this.state.isGuarding ||
      this.punchAttack ||
      this.meleeAttack ||
      now < this.state.punchCooldownUntil
    )
      return;
    this.state.punchCooldownUntil = now + 620;
    this.punchAttack = { elapsed: 0, hit: false };
  }

  /** Prepara la mira del ratón y la superficie usada para apuntar. */
  setupAim() {
    this.raycaster = new THREE.Raycaster();
    this.aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.34);
    this.aimPoint = new THREE.Vector3();
    this.canvas.addEventListener("click", (event) => {
      this.input.pointer.x = event.clientX;
      this.input.pointer.y = event.clientY;
      this.input.pointer.active = true;
      this.updateAim();
      this.useEquippedWeapon();
    });
  }

  /** Conecta botones y atajos del teclado con las acciones del juego. */
  setupHud() {
    document
      .querySelector(".pause")
      .addEventListener("click", () =>
        this.showMessage("PAUSA · HAZ CLIC PARA CONTINUAR"),
      );
    document.querySelector(".restart").addEventListener("click", () => {
      window.location.reload();
    });
    this.shotSound = new Audio(`${import.meta.env.BASE_URL}pistol-shot.mp3`);
    this.shotSound.preload = "auto";
    const soundButton = document.querySelector(".sound");
    soundButton.addEventListener("click", () => {
      this.shotSound.muted = !this.shotSound.muted;
      const enabled = !this.shotSound.muted;
      soundButton.classList.toggle("active", enabled);
      soundButton.setAttribute("aria-pressed", String(enabled));
      this.showMessage(enabled ? "AUDIO ACTIVADO" : "AUDIO DESACTIVADO");
    });
    window.addEventListener("keydown", (event) => {
      if (event.key.toLowerCase() === "l" && !event.repeat) {
        this.flashlight.visible = !this.flashlight.visible;
        this.showMessage(
          this.flashlight.visible ? "LINTERNA ENCENDIDA" : "LINTERNA APAGADA",
        );
      }
      if (event.key === "1" && this.state.ownsExtinguisher) {
        this.state.equippedWeapon = "extinguisher";
        this.player.equip("extinguisher");
        this.updateWeaponHud();
      }
      if (event.key === "2" && this.state.ownsPistol) {
        this.state.equippedWeapon = "pistol";
        this.player.equip("pistol");
        this.updateWeaponHud();
      }
      if (event.code === "F3") {
        event.preventDefault();
        if (!event.repeat) this.performanceHud.toggle();
      }
      if (event.key === "Escape") document.exitPointerLock?.();
    });
  }

  /** Muestra un aviso breve en el centro de la interfaz. */
  showMessage(text) {
    const message = document.querySelector("#message");
    message.textContent = text;
    message.classList.add("show");
    clearTimeout(this.messageTimer);
    this.messageTimer = setTimeout(
      () => message.classList.remove("show"),
      1050,
    );
  }

  /** Convierte la posición del ratón en dirección para personaje y linterna. */
  updateAim() {
    const pointer = this.input.pointer;
    if (!pointer.active || this.state.playerDead) return;
    const rect = this.canvas.getBoundingClientRect();
    this.input.crosshair.style.left = `${pointer.x - rect.left}px`;
    this.input.crosshair.style.top = `${pointer.y - rect.top}px`;
    this.raycaster.setFromCamera(
      new THREE.Vector2(
        ((pointer.x - rect.left) / rect.width) * 2 - 1,
        (-(pointer.y - rect.top) / rect.height) * 2 + 1,
      ),
      this.camera,
    );
    if (!this.raycaster.ray.intersectPlane(this.aimPlane, this.aimPoint))
      return;
    const p = this.player.group.position,
      dx = this.aimPoint.x - p.x,
      dz = this.aimPoint.z - p.z,
      distance = Math.hypot(dx, dz);
    if (distance > 0.8)
      this.player.group.rotation.y =
        Math.atan2(dx, dz) -
        Math.asin(this.player.weapon.position.x / distance);
    // Convierte el punto de mira al espacio local del jugador para no aplicar
    // su rotación dos veces y orientar la linterna en sentido contrario.
    if (this.flashlightTarget) {
      const player = this.player.group;
      const beamDistance = Math.min(Math.max(distance, 4), 18);
      const worldTarget =
        distance > 0.8
          ? this.aimPoint.clone()
          : player.position
              .clone()
              .addScaledVector(
                new THREE.Vector3(
                  Math.sin(player.rotation.y),
                  0,
                  Math.cos(player.rotation.y),
                ),
                beamDistance,
              );
      worldTarget.y = 0;
      player.updateMatrixWorld(true);
      player.worldToLocal(worldTarget);
      worldTarget.y = -1.2;
      this.flashlightTarget.position.copy(worldTarget);
    }
  }

  /** Indica si un punto está ocupado por una pared, mesa o zombi. */
  isBlocked(x, z) {
    if (
      this.combat.zombies.some(
        (zombie) =>
          !zombie.dead &&
          Math.hypot(x - zombie.group.position.x, z - zombie.group.position.z) <
            0.65,
      )
    )
      return true;
    for (const o of this.obstacles) {
      const cx = Math.max(o.x - o.w / 2, Math.min(x, o.x + o.w / 2)),
        cz = Math.max(o.z - o.d / 2, Math.min(z, o.z + o.d / 2));
      if ((x - cx) ** 2 + (z - cz) ** 2 < this.player.radius ** 2) return true;
    }
    return this.targets.some(
      (target) =>
        target.alive &&
        Math.abs(x - target.x) < 0.48 &&
        Math.abs(z - target.z) < 0.48,
    );
  }

  /**
   * Comprueba si el segmento entre la cámara y el jugador atraviesa una pared.
   * Usa los límites originales aunque la pared esté bajada, para que el cálculo
   * no dependa de su altura visual en el fotograma anterior.
   */
  segmentIntersectsWall(start, end, wall) {
    const direction = end.clone().sub(start);
    const limits = [
      [start.x, direction.x, wall.x - wall.width / 2, wall.x + wall.width / 2],
      [start.y, direction.y, wall.baseY, wall.baseY + wall.height],
      [start.z, direction.z, wall.z - wall.depth / 2, wall.z + wall.depth / 2],
    ];
    let entry = 0;
    let exit = 1;

    for (const [origin, delta, minimum, maximum] of limits) {
      if (Math.abs(delta) < 1e-6) {
        if (origin < minimum || origin > maximum) return false;
        continue;
      }

      let near = (minimum - origin) / delta;
      let far = (maximum - origin) / delta;
      if (near > far) [near, far] = [far, near];
      entry = Math.max(entry, near);
      exit = Math.min(exit, far);
      if (entry > exit) return false;
    }

    return exit >= 0 && entry <= 1;
  }

  /**
   * Baja gradualmente sólo las paredes que tapan al jugador desde la cámara.
   * Mantiene la base de cada muro en el suelo y conserva intactas sus colisiones;
   * el cambio afecta únicamente a la representación visual.
   */
  updateWallVisibility(dt) {
    const cameraPosition = this.camera.position;
    const playerPosition = this.player.group.position.clone();
    playerPosition.y += 1.1;

    for (const wall of this.wallOccluders) {
      const blocksView = this.segmentIntersectsWall(
        cameraPosition,
        playerPosition,
        wall,
      );
      const targetScale = blocksView ? 0.12 : 1;
      const speed = blocksView ? 12 : 6;
      wall.scale += (targetScale - wall.scale) * Math.min(1, speed * dt);
      wall.mesh.scale.y = wall.scale;
      wall.mesh.position.y = wall.baseY + (wall.height * wall.scale) / 2;
    }
  }

  /** Dispara la pistola y comunica el impacto al sistema de combate. */
  shoot() {
    if (
      this.state.playerDead ||
      this.state.levelComplete ||
      !this.state.ownsPistol ||
      this.state.equippedWeapon !== "pistol" ||
      !this.input.pointer.active
    )
      return;
    const now = performance.now();
    if (now - this.state.lastShotAt < 190) return;
    this.state.lastShotAt = now;
    if (!this.state.spendAmmo()) {
      this.showMessage("SIN MUNICIÓN · NO HAY RESERVA EN ESTE NIVEL");
      return;
    }
    this.updateAmmoHud();
    this.shotPulse = 1;
    this.playSound(this.shotSound);
    this.player.group.updateMatrixWorld(true);
    const origin = this.player.muzzle.getWorldPosition(new THREE.Vector3()),
      direction = this.aimPoint.clone().sub(origin).normalize();
    this.raycaster.set(origin, direction);
    this.raycaster.far = 15;
    this.combat.shoot(this.raycaster);
  }

  /** Reproduce un efecto de audio sin interrumpir el flujo del juego. */
  playSound(sound) {
    if (sound.muted) return;
    sound.currentTime = 0;
    sound.play().catch((error) => {
      console.warn("No se pudo reproducir el efecto de sonido.", error);
    });
  }

  /** Actualiza desplazamiento, esquiva, animación y ataque cuerpo a cuerpo. */
  move(dt, time) {
    const axis = this.input.movement,
      direction = new THREE.Vector3(axis.x, 0, axis.z);
    const canAct = !this.state.playerDead && !this.state.levelComplete;
    // La guardia sólo funciona desarmado; agacharse reduce la altura y velocidad.
    this.state.isCrouching = canAct && this.input.keys.has("control");
    this.state.isGuarding =
      canAct &&
      !this.state.equippedWeapon &&
      this.input.keys.has("c") &&
      !this.punchAttack;
    this.crouchBlend +=
      ((this.state.isCrouching ? 1 : 0) - this.crouchBlend) *
      Math.min(1, dt * 10);
    this.guardBlend +=
      ((this.state.isGuarding ? 1 : 0) - this.guardBlend) *
      Math.min(1, dt * 12);
    this.player.visual.scale.y = 1 - this.crouchBlend * 0.28;
    if (this.state.playerDead || this.state.levelComplete)
      direction.set(0, 0, 0);
    const moving = direction.lengthSq() > 0;
    if (moving) direction.normalize();
    this.state.dodgeCooldown = Math.max(0, this.state.dodgeCooldown - dt);
    if (
      !this.state.playerDead &&
      !this.state.levelComplete &&
      this.input.consumePress(" ") &&
      this.state.dodgeCooldown === 0 &&
      !this.state.isCrouching
    ) {
      if (moving) this.dodgeDirection.copy(direction);
      else
        this.dodgeDirection.set(
          Math.sin(this.player.group.rotation.y),
          0,
          Math.cos(this.player.group.rotation.y),
        );
      this.dodgeDirection.normalize();
      this.state.dodgeTimer = 0.22;
      this.state.dodgeCooldown = 1.05;
      this.state.invulnerableTimer = 0.34;
      document.querySelector("#app").classList.add("dodging");
    }
    const dodging = this.state.dodgeTimer > 0;
    const animating = moving || dodging;
    if (dodging) direction.copy(this.dodgeDirection);
    const moveTime = dodging ? Math.min(dt, this.state.dodgeTimer) : dt;
    if (moving || dodging) {
      const steps = Math.max(1, Math.ceil(moveTime * 60));
      const speed = dodging
        ? 10
        : this.state.isCrouching
          ? 2.1
          : axis.running
            ? 6.2
            : 4.15;
      const distance = (speed * moveTime) / steps;
      const p = this.player.group.position;
      for (let step = 0; step < steps; step++) {
        const nx = p.x + direction.x * distance;
        const nz = p.z + direction.z * distance;
        if (direction.x && !this.isBlocked(nx, p.z)) p.x = nx;
        if (direction.z && !this.isBlocked(p.x, nz)) p.z = nz;
      }
    }
    this.state.dodgeTimer = Math.max(0, this.state.dodgeTimer - dt);
    this.state.invulnerableTimer = Math.max(
      0,
      this.state.invulnerableTimer - dt,
    );
    if (this.state.dodgeTimer === 0)
      document.querySelector("#app").classList.remove("dodging");
    if (!this.state.playerDead)
      this.player.visual.position.y = animating
        ? Math.abs(Math.sin(time * 0.0135)) * 0.045
        : Math.sin(time * 0.0005) * 0.012;
    for (const limb of this.player.limbs)
      limb.rotation.x = animating
        ? Math.sin(time * 0.009) *
          (limb.name === "leftLeg" || limb.name === "rightLeg" ? 0.42 : 0.22)
        : 0;
    if (!this.meleeAttack && !this.punchAttack) {
      const guard = this.guardBlend;
      this.player.leftArm.rotation.set(-0.85 * guard, 0, -0.45 * guard);
      if (this.state.equippedWeapon !== "pistol")
        this.player.rightArm.rotation.set(-0.85 * guard, 0, 0.45 * guard);
    }
    this.shotPulse = Math.max(0, this.shotPulse - dt * 5);
    this.player.weapon.rotation.x = -this.shotPulse * 0.35;
    if (this.meleeAttack) {
      const previousElapsed = this.meleeAttack.elapsed;
      this.meleeAttack.elapsed += dt;
      const elapsed = this.meleeAttack.elapsed;
      const arm = this.player.rightArm;
      if (elapsed < 0.32) {
        arm.rotation.set(0, 0, Math.PI * (elapsed / 0.32));
      } else if (elapsed < 0.68) {
        const progress = (elapsed - 0.32) / 0.36;
        const eased = progress * progress;
        arm.rotation.set(-1.05 * eased, 0, Math.PI * (1 - eased));
      } else {
        const progress = Math.min(1, (elapsed - 0.68) / 0.4);
        arm.rotation.set(-1.05 * (1 - progress), 0, 0);
      }
      if (previousElapsed < 0.68 && elapsed >= 0.68 && !this.meleeAttack.hit) {
        const yaw = this.player.group.rotation.y;
        const forward = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
        this.combat.melee(this.player.group.position, forward);
        this.meleeAttack.hit = true;
      }
      if (elapsed >= 1.08) {
        arm.rotation.set(0, 0, 0);
        this.meleeAttack = null;
      }
    }
    if (this.punchAttack) {
      this.punchAttack.elapsed += dt;
      const elapsed = this.punchAttack.elapsed;
      const arm = this.player.rightArm;
      if (elapsed < 0.13) {
        const windup = elapsed / 0.13;
        arm.rotation.set(-0.15 + windup * 0.45, 0, 0.35 * windup);
      } else if (elapsed < 0.25) {
        const strike = (elapsed - 0.13) / 0.12;
        arm.rotation.set(0.3 - strike * 1.3, 0, 0.35 * (1 - strike));
      } else {
        const recovery = Math.min(1, (elapsed - 0.25) / 0.19);
        arm.rotation.set(-1 + recovery, 0, 0);
      }
      // El impacto ocurre al extender el brazo, no al comenzar la animación.
      if (elapsed >= 0.2 && !this.punchAttack.hit) {
        const yaw = this.player.group.rotation.y;
        const forward = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
        this.combat.melee(this.player.group.position, forward, {
          damage: 14,
          source: "PUÑETAZO",
          range: 1.25,
          stun: 0.22,
        });
        this.punchAttack.hit = true;
      }
      if (elapsed >= 0.44) {
        arm.rotation.set(0, 0, 0);
        this.punchAttack = null;
      }
    }
  }

  /** Inicia el bucle de juego y retira la pantalla de carga. */
  start() {
    requestAnimationFrame((time) => this.frame(time));
    document.querySelector(".loading").classList.add("hidden");
    setTimeout(() => document.querySelector(".loading")?.remove(), 600);
  }

  /** Ejecuta un fotograma: actualiza sistemas y dibuja la escena. */
  frame(time) {
    requestAnimationFrame((next) => this.frame(next));
    const frameMs = time - (this.lastFrame ?? time);
    const dt = Math.min(frameMs / 1000, 0.1);
    this.lastFrame = time;
    const debug = !this.performanceHud.element.hidden;
    const updateStart = debug ? performance.now() : 0;
    this.updateInteractions();
    this.move(dt, time);
    this.updateMissionProgress();
    this.cameraRig.follow(this.player.group);
    this.updateWallVisibility(dt);
    this.updateAim();
    if (!this.state.levelComplete) this.combat.update(dt);
    this.minimap.draw(this.player.group);
    const renderStart = debug ? performance.now() : 0;
    this.renderer.render(this.scene, this.camera);
    if (debug)
      this.performanceHud.sample(
        frameMs,
        renderStart - updateStart,
        performance.now() - renderStart,
        this.renderer.info.render,
      );
  }
}
