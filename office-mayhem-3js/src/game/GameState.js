/** Mutable gameplay values shared by systems; rendering reads these through snapshots. */
export class GameState {
  constructor() {
    this.playerHealth = 100;
    this.playerDead = false;
    this.ammo = 0;
    this.reserveAmmo = 0;
    this.ownsExtinguisher = false;
    this.ownsPistol = false;
    this.equippedWeapon = null;
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.invulnerableTimer = 0;
    this.reloadUntil = 0;
    this.lastShotAt = 0;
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

  reload() {
    if (!this.ownsPistol) return 0;
    const amount = Math.min(12 - this.ammo, this.reserveAmmo);
    this.ammo += amount;
    this.reserveAmmo -= amount;
    return amount;
  }
}
