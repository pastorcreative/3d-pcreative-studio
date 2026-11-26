export function createCombat(
  THREE,
  { world, player, visual, camera, canvas, obstacles, showMessage },
) {
  const zombies = [];
  const hud = document.createElement("div");
  hud.className = "combat-debug";
  hud.textContent = "PRUEBA ZOMBIES · PISTOLA 25% · MELEE 20%";
  document.querySelector("#app").append(hud);
  const hitmarker = document.createElement("div");
  hitmarker.className = "hitmarker";
  document.querySelector("#app").append(hitmarker);
  const damageOverlay = document.createElement("div");
  damageOverlay.className = "damage-overlay";
  document.querySelector("#app").append(damageOverlay);
  const playerState = { health: 100, dead: false, fall: 0, flash: 0 };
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
  // A small navigation grid routes around walls and desks; movement still checks exact colliders.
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
  function spawn(x, z, id) {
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
      health: 100,
      dead: false,
      fall: 0,
      flash: 0,
      cooldown: 0,
      repath: 0,
      path: [],
      label,
      materials: [cloth, skin, pants],
    };
    zombies.push(zed);
    return zed;
  }
  spawn(-8, 6, "Z1");
  spawn(6, 10.8, "Z2");
  spawn(8, -10, "Z3");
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
  function damagePlayer() {
    if (playerState.dead) return;
    playerState.health = Math.max(0, playerState.health - 20);
    playerState.flash = 0.25;
    document.querySelector("#health-value").textContent =
      playerState.health + "%";
    document.querySelector("#health-bar").style.width =
      playerState.health + "%";
    document.querySelector("#health-value-copy").textContent =
      playerState.health + "%";
    document.querySelector("#health-bar-copy").style.width =
      playerState.health + "%";
    feedback(
      `HIT MELEE → JUGADOR −20% · VIDA ${playerState.health}%`,
      player.position,
      true,
    );
    if (!playerState.health) {
      playerState.dead = true;
      showMessage("AGENTE CAÍDO · PULSA ENTER PARA REINICIAR");
    }
  }
  function hitZombie(z, point) {
    if (z.dead) return;
    z.health = Math.max(0, z.health - 25);
    z.flash = 0.2;
    feedback(`HIT PISTOLA → ${z.id} −25% · VIDA ${z.health}%`, point);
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
      if (z.dead) {
        z.fall = Math.min(1, z.fall + dt * 2);
        z.body.rotation.x = (-z.fall * Math.PI) / 2;
        z.body.position.y = 0.2 * z.fall;
      } else if (!playerState.dead) {
        z.cooldown = Math.max(0, z.cooldown - dt);
        z.repath -= dt;
        const distance = z.group.position.distanceTo(player.position);
        if (distance < 0.95) {
          const a = z.group.position,
            b = player.position;
          const visible = [0.2, 0.4, 0.6, 0.8].every((t) =>
            clear(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, 0.05),
          );
          if (z.cooldown === 0 && visible) {
            z.cooldown = 1.5;
            damagePlayer();
          }
        } else {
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
              const speed = Math.min(d, 0.75 * dt),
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
      z.label.textContent = `${z.id} · ${z.dead ? "MUERTO" : z.health + "%"}`;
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
    hitZombie,
    damagePlayer,
    clear,
  };
}
