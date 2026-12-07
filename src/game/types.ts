export interface Vec2 {
  x: number;
  y: number;
}

export interface BoatSkin {
  id: string;
  name: string;
  price: number;
  hullColor: string;
  sailColor: string;
  accentColor: string;
  mastColor: string;
  speedMod: number;
  handlingMod: number;
  description: string;
  wakeColor: string;
  // Cosmetics bought in the shop, folded in by useGameLoop at voyage start so
  // the renderer can actually show them (before, buying a sail style or wake
  // trail changed nothing on screen).
  sailStyle?: SailStyle;
  trail?: TrailEffect;
}

export interface SailStyle {
  id: string;
  name: string;
  price: number;
  pattern: 'solid' | 'striped' | 'gradient' | 'checkered';
  colors: string[];
  description: string;
}

export interface TrailEffect {
  id: string;
  name: string;
  price: number;
  particleColor: string;
  glowColor: string;
  description: string;
}

export interface SpeedUpgrade {
  id: string;
  name: string;
  price: number;
  speedMod: number;
  description: string;
}

export interface Obstacle {
  x: number;
  y: number;
  type: 'rock' | 'boat' | 'storm';
  radius: number;
  rotation: number;
  health?: number;
  vx?: number;
  vy?: number;
  // Seconds of white hit-flash left after a cannonball strikes it.
  hitFlash?: number;
  // Tutorial practice hulk: drifts in place, never chases, never hurts.
  dummy?: boolean;
}

export interface Collectible {
  x: number;
  y: number;
  type: 'coin' | 'crate' | 'boost' | 'repair';
  collected: boolean;
  bobOffset: number;
  value: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  alpha: number;
  type: 'wake' | 'splash' | 'collect' | 'foam' | 'spark' | 'smoke';
}

export interface WakePoint {
  x: number;
  y: number;
  age: number;
  width: number;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

// "+1", "SUNK!", "BOOST!" — short world-space text that floats up and fades.
export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

// A sunk enemy boat, kept around briefly so it visibly lists and goes under.
export interface Wreck {
  x: number;
  y: number;
  rotation: number;
  age: number;
}

export interface WindState {
  direction: number;
  strength: number;
  targetDirection: number;
  targetStrength: number;
}

export interface GameState {
  boatX: number;
  boatY: number;
  boatAngle: number;
  boatSpeed: number;
  boatTilt: number;
  velocity: Vec2;
  score: number;
  coins: number;
  distance: number;
  gameOver: boolean;
  health: number;
  maxHealth: number;
  invulnTimer: number;
  difficulty: number;
  wind: WindState;
  obstacles: Obstacle[];
  collectibles: Collectible[];
  particles: Particle[];
  wakeTrail: WakePoint[];
  projectiles: Projectile[];
  cannonCooldown: number;
  cameraX: number;
  cameraY: number;
  cameraTargetX: number;
  cameraTargetY: number;
  cameraZoom: number;
  cameraTargetZoom: number;
  time: number;
  stormZone: { x: number; y: number; radius: number; active: boolean };
  speedBoostTimer: number;
  event: 'none' | 'storm' | 'calm' | 'gust';
  eventTimer: number;
  ramKills: number;
  // Fired-shot counter (not remaining ammo — cannon has no ammo limit) purely
  // so callers can detect "a shot just went off" the same way they watch
  // ramKills for "a kill just happened", without engine.ts owning audio.
  shotsFired: number;
  // ---- Feel / presentation (all optional-in-spirit: createInitialState sets them) ----
  shake: number;          // screen-shake amplitude in px, decays over time
  damageFlash: number;    // 1 → 0 red flash after taking a hit
  lightning: number;      // 1 → 0 white flash during storms
  lightningStrikes: number; // counter so the page can play thunder, like shotsFired
  floaters: FloatingText[];
  wrecks: Wreck[];
  repairs: number;        // counter: repair kits picked up (for sfx)
  boostsCollected: number;
  turnAccum: number;      // total radians steered this voyage (tutorial uses it)
  foamAcc: number;        // fractional foam-particle emission carry-over
  wakeAcc: number;        // fractional wake-trail point carry-over
  // When true no hostile obstacles spawn (guided first voyage).
  peaceful: boolean;
}

export interface ShopState {
  coins: number;
  unlockedSkins: string[];
  unlockedSails: string[];
  unlockedTrails: string[];
  unlockedSpeedUpgrades: string[];
  selectedSkin: string;
  selectedSail: string;
  selectedTrail: string;
  selectedSpeedUpgrade: string;
  highScore: number;
}

export type GameScreen = 'menu' | 'house' | 'port' | 'playing' | 'gameover' | 'shop' | 'settings';
