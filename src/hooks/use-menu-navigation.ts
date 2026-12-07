import { useEffect, RefObject } from 'react';

interface Options {
  /** Only listens while true (e.g. while the modal is open). */
  active?: boolean;
  /** Escape / gamepad B. */
  onBack?: () => void;
  /** Move focus onto the first button as soon as it opens. */
  autoFocus?: boolean;
  /** Also treat A/D (gamepad stick left/right) as prev/next — for side-by-side buttons.
   *  Off by default so letters typed on menus (the A-D-M-I-N cheat) still get through. */
  lr?: boolean;
  /** Ignore "press" keys for this long after opening, so someone mashing E
   *  through dialogue can't pick a choice they never saw. */
  armDelayMs?: number;
}

const NAV_PREV = new Set(['w', 'arrowup', 'arrowleft']);
const NAV_NEXT = new Set(['s', 'arrowdown', 'arrowright']);
const ACTIVATE = new Set(['e', 'enter', ' ']);

function visibleButtons(root: HTMLElement): HTMLButtonElement[] {
  return Array.from(root.querySelectorAll<HTMLButtonElement>('button:not([disabled])'))
    .filter(b => b.offsetParent !== null && !b.closest('[data-nav-skip]'));
}

/**
 * Makes any menu or modal usable without a mouse: W/S/arrows (or the gamepad
 * stick / d-pad, which useGamepad turns into those same keys) move between
 * its buttons, E/Enter/Space (gamepad A) presses the focused one — or the
 * first one if nothing is focused yet — and Escape (gamepad B/Start) backs out.
 *
 * Listens in the capture phase and stops the event, so keys used by the menu
 * never also steer the character, toggle the pause menu, etc. underneath it.
 */
export function useMenuNavigation(ref: RefObject<HTMLElement | null>, { active = true, onBack, autoFocus = false, lr = false, armDelayMs = 0 }: Options = {}) {
  useEffect(() => {
    if (!active) return;
    const root = ref.current;
    if (!root) return;
    const armedAt = performance.now() + armDelayMs;
    if (autoFocus) {
      const first = visibleButtons(root)[0];
      first?.focus({ preventScroll: true });
    }

    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      const key = e.key.toLowerCase();
      const buttons = visibleButtons(root);
      const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);

      const prev = NAV_PREV.has(key) || (lr && key === 'a');
      const next = NAV_NEXT.has(key) || (lr && key === 'd');
      if (prev || next) {
        if (buttons.length === 0) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        const dir = next ? 1 : -1;
        const to = idx < 0 ? (dir > 0 ? 0 : buttons.length - 1) : (idx + dir + buttons.length) % buttons.length;
        buttons[to].focus();
        buttons[to].scrollIntoView({ block: 'nearest' });
        return;
      }
      if (ACTIVATE.has(key)) {
        if (e.repeat || buttons.length === 0 || performance.now() < armedAt) { e.preventDefault(); e.stopImmediatePropagation(); return; }
        e.preventDefault();
        e.stopImmediatePropagation();
        (idx >= 0 ? buttons[idx] : buttons[0]).click();
        return;
      }
      if (key === 'escape' && onBack) {
        e.preventDefault();
        e.stopImmediatePropagation();
        onBack();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [ref, active, onBack, autoFocus, lr, armDelayMs]);
}
