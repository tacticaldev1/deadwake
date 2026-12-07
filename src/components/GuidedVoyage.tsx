import React, { useEffect, useRef, useState } from 'react';
import { GameState } from '../game/types';
import { ResolvedDevice } from '../hooks/use-device-mode';
import { sfxObjective } from '../game/sfx';

// The first voyage teaches by doing: each step waits for the player to
// actually perform the action (and places what they need in the water),
// instead of four cards of text before the game even starts.

type StepId = 'sail' | 'steer' | 'wind' | 'salvage' | 'cannon' | 'boost' | 'dock';
const ORDER: StepId[] = ['sail', 'steer', 'wind', 'salvage', 'cannon', 'boost', 'dock'];

interface Props {
  state: GameState;
  device: ResolvedDevice;
  mutate: (fn: (s: GameState) => void) => void;
  destinationName: string | null;
  onSkip: () => void;
  /** Fires when the player reaches the final step (docking finishes it outside). */
  onReachedDockStep?: () => void;
}

const Key: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="inline-block px-1.5 py-0.5 mx-0.5 border-2 border-primary/70 bg-background/70 font-display text-[9px] text-primary align-middle leading-none">
    {children}
  </span>
);

function copy(step: StepId, device: ResolvedDevice, dest: string | null): { title: string; body: React.ReactNode } {
  const pad = device === 'gamepad', touch = device === 'touch';
  switch (step) {
    case 'sail':
      return {
        title: 'RAISE THE SAIL',
        body: touch ? <>Drag the <Key>STEER</Key> pad toward open water to get under way.</>
          : pad ? <>Push the <Key>LEFT STICK</Key> up to catch the wind.</>
          : <>Hold <Key>W</Key> or <Key>↑</Key> to catch the wind. (You can also hold the mouse button and point.)</>,
      };
    case 'steer':
      return {
        title: 'TAKE THE HELM',
        body: touch ? <>Drag the pad in a circle — the bow follows your thumb.</>
          : pad ? <>Tilt the stick <Key>LEFT</Key> / <Key>RIGHT</Key> and bring her about in a full turn.</>
          : <>Turn with <Key>A</Key> / <Key>D</Key>. Bring her about in a full circle.</>,
      };
    case 'wind':
      return {
        title: 'READ THE WIND',
        body: <>Your sail and the gauge (top left) show the wind. Turn until it reads <span className="text-primary">TAILWIND</span> — the sea pushes you along for free.</>,
      };
    case 'salvage':
      return {
        title: 'SALVAGE',
        body: <>Wreckage floats up from the deep. Sail through the <span className="text-accent">coins</span> ahead — get close and they drift to you.</>,
      };
    case 'cannon':
      return {
        title: 'THE BOW CANNON',
        body: <>An old practice hulk ahead. Point your bow at it and fire {touch ? <Key>FIRE</Key> : pad ? <Key>X / ■</Key> : <><Key>SPACE</Key> or right-click</>}. Two hits sinks a ship.</>,
      };
    case 'boost':
      return {
        title: 'A GUST IN A JAR',
        body: <>Grab the glowing <span className="text-primary">bottle</span>. While boosted you fly — and can ram the dark ships to sink them.</>,
      };
    case 'dock':
      return {
        title: 'MAKE PORT',
        body: <>
          The dark sails out here are real — they turn away from harbor lanterns, so ports are safe.
          Follow the <span className="text-primary">compass</span>{dest ? <> to <span className="text-primary">{dest}</span></> : ''}, then press {touch ? <Key>DOCK</Key> : pad ? <Key>A / ✕</Key> : <Key>E</Key>} to dock.
          {!touch && <> <Key>{pad ? 'Y / ▲' : 'M'}</Key> opens the chart.</>}
        </>,
      };
  }
}

// What each step measures its progress from. Captured in the same moment the
// step changes (not in an effect afterwards), so the first frame of a new step
// can never be judged against the previous step's numbers.
const snapshot = (s: GameState) => ({ distance: s.distance, turn: s.turnAccum, coins: s.coins, kills: s.ramKills, boosts: s.boostsCollected, time: s.time });

const GuidedVoyage: React.FC<Props> = ({ state, device, mutate, destinationName, onSkip, onReachedDockStep }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [justDone, setJustDone] = useState(false);
  const step = ORDER[stepIdx];
  const stateRef = useRef(state);
  stateRef.current = state;
  const base = useRef(snapshot(state));
  const tailwind = useRef({ held: 0, lastT: state.time });
  const advanceTimer = useRef<number | null>(null);

  // Step entry: put whatever the lesson needs in the water.
  useEffect(() => {
    const s = stateRef.current;
    const ahead = (d: number, side = 0) => ({
      x: s.boatX + Math.cos(s.boatAngle) * d - Math.sin(s.boatAngle) * side,
      y: s.boatY + Math.sin(s.boatAngle) * d + Math.cos(s.boatAngle) * side,
    });
    if (step === 'sail' || step === 'steer') {
      mutate(m => { m.peaceful = true; });
    } else if (step === 'salvage') {
      mutate(m => {
        [110, 150, 190].forEach((d, i) => m.collectibles.push({ ...ahead(d, (i - 1) * 10), type: 'coin', collected: false, bobOffset: i, value: 1 }));
        m.collectibles.push({ ...ahead(235), type: 'crate', collected: false, bobOffset: 3, value: 5 });
      });
    } else if (step === 'cannon') {
      mutate(m => {
        const p = ahead(170);
        m.obstacles.push({ ...p, type: 'boat', radius: 15, rotation: s.boatAngle + Math.PI / 2, vx: 0, vy: 0, health: 2, dummy: true });
      });
    } else if (step === 'boost') {
      mutate(m => { m.collectibles.push({ ...ahead(130), type: 'boost', collected: false, bobOffset: 0, value: 0 }); });
    } else if (step === 'dock') {
      mutate(m => { m.peaceful = false; });
      onReachedDockStep?.();
    }
    // `mutate`/`onReachedDockStep` are stable; only re-run on step change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // Progress for the current step, 0..1
  let progress = 0;
  const b = base.current;
  if (step === 'sail') progress = (state.distance - b.distance) / 80;
  else if (step === 'steer') progress = (state.turnAccum - b.turn) / (Math.PI * 1.6);
  else if (step === 'wind') {
    const t = tailwind.current;
    const dt = Math.max(0, state.time - t.lastT);
    t.lastT = state.time;
    if (Math.cos(state.wind.direction - state.boatAngle) > 0.55 && state.boatSpeed > 0.4) t.held += dt;
    // Never let a fickle wind soft-lock the lesson.
    progress = Math.max(t.held / 1.5, (state.time - b.time) / 20);
  } else if (step === 'salvage') progress = (state.coins - b.coins) / 3;
  else if (step === 'cannon') progress = state.ramKills > b.kills ? 1 : 0;
  else if (step === 'boost') progress = state.boostsCollected > b.boosts ? 1 : 0;
  progress = Math.max(0, Math.min(1, progress));

  useEffect(() => {
    if (step === 'dock' || progress < 1 || advanceTimer.current !== null) return;
    sfxObjective();
    setJustDone(true);
    // Not cleared when progress changes: once a step is earned it stays earned.
    advanceTimer.current = window.setTimeout(() => {
      advanceTimer.current = null;
      const s = stateRef.current;
      base.current = snapshot(s);
      tailwind.current = { held: 0, lastT: s.time };
      setJustDone(false);
      setStepIdx(i => Math.min(ORDER.length - 1, i + 1));
    }, 900);
  }, [progress, step]);
  useEffect(() => () => { if (advanceTimer.current !== null) clearTimeout(advanceTimer.current); }, []);

  // If the player sails off without collecting what was placed, re-place it.
  useEffect(() => {
    if (step !== 'salvage' && step !== 'boost' && step !== 'cannon') return;
    const t = setInterval(() => {
      const s = stateRef.current;
      const has = step === 'cannon' ? s.obstacles.some(o => o.dummy) : s.collectibles.some(c => !c.collected && (step === 'boost' ? c.type === 'boost' : c.type === 'coin'));
      const far = step === 'cannon'
        ? s.obstacles.filter(o => o.dummy).every(o => Math.hypot(o.x - s.boatX, o.y - s.boatY) > 500)
        : false;
      if (!has || far) {
        const ahead = (d: number) => ({ x: s.boatX + Math.cos(s.boatAngle) * d, y: s.boatY + Math.sin(s.boatAngle) * d });
        mutate(m => {
          if (far) m.obstacles = m.obstacles.filter(o => !o.dummy);
          if (step === 'cannon') m.obstacles.push({ ...ahead(170), type: 'boat', radius: 15, rotation: s.boatAngle + Math.PI / 2, vx: 0, vy: 0, health: 2, dummy: true });
          else if (step === 'boost') m.collectibles.push({ ...ahead(130), type: 'boost', collected: false, bobOffset: 0, value: 0 });
          else for (let i = 0; i < 3; i++) m.collectibles.push({ ...ahead(110 + i * 40), type: 'coin', collected: false, bobOffset: i, value: 1 });
        });
      }
    }, 4000);
    return () => clearInterval(t);
  }, [step, mutate]);

  const { title, body } = copy(step, device, destinationName);

  return (
    <div className="absolute left-1/2 -translate-x-1/2 top-[84px] z-20 w-[min(92vw,440px)] pointer-events-none animate-fade-in">
      <div className={`pixel-border bg-card/95 px-4 py-3 transition-colors ${justDone ? 'bg-primary/25' : ''}`}>
        <div className="flex items-center justify-between mb-1.5">
          <span className="font-display text-[8px] text-muted-foreground">FIRST VOYAGE · {stepIdx + 1}/{ORDER.length}</span>
          <button
            onClick={onSkip}
            className="pointer-events-auto font-body text-xs text-muted-foreground hover:text-foreground"
            data-nav-skip
          >
            skip tutorial
          </button>
        </div>
        <div className="font-display text-[11px] text-foreground mb-1.5">
          {justDone ? '✓ ' : ''}{title}
        </div>
        <p className="font-body text-base text-foreground/90 leading-snug">{body}</p>
        {step !== 'dock' && (
          <div className="mt-2 h-1.5 bg-background/70 border border-border">
            <div className="h-full bg-primary transition-[width] duration-150" style={{ width: `${progress * 100}%` }} />
          </div>
        )}
        <div className="flex gap-1 mt-2">
          {ORDER.map((_, i) => (
            <div key={i} className={`h-1 flex-1 ${i < stepIdx || (i === stepIdx && justDone) ? 'bg-primary' : i === stepIdx ? 'bg-primary/40' : 'bg-border'}`} />
          ))}
        </div>
      </div>
    </div>
  );
};

export default GuidedVoyage;
