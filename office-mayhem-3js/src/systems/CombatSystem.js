// Velocidad en unidades por segundo y resistencia en puntos de salud.
// Los zombis del último tramo son algo más rápidos y resistentes.
const ZOMBIE_RANGES = {
  corridor: { speed: [0.78, 1.0], health: [80, 100] },
  northwest: { speed: [0.95, 1.2], health: [100, 120] },
};

function rangeValue(range, progress) {
  return range[0] + (range[1] - range[0]) * progress;
}

function createCombat(
  THREE,
  {
    world,
    player,
    visual,
    camera,
    canvas,
    obstacles,
    showMessage,
    onPlayerHealth,
    state,
  },
) {
  const zombies = [];
  const hud = document.createElement("div");
  hud.className = "combat-debug";
  hud.textContent = "PRUEBA · EXTINTOR 35 · PISTOLA 25 · ATAQUE ZOMBI 20%";
  document.querySelector("#app").append(hud);
  const hitmarker = document.createElement("div");
  hitmarker.className = "hitmarker";
  document.querySelector("#app").append(hitmarker);
  const damageOverlay = document.createElement("div");
  damageOverlay.className = "damage-overlay";
  document.querySelector("#app").append(damageOverlay);
  const playerState = { fall: 0, flash: 0 };
  Object.defineProperties(playerState, {
    health: { get: () => state.playerHealth },
    dead: { get: () => state.playerDead },
  });
  const playerMaterials = new Map();
  visual.traverse((o) => {
    if (o.isMesh) {
      o.material = o.material.clone();
      playerMaterials.set(o.material, o.material.emissive.clone());
    }
  });
  const clock = { time: 0 };
  let hitUntil = 0,
    damageUntil = 0;
  function clear(x, z, r = 0.34) {
    if (Math.abs(x) > 16 || Math.abs(z) > 11.9) return false;
    return obstacles.every((o) => {
      const dx = x - Math.max(o.x - o.w / 2, Math.min(x, o.x + o.w / 2)),
        dz = z - Math.max(o.z - o.d / 2, Math.min(z, o.z + o.d / 2));
      return dx * dx + dz * dz >= r * r;
    });
  }
  // Una cuadrícula sencilla busca rutas alrededor de muros y mesas; el movimiento
  // vuelve a comprobar cada posición con las colisiones exactas.
  const step = 0.65,
    cols = 50,
    rows = 37;
  const pos = (i) => ({
    x: -15.9 + (i % cols) * step,
    z: -11.7 + Math.floor(i / cols) * step,
  });
  const index = (x, z) =>
    Math.max(0, Math.min(rows - 1, Math.round((z + 11.7) / step))) * cols +
    Math.max(0, Math.min(cols - 1, Math.round((x + 15.9) / step)));
  const walk = Array.from({ length: cols * rows }, (_, i) => {
    const p = pos(i);
    return clear(p.x, p.z, 0.4);
  });
  function route(x, z, tx, tz) {
    const start = index(x, z),
      goal = index(tx, tz),
      queue = [start],
      parents = new Int32Array(cols * rows).fill(-2);
    parents[start] = -1;
    let best = start,
      bestDist = Infinity;
    for (let q = 0; q < queue.length; q++) {
      const current = queue[q],
        p = pos(current),
        d = Math.hypot(p.x - tx, p.z - tz);
      if (d < bestDist) {
        best = current;
        bestDist = d;
      }
      if (current === goal) break;
      for (const next of [
        current - 1,
        current + 1,
        current - cols,
        current + cols,
      ]) {
        if (
          next < 0 ||
          next >= walk.length ||
          !walk[next] ||
          parents[next] !== -2
        )
          continue;
        if (
          Math.abs(next - current) === 1 &&
          Math.floor(next / cols) !== Math.floor(current / cols)
        )
          continue;
        parents[next] = current;
        queue.push(next);
      }
    }
    const path = [];
    for (let i = best; i !== start && i >= 0; i = parents[i]) path.push(pos(i));
    return path.reverse();
  }
  function mesh(parent, geometry, material, x, y, z) {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  }
  function spawn(
    x,
    z,
    id,
    { speed = 0.75, health = 100, active = false } = {},
  ) {
    const group = new THREE.Group(),
      body = new THREE.Group();
    group.position.set(x, 0, z);
    group.add(body);
    world.add(group);
    const cloth = new THREE.MeshStandardMaterial({
        color: "#65734d",
        roughness: 0.95,
      }),
      skin = new THREE.MeshStandardMaterial({ color: "#a1aa79", roughness: 1 }),
      pants = new THREE.MeshStandardMaterial({ color: "#3e4437" });
    mesh(body, new THREE.BoxGeometry(0.57, 0.72, 0.4), cloth, 0, 1, 0);
    mesh(body, new THREE.BoxGeometry(0.4, 0.4, 0.4), skin, 0, 1.58, 0.02);
    const legs = [];
    const arms = [];
    for (const side of [-1, 1]) {
      legs.push(
        mesh(
          body,
          new THREE.BoxGeometry(0.2, 0.68, 0.24),
          pants,
          side * 0.16,
          0.4,
          0,
        ),
      );
      const arm = mesh(
        body,
        new THREE.BoxGeometry(0.17, 0.17, 0.66),
        cloth,
        side * 0.38,
        1.12,
        0.24,
      );
      arm.rotation.x = 0.1;
      arms.push(arm);
      mesh(
        body,
        new THREE.BoxGeometry(0.12, 0.12, 0.12),
        skin,
        side * 0.38,
        1.12,
        0.59,
      );
    }
    const label = document.createElement("div");
    label.className = "actor-label";
    document.querySelector("#app").append(label);
    const zed = {
      id,
      group,
      body,
      legs,
      arms,
      health,
      maxHealth: health,
      speed,
      dead: false,
      active,
      stun: 0,
      fall: 0,
      flash: 0,
      cooldown: 0,
      windup: 0,
      repath: 0,
      path: [],
      label,
      materials: [cloth, skin, pants],
    };
    zombies.push(zed);
    return zed;
  }
  // Z1 aparece activo y amenaza al jugador antes de que recoja el extintor.
  spawn(0.9, 5.5, "Z1", { speed: 0.95, health: 75, active: true });

  // Tres enemigos ocupan el corredor central con valores dentro del rango inicial.
  const corridorZombies = [
    { x: 6.1, z: -4.0 },
    { x: 7.8, z: -6.0 },
    { x: 9.3, z: -4.9 },
  ];
  corridorZombies.forEach(({ x, z }, index) => {
    const progress = index / (corridorZombies.length - 1);
    spawn(x, z, `Z${index + 2}`, {
      speed: rangeValue(ZOMBIE_RANGES.corridor.speed, progress),
      health: rangeValue(ZOMBIE_RANGES.corridor.health, progress),
    });
  });

  // El último grupo protege el recorrido hacia la puerta noroeste.
  const northwestZombies = [
    { x: -11.5, z: -9.2 },
    { x: -7.7, z: -9.9 },
    { x: -4.5, z: -9.1 },
  ];
  northwestZombies.forEach(({ x, z }, index) => {
    const progress = index / (northwestZombies.length - 1);
    spawn(x, z, `Z${index + 5}`, {
      speed: rangeValue(ZOMBIE_RANGES.northwest.speed, progress),
      health: rangeValue(ZOMBIE_RANGES.northwest.health, progress),
    });
  });
  function feedback(text, point, playerHit = false) {
    hud.textContent = text;
    hud.classList.add("confirmed");
    if (playerHit) {
      damageUntil = clock.time + 0.3;
    } else {
      hitUntil = clock.time + 0.25;
      hitmarker.textContent = "×";
      const p = point.clone().project(camera),
        r = canvas.getBoundingClientRect();
      hitmarker.style.left = `${(p.x * 0.5 + 0.5) * r.width}px`;
      hitmarker.style.top = `${(-p.y * 0.5 + 0.5) * r.height}px`;
    }
  }
  function damagePlayer(attacker = null) {
    if (playerState.dead || state.invulnerableTimer > 0) return;
    const offset = attacker
      ? attacker.group.position.clone().sub(player.position).setY(0).normalize()
      : new THREE.Vector3();
    const facing = new THREE.Vector3(
      Math.sin(player.rotation.y),
      0,
      Math.cos(player.rotation.y),
    );
    // La guardia sólo reduce el golpe si el zombi llega desde delante.
    const blocked =
      state.isGuarding &&
      !state.equippedWeapon &&
      offset.lengthSq() > 0 &&
      facing.dot(offset) > 0.3;
    const damage = blocked ? 8 : 20;
    state.damagePlayer(damage);
    playerState.flash = 0.25;
    onPlayerHealth?.(state.playerHealth);
    feedback(
      blocked
        ? `GOLPE BLOQUEADO · −8% · VIDA ${playerState.health}%`
        : `HIT MELEE → JUGADOR −20% · VIDA ${playerState.health}%`,
      player.position,
      true,
    );
    if (!playerState.health) {
      showMessage("AGENTE CAÍDO · PULSA ENTER PARA REINICIAR");
    }
  }
  function hitZombie(z, point, damage = 25, source = "PISTOLA") {
    if (z.dead) return;
    z.health = Math.max(0, z.health - damage);
    z.flash = 0.2;
    const healthPercent = Math.ceil((z.health / z.maxHealth) * 100);
    feedback(`HIT ${source} → ${z.id} · VIDA ${healthPercent}%`, point);
    if (!z.health) {
      z.dead = true;
      z.path = [];
      showMessage(z.id + " NEUTRALIZADO");
    }
  }
  function shoot(raycaster) {
    world.updateMatrixWorld(true);
    const excluded = new Set([
      player,
      ...zombies.filter((z) => z.dead).map((z) => z.group),
    ]);
    const roots = world.children.filter((o) => !excluded.has(o));
    const hits = raycaster.intersectObjects(roots, true);
    for (const hit of hits) {
      let node = hit.object;
      while (node && node.parent !== world) node = node.parent;
      const zombie = zombies.find((z) => z.group === node);
      if (zombie) {
        hitZombie(zombie, hit.point);
        return true;
      }
      if (hit.object.isMesh) {
        hud.textContent = "DISPARO · SIN HIT (OBSTÁCULO O ESCENARIO)";
        return false;
      }
    }
    hud.textContent = "DISPARO · SIN HIT";
    return false;
  }

  function melee(
    position,
    direction,
    { damage = 35, source = "EXTINTOR", range = 1.65, stun = 1.35 } = {},
  ) {
    const forward = direction.clone().setY(0).normalize();
    let target = null;
    let nearest = Infinity;
    for (const z of zombies) {
      if (!z.active || z.dead) continue;
      const offset = z.group.position.clone().sub(position).setY(0);
      const distance = offset.length();
      if (distance > range || distance < 0.001 || distance >= nearest) continue;
      if (forward.dot(offset.normalize()) < 0.35) continue;
      const visible = [0.25, 0.5, 0.75].every((t) =>
        clear(
          position.x + (z.group.position.x - position.x) * t,
          position.z + (z.group.position.z - position.z) * t,
          0.08,
        ),
      );
      if (!visible) continue;
      target = z;
      nearest = distance;
    }
    if (!target) {
      hud.textContent = `GOLPE ${source} · SIN IMPACTO`;
      return false;
    }
    const point = target.group.position.clone();
    point.y = 1;
    hitZombie(target, point, damage, source);
    target.stun = Math.max(target.stun, stun);
    target.windup = 0;
    target.arms.forEach((arm) => (arm.rotation.x = -1.05));
    return true;
  }

  function update(dt) {
    clock.time += dt;
    hitmarker.style.opacity = clock.time < hitUntil ? "1" : "0";
    damageOverlay.style.opacity = clock.time < damageUntil ? "1" : "0";
    playerState.flash = Math.max(0, playerState.flash - dt);
    for (const [m, base] of playerMaterials)
      m.emissive.copy(
        playerState.flash > 0 ? new THREE.Color("#a82b17") : base,
      );
    if (playerState.dead) {
      playerState.fall = Math.min(1, playerState.fall + dt * 2);
      visual.rotation.x = (-playerState.fall * Math.PI) / 2;
      visual.position.y = 0.2 * playerState.fall;
    }
    for (const z of zombies) {
      z.flash = Math.max(0, z.flash - dt);
      for (const m of z.materials)
        m.emissive.set(z.flash > 0 ? "#be3719" : "#000000");
      if (!z.active) {
        // Los grupos más lejanos esperan hasta que el jugador entre en su zona.
      } else if (z.dead) {
        z.fall = Math.min(1, z.fall + dt * 2);
        z.body.rotation.x = (-z.fall * Math.PI) / 2;
        z.body.position.y = 0.2 * z.fall;
      } else if (z.stun > 0) {
        z.stun = Math.max(0, z.stun - dt);
        z.windup = 0;
        z.arms.forEach((arm) => (arm.rotation.x = -1.05));
        if (z.stun === 0) z.arms.forEach((arm) => (arm.rotation.x = 0.1));
      } else if (!playerState.dead) {
        z.cooldown = Math.max(0, z.cooldown - dt);
        z.repath -= dt;
        const distance = z.group.position.distanceTo(player.position);
        const a = z.group.position;
        const b = player.position;
        const visible = [0.2, 0.4, 0.6, 0.8].every((t) =>
          clear(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, 0.05),
        );

        if (z.windup > 0) {
          // Una vez iniciado el aviso, el zombi termina el golpe aunque el jugador se aparte.
          z.windup = Math.max(0, z.windup - dt);
          z.arms.forEach((arm) => (arm.rotation.x = -0.9));
          if (z.windup === 0) {
            if (visible && distance < 1.1) damagePlayer(z);
            z.cooldown = 1.25;
            z.arms.forEach((arm) => (arm.rotation.x = 0.1));
          }
        } else if (distance < 0.95) {
          if (z.cooldown === 0 && visible) z.windup = 0.55;
        } else {
          z.arms.forEach((arm) => (arm.rotation.x = 0.1));
          if (z.repath <= 0) {
            z.path = route(
              z.group.position.x,
              z.group.position.z,
              player.position.x,
              player.position.z,
            );
            z.repath = 0.9;
          }
          const target = z.path[0];
          if (target) {
            const dx = target.x - z.group.position.x,
              dz = target.z - z.group.position.z,
              d = Math.hypot(dx, dz);
            if (d < 0.15) z.path.shift();
            else {
              const speed = Math.min(d, z.speed * dt),
                nx = z.group.position.x + (dx / d) * speed,
                nz = z.group.position.z + (dz / d) * speed;
              const free = (x, zp) =>
                clear(x, zp) &&
                zombies.every(
                  (other) =>
                    other === z ||
                    other.dead ||
                    Math.hypot(
                      x - other.group.position.x,
                      zp - other.group.position.z,
                    ) > 0.65,
                );
              if (free(nx, z.group.position.z)) z.group.position.x = nx;
              if (free(z.group.position.x, nz)) z.group.position.z = nz;
              z.group.rotation.y = Math.atan2(dx, dz);
              z.legs.forEach(
                (leg, i) =>
                  (leg.rotation.x =
                    Math.sin(clock.time * 4 + i * Math.PI) * 0.23),
              );
            }
          }
        }
      }
      const p = z.group.position.clone();
      p.y = 2.1;
      p.project(camera);
      const r = canvas.getBoundingClientRect();
      z.label.style.left = `${(p.x * 0.5 + 0.5) * r.width}px`;
      z.label.style.top = `${(-p.y * 0.5 + 0.5) * r.height}px`;
      const offset = z.group.position.clone().sub(player.position).setY(0);
      const facing = new THREE.Vector3(
        Math.sin(player.rotation.y),
        0,
        Math.cos(player.rotation.y),
      );
      const inLight =
        offset.length() < 4 ||
        (offset.length() < 14 && facing.dot(offset.normalize()) > 0.45);
      z.label.style.opacity = z.active && inLight ? "1" : "0";
      z.label.textContent = !z.active
        ? `${z.id} · DORMIDO`
        : z.dead
          ? `${z.id} · MUERTO`
          : z.windup > 0
            ? `${z.id} · ATACANDO`
            : z.stun > 0
              ? `${z.id} · ATURDIDO`
              : `${z.id} · ${Math.ceil((z.health / z.maxHealth) * 100)}%`;
    }
  }
  window.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && playerState.dead) window.location.reload();
  });
  return {
    zombies,
    playerState,
    update,
    shoot,
    melee,
    activate: (...ids) => {
      for (const z of zombies) {
        if (ids.includes(z.id)) z.active = true;
      }
    },
    hitZombie,
    damagePlayer,
    clear,
  };
}

// Este sistema controla los zombis, sus ataques, su salud y la respuesta de los impactos.
export class CombatSystem {
  constructor(THREE, dependencies) {
    Object.assign(this, createCombat(THREE, dependencies));
  }
}
