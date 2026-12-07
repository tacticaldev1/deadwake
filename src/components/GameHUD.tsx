import React from 'react';
import WindGauge from './WindGauge';

interface GameHUDProps {
  score: number;
  coins: number;
  distance: number;
  event: 'none' | 'storm' | 'calm' | 'gust';
  speedBoost: boolean;
  health: number;
  maxHealth: number;
  wind?: { direction: number; strength: number };
  boatAngle?: number;
  boostRemaining?: number; // seconds
}

const eventLabels: Record<string, { text: string; color: string }> = {
  storm: { text: '~ STORM ~', color: 'text-destructive' },
  calm: { text: '~ CALM ~', color: 'text-muted-foreground' },
  gust: { text: '~ GUST ~', color: 'text-primary' },
};

const GameHUD: React.FC<GameHUDProps> = ({ score, coins, distance, event, speedBoost, health, maxHealth, wind, boatAngle, boostRemaining = 0 }) => {
  const eventInfo = eventLabels[event];

  return (
    <div className="absolute inset-x-0 top-0 z-10 pointer-events-none">
      <div className="flex items-start justify-between p-3 md:p-4">
        {/* Score + wind */}
        <div className="flex items-start gap-2">
          <div className="pixel-border bg-card/90 px-3 py-2">
            <div className="font-display text-base text-foreground">{score}</div>
            <div className="font-body text-base text-muted-foreground">{distance}m</div>
          </div>
          {wind && boatAngle !== undefined && (
            <WindGauge windDirection={wind.direction} windStrength={wind.strength} boatAngle={boatAngle} />
          )}
        </div>

        {/* Event + Boost */}
        <div className="flex flex-col items-center gap-2">
          {eventInfo && (
            <div className={`pixel-border bg-card/90 px-3 py-1 font-display text-[10px] animate-fade-in ${eventInfo.color}`}>
              {eventInfo.text}
            </div>
          )}
          {speedBoost && (
            <div className="pixel-border bg-primary/30 px-3 py-1 font-display text-[10px] text-primary animate-fade-in">
              &gt;&gt; BOOST &lt;&lt;
              <div className="h-[3px] mt-1 bg-background/60">
                <div className="h-full bg-primary" style={{ width: `${Math.min(100, (boostRemaining / 3.2) * 100)}%` }} />
              </div>
            </div>
          )}
        </div>

        {/* Health + Coins */}
        <div className="flex flex-col items-end gap-2">
          <div className="pixel-border bg-card/90 px-3 py-2 flex items-center gap-1">
            {Array.from({ length: maxHealth }).map((_, i) => (
              <span key={i} className={`font-body text-xl transition-all duration-200 ${i < health ? 'text-destructive' : 'text-muted-foreground/30'} ${health === 1 && i === 0 ? 'animate-pulse' : ''}`}>
                ♥
              </span>
            ))}
          </div>
          <div className="pixel-border bg-card/90 px-3 py-2 flex items-center gap-2">
            <span className="text-accent font-body text-xl">◆</span>
            <span className="font-display text-sm text-foreground">{coins}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GameHUD;
