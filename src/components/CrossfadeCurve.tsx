import { TransitionMode } from '../types/ulc';

interface CrossfadeCurveProps {
  mode: TransitionMode;
  progress: number; // 0..1 during crossfade
  isCrossfading: boolean;
  height?: number;
  className?: string;
}

/**
 * Renders the two-track equal-power crossfade curve:
 * Deck A (amber #FFB020) fading out and Deck B (cyan #4CC9F0) fading in.
 */
export function CrossfadeCurve({
  mode,
  progress,
  isCrossfading,
  height = 44,
  className = '',
}: CrossfadeCurveProps) {
  const width = 200;
  const padY = 6;
  const usableH = height - padY * 2;
  const steps = 28;

  const pointsA: string[] = [];
  const pointsB: string[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = t * width;
    let gainA = 1;
    let gainB = 0;

    if (mode === 'off') {
      gainA = t < 0.5 ? 1 : 0;
      gainB = t < 0.5 ? 0 : 1;
    } else if (mode === 'normal') {
      gainA = Math.cos(t * Math.PI * 0.5);
      gainB = Math.sin(t * Math.PI * 0.5);
    } else {
      // Smart S-curve equal power
      const smooth = t * t * (3 - 2 * t);
      gainA = Math.cos(smooth * Math.PI * 0.5);
      gainB = Math.sin(smooth * Math.PI * 0.5);
    }

    const yA = padY + (1 - gainA) * usableH;
    const yB = padY + (1 - gainB) * usableH;
    pointsA.push(`${x.toFixed(1)},${yA.toFixed(1)}`);
    pointsB.push(`${x.toFixed(1)},${yB.toFixed(1)}`);
  }

  const markerX = isCrossfading ? Math.max(0, Math.min(1, progress)) * width : -10;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={`w-full overflow-visible ${className}`}
      style={{ height }}
      role="img"
      aria-label="İki şarkı crossfade eğrisi"
    >
      <line
        x1={0}
        y1={height - padY}
        x2={width}
        y2={height - padY}
        stroke="#2A3242"
        strokeWidth="1"
      />
      <line
        x1={width * 0.5}
        y1={padY}
        x2={width * 0.5}
        y2={height - padY}
        stroke="#2A3242"
        strokeWidth="1"
        strokeDasharray="3 3"
      />
      <polyline
        fill="none"
        stroke="#FFB020"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pointsA.join(' ')}
      />
      <polyline
        fill="none"
        stroke="#4CC9F0"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pointsB.join(' ')}
      />
      {isCrossfading && (
        <line
          x1={markerX}
          y1={2}
          x2={markerX}
          y2={height - 2}
          stroke="#F2F4F8"
          strokeWidth="1.8"
        />
      )}
    </svg>
  );
}
