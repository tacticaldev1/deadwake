import { GameState, Obstacle, Collectible, Projectile, BoatSkin, Particle } from './types';
import { VILLAGES, Village } from './villages';

// ============================================================================
// Time model
// ----------------------------------------------------------------------------
// The game was originally tuned at 60fps with per-frame constants (friction
// `*= 0.97`, spawn chance `0.01` per frame, particles moving `vx` px/frame…).
// Those made the game run at half speed on 120Hz screens. Everything below is
// expressed per *second* instead, using the same tuning the game had at 60fps,
// so it plays identically on 30, 60, 120 or 144Hz.
// ============================================================================
const LEGACY_FPS = 60;
// Per-frame `boatSpeed *= 0.97` at 60fps, as a continuous drag rate.
const DRAG_PER_SEC = -Math.log(0.97) * LEGACY_FPS; // ≈ 1.83 / s
const BASE_ACCEL = 3;
// The old boost only raised the speed *cap*, which drag never let you reach,
// so boosts did nothing for speed. Boost now scales thrust instead.
const BOOST_ACCEL_MULT = 1.7;
const WIND_PUSH = 0.9;
const OBSTACLE_SPAWN_RATE = 0.6;   // per second at difficulty 1
const COLLECTIBLE_SPAWN_RATE = 0.9; // per second
const CHASE_RANGE = 230;
const CHASE_SPEED = 1.2;
// Enemy boats will not come within this distance of a village's docking ring:
// the lanterns keep the drowned crews away. Ports are safe harbor.
const LANTERN_WARD = 170;

/** Frame-rate independent version of `lerp(a, b, t)` applied once per 60fps frame. */
function approach(t: number, dt: number) { return 1 - Math.pow(1 - t, dt * LEGACY_FPS); }
/** True with the probability that a Poisson event of `ratePerSec` happens within `dt`. */
function chance(ratePerSec: number, dt: number) { return Math.random() < 1 - Math.exp(-ratePerSec * dt); }

export function createInitialState(startX = 0, startY = 0): GameState {
  return {
    boatX: startX, boatY: startY, boatAngle: -Math.PI / 2, boatSpeed: 0, boatTilt: 0,
    velocity: { x: 0, y: 0 }, score: 0, coins: 0, distance: 0, gameOver: false,
    health: 3, maxHealth: 3, invulnTimer: 0, difficulty: 1,
    wind: { direction: -Math.PI / 4, strength: 0.5, targetDirection: -Math.PI / 4, targetStrength: 0.5 },
    obstacles: [], collectibles: [], particles: [], wakeTrail: [], projectiles: [],
    cameraX: startX, cameraY: startY, cameraTargetX: startX, cameraTargetY: startY,
    cameraZoom: 1, cameraTargetZoom: 1, time: 0,
    stormZone: { x: startX, y: startY - 2000, radius: 400, active: false },
    speedBoostTimer: 0, event: 'none', eventTimer: 6, ramKills: 0,
    cannonCooldown: 0, shotsFired: 0,
    shake: 0, damageFlash: 0, lightning: 0, lightningStrikes: 0,
    floaters: [], wrecks: [], repairs: 0, boostsCollected: 0,
    turnAccum: 0, foamAcc: 0, wakeAcc: 0, peaceful: false,
  };
}

export interface InputState {
  up: boolean; down: boolean; left: boolean; right: boolean; mouseAngle: number | null;
  fire?: boolean;
}

function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }
function clamp(v: number, min: number, max: number) { return Math.max(min, Math.min(max, v)); }
function dist(x1: number, y1: number, x2: number, y2: number) { return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2); }
function wrapAngle(a: number) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
// Cheap deterministic hash → [0,1), for per-object shapes that must not flicker.
function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// Pixel-snap helper
function px(v: number) { return Math.round(v); }

// Pixel-font label with a dark outline so it reads clearly over any background
function drawLabel(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center') {
  ctx.font = `${size}px "Press Start 2P"`;
  ctx.textAlign = align;
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(5,8,10,0.9)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function burst(s: GameState, x: number, y: number, n: number, color: string, speed: number, life: number, type: Particle['type'] = 'splash', size = 2) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    s.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life, maxLife: life, size: size + Math.random() * 2, color, alpha: 1, type,
    });
  }
}

function floater(s: GameState, x: number, y: number, text: string, color: string, size = 8) {
  s.floaters.push({ x, y, text, color, life: 1.1, maxLife: 1.1, size });
}

export function updateGame(state: GameState, input: InputState, dt: number, skin: BoatSkin, villages: Village[] = VILLAGES): GameState {
  if (state.gameOver) return state;
  const s = { ...state };
  s.time += dt;
  s.particles = [...s.particles];
  s.obstacles = [...s.obstacles];
  s.collectibles = [...s.collectibles];
  s.wakeTrail = [...s.wakeTrail];
  s.projectiles = [...s.projectiles];
  s.floaters = [...s.floaters];
  s.wrecks = [...s.wrecks];

  // ---------------------------------------------------------------- Wind
  s.wind = { ...s.wind };
  s.wind.direction = lerp(s.wind.direction, s.wind.targetDirection, approach(0.01, dt));
  s.wind.strength = lerp(s.wind.strength, s.wind.targetStrength, approach(0.01, dt));
  if (chance(0.12, dt)) s.wind.targetDirection += (Math.random() - 0.5) * 0.8;
  if (chance(0.18, dt)) s.wind.targetStrength = clamp(0.2 + Math.random() * 0.8, 0.1, 1);

  // ---------------------------------------------------------------- Weather events
  s.eventTimer -= dt;
  if (s.eventTimer <= 0) {
    const r = Math.random();
    if (r < 0.1) { s.event = 'storm'; s.eventTimer = 6 + Math.random() * 6; }
    else if (r < 0.18) { s.event = 'calm'; s.eventTimer = 4 + Math.random() * 3; }
    else if (r < 0.25) { s.event = 'gust'; s.eventTimer = 2 + Math.random() * 2; }
    else { s.event = 'none'; s.eventTimer = 8 + Math.random() * 10; }
  }

  let windMult = 1;
  if (s.event === 'storm') windMult = 1.3;
  else if (s.event === 'calm') windMult = 0.4;
  else if (s.event === 'gust') windMult = 1.8;

  if (s.event === 'storm' && chance(0.22, dt)) {
    s.lightning = 1;
    s.lightningStrikes += 1;
    s.shake = Math.max(s.shake, 3);
  }
  s.lightning = Math.max(0, s.lightning - dt * 2.5);
  s.shake *= Math.exp(-7 * dt);
  if (s.shake < 0.05) s.shake = 0;
  s.damageFlash = Math.max(0, s.damageFlash - dt * 1.8);

  // ---------------------------------------------------------------- Steering
  const handling = 2.5 * skin.handlingMod;
  let turnRate = 0;
  if (input.left) turnRate = -handling;
  if (input.right) turnRate = handling;
  if (input.mouseAngle !== null) {
    const angleDiff = wrapAngle(input.mouseAngle - s.boatAngle);
    turnRate = clamp(angleDiff * 3, -handling, handling);
  }
  const speedFactor = clamp(Math.abs(s.boatSpeed) / 3, 0.3, 1);
  const turned = turnRate * dt * speedFactor;
  s.boatAngle += turned;
  s.turnAccum += Math.abs(turned);

  // ---------------------------------------------------------------- Thrust & drag
  const boosted = s.speedBoostTimer > 0;
  const accel = BASE_ACCEL * skin.speedMod * (boosted ? BOOST_ACCEL_MULT : 1);
  const maxSpeed = 5 * skin.speedMod * (boosted ? 1.5 : 1);
  if (input.up) s.boatSpeed += accel * dt;
  if (input.down) s.boatSpeed -= accel * 0.5 * dt;

  const windAlign = Math.cos(s.wind.direction - s.boatAngle);
  s.boatSpeed += windAlign * s.wind.strength * windMult * WIND_PUSH * dt;
  s.boatSpeed = clamp(s.boatSpeed, -1, maxSpeed);
  s.boatSpeed *= Math.exp(-DRAG_PER_SEC * dt);

  const driftAngle = s.boatAngle + Math.PI / 2;
  const driftForce = turnRate * s.boatSpeed * 0.05;
  s.velocity = {
    x: (Math.cos(s.boatAngle) * s.boatSpeed + Math.cos(driftAngle) * driftForce) * 0.98,
    y: (Math.sin(s.boatAngle) * s.boatSpeed + Math.sin(driftAngle) * driftForce) * 0.98,
  };
  s.boatX += s.velocity.x * dt * LEGACY_FPS;
  s.boatY += s.velocity.y * dt * LEGACY_FPS;

  // Maelstroms drag you in and spin you around their eye.
  for (const obs of s.obstacles) {
    if (obs.type !== 'storm') continue;
    const d = dist(obs.x, obs.y, s.boatX, s.boatY);
    const reach = obs.radius * 4;
    if (d > reach || d < 1) continue;
    const pull = (1 - d / reach) * 1.1 * dt * LEGACY_FPS;
    const nx = (obs.x - s.boatX) / d, ny = (obs.y - s.boatY) / d;
    s.boatX += (nx * 0.7 - ny * 0.7) * pull;
    s.boatY += (ny * 0.7 + nx * 0.7) * pull;
  }

  s.boatTilt = lerp(s.boatTilt, clamp(turnRate * s.boatSpeed * 0.15, -0.3, 0.3), approach(0.1, dt));

  const moved = Math.sqrt(s.velocity.x ** 2 + s.velocity.y ** 2) * dt * LEGACY_FPS;
  s.distance += moved;
  s.score = Math.floor(s.distance / 10) + s.coins * 10 + s.ramKills * 25;
  s.difficulty = 1 + s.distance / 5000;

  if (s.speedBoostTimer > 0) s.speedBoostTimer = Math.max(0, s.speedBoostTimer - dt);
  if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - dt);

  // ---------------------------------------------------------------- Camera
  const lookAhead = 110 * clamp(s.boatSpeed / 2.6, -0.3, 1);
  s.cameraTargetX = s.boatX + Math.cos(s.boatAngle) * lookAhead;
  s.cameraTargetY = s.boatY + Math.sin(s.boatAngle) * lookAhead;
  s.cameraX = lerp(s.cameraX, s.cameraTargetX, approach(0.05, dt));
  s.cameraY = lerp(s.cameraY, s.cameraTargetY, approach(0.05, dt));
  s.cameraTargetZoom = boosted ? 0.88 : 1;
  s.cameraZoom = lerp(s.cameraZoom, s.cameraTargetZoom, approach(0.03, dt));

  // ---------------------------------------------------------------- Wake & foam
  const speedAbs = Math.abs(s.boatSpeed);
  const cosA = Math.cos(s.boatAngle), sinA = Math.sin(s.boatAngle);
  if (speedAbs > 0.25) {
    s.wakeAcc += dt * 30;
    while (s.wakeAcc >= 1) {
      s.wakeAcc -= 1;
      s.wakeTrail.push({ x: s.boatX - cosA * 16, y: s.boatY - sinA * 16, age: 0, width: speedAbs * 3 });
    }
    // Twin foam lines peeling off the stern quarters, like a real V-wake.
    s.foamAcc += speedAbs * 18 * dt;
    const foamColor = skin.trail?.particleColor || 'rgba(195,225,240,1)';
    while (s.foamAcc >= 1) {
      s.foamAcc -= 1;
      for (const side of [-1, 1]) {
        const ox = -cosA * 13 - sinA * side * 5;
        const oy = -sinA * 13 + cosA * side * 5;
        const spread = 0.22 + Math.random() * 0.2;
        s.particles.push({
          x: s.boatX + ox, y: s.boatY + oy,
          vx: -sinA * side * spread - cosA * 0.1, vy: cosA * side * spread - sinA * 0.1,
          life: 1.3, maxLife: 1.3, size: 2, color: foamColor, alpha: 1, type: 'foam',
        });
      }
    }
    if (boosted && Math.random() < dt * 30) {
      s.particles.push({
        x: s.boatX + cosA * 20, y: s.boatY + sinA * 20,
        vx: (Math.random() - 0.5) * 1.2 - sinA * 0.5, vy: (Math.random() - 0.5) * 1.2 + cosA * 0.5,
        life: 0.45, maxLife: 0.45, size: 2, color: 'rgba(220,245,255,1)', alpha: 1, type: 'splash',
      });
    }
  } else {
    s.foamAcc = 0;
  }
  s.wakeTrail = s.wakeTrail.filter(w => { w.age += dt; return w.age < 2; });
  if (s.wakeTrail.length > 60) s.wakeTrail = s.wakeTrail.slice(-60);

  // ---------------------------------------------------------------- Bow cannon
  // Fires forward along boatAngle, same aim as ramming, so there's no separate
  // targeting scheme to learn. A short cooldown keeps it from being a
  // hold-to-win button while still feeling snappy.
  const CANNON_COOLDOWN = 0.35;
  s.cannonCooldown = Math.max(0, s.cannonCooldown - dt);
  if (input.fire && s.cannonCooldown <= 0) {
    const CANNON_SPEED = 8.5;
    const BOW_OFFSET = 20;
    const bx = s.boatX + cosA * BOW_OFFSET, by = s.boatY + sinA * BOW_OFFSET;
    s.projectiles.push({
      x: bx, y: by,
      vx: cosA * CANNON_SPEED + s.velocity.x,
      vy: sinA * CANNON_SPEED + s.velocity.y,
      life: 0.85,
    });
    s.cannonCooldown = CANNON_COOLDOWN;
    s.shotsFired += 1;
    s.boatSpeed = Math.max(-1, s.boatSpeed - 0.12); // small recoil kick
    s.shake = Math.max(s.shake, 2);
    for (let i = 0; i < 5; i++) {
      const a = s.boatAngle + (Math.random() - 0.5) * 0.7;
      s.particles.push({
        x: bx, y: by, vx: Math.cos(a) * (0.8 + Math.random() * 1.4), vy: Math.sin(a) * (0.8 + Math.random() * 1.4),
        life: 0.18, maxLife: 0.18, size: 3, color: '#ffe9a8', alpha: 1, type: 'spark',
      });
    }
    for (let i = 0; i < 4; i++) {
      const a = s.boatAngle + (Math.random() - 0.5) * 1.2;
      s.particles.push({
        x: bx, y: by, vx: Math.cos(a) * 0.4, vy: Math.sin(a) * 0.4,
        life: 0.7, maxLife: 0.7, size: 3, color: 'rgba(150,150,155,1)', alpha: 1, type: 'smoke',
      });
    }
  }

  // ---------------------------------------------------------------- Spawning
  const obstacleCap = 16 + Math.floor(s.difficulty * 4);
  if (!s.peaceful && s.obstacles.length < obstacleCap && chance(OBSTACLE_SPAWN_RATE * s.difficulty, dt)) {
    const angle = Math.random() * Math.PI * 2;
    const d = 820 + Math.random() * 200;
    const x = s.boatX + Math.cos(angle) * d;
    const y = s.boatY + Math.sin(angle) * d;
    // Nothing spawns on top of a port — rocks used to appear on the docks.
    const blocked = villages.some(v => dist(x, y, v.x, v.y) < v.radius + 240);
    if (!blocked) {
      const types: Obstacle['type'][] = ['rock', 'boat', 'rock', 'boat'];
      if (s.difficulty > 2) types.push('storm');
      const type = types[Math.floor(Math.random() * types.length)];
      const moveAngle = Math.random() * Math.PI * 2;
      const speed = type === 'boat' ? (0.8 + Math.random() * 1.2) : 0;
      s.obstacles.push({
        x, y, type, radius: 15 + Math.random() * 20,
        rotation: type === 'boat' ? moveAngle : Math.random() * Math.PI * 2,
        vx: Math.cos(moveAngle) * speed, vy: Math.sin(moveAngle) * speed,
        // 2 HP: a boosted ram (2 dmg, see below) sinks one in a single hit;
        // cannon fire (1 dmg/shot) takes two.
        health: type === 'boat' ? 2 : undefined,
      });
    }
  }

  if (s.collectibles.length < 40 && chance(COLLECTIBLE_SPAWN_RATE, dt)) {
    const angle = Math.random() * Math.PI * 2;
    const d = 520 + Math.random() * 380;
    const hurt = s.health < s.maxHealth;
    const types: Collectible['type'][] = ['coin', 'coin', 'coin', 'crate', 'boost'];
    if (hurt) types.push('repair');
    if (s.health === 1) types.push('repair');
    const type = types[Math.floor(Math.random() * types.length)];
    s.collectibles.push({
      x: s.boatX + Math.cos(angle) * d,
      y: s.boatY + Math.sin(angle) * d,
      type, collected: false, bobOffset: Math.random() * Math.PI * 2,
      value: type === 'coin' ? 1 : type === 'crate' ? 5 : 0,
    });
  }

  // ---------------------------------------------------------------- Enemy AI
  for (const obs of s.obstacles) {
    if (obs.hitFlash) obs.hitFlash = Math.max(0, obs.hitFlash - dt * 5);
    if (obs.type !== 'boat' || obs.vx === undefined || obs.vy === undefined) continue;
    if (obs.dummy) { obs.rotation += Math.sin(s.time * 0.7) * 0.05 * dt; continue; }

    let ward: Village | null = null;
    for (const v of villages) {
      if (dist(obs.x, obs.y, v.x, v.y) < v.radius + LANTERN_WARD) { ward = v; break; }
    }
    const t = approach(0.05, dt);
    const d = dist(obs.x, obs.y, s.boatX, s.boatY);
    if (ward) {
      const away = Math.atan2(obs.y - ward.y, obs.x - ward.x);
      obs.vx = lerp(obs.vx, Math.cos(away) * 1.4, t);
      obs.vy = lerp(obs.vy, Math.sin(away) * 1.4, t);
      obs.rotation = Math.atan2(obs.vy, obs.vx);
    } else if (d < CHASE_RANGE) {
      const angleToPlayer = Math.atan2(s.boatY - obs.y, s.boatX - obs.x);
      const pursuitStrength = 1 - d / CHASE_RANGE;
      const speed = CHASE_SPEED * (0.5 + pursuitStrength * 0.5);
      obs.vx = lerp(obs.vx, Math.cos(angleToPlayer) * speed, t);
      obs.vy = lerp(obs.vy, Math.sin(angleToPlayer) * speed, t);
      obs.rotation = Math.atan2(obs.vy, obs.vx);
    } else if (chance(0.3, dt)) {
      const newAngle = Math.random() * Math.PI * 2;
      const speed = Math.max(0.8, Math.sqrt(obs.vx * obs.vx + obs.vy * obs.vy));
      obs.vx = Math.cos(newAngle) * speed;
      obs.vy = Math.sin(newAngle) * speed;
      obs.rotation = newAngle;
    }
    obs.x += obs.vx * dt * LEGACY_FPS;
    obs.y += obs.vy * dt * LEGACY_FPS;
  }

  s.obstacles = s.obstacles.filter(o => o.dummy || dist(o.x, o.y, s.boatX, s.boatY) < 1300);
  s.collectibles = s.collectibles.filter(c => !c.collected && dist(c.x, c.y, s.boatX, s.boatY) < 1300);

  // ---------------------------------------------------------------- Collisions
  const destroyed = new Set<Obstacle>();
  for (const obs of s.obstacles) {
    if (obs.dummy) continue;
    const d = dist(obs.x, obs.y, s.boatX, s.boatY);
    const hitRadius = obs.type === 'storm' ? obs.radius * 0.6 : obs.radius;
    if (d >= hitRadius + 12) continue;

    // Ramming: hitting an enemy boat while boosted sinks it instead of hurting the player.
    if (obs.type === 'boat' && boosted) {
      obs.health = (obs.health ?? 2) - 2;
      obs.hitFlash = 1;
      s.boatSpeed *= 0.85;
      s.shake = Math.max(s.shake, 6);
      burst(s, obs.x, obs.y, 12, '#e8c368', 2.5, 0.6);
      if (obs.health <= 0) destroyed.add(obs);
      continue;
    }

    if (s.invulnTimer <= 0) {
      s.health -= 1;
      s.invulnTimer = 1.5;
      s.damageFlash = 1;
      s.shake = Math.max(s.shake, 10);
      const knockAngle = Math.atan2(s.boatY - obs.y, s.boatX - obs.x);
      s.boatX += Math.cos(knockAngle) * 30;
      s.boatY += Math.sin(knockAngle) * 30;
      s.boatSpeed *= 0.3;
      burst(s, s.boatX, s.boatY, 12, s.health <= 0 ? '#8a3030' : '#9a8460', 2, 0.8);
      burst(s, s.boatX, s.boatY, 8, 'rgba(210,235,245,1)', 1.6, 0.6);
      floater(s, s.boatX, s.boatY - 24, s.health > 0 ? 'HULL HIT' : 'SINKING', '#ff7a6a');
      if (s.health <= 0) { s.gameOver = true; break; }
    }
  }

  // Cannonballs: move, expire, and check hits against solid obstacles.
  // Rocks stop a shot but only boats take damage.
  const spent = new Set<Projectile>();
  for (const p of s.projectiles) {
    p.x += p.vx * dt * LEGACY_FPS;
    p.y += p.vy * dt * LEGACY_FPS;
    p.life -= dt;
    if (Math.random() < dt * 40) {
      s.particles.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.35, maxLife: 0.35, size: 2, color: 'rgba(140,140,150,1)', alpha: 1, type: 'smoke' });
    }
    if (p.life <= 0) {
      spent.add(p);
      burst(s, p.x, p.y, 6, 'rgba(200,230,240,1)', 1, 0.45); // splash where it lands
      continue;
    }
    for (const obs of s.obstacles) {
      if (destroyed.has(obs) || obs.type === 'storm') continue;
      if (dist(p.x, p.y, obs.x, obs.y) >= obs.radius + 4) continue;
      spent.add(p);
      burst(s, p.x, p.y, 8, obs.type === 'boat' ? '#ffcf70' : '#7a7a7a', 2, 0.4, 'spark');
      if (obs.type === 'boat') {
        obs.health = (obs.health ?? 2) - 1;
        obs.hitFlash = 1;
        if (obs.health <= 0) destroyed.add(obs);
      }
      break;
    }
  }
  if (spent.size > 0) s.projectiles = s.projectiles.filter(p => !spent.has(p));

  if (destroyed.size > 0) {
    for (const obs of destroyed) {
      s.ramKills += 1;
      s.wrecks.push({ x: obs.x, y: obs.y, rotation: obs.rotation, age: 0 });
      s.shake = Math.max(s.shake, 6);
      burst(s, obs.x, obs.y, 14, '#ff9a4a', 2.6, 0.5, 'spark');
      burst(s, obs.x, obs.y, 10, 'rgba(120,120,128,1)', 1, 1.1, 'smoke', 3);
      floater(s, obs.x, obs.y - 20, obs.dummy ? 'TARGET SUNK!' : 'SUNK!', '#ffcf70', 9);
      // Salvage: sinking a wake-ship scatters what it was carrying.
      if (!obs.dummy) {
        for (let i = 0; i < 2; i++) {
          const a = Math.random() * Math.PI * 2;
          s.collectibles.push({
            x: obs.x + Math.cos(a) * 14, y: obs.y + Math.sin(a) * 14,
            type: 'coin', collected: false, bobOffset: Math.random() * 6, value: 1,
          });
        }
      }
    }
    s.obstacles = s.obstacles.filter(o => !destroyed.has(o));
  }

  // ---------------------------------------------------------------- Pickups
  for (const col of s.collectibles) {
    if (col.collected) continue;
    const d = dist(col.x, col.y, s.boatX, s.boatY);
    // Gentle magnet so near-misses still count — feels much better.
    if (d < 85 && d > 1) {
      const pullPx = (1 - d / 85) * 5 * dt * LEGACY_FPS;
      col.x += (s.boatX - col.x) / d * pullPx;
      col.y += (s.boatY - col.y) / d * pullPx;
    }
    if (d >= 30) continue;
    col.collected = true;
    if (col.type === 'coin') {
      s.coins += 1;
      floater(s, col.x, col.y - 10, '+1', '#f2d27a');
    } else if (col.type === 'crate') {
      s.coins += 5;
      floater(s, col.x, col.y - 10, '+5', '#f2d27a', 9);
    } else if (col.type === 'boost') {
      s.speedBoostTimer = 3.2;
      s.boostsCollected += 1;
      floater(s, col.x, col.y - 10, 'BOOST!', '#7fe3e3', 9);
    } else if (col.type === 'repair') {
      if (s.health < s.maxHealth) {
        s.health += 1;
        floater(s, col.x, col.y - 10, '+1 HULL', '#ff9a8a', 9);
      } else {
        s.coins += 3;
        floater(s, col.x, col.y - 10, '+3', '#f2d27a');
      }
      s.repairs += 1;
    }
    const color = col.type === 'coin' || col.type === 'crate' ? '#f2d27a' : col.type === 'boost' ? '#7fe3e3' : '#ff9a8a';
    burst(s, col.x, col.y, 8, color, 1.2, 0.6, 'collect');
  }

  // ---------------------------------------------------------------- Particles, floaters, wrecks
  s.particles = s.particles.filter(p => {
    p.x += p.vx * dt * LEGACY_FPS;
    p.y += p.vy * dt * LEGACY_FPS;
    p.life -= dt;
    p.alpha = clamp(p.life / p.maxLife, 0, 1);
    if (p.type === 'splash') p.vy += 2 * dt;
    if (p.type === 'foam' || p.type === 'smoke') { p.vx *= Math.exp(-2 * dt); p.vy *= Math.exp(-2 * dt); }
    if (p.type === 'smoke') p.size += dt * 6;
    return p.life > 0;
  });
  if (s.particles.length > 260) s.particles = s.particles.slice(-260);

  s.floaters = s.floaters.filter(f => { f.y -= 22 * dt; f.life -= dt; return f.life > 0; });
  s.wrecks = s.wrecks.filter(w => { w.age += dt; return w.age < 2.4; });

  return s;
}

// ============================================================================
// RENDERER
// ============================================================================

/** World→screen scale. Scales with the window so the boat isn't a speck on big screens. */
export function getViewScale(canvasW: number, canvasH: number) {
  return clamp(Math.min(canvasW, canvasH) / 560, 1, 2.4);
}

export interface RenderOptions {
  missionTarget?: { x: number; y: number; radius: number; label: string };
  discoveredIds?: string[];
  villages?: Village[];
  /** Hide the player's boat (menu backdrop uses its own). */
  hideBoat?: boolean;
}

let lightCanvas: HTMLCanvasElement | null = null;
function getLightCanvas(w: number, h: number) {
  if (!lightCanvas) lightCanvas = document.createElement('canvas');
  if (lightCanvas.width !== w || lightCanvas.height !== h) { lightCanvas.width = w; lightCanvas.height = h; }
  return lightCanvas;
}

let vignetteCache: { w: number; h: number; g: CanvasGradient } | null = null;

export function renderGame(
  ctx: CanvasRenderingContext2D, state: GameState, skin: BoatSkin, canvasW: number, canvasH: number,
  missionTarget?: { x: number; y: number; radius: number; label: string }, discoveredIds?: string[], villages: Village[] = VILLAGES,
  opts: Omit<RenderOptions, 'missionTarget' | 'discoveredIds' | 'villages'> = {},
) {
  const { cameraX, cameraY, time } = state;
  const scale = getViewScale(canvasW, canvasH) * state.cameraZoom;
  const shakeX = state.shake ? (Math.random() - 0.5) * 2 * state.shake : 0;
  const shakeY = state.shake ? (Math.random() - 0.5) * 2 * state.shake : 0;
  const isDiscovered = (v: Village) => v.id === 'haven' || !!discoveredIds?.includes(v.id);

  const worldTransform = () => {
    ctx.translate(canvasW / 2 + shakeX, canvasH / 2 + shakeY);
    ctx.scale(scale, scale);
    ctx.translate(-cameraX, -cameraY);
  };

  ctx.imageSmoothingEnabled = false;
  ctx.save();
  ctx.clearRect(0, 0, canvasW, canvasH);
  worldTransform();

  const viewW = canvasW / scale, viewH = canvasH / scale;
  drawWater(ctx, cameraX, cameraY, viewW, viewH, time, state.event, villages);

  for (const v of villages) drawVillage(ctx, v, time, isDiscovered(v));
  if (missionTarget) drawMissionBeacon(ctx, missionTarget, time);

  for (const w of state.wrecks) drawWreck(ctx, w, time);
  drawWakeTrail(ctx, state.wakeTrail, skin);
  for (const p of state.particles) {
    if (p.type !== 'foam') continue;
    ctx.globalAlpha = p.alpha * 0.55;
    ctx.fillStyle = p.color;
    ctx.fillRect(px(p.x - 1), px(p.y - 1), 2, 2);
  }
  ctx.globalAlpha = 1;

  for (const col of state.collectibles) if (!col.collected) drawCollectible(ctx, col, time);
  for (const obs of state.obstacles) drawObstacle(ctx, obs, time);
  for (const p of state.projectiles) drawProjectile(ctx, p);

  if (!state.gameOver && !opts.hideBoat) {
    const showBoat = state.invulnTimer <= 0 || Math.floor(state.time * 10) % 2 === 0;
    if (showBoat) drawPixelBoat(ctx, state, skin, time);
  }

  for (const p of state.particles) {
    if (p.type === 'foam' || p.type === 'wake') continue;
    ctx.globalAlpha = p.type === 'smoke' ? p.alpha * 0.45 : p.alpha;
    ctx.fillStyle = p.color;
    const sz = p.type === 'smoke' ? p.size : px(p.size * (0.5 + p.alpha * 0.5));
    ctx.fillRect(px(p.x - sz / 2), px(p.y - sz / 2), px(sz), px(sz));
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // ---- Lighting: a dark sea pierced by lanterns ----
  drawLighting(ctx, state, villages, isDiscovered, scale, canvasW, canvasH, shakeX, shakeY, missionTarget, opts.hideBoat);

  // ---- Labels and floating text sit above the darkness so they stay readable ----
  ctx.save();
  worldTransform();
  for (const v of villages) {
    const discovered = isDiscovered(v);
    drawLabel(ctx, discovered ? v.name.toUpperCase() : '???', v.x, v.y - 64, 8, discovered ? 'hsl(40, 30%, 92%)' : 'hsla(0, 0%, 70%, 0.7)');
  }
  if (missionTarget) {
    drawLabel(ctx, missionTarget.label, px(missionTarget.x), px(missionTarget.y - missionTarget.radius - 12), 10, '#8fe6e6');
  }
  for (const obs of state.obstacles) {
    if (obs.type !== 'boat' || obs.health === undefined || obs.health >= 2) continue;
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = i < obs.health ? '#ff5a4a' : 'rgba(80,40,40,0.8)';
      ctx.fillRect(px(obs.x - 5 + i * 6), px(obs.y - obs.radius - 8), 4, 3);
    }
  }
  for (const f of state.floaters) {
    ctx.globalAlpha = clamp(f.life / f.maxLife * 1.6, 0, 1);
    drawLabel(ctx, f.text, px(f.x), px(f.y), f.size, f.color);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // ---- Screen-space weather & post effects ----
  if (state.event === 'storm') drawRain(ctx, canvasW, canvasH, time, state.wind.direction);
  if (state.lightning > 0) {
    ctx.fillStyle = `rgba(205,215,255,${state.lightning * 0.28})`;
    ctx.fillRect(0, 0, canvasW, canvasH);
    if (state.lightning > 0.75) drawBolt(ctx, canvasW, canvasH, state.lightningStrikes);
  }

  if (!vignetteCache || vignetteCache.w !== canvasW || vignetteCache.h !== canvasH) {
    const g = ctx.createRadialGradient(canvasW / 2, canvasH / 2, Math.min(canvasW, canvasH) * 0.35, canvasW / 2, canvasH / 2, Math.max(canvasW, canvasH) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.6)');
    vignetteCache = { w: canvasW, h: canvasH, g };
  }
  ctx.fillStyle = vignetteCache.g;
  ctx.fillRect(0, 0, canvasW, canvasH);

  const lowHealth = !state.gameOver && state.health === 1 && state.maxHealth > 1;
  const redAlpha = state.damageFlash * 0.35 + (lowHealth ? 0.12 + Math.sin(time * 5) * 0.06 : 0);
  if (redAlpha > 0.01) {
    const g = ctx.createRadialGradient(canvasW / 2, canvasH / 2, Math.min(canvasW, canvasH) * 0.25, canvasW / 2, canvasH / 2, Math.max(canvasW, canvasH) * 0.7);
    g.addColorStop(0, 'rgba(160,20,20,0)');
    g.addColorStop(1, `rgba(160,20,20,${clamp(redAlpha * 2, 0, 0.8)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvasW, canvasH);
  }

  drawScanlines(ctx, canvasW, canvasH);
}

function drawLighting(
  ctx: CanvasRenderingContext2D, state: GameState, villages: Village[], isDiscovered: (v: Village) => boolean,
  scale: number, cw: number, ch: number, shakeX: number, shakeY: number,
  missionTarget?: { x: number; y: number; radius: number }, hideBoat?: boolean,
) {
  const lc = getLightCanvas(cw, ch);
  const l = lc.getContext('2d');
  if (!l) return;
  const darkness = state.event === 'storm' ? 0.7 : state.event === 'calm' ? 0.45 : 0.56;
  l.globalCompositeOperation = 'source-over';
  l.clearRect(0, 0, cw, ch);
  l.fillStyle = `rgba(2,4,10,${darkness})`;
  l.fillRect(0, 0, cw, ch);
  l.globalCompositeOperation = 'destination-out';

  const sx = (wx: number) => cw / 2 + shakeX + (wx - state.cameraX) * scale;
  const sy = (wy: number) => ch / 2 + shakeY + (wy - state.cameraY) * scale;
  const punch = (wx: number, wy: number, r: number, strength: number) => {
    const x = sx(wx), y = sy(wy), R = r * scale;
    if (x < -R || y < -R || x > cw + R || y > ch + R) return;
    const g = l.createRadialGradient(x, y, 0, x, y, R);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(0.5, `rgba(0,0,0,${strength * 0.65})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    l.fillStyle = g;
    l.fillRect(x - R, y - R, R * 2, R * 2);
  };

  const flicker = 0.94 + Math.sin(state.time * 9) * 0.03 + Math.sin(state.time * 23) * 0.02;
  if (!hideBoat && !state.gameOver) punch(state.boatX, state.boatY, 290 * flicker, 1);
  // With no boat lantern (title-screen backdrop), a wide pool of moonlight instead.
  if (hideBoat) punch(state.cameraX, state.cameraY, 620, 0.8);
  for (const v of villages) punch(v.x, v.y - 18, isDiscovered(v) ? 300 : 200, isDiscovered(v) ? 1 : 0.7);
  for (const o of state.obstacles) {
    if (o.type === 'boat') punch(o.x + Math.cos(o.rotation) * 10, o.y + Math.sin(o.rotation) * 10, 70, 0.55);
  }
  for (const c of state.collectibles) {
    if (c.collected) continue;
    const r = c.type === 'boost' ? 55 : c.type === 'repair' ? 45 : c.type === 'crate' ? 32 : 26;
    punch(c.x, c.y, r, 0.6);
  }
  for (const p of state.projectiles) punch(p.x, p.y, 34, 0.7);
  for (const w of state.wrecks) punch(w.x, w.y, 90 * Math.max(0, 1 - w.age / 1.2), 0.8);
  if (missionTarget) punch(missionTarget.x, missionTarget.y, 140, 0.5);
  l.globalCompositeOperation = 'source-over';
  ctx.drawImage(lc, 0, 0);

  // Warm/red glows on top, additive.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = (wx: number, wy: number, r: number, color: string) => {
    const x = sx(wx), y = sy(wy), R = r * scale;
    if (x < -R || y < -R || x > cw + R || y > ch + R) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, R);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - R, y - R, R * 2, R * 2);
  };
  if (!hideBoat && !state.gameOver) {
    glow(state.boatX - Math.cos(state.boatAngle) * 15, state.boatY - Math.sin(state.boatAngle) * 15, 150 * flicker, 'rgba(255,170,80,0.13)');
  }
  for (const o of state.obstacles) {
    if (o.type === 'boat') glow(o.x + Math.cos(o.rotation) * 10, o.y + Math.sin(o.rotation) * 10, o.dummy ? 30 : 46, o.dummy ? 'rgba(255,220,140,0.15)' : 'rgba(255,50,30,0.22)');
  }
  for (const c of state.collectibles) {
    if (c.collected) continue;
    if (c.type === 'boost') glow(c.x, c.y, 40, 'rgba(80,230,230,0.18)');
    else if (c.type === 'coin') glow(c.x, c.y, 18, 'rgba(255,210,100,0.12)');
    else if (c.type === 'repair') glow(c.x, c.y, 30, 'rgba(255,120,110,0.14)');
  }
  for (const w of state.wrecks) {
    if (w.age < 0.8) glow(w.x, w.y, 80 * (1 - w.age / 0.8), 'rgba(255,140,60,0.35)');
  }
  ctx.restore();
}

function drawScanlines(ctx: CanvasRenderingContext2D, cw: number, ch: number) {
  ctx.fillStyle = 'rgba(0,0,0,0.035)';
  for (let y = 0; y < ch; y += 3) ctx.fillRect(0, y, cw, 1);
}

function drawRain(ctx: CanvasRenderingContext2D, cw: number, ch: number, time: number, windDir: number) {
  const slant = Math.cos(windDir) * 6;
  ctx.save();
  ctx.strokeStyle = 'rgba(160,180,210,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const n = Math.floor((cw * ch) / 9000);
  for (let i = 0; i < n; i++) {
    const speed = 700 + hash(i) * 400;
    const x = ((hash(i + 0.5) * cw + time * slant * 40) % cw + cw) % cw;
    const y = ((hash(i + 0.25) * ch + time * speed) % ch);
    ctx.moveTo(x, y);
    ctx.lineTo(x + slant, y + 12);
  }
  ctx.stroke();
  ctx.restore();
}

function drawBolt(ctx: CanvasRenderingContext2D, cw: number, ch: number, seed: number) {
  ctx.save();
  ctx.strokeStyle = 'rgba(235,240,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  let x = hash(seed) * cw, y = 0;
  ctx.moveTo(x, y);
  for (let i = 1; i < 9; i++) {
    x += (hash(seed + i) - 0.5) * 60;
    y += ch * 0.06;
    ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawWater(ctx: CanvasRenderingContext2D, cx: number, cy: number, viewW: number, viewH: number, time: number, event: string, villages: Village[]) {
  const w = viewW + 120, h = viewH + 120;
  const left = cx - w / 2, top = cy - h / 2;

  ctx.fillStyle = event === 'storm' ? '#08101a' : '#0b1622';
  ctx.fillRect(left, top, w, h);

  // Broad, slow patches of lighter water so the sea isn't one flat colour
  const cell = 220;
  const cx0 = Math.floor(left / cell) * cell, cy0 = Math.floor(top / cell) * cell;
  for (let y = cy0; y < top + h; y += cell) {
    for (let x = cx0; x < left + w; x += cell) {
      const k = hash(x * 0.011 + y * 0.017);
      if (k < 0.55) continue;
      const ox = Math.sin(time * 0.15 + k * 10) * 30, oy = Math.cos(time * 0.12 + k * 7) * 20;
      const r = 90 + k * 80;
      const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      g.addColorStop(0, 'rgba(40,80,105,0.12)');
      g.addColorStop(1, 'rgba(40,80,105,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }

  // Two layers of pixel wavelets drifting at different speeds
  const layer = (spacing: number, speed: number, color: string, len: number, threshold: number) => {
    ctx.fillStyle = color;
    const startX = Math.floor(left / spacing) * spacing;
    const startY = Math.floor(top / spacing) * spacing;
    for (let y = startY; y < top + h; y += spacing) {
      for (let x = startX; x < left + w; x += spacing) {
        const jitter = hash(x * 0.37 + y * 1.13) * spacing * 0.6;
        const v = Math.sin((x + time * speed) * 0.03 + y * 0.021 + jitter);
        if (v > threshold) ctx.fillRect(px(x + jitter), px(y + v * 3), len, 1);
      }
    }
  };
  layer(32, 18, event === 'storm' ? 'rgba(70,95,120,0.45)' : 'rgba(60,100,125,0.40)', 5, 0.35);
  layer(48, -10, 'rgba(110,150,170,0.22)', 3, 0.6);

  // Moonlit glints
  ctx.fillStyle = 'rgba(170,200,215,0.35)';
  for (let i = 0; i < 26; i++) {
    const gx = left + hash(i * 3.1) * w;
    const gy = top + hash(i * 7.7) * h;
    if (Math.sin(time * 2.2 + i * 1.7) > 0.85) ctx.fillRect(px(gx), px(gy), 2, 1);
  }

  // Shallows around every port: lighter water ring so coasts read at a glance
  for (const v of villages) {
    if (Math.abs(v.x - cx) > w || Math.abs(v.y - cy) > h) continue;
    const g = ctx.createRadialGradient(v.x, v.y - 20, 30, v.x, v.y - 20, 170);
    g.addColorStop(0, 'rgba(70,120,130,0.22)');
    g.addColorStop(1, 'rgba(70,120,130,0)');
    ctx.fillStyle = g;
    ctx.fillRect(v.x - 170, v.y - 190, 340, 340);
  }
}

function drawWakeTrail(ctx: CanvasRenderingContext2D, trail: GameState['wakeTrail'], skin: BoatSkin) {
  if (trail.length < 2) return;
  const color = skin.trail?.glowColor || 'rgba(150,200,225,1)';
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1], b = trail[i];
    if (dist(a.x, a.y, b.x, b.y) > 40) continue; // gap (e.g. after a knock-back)
    const alpha = Math.max(0, 1 - b.age / 2);
    ctx.globalAlpha = alpha * (skin.trail ? 0.9 : 0.3);
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, b.width * alpha);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
}

function sailSegmentColor(skin: BoatSkin, t: number, i: number): string {
  const style = skin.sailStyle;
  if (!style || style.pattern === 'solid') return style?.colors[0] && style.id !== 'plain' ? style.colors[0] : skin.sailColor;
  if (style.pattern === 'striped') return style.colors[i % 2];
  if (style.pattern === 'checkered') return style.colors[(i >> 1) % 2];
  // gradient: pick the nearer endpoint in 3 bands — keeps the pixel look
  return t < 0.34 ? style.colors[0] : t < 0.67 ? mixHex(style.colors[0], style.colors[1]) : style.colors[1];
}

function mixHex(a: string, b: string) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = ((pa >> 16) + (pb >> 16)) >> 1, g = (((pa >> 8) & 255) + ((pb >> 8) & 255)) >> 1, bl = ((pa & 255) + (pb & 255)) >> 1;
  return `rgb(${r},${g},${bl})`;
}

/**
 * Top-down pixel sailboat. The boom swings to the leeward side and the sail
 * fills with the wind, so you can read the wind straight off your own boat.
 */
export function drawPixelBoat(ctx: CanvasRenderingContext2D, state: GameState, skin: BoatSkin, time: number) {
  const { boatX, boatY, boatAngle, boatSpeed, wind } = state;
  const bob = Math.sin(time * 2) * 0.8;

  // Shadow on the water
  ctx.save();
  ctx.translate(px(boatX + 3), px(boatY + 4));
  ctx.rotate(boatAngle);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-16, -5, 34, 10);
  ctx.restore();

  ctx.save();
  ctx.translate(px(boatX), px(boatY + bob));
  ctx.rotate(boatAngle);

  // Hull, drawn column by column from stern (-16) to bow (+21) so it tapers
  // to a real point instead of being a plank.
  const halfW = (x: number) => (x < -13 ? 4 : x < 6 ? 6 : Math.max(1, Math.round(6 - (x - 6) * 0.36)));
  ctx.fillStyle = 'rgba(10,8,6,0.95)';
  for (let x = -17; x <= 22; x++) { const h = halfW(Math.min(x, 21)) + 1; ctx.fillRect(x, -h, 1, h * 2); }
  ctx.fillStyle = skin.hullColor;
  for (let x = -16; x <= 21; x++) { const h = halfW(x); ctx.fillRect(x, -h, 1, h * 2); }
  // Deck planking (inset from the hull)
  ctx.fillStyle = 'rgba(255,235,200,0.2)';
  for (let x = -13; x <= 15; x++) { const h = halfW(x) - 2; if (h > 0) ctx.fillRect(x, -h, 1, h * 2); }
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  for (let x = -11; x < 14; x += 4) { const h = halfW(x) - 2; ctx.fillRect(x, -h, 1, h * 2); }
  // Gunwale light on the port rail, shade on starboard
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let x = -15; x <= 19; x++) ctx.fillRect(x, -halfW(x), 1, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let x = -15; x <= 19; x++) ctx.fillRect(x, halfW(x) - 1, 1, 1);
  // Accent: transom band and bow cap
  ctx.fillStyle = skin.accentColor;
  ctx.fillRect(-16, -4, 1, 8);
  ctx.fillRect(19, -1, 2, 2);
  // Wheel / helm near the stern
  ctx.fillStyle = 'rgba(40,25,15,0.9)';
  ctx.fillRect(-11, -1, 3, 2);

  // Boom + sail. relWind: where the wind blows, relative to the bow.
  const relWind = wrapAngle((wind?.direction ?? 0) - boatAngle);
  const side = Math.sin(relWind) >= 0 ? 1 : -1;
  const swing = 0.18 + (1 - Math.abs(relWind) / Math.PI) * 1.15;
  const mastX = 5;
  const boomLen = 19;
  const bx = -Math.cos(swing), by = Math.sin(swing) * side;
  const fill = clamp(0.4 + (wind?.strength ?? 0.5) * 0.5 + Math.abs(boatSpeed) * 0.15, 0.4, 1.1);
  const flutter = Math.sin(time * 6) * 0.6;
  // Unit normal to the boom, pointing to leeward: the side the cloth bellies out.
  const nx = Math.sin(swing), ny = side * Math.cos(swing);
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ax = mastX + bx * boomLen * t, ay = by * boomLen * t;
    const bulge = Math.sin(t * Math.PI) * (7.5 + flutter) * fill;
    ctx.fillStyle = sailSegmentColor(skin, t, Math.floor(i / 2));
    const cells = Math.max(1, Math.ceil(bulge / 1.2));
    for (let k = 0; k <= cells; k++) {
      const f = (k / cells) * bulge;
      ctx.fillRect(Math.round(ax + nx * f), Math.round(ay + ny * f), 2, 2);
    }
  }
  // Leech (trailing edge) shading so the sail reads as a curved surface
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const bulge = Math.sin(t * Math.PI) * (7.5 + flutter) * fill;
    ctx.fillRect(Math.round(mastX + bx * boomLen * t + nx * bulge), Math.round(by * boomLen * t + ny * bulge), 2, 1);
  }
  // Boom
  ctx.fillStyle = skin.mastColor;
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    ctx.fillRect(px(mastX + bx * boomLen * t), px(by * boomLen * t), 2, 2);
  }
  // Mast
  ctx.fillStyle = '#1a120c';
  ctx.fillRect(mastX - 2, -2, 4, 4);
  ctx.fillStyle = skin.mastColor;
  ctx.fillRect(mastX - 1, -1, 2, 2);
  // Pennant streams downwind from the masthead
  ctx.fillStyle = skin.accentColor;
  for (let i = 1; i <= 3; i++) {
    const wob = Math.sin(time * 8 + i) * 0.6;
    ctx.fillRect(px(mastX + Math.cos(relWind) * i * 2.5 - Math.sin(relWind) * wob), px(Math.sin(relWind) * i * 2.5 + Math.cos(relWind) * wob), 2, 2);
  }
  // Stern lantern
  const lf = 0.75 + Math.sin(time * 9) * 0.15 + Math.sin(time * 23) * 0.1;
  ctx.fillStyle = `rgba(255,200,110,${lf})`;
  ctx.fillRect(-16, -1, 2, 2);

  ctx.restore();
}

export function drawObstacle(ctx: CanvasRenderingContext2D, obs: Obstacle, time: number) {
  ctx.save();
  ctx.translate(px(obs.x), px(obs.y));

  if (obs.type === 'rock') {
    const r = Math.max(6, px(obs.radius * 0.85));
    const seed = Math.round(obs.x * 0.13 + obs.y * 0.71);
    // Foam ring
    ctx.fillStyle = 'rgba(175,205,220,0.5)';
    const ringR = r + 4;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + time * 0.25;
      if (Math.sin(time * 2 + i * 1.7) > -0.2) ctx.fillRect(px(Math.cos(a) * ringR) - 1, px(Math.sin(a) * ringR * 0.8), 3, 1);
    }
    // Shadow
    ctx.fillStyle = '#14171c';
    ctx.fillRect(-r + 2, -r + 4, r * 2, r * 2 - 2);
    // Body: a few overlapping blocks for an irregular silhouette
    const blocks = 3 + Math.floor(hash(seed) * 3);
    for (let b = 0; b < blocks; b++) {
      const bw = px(r * (0.9 + hash(seed + b) * 0.8));
      const bh = px(r * (0.8 + hash(seed + b + 9) * 0.7));
      const ox = px((hash(seed + b * 3) - 0.5) * r);
      const oy = px((hash(seed + b * 5) - 0.5) * r * 0.8);
      ctx.fillStyle = '#3c424b';
      ctx.fillRect(ox - bw / 2, oy - bh / 2, bw, bh);
      ctx.fillStyle = '#59616c';
      ctx.fillRect(ox - bw / 2, oy - bh / 2, bw, 2);
      ctx.fillRect(ox - bw / 2, oy - bh / 2, 2, bh - 2);
      ctx.fillStyle = '#272b31';
      ctx.fillRect(ox - bw / 2, oy + bh / 2 - 2, bw, 2);
    }
    // Moss / barnacle specks
    ctx.fillStyle = 'rgba(90,120,90,0.7)';
    ctx.fillRect(px(-r * 0.3), px(-r * 0.2), 2, 2);
    ctx.fillRect(px(r * 0.2), px(r * 0.1), 2, 1);
  } else if (obs.type === 'boat') {
    ctx.rotate(obs.rotation);
    const flash = (obs.hitFlash ?? 0) > 0.5;
    if (obs.dummy) {
      // Practice hulk: weathered grey hull, a red target pennant.
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(-12, -3, 26, 9);
      ctx.fillStyle = flash ? '#ffffff' : '#5d5a55';
      ctx.fillRect(-13, -5, 26, 10);
      ctx.fillRect(13, -3, 3, 6);
      ctx.fillStyle = flash ? '#ffffff' : '#7b7770';
      ctx.fillRect(-11, -3, 22, 6);
      ctx.fillStyle = '#d94a3a';
      ctx.fillRect(-2, -2, 4, 4);
      ctx.fillStyle = '#f3e7cf';
      ctx.fillRect(-1, -1, 2, 2);
    } else {
      // Wake-ship: black hull, ragged sail, a single red lantern for an eye.
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(-12, -3, 28, 9);
      ctx.fillStyle = flash ? '#ffffff' : '#120c10';
      ctx.fillRect(-14, -5, 28, 10);
      ctx.fillRect(14, -3, 3, 6);
      ctx.fillRect(17, -1, 2, 2);
      ctx.fillStyle = flash ? '#ffffff' : '#2b1a1e';
      ctx.fillRect(-12, -3, 24, 6);
      // ribs
      ctx.fillStyle = 'rgba(120,60,60,0.35)';
      for (let x = -10; x < 11; x += 4) ctx.fillRect(x, -3, 1, 6);
      // tattered sail swung to one side
      ctx.fillStyle = flash ? '#ffffff' : '#4a1c1c';
      for (let i = 0; i < 7; i++) {
        if (i === 3) continue; // a hole
        const sway = Math.sin(time * 3 + i + obs.x) * 1;
        ctx.fillRect(2 - i * 2, 2 + px(Math.sin(i / 6 * Math.PI) * 5 + sway), 2, 2 + (i % 2));
      }
      ctx.fillStyle = '#2a1414';
      ctx.fillRect(1, -1, 3, 3);
      // the eye
      const eye = 0.75 + Math.sin(time * 5 + obs.x) * 0.25;
      ctx.fillStyle = `rgba(255,70,40,${eye})`;
      ctx.fillRect(12, -1, 3, 3);
      ctx.fillStyle = `rgba(255,200,150,${eye})`;
      ctx.fillRect(13, 0, 1, 1);
    }
  } else if (obs.type === 'storm') {
    // Maelstrom: spiralling arms of churned water around a black eye.
    const r = obs.radius * 1.6;
    for (let arm = 0; arm < 4; arm++) {
      for (let i = 0; i < 18; i++) {
        const t = i / 18;
        const a = time * 1.8 + arm * (Math.PI / 2) + t * 5;
        const rr = r * (1 - t * 0.9);
        ctx.fillStyle = `rgba(130,180,200,${0.12 + t * 0.4})`;
        ctx.fillRect(px(Math.cos(a) * rr), px(Math.sin(a) * rr), 3, 2);
      }
    }
    ctx.fillStyle = 'rgba(2,4,8,0.85)';
    ctx.fillRect(-5, -5, 10, 10);
    ctx.fillRect(-7, -3, 14, 6);
    ctx.fillRect(-3, -7, 6, 14);
  }
  ctx.restore();
}

function drawWreck(ctx: CanvasRenderingContext2D, w: { x: number; y: number; rotation: number; age: number }, time: number) {
  const t = Math.min(1, w.age / 2);
  ctx.save();
  ctx.translate(px(w.x), px(w.y + t * 4));
  ctx.rotate(w.rotation + t * 0.6);
  ctx.globalAlpha = 1 - t;
  ctx.fillStyle = '#120c10';
  const len = Math.max(4, 28 * (1 - t * 0.7));
  ctx.fillRect(-len / 2, -4, len, 8);
  ctx.fillStyle = '#4a1c1c';
  ctx.fillRect(-3, -6, 4, 4);
  ctx.globalAlpha = 1;
  ctx.restore();
  // bubbles / ripple rings
  ctx.fillStyle = `rgba(190,220,235,${0.5 * (1 - t)})`;
  const ring = 8 + w.age * 26;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + time;
    ctx.fillRect(px(w.x + Math.cos(a) * ring), px(w.y + Math.sin(a) * ring * 0.8), 2, 1);
  }
}

function drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile) {
  ctx.save();
  ctx.translate(px(p.x), px(p.y));
  ctx.fillStyle = '#0d0d0d';
  ctx.fillRect(-2, -2, 5, 5);
  ctx.fillStyle = '#6b6b6b';
  ctx.fillRect(-1, -1, 2, 1);
  ctx.restore();
}

export function drawCollectible(ctx: CanvasRenderingContext2D, col: Collectible, time: number) {
  const bob = Math.sin(time * 3 + col.bobOffset) * 1.5;
  ctx.save();
  ctx.translate(px(col.x), px(col.y));

  // Ripple ring on the water beneath
  const rp = (time * 0.8 + col.bobOffset) % 1;
  ctx.fillStyle = `rgba(170,210,225,${0.3 * (1 - rp)})`;
  const rr = 6 + rp * 8;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.fillRect(px(Math.cos(a) * rr), px(Math.sin(a) * rr * 0.6) + 3, 2, 1);
  }

  ctx.translate(0, px(bob));
  if (col.type === 'coin') {
    const spin = Math.abs(Math.cos(time * 3 + col.bobOffset));
    const w = Math.max(2, px(8 * spin));
    ctx.fillStyle = '#7a5a1a';
    ctx.fillRect(-w / 2 - 1, -5, w + 2, 10);
    ctx.fillStyle = '#e8c368';
    ctx.fillRect(-w / 2, -4, w, 8);
    ctx.fillStyle = '#fff1b8';
    if (w > 3) ctx.fillRect(-w / 2 + 1, -3, 1, 3);
    if (Math.sin(time * 5 + col.bobOffset * 3) > 0.92) {
      ctx.fillStyle = '#fffbe6';
      ctx.fillRect(2, -7, 1, 3);
      ctx.fillRect(1, -6, 3, 1);
    }
  } else if (col.type === 'crate') {
    ctx.fillStyle = '#2c1e0e';
    ctx.fillRect(-7, -7, 14, 14);
    ctx.fillStyle = '#8a6434';
    ctx.fillRect(-6, -6, 12, 12);
    ctx.fillStyle = '#5e4220';
    ctx.fillRect(-6, -1, 12, 2);
    ctx.fillRect(-1, -6, 2, 12);
    ctx.fillStyle = '#b08850';
    ctx.fillRect(-6, -6, 12, 1);
    ctx.fillRect(-6, -6, 1, 12);
  } else if (col.type === 'boost') {
    const pulse = 0.7 + Math.sin(time * 6 + col.bobOffset) * 0.3;
    ctx.fillStyle = `rgba(60,200,200,${0.35 * pulse})`;
    ctx.fillRect(-7, -7, 14, 14);
    ctx.fillStyle = '#1d4c4c';
    ctx.fillRect(-4, -7, 8, 14);
    ctx.fillRect(-6, -3, 12, 6);
    ctx.fillStyle = `rgba(130,245,240,${pulse})`;
    ctx.fillRect(-2, -5, 4, 10);
    ctx.fillRect(-4, -1, 8, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-1, -4, 1, 2);
  } else if (col.type === 'repair') {
    // Life ring: white with red quarters
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + time * 0.5;
      ctx.fillStyle = Math.floor(i / 3) % 2 === 0 ? '#f4efe6' : '#d6453a';
      ctx.fillRect(px(Math.cos(a) * 6) - 1, px(Math.sin(a) * 6) - 1, 3, 3);
    }
  }
  ctx.restore();
}

function drawMissionBeacon(ctx: CanvasRenderingContext2D, target: { x: number; y: number; radius: number; label: string }, time: number) {
  // Rotating dashed ring
  const r = px(target.radius);
  ctx.fillStyle = 'rgba(110,220,220,0.55)';
  for (let i = 0; i < 24; i++) {
    if (i % 2) continue;
    const a = (i / 24) * Math.PI * 2 + time * 0.4;
    ctx.fillRect(px(target.x + Math.cos(a) * r) - 1, px(target.y + Math.sin(a) * r) - 1, 3, 3);
  }
  // Expanding pulse
  const p = (time * 0.6) % 1;
  ctx.fillStyle = `rgba(110,220,220,${0.4 * (1 - p)})`;
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    ctx.fillRect(px(target.x + Math.cos(a) * r * p), px(target.y + Math.sin(a) * r * p), 2, 2);
  }
  // Light pillar
  const g = ctx.createLinearGradient(0, target.y - 120, 0, target.y);
  g.addColorStop(0, 'rgba(110,220,220,0)');
  g.addColorStop(1, 'rgba(110,220,220,0.18)');
  ctx.fillStyle = g;
  ctx.fillRect(px(target.x - 4), px(target.y - 120), 8, 120);
  ctx.fillStyle = '#3a8888';
  ctx.fillRect(px(target.x - 3), px(target.y - 3), 6, 6);
  ctx.fillStyle = '#9ff0f0';
  ctx.fillRect(px(target.x - 1), px(target.y - 1), 2, 2);
}

// ============ VILLAGES ============
// Per-vibe glow color for windows/lanterns, and ambient tint
const VIBE_GLOW: Record<Village['vibe'], string> = {
  home: '40, 65%, 58%',
  fishing: '195, 55%, 55%',
  trade: '40, 70%, 60%',
  foggy: '210, 30%, 65%',
  forbidden: '10, 75%, 50%',
};

function drawVillage(ctx: CanvasRenderingContext2D, v: Village, time: number, discovered: boolean) {
  const flicker = 0.75 + Math.sin(time * 3 + v.x * 0.01) * 0.15;
  const glowHsl = VIBE_GLOW[v.vibe] ?? VIBE_GLOW.home;

  // Island: a stepped, slightly irregular ellipse — sand rim, then grass.
  const seed = Math.abs(Math.round(v.x * 0.07 + v.y * 0.13));
  for (let y = -62; y <= 4; y += 2) {
    const t = (y + 29) / 33; // -1..1 across the island's height
    const base = Math.sqrt(Math.max(0, 1 - t * t)) * 76;
    const wob = (hash(seed + y * 0.37) - 0.5) * 8;
    const hw = Math.max(0, base + wob);
    if (hw < 2) continue;
    ctx.fillStyle = discovered ? 'hsl(38, 18%, 26%)' : 'hsl(210, 10%, 16%)';
    ctx.fillRect(px(v.x - hw), px(v.y + y), px(hw * 2), 2);
    const inner = hw - 6;
    if (inner > 2 && y > -58 && y < 0) {
      ctx.fillStyle = discovered ? (v.vibe === 'forbidden' ? 'hsl(15, 12%, 13%)' : 'hsl(110, 16%, 17%)') : 'hsl(210, 10%, 12%)';
      ctx.fillRect(px(v.x - inner), px(v.y + y), px(inner * 2), 2);
    }
  }
  // shoreline foam
  ctx.fillStyle = 'rgba(180,210,220,0.35)';
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    if (Math.sin(time * 2 + i * 1.3) > 0) ctx.fillRect(px(v.x + Math.cos(a) * 80), px(v.y - 29 + Math.sin(a) * 36), 4, 1);
  }

  // Dock (wooden pier extending south)
  ctx.fillStyle = 'hsl(25, 22%, 22%)';
  ctx.fillRect(px(v.x - 8), px(v.y - 6), 16, 26);
  ctx.fillStyle = 'hsl(25, 18%, 14%)';
  for (let y = 0; y < 26; y += 4) ctx.fillRect(px(v.x - 8), px(v.y - 6 + y), 16, 1);
  ctx.fillRect(px(v.x - 10), px(v.y + 18), 3, 5);
  ctx.fillRect(px(v.x + 7), px(v.y + 18), 3, 5);

  // Houses — 3 pixel houses with pitched roofs
  const houses = [
    { x: v.x - 50, y: v.y - 40, w: 22, h: 18 },
    { x: v.x - 12, y: v.y - 46, w: 24, h: 24 },
    { x: v.x + 26, y: v.y - 38, w: 20, h: 16 },
  ];
  for (const h of houses) {
    ctx.fillStyle = discovered ? 'hsl(25, 15%, 17%)' : 'hsl(220, 8%, 11%)';
    ctx.fillRect(px(h.x), px(h.y), h.w, h.h);
    ctx.fillStyle = discovered ? v.color : 'hsl(220, 6%, 15%)';
    ctx.fillRect(px(h.x - 2), px(h.y - 4), h.w + 4, 4);
    ctx.fillRect(px(h.x + 2), px(h.y - 7), h.w - 4, 3);
    ctx.fillStyle = `hsla(${glowHsl}, ${discovered ? flicker : flicker * 0.35})`;
    ctx.fillRect(px(h.x + h.w / 2 - 2), px(h.y + h.h / 2 - 2), 4, 4);
    ctx.fillStyle = 'hsl(25, 20%, 8%)';
    ctx.fillRect(px(h.x + h.w / 2 - 2), px(h.y + h.h - 6), 4, 6);
  }

  // Vibe-specific silhouette accent (only rendered once discovered — a reason to go dock)
  if (discovered) {
    if (v.vibe === 'fishing') {
      ctx.fillStyle = 'hsl(25, 12%, 12%)';
      ctx.fillRect(px(v.x + 50), px(v.y - 30), 2, 14);
      ctx.fillRect(px(v.x + 62), px(v.y - 30), 2, 14);
      ctx.fillRect(px(v.x + 48), px(v.y - 30), 18, 2);
      ctx.fillStyle = 'hsl(200, 20%, 35%)';
      for (let i = 0; i < 3; i++) ctx.fillRect(px(v.x + 51 + i * 5), px(v.y - 28), 2, 6);
    } else if (v.vibe === 'trade') {
      ctx.fillStyle = 'hsl(0, 40%, 32%)';
      ctx.fillRect(px(v.x - 62), px(v.y - 32), 20, 4);
      ctx.fillStyle = 'hsl(25, 15%, 14%)';
      ctx.fillRect(px(v.x - 58), px(v.y - 28), 2, 12);
      ctx.fillRect(px(v.x - 46), px(v.y - 28), 2, 12);
      ctx.fillStyle = 'hsl(30, 30%, 24%)';
      ctx.fillRect(px(v.x + 44), px(v.y - 22), 8, 8);
      ctx.fillRect(px(v.x + 54), px(v.y - 20), 7, 7);
    } else if (v.vibe === 'foggy') {
      ctx.fillStyle = 'hsl(220, 10%, 14%)';
      ctx.fillRect(px(v.x - 3), px(v.y - 76), 6, 32);
      ctx.fillStyle = 'hsl(220, 12%, 20%)';
      ctx.fillRect(px(v.x - 5), px(v.y - 80), 10, 6);
      ctx.fillStyle = `hsla(${glowHsl}, ${flicker})`;
      ctx.fillRect(px(v.x - 1), px(v.y - 74), 2, 4);
    } else if (v.vibe === 'forbidden') {
      ctx.fillStyle = 'hsl(10, 20%, 10%)';
      ctx.fillRect(px(v.x - 62), px(v.y - 50), 2, 14);
      ctx.fillRect(px(v.x - 61), px(v.y - 54), 6, 2);
      ctx.fillRect(px(v.x + 62), px(v.y - 44), 2, 10);
      ctx.fillRect(px(v.x + 60), px(v.y - 48), 5, 2);
    } else if (v.vibe === 'home') {
      ctx.fillStyle = 'hsl(140, 25%, 24%)';
      ctx.fillRect(px(v.x - 16), px(v.y - 24), 8, 2);
      ctx.fillStyle = 'hsl(340, 35%, 45%)';
      ctx.fillRect(px(v.x - 15), px(v.y - 26), 2, 2);
      ctx.fillRect(px(v.x - 11), px(v.y - 26), 2, 2);
    }
  }

  if (discovered && v.vibe === 'foggy') {
    for (let i = 0; i < 4; i++) {
      const fx = v.x - 70 + ((i * 53 + time * 8) % 150);
      ctx.fillStyle = 'rgba(180,190,200,0.06)';
      ctx.fillRect(px(fx), px(v.y - 20 - i * 10), 30, 6);
    }
  }
  if (discovered && v.vibe === 'forbidden') {
    for (let i = 0; i < 8; i++) {
      const ax = v.x - 60 + ((i * 37 + time * 6) % 120);
      const ay = v.y - 70 + ((i * 23 + time * 14) % 70);
      ctx.fillStyle = 'rgba(160,80,50,0.55)';
      ctx.fillRect(px(ax), px(ay), 1, 1);
    }
  }

  // Dock lantern (visible even when undiscovered, so it can be found) + its reflection
  const lanternY = v.y + 16;
  const lanternHsl = discovered ? glowHsl : '210, 15%, 60%';
  ctx.fillStyle = 'hsl(25, 15%, 10%)';
  ctx.fillRect(px(v.x + 9), px(lanternY - 12), 2, 12);
  ctx.fillStyle = `hsla(${lanternHsl}, ${flicker})`;
  ctx.fillRect(px(v.x + 8), px(lanternY - 15), 4, 4);
  for (let i = 0; i < 5; i++) {
    const wob = Math.sin(time * 3 + i) * 2;
    ctx.fillStyle = `hsla(${lanternHsl}, ${0.25 * flicker * (1 - i / 5)})`;
    ctx.fillRect(px(v.x + 8 + wob), px(lanternY + 4 + i * 4), 4, 2);
  }

  // Docking radius (subtle ring)
  ctx.strokeStyle = `hsla(180, 30%, 55%, ${0.18 + Math.sin(time * 1.5) * 0.06})`;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(v.x, v.y, v.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}
