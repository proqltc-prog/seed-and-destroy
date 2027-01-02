// The role of the buddies (ZR-139): one for the whole team, chosen in the
// store. Roles are earned by playing, never bought, and stay small: without a
// buddy they do nothing. Pure game logic, no drawing or browser code.
import { GUARD_PAUSE, SCOUT_REACH, SCOUT_SPEED } from './config.js';
import { isProtected } from './weapons.js';

// `runs`: finished runs needed to unlock the role.
export const ROLES = [
  { id: 'cheer', runs: 0 },
  { id: 'scout', runs: 10 },
  { id: 'guardian', runs: 25 },
];

export const roleUnlocked = (s, role) => s.runsTotal >= role.runs;

// A stored role, kept only when it exists and is unlocked.
export function normalizeRole(s, id) {
  const role = ROLES.find((r) => r.id === id);
  return role && roleUnlocked(s, role) ? id : 'cheer';
}

// Chooses a role. Returns 'equipped', 'active' (already) or 'locked'.
export function chooseRole(s, id) {
  if (!roleUnlocked(s, ROLES.find((r) => r.id === id))) return 'locked';
  if (s.role === id) return 'active';
  s.role = id;
  return 'equipped';
}

// The role unlocked by exactly this number of finished runs, or undefined.
export const newRole = (s) => ROLES.find((r) => r.runs > 0 && r.runs === s.runsTotal);

const working = (s, id) => s.role === id && s.buddies.length > 0;

// The scout pulls mystery boxes and lost buddies nearby towards the player.
export function scoutPull(s, dt) {
  if (!working(s, 'scout')) return;
  for (const o of [...s.boxes, ...s.pickups]) {
    const dx = s.cell.x - o.x;
    const dy = s.cell.y - o.y;
    const d = Math.hypot(dx, dy);
    if (d > SCOUT_REACH || d < 1) continue;
    const step = Math.min(SCOUT_SPEED * dt, d);
    o.x += (dx / d) * step;
    o.y += (dy / d) * step;
  }
}

// The guardian is ready to take one bounce off a fat rival.
export const guardReady = (s) => working(s, 'guardian') && !(s.guardIn > 0);

export function updateGuard(s, dt) {
  s.guardIn = Math.max(s.guardIn - dt, 0);
}

// A bounce off a fat rival: true when the guardian takes it, so the player
// keeps swimming straight. Not spent while the player is protected.
export function guardBounce(s) {
  if (!guardReady(s) || isProtected(s)) return false;
  s.guardIn = GUARD_PAUSE;
  return true;
}
