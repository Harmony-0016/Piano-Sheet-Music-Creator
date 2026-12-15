import React from 'react';
import type { Accidental, Articulation, NoteDuration } from '../music/types';

/** Authentic engraved Treble (G) Clef SVG path calibrated to 36px staff height (topY to topY + 36) */
export function TrebleClefGlyph({ x, topY }: { x: number; topY: number }) {
  return (
    <g transform={`translate(${x}, ${topY - 12})`} aria-hidden="true">
      <path
        d="M12.8 49.5 C12.8 53.8 9.2 56.2 6.0 54.8 C3.6 53.7 3.2 50.6 5.2 49.0 C6.9 47.7 9.4 48.6 9.4 50.8 C9.4 52.1 8.3 52.9 7.2 52.9 C8.5 54.0 11.2 53.1 11.2 49.5 L11.2 12.2 C11.2 6.6 13.7 2.2 16.5 2.2 C19.2 2.2 20.8 5.6 20.8 9.6 C20.8 16.2 15.2 21.8 9.6 27.6 C5.2 32.1 2.8 36.2 2.8 40.4 C2.8 46.2 7.4 49.4 13.0 49.4 C18.8 49.4 22.8 45.4 22.8 39.8 C22.8 34.4 18.9 30.8 14.0 30.8 C9.4 30.8 6.4 34.2 6.4 38.4 C6.4 41.8 8.7 44.3 11.6 44.8 C9.8 43.3 9.0 41.3 9.0 39.2 C9.0 36.2 11.1 34.1 14.1 34.1 C17.3 34.1 19.6 36.6 19.6 40.0 C19.6 44.1 16.7 46.9 12.7 46.9 C8.2 46.9 5.5 43.8 5.5 39.4 C5.5 35.1 8.4 31.6 13.4 26.8 C17.9 22.5 22.4 17.5 22.4 10.2 C22.4 4.8 19.8 0.5 16.3 0.5 C12.4 0.5 9.6 5.6 9.6 12.8 L9.6 49.5 Z"
        fill="#18181B"
      />
    </g>
  );
}

/** Authentic engraved Bass (F) Clef SVG path calibrated to 36px staff height */
export function BassClefGlyph({ x, topY }: { x: number; topY: number }) {
  return (
    <g transform={`translate(${x}, ${topY})`} aria-hidden="true">
      <circle cx="6.2" cy="9.2" r="3.4" fill="#18181B" />
      <path
        d="M5.5 9.2 C5.5 3.6 9.8 0.6 14.6 0.6 C19.8 0.6 23.0 4.4 23.0 9.8 C23.0 17.6 15.8 25.0 4.8 30.6 L4.2 29.3 C12.9 24.1 18.8 17.4 18.8 10.0 C18.8 5.4 16.5 2.7 13.4 2.7 C10.6 2.7 8.4 4.7 8.4 7.8"
        fill="none"
        stroke="#18181B"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx="26.5" cy="4.6" r="1.7" fill="#18181B" />
      <circle cx="26.5" cy="13.6" r="1.7" fill="#18181B" />
    </g>
  );
}

/** Grand staff curly brace connecting Treble and Bass staves */
export function GrandStaffBrace({
  x,
  topY,
  bottomY,
}: {
  x: number;
  topY: number;
  bottomY: number;
}) {
  const midY = (topY + bottomY) / 2;
  const h = bottomY - topY;
  const q = h * 0.25;
  return (
    <path
      d={`M ${x + 8} ${topY}
          C ${x - 2} ${topY + q * 0.45}, ${x + 6} ${midY - q * 0.65}, ${x - 3} ${midY}
          C ${x + 6} ${midY + q * 0.65}, ${x - 2} ${bottomY - q * 0.45}, ${x + 8} ${bottomY}
          C ${x + 2} ${bottomY - q * 0.55}, ${x + 8} ${midY + q * 0.55}, ${x - 0.5} ${midY}
          C ${x + 8} ${midY - q * 0.55}, ${x + 2} ${topY + q * 0.55}, ${x + 8} ${topY} Z`}
      fill="#18181B"
      aria-hidden="true"
    />
  );
}

/** Sharp, Flat, or Natural accidental rendered at (x, y) */
export function AccidentalGlyph({
  accidental,
  x,
  y,
  color = '#18181B',
  scale = 1,
}: {
  accidental: Accidental;
  x: number;
  y: number;
  color?: string;
  scale?: number;
}) {
  if (accidental === 'none') return null;
  const symbol = accidental === 'sharp' ? '♯' : accidental === 'flat' ? '♭' : '♮';
  return (
    <text
      x={x}
      y={y + 4.5 * scale}
      fontSize={15 * scale}
      fontFamily="Georgia, serif"
      fill={color}
      textAnchor="middle"
      style={{ userSelect: 'none', pointerEvents: 'none' }}
    >
      {symbol}
    </text>
  );
}

/** Musical rest symbol centered vertically on the staff */
export function RestGlyph({
  duration,
  x,
  midY,
  color = '#18181B',
}: {
  duration: NoteDuration;
  x: number;
  midY: number;
  color?: string;
}) {
  if (duration === 'whole') {
    // Hangs below line 4 (midY - 9)
    return <rect x={x - 5.5} y={midY - 9} width={11} height={4.5} fill={color} />;
  }
  if (duration === 'half') {
    // Sits on top of middle line (midY)
    return <rect x={x - 5.5} y={midY - 4.5} width={11} height={4.5} fill={color} />;
  }
  if (duration === 'quarter') {
    return (
      <path
        d={`M ${x - 2} ${midY - 12} L ${x + 3.5} ${midY - 4.5} L ${x - 2.5} ${midY + 2} C ${x + 2} ${midY + 5}, ${x + 3} ${midY + 9}, ${x - 1} ${midY + 12} C ${x - 4} ${midY + 9.5}, ${x - 2.5} ${midY + 6}, ${x + 0.5} ${midY + 5.5} L ${x - 4} ${midY + 1} L ${x + 1} ${midY - 5} L ${x - 3} ${midY - 11} Z`}
        fill={color}
      />
    );
  }
  if (duration === 'eighth') {
    return (
      <g fill="none" stroke={color} strokeWidth="1.7" strokeLinecap="round">
        <circle cx={x - 2.2} cy={midY - 5} r="2" fill={color} stroke="none" />
        <path d={`M ${x - 1.5} ${midY - 4} Q ${x + 3} ${midY - 2.5} ${x + 3.5} ${midY - 7} L ${x - 1.5} ${midY + 9}`} />
      </g>
    );
  }
  // Sixteenth rest
  return (
    <g fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round">
      <circle cx={x - 2} cy={midY - 6.5} r="1.8" fill={color} stroke="none" />
      <circle cx={x - 3.2} cy={midY - 0.5} r="1.8" fill={color} stroke="none" />
      <path d={`M ${x - 1.2} ${midY - 5.5} Q ${x + 3.2} ${midY - 4} ${x + 3.8} ${midY - 8.5} L ${x - 2} ${midY + 10.5}`} />
      <path d={`M ${x - 2.2} ${midY + 0.5} Q ${x + 1.8} ${midY + 1.5} ${x + 2.5} ${midY - 2.5}`} />
    </g>
  );
}

/** Articulation glyph positioned cleanly opposite the stem */
export function ArticulationGlyph({
  articulation,
  x,
  y,
  stemUp,
  color = '#18181B',
}: {
  articulation: Articulation;
  x: number;
  y: number;
  stemUp: boolean;
  color?: string;
}) {
  if (articulation === 'none') return null;
  const offset = stemUp ? 11 : -11;
  const ay = y + offset;

  if (articulation === 'staccato') {
    return <circle cx={x} cy={ay} r={1.8} fill={color} />;
  }
  if (articulation === 'tenuto') {
    return <line x1={x - 4.5} y1={ay} x2={x + 4.5} y2={ay} stroke={color} strokeWidth="1.6" />;
  }
  if (articulation === 'accent') {
    return (
      <path
        d={`M ${x - 5} ${ay - 2.5} L ${x + 4.5} ${ay} L ${x - 5} ${ay + 2.5}`}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  }
  if (articulation === 'fermata') {
    const fy = y - 16;
    return (
      <g>
        <path
          d={`M ${x - 7} ${fy + 2} A 7 6 0 0 1 ${x + 7} ${fy + 2}`}
          fill="none"
          stroke={color}
          strokeWidth="1.5"
        />
        <circle cx={x} cy={fy + 1.5} r="1.4" fill={color} />
      </g>
    );
  }
  return null;
}

/** Compact vector icon for the Notation Palette note duration buttons */
export function PaletteNoteIcon({
  duration,
  isRest,
  className = 'w-5 h-7',
}: {
  duration: NoteDuration;
  isRest?: boolean;
  className?: string;
}) {
  if (isRest) {
    return (
      <svg viewBox="0 0 24 32" className={className} aria-hidden="true">
        <RestGlyph duration={duration} x={12} midY={16} color="currentColor" />
      </svg>
    );
  }
  const hollow = duration === 'whole' || duration === 'half';
  const hasStem = duration !== 'whole';
  return (
    <svg viewBox="0 0 24 32" className={className} aria-hidden="true">
      <ellipse
        cx={10}
        cy={23}
        rx={4.6}
        ry={3.3}
        transform="rotate(-18 10 23)"
        fill={hollow ? 'none' : 'currentColor'}
        stroke="currentColor"
        strokeWidth={hollow ? 1.8 : 0.8}
      />
      {hasStem && (
        <line x1={14.2} y1={22.2} x2={14.2} y2={5} stroke="currentColor" strokeWidth="1.5" />
      )}
      {duration === 'eighth' && (
        <path
          d="M14.2 5 C18.5 7.5 19.5 12 17.2 15.8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      )}
      {duration === 'sixteenth' && (
        <>
          <path
            d="M14.2 5 C18.5 7.2 19.5 11 17.2 14.2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M14.2 9.5 C18.5 11.7 19.5 15.5 17.2 18.7"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

/**
 * Generates a tapered crescent SVG path for an authentic engraved musical tie arc
 * (pointed ends, gracefully thickened apex).
 */
export function buildTieArcPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  curveDown: boolean
): string {
  const dx = Math.max(12, x2 - x1);
  const dir = curveDown ? 1 : -1;
  const outerDepth = Math.min(13.5, Math.max(6.8, dx * 0.145));
  const innerDepth = Math.max(4.4, outerDepth - 1.9);
  const c1x = x1 + dx * 0.28;
  const c2x = x1 + dx * 0.72;
  return [
    `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `C ${c1x.toFixed(2)} ${(y1 + dir * outerDepth).toFixed(2)}, ${c2x.toFixed(2)} ${(y2 + dir * outerDepth).toFixed(2)}, ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `C ${c2x.toFixed(2)} ${(y2 + dir * innerDepth).toFixed(2)}, ${c1x.toFixed(2)} ${(y1 + dir * innerDepth).toFixed(2)}, ${x1.toFixed(2)} ${y1.toFixed(2)} Z`,
  ].join(' ');
}

/** Compact vector tie icon for studio buttons */
export function TieIcon({ className = 'w-4 h-3' }: { className?: string }) {
  return (
    <svg viewBox="0 0 22 10" className={className} aria-hidden="true">
      <path
        d="M 2 2.5 C 7 9.2, 15 9.2, 20 2.5 C 15 7.1, 7 7.1, 2 2.5 Z"
        fill="currentColor"
      />
    </svg>
  );
}

/**
 * Generates a sweeping, tapered crescent SVG path for an engraved musical phrase slur.
 * Automatically clears intermediate melodic peaks via optional apexY.
 */
export function buildSlurArcPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  curveAbove: boolean,
  apexY?: number
): string {
  const dx = Math.max(16, x2 - x1);
  const dir = curveAbove ? -1 : 1;
  const baseDepth = Math.min(22, Math.max(10.5, dx * 0.11 + 6));
  const midLineY = (y1 + y2) / 2;

  // Ensure cubic Bezier midpoint (0.25*y1 + 0.75*ctrlY roughly) clears any intermediate peak
  let extraClearance = 0;
  if (apexY !== undefined) {
    const desiredMidY = curveAbove ? apexY - 8 : apexY + 8;
    const defaultMidY = midLineY + dir * baseDepth * 0.75;
    if (curveAbove && desiredMidY < defaultMidY) {
      extraClearance = Math.min(28, (defaultMidY - desiredMidY) * 1.32);
    } else if (!curveAbove && desiredMidY > defaultMidY) {
      extraClearance = Math.min(28, (desiredMidY - defaultMidY) * 1.32);
    }
  }

  const outerDepth = baseDepth + extraClearance;
  const thickness = Math.min(2.3, Math.max(1.75, dx * 0.008 + 1.55));
  const innerDepth = Math.max(6, outerDepth - thickness);

  const c1x = x1 + dx * 0.26;
  const c2x = x1 + dx * 0.74;
  const c1yOuter = y1 + (y2 - y1) * 0.22 + dir * outerDepth;
  const c2yOuter = y1 + (y2 - y1) * 0.78 + dir * outerDepth;
  const c1yInner = y1 + (y2 - y1) * 0.22 + dir * innerDepth;
  const c2yInner = y1 + (y2 - y1) * 0.78 + dir * innerDepth;

  return [
    `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `C ${c1x.toFixed(2)} ${c1yOuter.toFixed(2)}, ${c2x.toFixed(2)} ${c2yOuter.toFixed(2)}, ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `C ${c2x.toFixed(2)} ${c2yInner.toFixed(2)}, ${c1x.toFixed(2)} ${c1yInner.toFixed(2)}, ${x1.toFixed(2)} ${y1.toFixed(2)} Z`,
  ].join(' ');
}

/** Compact arching vector slur icon (curves upward like a phrase mark) */
export function SlurIcon({ className = 'w-4 h-3' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 12" className={className} aria-hidden="true">
      <path
        d="M 1.5 9.5 C 7 1.2, 17 1.2, 22.5 9.5 C 17 3.5, 7 3.5, 1.5 9.5 Z"
        fill="currentColor"
      />
    </svg>
  );
}
