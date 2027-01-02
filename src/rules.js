// The extra rules from gate 100 (ZR-140). Every RULE_EVERY gates a new rule
// is announced; from gate RULE_PAIRS_FROM two rules run at once. A gate is
// never special in more than one way, and the current never moves the player.
// Pure game logic, no drawing or browser code.
import {
  CURRENT_SPEED, CURRENT_TIME, ENEMY_MARGIN, GATE_W, H, RULE_CHANCE, RULE_EVERY, RULE_FROM, RULE_NOTICE, RULE_PAIRS_FROM,
  RULE_REST, SHADOW_ALPHA, SHADOW_FAR, SHADOW_NEAR, TILT_MAX,
} from './config.js';
import { earnQuiet } from './weapons.js';

export const RULES = ['current', 'tilt', 'beat', 'shadow'];
// Shadow and tilt never come together: too hard to read.
export const RULE_PAIRS = [['current', 'tilt'], ['beat', 'shadow'], ['tilt', 'beat'], ['current', 'shadow'], ['current', 'beat']];

// The rules that belong to gate number `no` (numbered from 1), if any.
export function rulesFor(no) {
  if (no <= RULE_FROM) return [];
  if (no <= RULE_PAIRS_FROM) return [RULES[Math.floor((no - 1 - RULE_FROM) / RULE_EVERY)]];
  return RULE_PAIRS[Math.floor((no - 1 - RULE_PAIRS_FROM) / RULE_EVERY) % RULE_PAIRS.length];
}

// The shapes a gate can get under each rule.
const SHAPES = { current: ['move', 'valve'], tilt: ['tilt'], beat: ['valve'], shadow: ['shadow'] };

// The shape of the next gate after gate 100: at most one special gate in
// RULE_REST + 1, never one of the first two gates of a rule, which are
// already in view when it is announced.
export function ruleKind(s, rng) {
  const no = s.gatesSpawned + 1;
  if (s.plainGates < RULE_REST || (no - 1) % RULE_EVERY < 2 || rng() >= RULE_CHANCE) return 'plain';
  const shapes = rulesFor(no).flatMap((rule) => SHAPES[rule]);
  return shapes[Math.floor(rng() * shapes.length)];
}

export const beats = (no) => rulesFor(no).includes('beat');

// How fast the current drifts now, down (+) or up (-) in px/s: it turns every
// CURRENT_TIME s, smoothly.
export function currentSpeed(s) {
  if (!rulesFor(s.gatesPassed + 1).includes('current')) return 0;
  return CURRENT_SPEED * Math.min(Math.max(Math.sin((s.playTime * Math.PI) / CURRENT_TIME) * 6, -1), 1);
}

// Under the current rule a moving gate goes the way the current goes, so the
// walls and the arrows in the water agree (ZR-141): its opening is highest
// when the current starts to go down.
export function driftGate(s, gate) {
  if (gate.kind !== 'move' || !rulesFor(s.gatesSpawned + 1).includes('current')) return;
  gate.period = 2 * CURRENT_TIME;
  gate.phase = (s.playTime * Math.PI) / CURRENT_TIME - Math.PI / 2;
}

// The current moves rivals and obstacles, never the player or the buddies.
export function driftEnemies(s, dt) {
  const step = currentSpeed(s) * dt;
  if (!step) return;
  s.drift += step; // the arrows in the water follow it
  for (const e of s.enemies) {
    if (e.splat) continue;
    const key = e.baseY === undefined ? 'y' : 'baseY';
    e[key] = Math.min(Math.max(e[key] + step, ENEMY_MARGIN), H - ENEMY_MARGIN);
  }
}

// Announces the rules when their first gate comes next.
export function updateRules(s, dt) {
  if (s.ruleNotice) {
    s.ruleNotice.t -= dt;
    if (s.ruleNotice.t <= 0) s.ruleNotice = null;
  }
  if (s.gatesPassed < RULE_FROM || s.gatesPassed % RULE_EVERY || s.rulesTold === s.gatesPassed) return;
  s.rulesTold = s.gatesPassed;
  s.ruleNotice = { rules: rulesFor(s.gatesPassed + 1), t: RULE_NOTICE };
}

// One credit more per gate for each rule.
export function payRules(s) {
  earnQuiet(s, 'rules', rulesFor(s.gatesPassed).length);
}

// The opening of a gate at x: a tilting gate is slanted, all others straight.
export function openingAt(g, x) {
  const shift = (g.slope ?? 0) * (Math.min(Math.max(x, g.x), g.x + GATE_W) - g.x - GATE_W / 2);
  return { top: g.cy - g.gap / 2 + shift, bottom: g.cy + g.gap / 2 + shift };
}

// The space between a round body and the upper and lower edge of a gate.
export function spaceIn(body, g) {
  const { top, bottom } = openingAt(g, body.x);
  const r = body.r * Math.hypot(1, g.slope ?? 0);
  return { above: body.y - r - top, below: bottom - body.y - r };
}

export const tiltSlope = (phase) => Math.tan(TILT_MAX) * Math.sin(phase);

// How solid the wall of a shadow gate looks; its dark outline is always solid.
export function shadowAlpha(g, cell) {
  const k = (SHADOW_FAR - (g.x - cell.x)) / (SHADOW_FAR - SHADOW_NEAR);
  return SHADOW_ALPHA + (1 - SHADOW_ALPHA) * Math.min(Math.max(k, 0), 1);
}
