// Slipstream (ZR-138). Pure game logic, no drawing or browser code. It pays
// for passing close to a wall or an obstacle that costs a heart, without
// touching it.
import { SLIP_WALL, SLIP_WALL_TIGHT, SLIP_OBSTACLE, SLIP_CREDITS, SLIP_CREDITS_TIGHT, SLIP_PAUSE } from './config.js';
import { t } from './i18n.js';
import { addSparks, earnBonus, isProtected } from './weapons.js';

// One close pass: credits, sparks and the counter. Two walls and obstacles
// right after each other count once.
function slip(s, credits, y) {
  if (s.t - s.slipAt < SLIP_PAUSE) return;
  s.slipAt = s.t;
  s.slips += 1;
  const paid = earnBonus(s, 'slips', credits, s.cell.x + 46, s.cell.y - 20);
  if (paid) Object.assign(s.popups.at(-1), { text: `${t(s.lang, 'slipstream')} ×${s.slips} +${paid}`, color: '#8fe3ff' });
  addSparks(s, { x: s.cell.x, y, n: credits === SLIP_CREDITS_TIGHT ? 10 : 6, color: '#8fe3ff', speed: 150, size: 3 });
  s.impact ??= 'slip';
}

// A wall was passed at g.minClear px. `g.guarded`: the player was protected
// somewhere in the opening, so there was no risk.
export function slipGate(s, g) {
  if (g.guarded || g.destroyed || !(g.minClear >= 0) || g.minClear > SLIP_WALL) return;
  slip(s, g.minClear <= SLIP_WALL_TIGHT ? SLIP_CREDITS_TIGHT : SLIP_CREDITS, s.cell.y + g.minSide * s.cell.r);
}

// Follows how close an obstacle comes; once it is behind the player it pays.
export function slipObstacle(s, e) {
  const { cell } = s;
  if (e.slipped || e.destroyed) return;
  const clear = Math.hypot(e.x - cell.x, e.y - cell.y) - e.r - cell.r;
  if (clear < (e.near ?? Infinity)) e.near = clear;
  if (clear <= SLIP_OBSTACLE && isProtected(s)) e.guarded = true;
  if (e.x + e.r > cell.x - cell.r) return;
  e.slipped = true;
  if (!e.guarded && e.near >= 0 && e.near <= SLIP_OBSTACLE) slip(s, SLIP_CREDITS, cell.y);
}
