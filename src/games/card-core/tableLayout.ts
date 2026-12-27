/**
 * Computes responsive elliptical seat coordinates (%) so opponents always arc
 * cleanly around the top/sides of the table regardless of player count (2-10).
 */
export interface TableSeatSlot {
  x: number; // % 0..100
  y: number; // % 0..100
  side: 'top' | 'left' | 'right';
}

export function computeOpponentArcSeats(opponentCount: number): TableSeatSlot[] {
  if (opponentCount <= 0) return [];
  if (opponentCount === 1) {
    return [{ x: 50, y: 18, side: 'top' }];
  }
  if (opponentCount === 2) {
    return [
      { x: 26, y: 22, side: 'left' },
      { x: 74, y: 22, side: 'right' },
    ];
  }
  if (opponentCount === 3) {
    return [
      { x: 18, y: 34, side: 'left' },
      { x: 50, y: 16, side: 'top' },
      { x: 82, y: 34, side: 'right' },
    ];
  }

  // Spread evenly from left-lower (~192°) over the top (270°) to right-lower (~348°)
  const startDeg = 196;
  const endDeg = 344;
  const cx = 50;
  const cy = 58;
  const rx = 38;
  const ry = 42;
  const slots: TableSeatSlot[] = [];

  for (let i = 0; i < opponentCount; i++) {
    const t = opponentCount === 1 ? 0.5 : i / (opponentCount - 1);
    const deg = startDeg + (endDeg - startDeg) * t;
    const rad = (deg * Math.PI) / 180;
    const x = Math.round((cx + Math.cos(rad) * rx) * 10) / 10;
    const y = Math.round((cy + Math.sin(rad) * ry) * 10) / 10;
    const side: TableSeatSlot['side'] =
      x < 35 ? 'left' : x > 65 ? 'right' : 'top';
    slots.push({ x, y, side });
  }
  return slots;
}
