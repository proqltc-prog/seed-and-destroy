// The record line (ZR-137): where in this run the player's own record is
// beaten. Pure game logic, no drawing or browser code.
import { GATE_W, RECORD_NEAR } from './config.js';

// Points still needed to beat the record; 0 without a record or once beaten.
export function toRecord(s) {
  return s.best > 0 ? Math.max(s.best - s.score + 1, 0) : 0;
}

// The gate ahead whose passing beats the record, or null when it is not in
// view yet. Counts again at every step, because a gate pays two points as
// long as the score doubler lasts.
export function recordGate(s) {
  let need = toRecord(s);
  if (!need) return null;
  for (const g of s.gates) {
    if (g.passed) continue;
    const time = (g.x + GATE_W - s.cell.x + s.cell.r) / s.speed;
    need -= s.doubleTime > time ? 2 : 1;
    if (need <= 0) return g;
  }
  return null;
}

// "N to go" shows for the last RECORD_NEAR points.
export function recordNear(s) {
  const need = toRecord(s);
  return need > 0 && need <= RECORD_NEAR ? need : 0;
}
