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

/** Coordinates startup and per-frame order; gameplay systems stay in their own modules. */
export class Game {
  constructor() {
    this.canvas = document.querySelector("#game");
    this.state = new GameState();
    this.renderer = new GameRenderer(this.canvas);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#0d100d");
    this.scene.fog = new THREE.FogExp2("#10130f", 0.055);
    this.cameraRig = new IsoCamera(this.canvas);
    this.camera = this.cameraRig.camera;
    this.addLighting();
    this.world = new THREE.Group();
    this.scene.add(this.world);
    this.materials = createMaterials();
    this.obstacles = [];
    const kit = this.createWorldKit();
    this.office = new OfficeWorld(THREE, this.world, kit);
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
    this.createPickups(kit);
    this.input = new Input(this.canvas, document.querySelector(".crosshair"));
    this.interactionPrompt = document.querySelector("#interaction-prompt");
    this.minimap = new Minimap(
      document.querySelector("#minimap"),
      this.office.deskSpecs,
      this.combat,
    );
    this.setupAim();
    this.performanceHud = new PerformanceHud(document.querySelector("#app"));
    this.setupHud();
    this.updateWeaponHud();
    this.lastFrame = null;
    this.shotPulse = 0;
    this.meleePulse = 0;
    this.dodgeDirection = new THREE.Vector3();
    this.cameraRig.resize(this.renderer);
    window.addEventListener("resize", () =>
      this.cameraRig.resize(this.renderer),
    );
  }
  addLighting() {
    this.scene.add(new THREE.HemisphereLight("#d4dfba", "#28251f", 0.28));
    const key = new THREE.DirectionalLight("#ffe3ae", 0.34);
    key.position.set(-10, 24, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -25;
    key.shadow.camera.right = 25;
    key.shadow.camera.top = 25;
    key.shadow.camera.bottom = -25;
    key.shadow.bias = -0.00025;
    this.scene.add(key);
    const fill = new THREE.DirectionalLight("#a8bca0", 0.12);
    fill.position.set(8, 12, -15);
    this.scene.add(fill);
  }

  addFlashlight() {
    this.flashlight = new THREE.SpotLight("#dce8c8", 58, 17, 0.42, 0.56, 1.6);
    this.flashlight.position.set(0, 1.72, 0.12);
    this.flashlight.castShadow = false;
    this.player.group.add(this.flashlight);
    const target = new THREE.Object3D();
    target.position.set(0, 0.82, 9);
    this.player.group.add(target);
    this.flashlight.target = target;
    this.flashlightTarget = target;
  }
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
      const light = new THREE.PointLight(color, intensity * 0.42, distance, 2);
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
      state: this.state,
    };
  }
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
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.035;
      group.add(ring);

      if (id === "extinguisher") {
        cylinder(group, 0, 0.45, 0, 0.17, 0.13, 0.72, mat("#b9362b", 0.48));
        box(group, 0, 0.84, 0, 0.2, 0.08, 0.14, this.materials.metal);
        box(group, 0, 0.91, 0, 0.08, 0.08, 0.08, this.materials.metal);
        box(
          group,
          0,
          0.52,
          0.14,
          0.035,
          0.14,
          0.02,
          this.materials.paper,
          false,
        );
      } else {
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
    makePickup("extinguisher", "EXTINTOR", -1.75, 9.05);
    makePickup("pistol", "PISTOLA", 14, -9.9);
  }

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
      this.combat.activate("Z1");
      document.querySelector("#objective-title").textContent = "Evita a Z1";
      document.querySelector("#objective-copy").textContent =
        "Golpéalo con el extintor o esquiva su ataque cuando levante los brazos.";
      this.showMessage("EXTINTOR EQUIPADO · CLIC PARA GOLPEAR");
    } else {
      this.state.ownsPistol = true;
      this.state.ammo = 6;
      this.state.reserveAmmo = 18;
      this.state.equippedWeapon = "pistol";
      this.player.equip("pistol");
      this.combat.activate("Z2", "Z3");
      document.querySelector("#objective-title").textContent =
        "Alcanza la sala de reuniones";
      document.querySelector("#objective-copy").textContent =
        "Alterna pistola y extintor. Conserva munición y evita quedar rodeado.";
      this.showMessage("PISTOLA RECOGIDA · EXTINTOR: TECLA 1");
    }
    this.updateWeaponHud();
  }

  updateWeaponHud() {
    const panel = document.querySelector(".weapon");
    const name = document.querySelector("#weapon-name");
    const icon = document.querySelector(".weapon-icon");
    const key = document.querySelector(".weapon-key");
    const ammo = document.querySelector(".ammo");
    const equipped = this.state.equippedWeapon;
    panel.hidden = !equipped;
    if (!equipped) return;
    name.textContent =
      equipped === "pistol" ? "PISTOLA DE SERVICIO" : "EXTINTOR";
    icon.textContent = equipped === "pistol" ? "⌁" : "▮";
    key.textContent = equipped === "pistol" ? "2" : "1";
    ammo.hidden = equipped !== "pistol";
    this.updateAmmoHud();
  }

  updateAmmoHud() {
    document.querySelector("#ammo-value").textContent = this.state.ammo;
    document.querySelector("#ammo-reserve").textContent = String(
      this.state.reserveAmmo,
    ).padStart(3, "0");
  }

  useEquippedWeapon() {
    if (this.state.playerDead) return;
    if (this.state.equippedWeapon === "extinguisher") {
      if (performance.now() < (this.state.meleeCooldownUntil ?? 0)) return;
      this.state.meleeCooldownUntil = performance.now() + 560;
      const yaw = this.player.group.rotation.y;
      const forward = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      this.combat.melee(this.player.group.position, forward);
      this.meleePulse = 0.3;
      return;
    }
    if (this.state.equippedWeapon === "pistol") this.shoot();
    else this.showMessage("BUSCA EL EXTINTOR");
  }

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
    this.reloadSound = new Audio(
      `${import.meta.env.BASE_URL}pistol-reload.mp3`,
    );
    this.shotSound.preload = "auto";
    this.reloadSound.preload = "auto";
    const soundButton = document.querySelector(".sound");
    soundButton.addEventListener("click", () => {
      this.shotSound.muted = !this.shotSound.muted;
      this.reloadSound.muted = this.shotSound.muted;
      const enabled = !this.shotSound.muted;
      soundButton.classList.toggle("active", enabled);
      soundButton.setAttribute("aria-pressed", String(enabled));
      this.showMessage(enabled ? "AUDIO ACTIVADO" : "AUDIO DESACTIVADO");
    });
    window.addEventListener("keydown", (event) => {
      if (event.key.toLowerCase() === "r") this.reload();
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
  }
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
  shoot() {
    if (
      this.state.playerDead ||
      !this.state.ownsPistol ||
      this.state.equippedWeapon !== "pistol" ||
      !this.input.pointer.active
    )
      return;
    const now = performance.now();
    if (now - this.state.lastShotAt < 190 || now < this.state.reloadUntil)
      return;
    this.state.lastShotAt = now;
    if (!this.state.spendAmmo()) {
      this.showMessage("SIN MUNICIÓN · PULSA R");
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
  reload() {
    if (
      !this.state.ownsPistol ||
      this.state.reloadUntil > performance.now() ||
      this.state.ammo === 12 ||
      this.state.reserveAmmo === 0
    )
      return;
    this.state.reloadUntil = performance.now() + 850;
    this.playSound(this.reloadSound);
    this.showMessage("RECARGANDO…");
    setTimeout(() => {
      this.state.reload();
      this.updateAmmoHud();
      this.showMessage("CARGADOR RECARGADO");
    }, 850);
  }
  playSound(sound) {
    if (sound.muted) return;
    sound.currentTime = 0;
    sound.play().catch((error) => {
      console.warn("No se pudo reproducir el efecto de sonido.", error);
    });
  }
  move(dt, time) {
    const axis = this.input.movement,
      direction = new THREE.Vector3(axis.x, 0, axis.z);
    if (this.state.playerDead) direction.set(0, 0, 0);
    const moving = direction.lengthSq() > 0;
    if (moving) direction.normalize();
    this.state.dodgeCooldown = Math.max(0, this.state.dodgeCooldown - dt);
    if (
      !this.state.playerDead &&
      this.input.consumePress(" ") &&
      this.state.dodgeCooldown === 0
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
      const speed = dodging ? 10 : axis.running ? 6.2 : 4.15;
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
    this.shotPulse = Math.max(0, this.shotPulse - dt * 5);
    this.player.weapon.rotation.x = -this.shotPulse * 0.35;
    this.meleePulse = Math.max(0, this.meleePulse - dt);
    this.player.extinguisher.rotation.y = this.meleePulse
      ? Math.sin(((0.3 - this.meleePulse) / 0.3) * Math.PI) * 1.1
      : 0;
  }
  start() {
    requestAnimationFrame((time) => this.frame(time));
    document.querySelector(".loading").classList.add("hidden");
    setTimeout(() => document.querySelector(".loading")?.remove(), 600);
  }
  frame(time) {
    requestAnimationFrame((next) => this.frame(next));
    const frameMs = time - (this.lastFrame ?? time);
    const dt = Math.min(frameMs / 1000, 0.1);
    this.lastFrame = time;
    const debug = !this.performanceHud.element.hidden;
    const updateStart = debug ? performance.now() : 0;
    this.updateInteractions();
    this.move(dt, time);
    this.cameraRig.follow(this.player.group);
    this.updateAim();
    this.combat.update(dt);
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
