import React, { useEffect, useState } from 'react';
import { LogPage } from '../game/dialogue';
import { sfxButtonClick, sfxLogPage } from '../game/sfx';

interface Props {
  entries: LogPage[];
  onClose: () => void;
}

// A water-stained page from the father's log. Shown when a port is first
// discovered, and as a little book (several pages) from the pause menu.
// Keyboard/gamepad: ←/→ (A/D, stick) turn pages, E/Enter/A advance or close,
// Escape/B closes.
const LogPageOverlay: React.FC<Props> = ({ entries, onClose }) => {
  const [idx, setIdx] = useState(0);
  const page = entries[idx];
  const last = idx >= entries.length - 1;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const handled = ['arrowleft', 'arrowright', 'a', 'd', 'e', 'enter', ' ', 'escape', 'w', 's', 'arrowup', 'arrowdown'];
      if (!handled.includes(k)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (k === 'arrowleft' || k === 'a') {
        if (idx > 0) { sfxLogPage(); setIdx(idx - 1); }
      } else if (k === 'arrowright' || k === 'd') {
        if (!last) { sfxLogPage(); setIdx(idx + 1); }
      } else if (k === 'escape' || ((k === 'e' || k === 'enter' || k === ' ') && last)) {
        sfxButtonClick();
        onClose();
      } else if (k === 'e' || k === 'enter' || k === ' ') {
        sfxLogPage();
        setIdx(idx + 1);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [idx, last, onClose]);

  if (!page) {
    return (
      <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/80" onClick={onClose}>
        <p className="font-body text-xl text-muted-foreground">The log is empty. Discover a port to find a page.</p>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/80 animate-fade-in p-4">
      <div
        key={page.id}
        className="relative w-full max-w-md px-7 py-6 animate-fade-in"
        style={{
          background: 'radial-gradient(ellipse at 30% 20%, hsl(42, 38%, 84%), hsl(36, 30%, 70%) 70%, hsl(30, 28%, 58%))',
          color: 'hsl(25, 35%, 18%)',
          boxShadow: '0 0 0 3px hsl(28, 25%, 30%), 0 18px 40px rgba(0,0,0,0.6)',
          transform: 'rotate(-0.8deg)',
        }}
      >
        {/* water stain */}
        <div className="absolute right-6 top-10 w-24 h-24 rounded-full pointer-events-none" style={{ background: 'radial-gradient(circle, transparent 55%, hsla(30, 30%, 35%, 0.18) 62%, transparent 70%)' }} />
        <div className="flex items-baseline justify-between mb-1">
          <span className="font-display text-[8px] tracking-wider" style={{ color: 'hsl(25, 30%, 35%)' }}>FATHER'S LOG · {page.place.toUpperCase()}</span>
          {entries.length > 1 && <span className="font-display text-[8px]" style={{ color: 'hsl(25, 30%, 40%)' }}>{idx + 1}/{entries.length}</span>}
        </div>
        <h3 className="font-display text-xs mb-4" style={{ color: 'hsl(15, 45%, 28%)' }}>{page.title}</h3>
        <div className="flex flex-col gap-3">
          {page.lines.map((l, i) => (
            <p key={i} className={`font-body text-xl leading-snug ${l.startsWith('—') ? 'text-right italic' : ''}`}>{l}</p>
          ))}
        </div>
        <div className="flex items-center justify-between mt-5 gap-2">
          <button
            onClick={() => { if (idx > 0) { sfxLogPage(); setIdx(idx - 1); } }}
            disabled={idx === 0}
            className="font-display text-[9px] px-2 py-1 disabled:opacity-0"
            style={{ color: 'hsl(25, 35%, 25%)' }}
          >
            ◂ PREV
          </button>
          <button
            onClick={() => { sfxButtonClick(); onClose(); }}
            className="font-display text-[9px] px-3 py-2"
            style={{ background: 'hsl(25, 30%, 25%)', color: 'hsl(42, 40%, 85%)' }}
          >
            {last ? 'CLOSE [E]' : 'CLOSE [ESC]'}
          </button>
          <button
            onClick={() => { if (!last) { sfxLogPage(); setIdx(idx + 1); } }}
            disabled={last}
            className="font-display text-[9px] px-2 py-1 disabled:opacity-0"
            style={{ color: 'hsl(25, 35%, 25%)' }}
          >
            NEXT ▸
          </button>
        </div>
      </div>
    </div>
  );
};

export default LogPageOverlay;
