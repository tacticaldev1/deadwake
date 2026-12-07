import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createInitialState, updateGame, InputState } from '../game/engine';
import { BOAT_SKINS } from '../game/shopData';
import { GameState } from '../game/types';

const skin = BOAT_SKINS[0];
const noInput: InputState = { up: false, down: false, left: false, right: false, mouseAngle: null };
const throttle: InputState = { ...noInput, up: true };

// Deterministic Math.random so spawn-dependent tests are repeatable.
function seededRandom(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Holds the world still (no wind, weather, hazards) so only the boat's own physics count. */
function calm(s: GameState) {
  s.wind = { direction: 0, strength: 0, targetDirection: 0, targetStrength: 0 };
  s.event = 'none';
  s.eventTimer = 999;
  s.obstacles = [];
  s.collectibles = [];
  s.health = 99;
}

function sail(hz: number, seconds: number, opts: { boosted?: boolean } = {}) {
  const dt = 1 / hz;
  let s = createInitialState(0, 0);
  let top = 0;
  for (let i = 0; i < Math.round(hz * seconds); i++) {
    calm(s);
    if (opts.boosted) s.speedBoostTimer = 5;
    s = updateGame(s, throttle, dt, skin);
    top = Math.max(top, s.boatSpeed);
  }
  return { distance: s.distance, top };
}

describe('sailing physics', () => {
  let restore: () => void;
  beforeEach(() => {
    const spy = vi.spyOn(Math, 'random').mockImplementation(seededRandom(7));
    restore = () => spy.mockRestore();
  });
  afterEach(() => restore());

  it('covers the same distance at any refresh rate', () => {
    const at60 = sail(60, 10).distance;
    for (const hz of [30, 120, 144, 240]) {
      const d = sail(hz, 10).distance;
      expect(Math.abs(d - at60) / at60).toBeLessThan(0.03);
    }
  });

  it('keeps the original 60fps tuning (≈900px in 10s at full sail)', () => {
    const d = sail(60, 10).distance;
    expect(d).toBeGreaterThan(870);
    expect(d).toBeLessThan(930);
  });

  it('speed boost makes the boat substantially faster', () => {
    const normal = sail(60, 6).top;
    const boosted = sail(60, 6, { boosted: true }).top;
    expect(boosted / normal).toBeGreaterThan(1.5);
  });

  it('spawns pickups at the same rate per second regardless of frame rate', () => {
    const count = (hz: number) => {
      vi.spyOn(Math, 'random').mockImplementation(seededRandom(hz));
      let s = createInitialState(0, 0);
      let spawned = 0;
      for (let i = 0; i < hz * 20; i++) {
        const before = s.collectibles.length;
        s.boatSpeed = 0;
        s = updateGame(s, noInput, 1 / hz, skin);
        spawned += Math.max(0, s.collectibles.length - before);
      }
      return spawned;
    };
    const a = count(60), b = count(144);
    // ~0.9/s for 20s ≈ 18 each; allow Poisson noise but not a 2.4× blow-up.
    expect(b / a).toBeLessThan(1.6);
    expect(b / a).toBeGreaterThan(0.6);
  });

  it('peaceful mode (guided first voyage) spawns no hazards', () => {
    let s = createInitialState(0, 0);
    s.peaceful = true;
    for (let i = 0; i < 60 * 30; i++) s = updateGame(s, noInput, 1 / 60, skin);
    expect(s.obstacles.length).toBe(0);
  });
});

describe('combat and pickups', () => {
  it('two cannonballs sink a wake-ship, which drops salvage', () => {
    let s = createInitialState(0, 0);
    calm(s);
    s.peaceful = true; // no random hazards spawning mid-test
    s.boatAngle = 0;
    s.obstacles = [{ x: 60, y: 0, type: 'boat', radius: 15, rotation: Math.PI, vx: 0, vy: 0, health: 2, dummy: true }];
    for (let shot = 0; shot < 2; shot++) {
      s = updateGame(s, { ...noInput, fire: true }, 1 / 60, skin);
      for (let i = 0; i < 30; i++) s = updateGame(s, noInput, 1 / 60, skin);
    }
    expect(s.ramKills).toBe(1);
    expect(s.obstacles.filter(o => o.dummy).length).toBe(0);
    expect(s.wrecks.length).toBe(1);
  });

  it('a repair kit restores a point of hull', () => {
    let s = createInitialState(0, 0);
    calm(s);
    s.health = 1;
    s.collectibles = [{ x: 5, y: 0, type: 'repair', collected: false, bobOffset: 0, value: 0 }];
    s = updateGame(s, noInput, 1 / 60, skin);
    expect(s.health).toBe(2);
    expect(s.repairs).toBe(1);
  });

  it('enemy boats will not enter a port’s lantern ward', () => {
    let s = createInitialState(0, 400);
    calm(s);
    s.peaceful = true;
    // Haven is at (0,0) radius 80; put an enemy just inside the ward heading in.
    s.obstacles = [{ x: 0, y: 200, type: 'boat', radius: 15, rotation: -Math.PI / 2, vx: 0, vy: -2, health: 2 }];
    for (let i = 0; i < 60 * 4; i++) {
      s = updateGame(s, noInput, 1 / 60, skin);
      s.obstacles.forEach(o => { o.vx = o.vx ?? 0; });
    }
    const enemy = s.obstacles[0];
    expect(Math.hypot(enemy.x, enemy.y)).toBeGreaterThan(160);
  });
});
