import { useRef, useCallback, useEffect, useState } from 'react';
import { GameState } from './types';
import { InputState } from './engine';
import { createInitialState, updateGame, renderGame } from './engine';
import { BOAT_SKINS, SPEED_UPGRADES, SAIL_STYLES, TRAIL_EFFECTS, loadShopState } from './shopData';
import { BoatSkin } from './types';
import { Village, VILLAGES } from './villages';

// Builds the effective boat for a voyage from the solo save: hull skin ×
// speed upgrade, plus the sail style and wake trail cosmetics (which used to
// be purchasable but never actually drawn).
export function resolveSoloSkin(): BoatSkin {
  const shop = loadShopState();
  const base = BOAT_SKINS.find(s => s.id === shop.selectedSkin) || BOAT_SKINS[0];
  const upgrade = SPEED_UPGRADES.find(u => u.id === shop.selectedSpeedUpgrade) || SPEED_UPGRADES[0];
  const sailStyle = SAIL_STYLES.find(s => s.id === shop.selectedSail);
  const trail = TRAIL_EFFECTS.find(t => t.id === shop.selectedTrail);
  return {
    ...base,
    speedMod: base.speedMod * upgrade.speedMod,
    sailStyle: sailStyle && sailStyle.id !== 'plain' ? sailStyle : undefined,
    trail: trail && trail.id !== 'default' ? trail : undefined,
  };
}

// Co-op sources its skin/speed-upgrade selection from the shared party
// economy (useCoopSession), not this PC's solo localStorage save — passing
// skinOverride lets CoopGame.tsx supply the real effective skin so sailing
// physics actually reflect what was bought.
export function useGameLoop(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  missionTarget?: { x: number; y: number; radius: number; label: string } | null,
  discoveredIds?: string[],
  skinOverride?: BoatSkin,
  extraVillages?: Village[],
) {
  const stateRef = useRef<GameState>(createInitialState());
  const inputRef = useRef<InputState>({ up: false, down: false, left: false, right: false, mouseAngle: null, fire: false });
  const rafRef = useRef<number>(0);
  const lastTimeRef = useRef(0);
  const [gameState, setGameState] = useState<GameState>(stateRef.current);
  const runningRef = useRef(false);
  const pausedRef = useRef(false);
  const skinOverrideRef = useRef(skinOverride);
  skinOverrideRef.current = skinOverride;
  // Resolved once per voyage instead of parsing localStorage twice a frame.
  const soloSkinRef = useRef<BoatSkin>(BOAT_SKINS[0]);
  const villagesRef = useRef<Village[]>(VILLAGES);
  villagesRef.current = extraVillages && extraVillages.length ? [...VILLAGES, ...extraVillages] : VILLAGES;
  const renderArgsRef = useRef({ missionTarget, discoveredIds });
  renderArgsRef.current = { missionTarget, discoveredIds };

  const getSkin = useCallback((): BoatSkin => skinOverrideRef.current || soloSkinRef.current, []);

  const loop = useCallback((timestamp: number) => {
    if (!runningRef.current) return;

    if (pausedRef.current) {
      // Keep the clock from jumping when we unpause, but don't advance simulation.
      lastTimeRef.current = timestamp;
      rafRef.current = requestAnimationFrame(loop);
      return;
    }

    const dt = Math.min(Math.max(0, (timestamp - lastTimeRef.current) / 1000), 0.05);
    lastTimeRef.current = timestamp;

    const skin = getSkin();
    stateRef.current = updateGame(stateRef.current, inputRef.current, dt, skin, villagesRef.current);

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      const { missionTarget: mt, discoveredIds: ids } = renderArgsRef.current;
      renderGame(ctx, stateRef.current, skin, canvas.width, canvas.height, mt || undefined, ids, villagesRef.current);
    }

    setGameState({ ...stateRef.current });

    if (stateRef.current.gameOver) {
      runningRef.current = false;
      return;
    }

    rafRef.current = requestAnimationFrame(loop);
  }, [canvasRef, getSkin]);

  const startGame = useCallback((startX = 0, startY = 0, init?: (s: GameState) => void) => {
    cancelAnimationFrame(rafRef.current);
    soloSkinRef.current = resolveSoloSkin();
    const s = createInitialState(startX, startY);
    init?.(s);
    stateRef.current = s;
    lastTimeRef.current = performance.now();
    runningRef.current = true;
    pausedRef.current = false;
    rafRef.current = requestAnimationFrame(loop);
  }, [loop]);

  const stopGame = useCallback(() => {
    runningRef.current = false;
    pausedRef.current = false;
    cancelAnimationFrame(rafRef.current);
  }, []);

  const setPaused = useCallback((paused: boolean) => {
    pausedRef.current = paused;
  }, []);

  // Lets page-level systems (the guided first voyage) place things in the
  // sea or toggle flags without owning the simulation.
  const mutateState = useCallback((fn: (s: GameState) => void) => {
    const next = { ...stateRef.current, obstacles: [...stateRef.current.obstacles], collectibles: [...stateRef.current.collectibles], floaters: [...stateRef.current.floaters] };
    fn(next);
    stateRef.current = next;
  }, []);

  // Keyboard input
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'w' || key === 'arrowup') inputRef.current.up = true;
      if (key === 's' || key === 'arrowdown') inputRef.current.down = true;
      if (key === 'a' || key === 'arrowleft') inputRef.current.left = true;
      if (key === 'd' || key === 'arrowright') inputRef.current.right = true;
      if (key === ' ') {
        if (runningRef.current) e.preventDefault();
        inputRef.current.fire = true;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'w' || key === 'arrowup') inputRef.current.up = false;
      if (key === 's' || key === 'arrowdown') inputRef.current.down = false;
      if (key === 'a' || key === 'arrowleft') inputRef.current.left = false;
      if (key === 'd' || key === 'arrowright') inputRef.current.right = false;
      if (key === ' ') inputRef.current.fire = false;
    };
    // Releasing keys while the window is unfocused would otherwise leave the
    // boat sailing (or the cannon firing) on its own forever.
    const onBlur = () => {
      inputRef.current.up = inputRef.current.down = inputRef.current.left = inputRef.current.right = false;
      inputRef.current.fire = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Mouse/touch input
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let mouseDown = false;

    // Angle from the centre of the canvas *as displayed* — using canvas.width
    // here broke steering whenever the backing store and CSS size differed.
    const getAngle = (e: MouseEvent | Touch) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left - rect.width / 2;
      const my = e.clientY - rect.top - rect.height / 2;
      return Math.atan2(my, mx);
    };

    const onMouseDown = (e: MouseEvent) => { if (e.button !== 0) return; mouseDown = true; inputRef.current.mouseAngle = getAngle(e); inputRef.current.up = true; };
    const onMouseMove = (e: MouseEvent) => { if (mouseDown) inputRef.current.mouseAngle = getAngle(e); };
    const onMouseUp = () => { if (!mouseDown) return; mouseDown = false; inputRef.current.mouseAngle = null; inputRef.current.up = false; };
    // Right click fires the cannon toward the bow.
    const onContext = (e: MouseEvent) => { if (runningRef.current) { e.preventDefault(); inputRef.current.fire = true; setTimeout(() => { inputRef.current.fire = false; }, 60); } };

    const onTouchStart = (e: TouchEvent) => { e.preventDefault(); inputRef.current.mouseAngle = getAngle(e.touches[0]); inputRef.current.up = true; };
    const onTouchMove = (e: TouchEvent) => { e.preventDefault(); inputRef.current.mouseAngle = getAngle(e.touches[0]); };
    const onTouchEnd = () => { inputRef.current.mouseAngle = null; inputRef.current.up = false; };

    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('contextmenu', onContext);
    window.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd);

    return () => {
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('contextmenu', onContext);
      window.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
    };
  }, [canvasRef]);

  return { gameState, startGame, stopGame, setPaused, inputRef, mutateState, stateRef };
}
