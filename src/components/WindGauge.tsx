import React from 'react';

interface WindGaugeProps {
  windDirection: number; // radians, the direction the wind blows toward
  windStrength: number;  // 0..1
  boatAngle: number;     // radians
}

// Tells the player, in words, whether the wind is helping. The old gauge was a
// faint arrow on the canvas that sat underneath the minimap.
const WindGauge: React.FC<WindGaugeProps> = ({ windDirection, windStrength, boatAngle }) => {
  let rel = windDirection - boatAngle;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const align = Math.cos(rel);
  const label = align > 0.55 ? 'TAILWIND' : align < -0.55 ? 'HEADWIND' : 'CROSSWIND';
  const color = align > 0.55 ? 'text-primary' : align < -0.55 ? 'text-destructive' : 'text-muted-foreground';
  const deg = (windDirection * 180) / Math.PI;
  const bars = Math.max(1, Math.round(windStrength * 5));

  return (
    <div className="pixel-border bg-card/90 px-2 py-1.5 flex items-center gap-2" aria-label={`Wind: ${label}`}>
      <div className="relative w-7 h-7 border border-border/60 bg-background/60 flex items-center justify-center">
        <svg width="22" height="22" viewBox="-11 -11 22 22" style={{ transform: `rotate(${deg}deg)` }} shapeRendering="crispEdges">
          <rect x="-8" y="-1" width="12" height="2" fill="hsl(185,45%,65%)" />
          <rect x="3" y="-4" width="2" height="8" fill="hsl(185,45%,65%)" />
          <rect x="5" y="-3" width="2" height="6" fill="hsl(185,45%,65%)" />
          <rect x="7" y="-1" width="2" height="2" fill="hsl(185,45%,65%)" />
        </svg>
      </div>
      <div className="leading-tight">
        <div className={`font-display text-[8px] ${color}`}>{label}</div>
        <div className="flex gap-[2px] mt-1">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className={`w-[5px] h-[5px] ${i < bars ? 'bg-primary/80' : 'bg-border'}`} />
          ))}
        </div>
      </div>
    </div>
  );
};

export default WindGauge;
