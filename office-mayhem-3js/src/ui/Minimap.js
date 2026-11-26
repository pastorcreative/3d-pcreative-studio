export class Minimap {
  constructor(canvas, deskSpecs, combat, exitPosition) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.desks = deskSpecs;
    this.combat = combat;
    this.exitPosition = exitPosition;
  }
  draw(player) {
    const c = this.canvas,
      ctx = this.ctx,
      w = c.width,
      h = c.height,
      sx = w / 34,
      sz = h / 25;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(10,15,12,.8)";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#6b705f";
    ctx.fillRect(0, 0, w, sz * 0.65);
    ctx.fillRect(0, h - sz * 0.65, w, sz * 0.65);
    ctx.fillRect(0, 0, sx * 0.65, h);
    ctx.fillRect(w - sx * 0.65, 0, sx * 0.65, h);
    ctx.fillRect(sx * 10.4, sz * 4.95, sx * 0.42, sz * 6.4);
    for (const y of [4.95, 10.15, 16.25])
      ctx.fillRect(0, sz * y, w * 0.63, sz * 0.42);
    ctx.fillStyle = "#795f44";
    for (const [x, z] of this.desks)
      ctx.fillRect((x + 17) * sx - 3, (z + 12.5) * sz - 4, 6, 8);
    ctx.fillStyle = "#b67d55";
    ctx.fillRect(
      (this.exitPosition.x + 17) * sx - 4,
      (this.exitPosition.z + 12.5) * sz - 4,
      8,
      8,
    );
    ctx.fillStyle = "#d9ed8c";
    ctx.beginPath();
    ctx.arc(
      (player.position.x + 17) * sx,
      (player.position.z + 12.5) * sz,
      4,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    for (const z of this.combat.zombies) {
      if (!z.active || z.group.position.distanceTo(player.position) > 10)
        continue;
      ctx.fillStyle = z.dead ? "#68665b" : z.active ? "#df7053" : "#777c68";
      ctx.beginPath();
      ctx.arc(
        (z.group.position.x + 17) * sx,
        (z.group.position.z + 12.5) * sz,
        3,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
}
