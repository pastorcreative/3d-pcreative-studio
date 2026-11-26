/** Estado compartido de la partida: salud, armas, munición y progreso del nivel. */
export class GameState {
  constructor() {
    this.playerHealth = 100;
    this.playerDead = false;
    this.levelComplete = false;
    this.isGuarding = false;
    this.isCrouching = false;
    this.ammo = 0;
    // Una 1911 .45 ACP clásica usa un cargador de siete cartuchos.
    this.pistolMagazineCapacity = 7;
    this.ownsExtinguisher = false;
    this.ownsPistol = false;
    this.equippedWeapon = null;
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.invulnerableTimer = 0;
    this.lastShotAt = 0;
    this.punchCooldownUntil = 0;
  }

  damagePlayer(amount) {
    if (this.playerDead) return this.playerHealth;
    this.playerHealth = Math.max(0, this.playerHealth - amount);
    this.playerDead = this.playerHealth === 0;
    return this.playerHealth;
  }

  spendAmmo() {
    if (this.ammo <= 0) return false;
    this.ammo -= 1;
    return true;
  }
}
