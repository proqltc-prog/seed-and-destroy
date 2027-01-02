// Buddies (ZR-128): every heart beyond the player's own cell is a small buddy
// swimming behind the player. Pure game logic, no drawing or browser code;
// randomness is injected as `rng`.
// - They follow the player's path in a loose formation (BUDDY_SLOTS), each
//   with a little character, squeeze through openings, never enter a wall,
//   keep room from each other and swerve around floaters.
// - Each one wears a random skin the player owns.
// - During a weapon boost each one gets a random gun (never the sword) and
//   hunts the obstacles ahead, always behind the player.
// - A lost buddy tumbles away as an angel and takes revenge on the floaters
//   around the player.
// - They talk: a line that fits what just happened, in the game's language.
import {
  W, H, GATE_W, BUDDY_SLOTS, BUDDY_SPACE, BUDDY_HUNT, BUDDY_WALL, BUDDY_GUNS, BUDDY_AIM_MAX,
  BULLET_SPEED, ZAP_TIME, BUDDY_KILL_CREDITS, REVENGE_RADIUS, ANGEL_TIME, ANGEL_TUMBLE, BURST_TIME,
  SAY_TIME, SAY_LETTER, SAY_SHORT, SEE_EVERY, SEE_RANGE, SEE_ARMED, PUSH_TALK, TALK_PAUSE, IDLE_MIN, IDLE_RANGE, MILESTONE, TRICK_MIN, TRICK_RANGE, TRICK_TIME,
  BAM_FAT, BAM_PUSH, BAM_PAUSE, BAM_RARE, BAM_RARE_PAUSE, BAM_TIME,
} from './config.js';
import { nextQuote } from './quotes.js';
import { openingAt } from './rules.js';
import { destroyEnemy, addSparks } from './weapons.js';
import { findItem } from './shop.js';
import { lines, t } from './i18n.js';

export const GUN_IDS = Object.keys(BUDDY_GUNS);
const SPEED_REF = 150; // px/s, the scroll speed when none is known yet

export const pick = (list, rng) => list[Math.floor(rng() * list.length)];
const between = (rng, a, b) => a + rng() * (b - a);
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

// Where buddy i swims: [dx, dy] from the player's path.
export function slot(i) {
  if (i < BUDDY_SLOTS.length) return BUDDY_SLOTS[i];
  return [-122 - 40 * Math.ceil((i - 6) / 2), i % 2 ? -30 : 30];
}

// Skins the player owns, as store items.
export function ownedSkins(s) {
  return s.owned.filter((id) => id.startsWith('skin-')).map(findItem);
}

// Gives a buddy a gun, or takes it away (gun = null).
export function arm(b, gun, rng) {
  b.gun = gun;
  b.weapon = gun ? { id: gun, cooldown: 0, charge: 0, rockets: 4 } : null;
  b.cd = between(rng, 0.1, 0.5);
}

export function newBuddy(s, x, y, rng) {
  const b = {
    x, y, vx: -40, vy: 0,
    k: between(rng, 6, 9), wig: between(rng, 1, 3.5), wf: between(rng, 1.5, 3.5), wp: between(rng, 0, 6), beat: between(rng, 14, 20),
    skin: pick(ownedSkins(s), rng), trickIn: between(rng, 3, 9), loop: 0, sayT: 0, say: '',
  };
  arm(b, s.weapon ? pick(GUN_IDS, rng) : null, rng); // joining during a boost: armed right away
  return b;
}

// A line for this situation in the game's language, not one used lately (ZR-132).
export const line = nextQuote;

export function sayAt(b, text) {
  b.say = text;
  b.sayT = SAY_TIME + Math.max(text.length - SAY_SHORT, 0) * SAY_LETTER;
}

// One buddy says a line for situation `key`. Lines wait for the pause after
// the last one, except at important moments (`force`). Returns true when said.
export function say(s, key, rng, { who = null, force = false } = {}) {
  if (!force && s.talkPause > 0) return false;
  const free = s.buddies.filter((b) => b.sayT <= 0);
  const b = who ?? (free.length ? pick(free, rng) : pick(s.buddies, rng));
  if (!b) return false;
  sayAt(b, line(s, key, rng));
  s.talkPause = TALK_PAUSE;
  s.idleIn = IDLE_MIN + rng() * IDLE_RANGE;
  return true;
}

// A lost buddy becomes an angel: it tumbles away, then floats up waving.
export function addAngel(s, b, rng) {
  s.angels.push({
    x: Math.max(b.x, 30), y: b.y, vx: 70, vy: -220, spin: 0, age: 0, t: ANGEL_TIME, skin: b.skin, say: line(s, 'talkBye', rng),
  });
}

// One buddy per heart beyond the player's own. A new one swims in from where
// it was picked up (s.joinAt) and says hi; a lost one becomes an angel.
export function syncBuddies(s, rng) {
  const want = Math.max(s.hearts - 1, 0);
  while (s.buddies.length < want) {
    const at = s.joinAt ?? s.cell;
    const b = newBuddy(s, at.x, at.y, rng);
    s.buddies.push(b);
    if (s.state === 'play' && s.playTime > 1) say(s, 'talkJoin', rng, { who: b, force: true });
  }
  s.joinAt = null;
  while (s.buddies.length > want) addAngel(s, s.buddies.pop(), rng);
}

// Follows the weapon boost: a new weapon arms every buddy with a random gun,
// its end disarms them. Returns true when a new boost just started.
export function followWeapon(s, rng) {
  const started = Boolean(s.weapon) && s.weapon !== s.armedFor;
  if (started) {
    for (const b of s.buddies) arm(b, pick(GUN_IDS, rng), rng);
    const b = pick(s.buddies, rng);
    if (b) say(s, `talk-${b.gun}`, rng, { who: b, force: true }); // about its own new weapon
  }
  if (!s.weapon && s.armedFor) {
    for (const b of s.buddies) arm(b, null, rng);
    say(s, 'talkWeaponEnd', rng, { force: true });
  }
  s.armedFor = s.weapon;
  return started;
}

// Where the player was `ago` seconds back.
export function pathY(s, time) {
  const h = s.trail;
  for (let i = h.length - 1; i >= 0; i--) if (h[i].t <= time) return h[i].y;
  return h.length ? h[0].y : s.cell.y;
}

// Obstacles ahead of the player on screen, the nearest first.
export function targets(s) {
  return s.enemies
    .filter((e) => !e.destroyed && !e.splat && e.x > s.cell.x + 10 && e.x < W + 10)
    .sort((a, b) => a.x - b.x);
}

// A wall between the buddy and the target blocks the shot, unless the target
// is level with that wall's opening.
export function clearShot(s, b, e) {
  return !s.gates.some((g) => !g.destroyed && g.x + GATE_W > b.x && g.x < e.x
    && (e.y < g.cy - g.gap / 2 + 8 || e.y > g.cy + g.gap / 2 - 8));
}

// Every target is hunted by one armed buddy at most: the one closest to it in height.
export function assignTargets(s, prey) {
  for (const b of s.buddies) b.target = null;
  for (const e of prey) {
    const free = s.buddies.filter((b) => b.gun && !b.target && clearShot(s, b, e));
    if (free.length) free.sort((a, c) => Math.abs(a.y - e.y) - Math.abs(c.y - e.y))[0].target = e;
  }
}

// One shot of a buddy's gun at target e. Returns false when the laser is out of reach.
export function shoot(s, b, e, rng) {
  const g = BUDDY_GUNS[b.gun];
  const mx = b.x + 12;
  const my = b.y + 2;
  const flight = Math.max((e.x - mx) / BULLET_SPEED, 0.05);
  const aim = clamp((e.y - my) / flight, -BUDDY_AIM_MAX, BUDDY_AIM_MAX);
  if (g.shot === 'zap') {
    if (Math.hypot(e.x - mx, e.y - my) > g.range) return false;
    destroyEnemy(s, e, b.gun, BUDDY_KILL_CREDITS);
    s.zaps.push({ points: [{ x: mx, y: my }, { x: e.x, y: e.y }], t: ZAP_TIME });
  } else if (g.shot === 'fan') {
    for (const d of [-90, 0, 90]) s.bullets.push({ x: mx, y: my, vy: aim + d, r: 2.5, buddy: true, by: b.gun });
  } else {
    const spread = g.shot === 'spray' ? between(rng, -60, 60) : 0;
    s.bullets.push({ x: mx, y: my, vy: aim + spread, r: g.shot === 'rocket' ? 4 : 2.5, buddy: true, by: b.gun });
  }
  b.weapon.cooldown = 0.12; // a little recoil in the drawing
  return true;
}

// Moves one buddy towards its place, out of walls and away from floaters and
// the other buddies.
export function steer(s, b, i, dt) {
  const { cell } = s;
  const [dx0, dy0] = slot(i);
  const speed = s.speed || SPEED_REF;
  const tx = Math.min(cell.x + dx0, cell.x - 26); // always behind the player
  const base = pathY(s, s.t - (cell.x - tx) / speed);
  let ty = base + dy0 + Math.sin(s.t * b.wf + b.wp) * b.wig;
  if (b.target) ty = clamp(b.target.y, Math.max(base - BUDDY_HUNT, 24), Math.min(base + BUDDY_HUNT, H - 24));
  let ay = 0;
  for (const g of s.gates) { // squeeze through the opening
    if (g.destroyed || b.x + 10 < g.x - 24 || b.x - 10 > g.x + GATE_W + 6) continue;
    const { top, bottom } = openingAt(g, b.x);
    const lo = top + BUDDY_WALL;
    const hi = bottom - BUDDY_WALL;
    ty = clamp(ty, lo, hi);
    if (b.x + 6 > g.x && b.x - 6 < g.x + GATE_W) ay += (clamp(b.y, lo, hi) - b.y) * 500;
  }
  let ax = b.k * b.k * (tx - b.x) - 2 * b.k * b.vx;
  ay += b.k * b.k * (ty - b.y) - 2 * b.k * b.vy;
  for (const o of s.buddies) { // keep room between buddies
    const ddx = b.x - o.x;
    const ddy = b.y - o.y;
    const d = Math.hypot(ddx, ddy);
    if (o !== b && d < BUDDY_SPACE && d > 0.1) {
      ax += (ddx / d) * (BUDDY_SPACE - d) * 60;
      ay += (ddy / d) * (BUDDY_SPACE - d) * 90;
    }
  }
  for (const e of s.enemies) { // swerve around floaters and rivals
    const ddx = b.x - e.x;
    const ddy = b.y - e.y;
    const d = Math.hypot(ddx, ddy);
    const reach = e.r + 24;
    if (d < reach && d > 0.1) {
      const push = (reach - d) * 80;
      ax += (ddx / d) * push * 0.5;
      ay += (ddy / d) * push * 1.4;
    }
  }
  b.vx += ax * dt;
  b.vy += ay * dt;
  b.x += b.vx * dt;
  b.y = clamp(b.y + b.vy * dt, 8, H - 8);
  for (const g of s.gates) { // a wall is hard: inside its width a buddy stays in the opening
    if (g.destroyed || b.x + 12 < g.x || b.x - 12 > g.x + GATE_W) continue;
    const { top, bottom } = openingAt(g, b.x);
    const lo = top + BUDDY_WALL;
    const hi = bottom - BUDDY_WALL;
    if (b.y < lo) { b.y = lo; b.vy = Math.max(b.vy, 0); }
    if (b.y > hi) { b.y = hi; b.vy = Math.min(b.vy, 0); }
  }
}

// A buddy with a gun fires at its target when lined up with it.
export function fight(s, b, dt, rng) {
  b.weapon.cooldown = Math.max(b.weapon.cooldown - dt, 0);
  b.cd -= dt;
  const e = b.target;
  if (e && Math.abs(e.y - b.y) < e.r + 40 && b.cd <= 0 && shoot(s, b, e, rng)) b.cd = BUDDY_GUNS[b.gun].every;
}

// Now and then a buddy loops, with a few sparkles at the end.
export function trick(s, b, dt, rng) {
  if (b.loop > 0) {
    b.loop = Math.max(b.loop - dt, 0);
    if (b.loop === 0) addSparks(s, { x: b.x, y: b.y, n: 6, color: '#ffe066', speed: 90, size: 2 });
    return;
  }
  b.trickIn -= dt;
  if (b.trickIn <= 0) {
    b.trickIn = TRICK_MIN + rng() * TRICK_RANGE;
    b.loop = TRICK_TIME;
  }
}

// Angels tumble away first, then float up upright, swaying, and fade.
export function updateAngels(s, dt) {
  for (const f of s.angels) {
    f.age += dt;
    f.t -= dt;
    if (f.age < ANGEL_TUMBLE) {
      f.vy += 500 * dt;
      f.spin += 14 * dt;
    } else {
      f.spin *= Math.exp(-8 * dt);
      f.vy += (-55 - f.vy) * 4 * dt;
      f.vx += (-6 - f.vx) * 3 * dt;
      f.x += Math.sin(f.age * 4) * 18 * dt;
    }
    f.x = Math.max(f.x + f.vx * dt, 26); // the angel stays on screen
    f.y += f.vy * dt;
  }
  s.angels = s.angels.filter((f) => f.t > 0);
}

// What the buddies say on their own: about what was destroyed, a close call,
// a new record, a new zone, the shield, score x2, every MILESTONE gates, and
// now and then without a reason.
export function chatter(s, dt, rng) {
  s.talkPause = Math.max(s.talkPause - dt, 0);
  for (const b of s.buddies) b.sayT = Math.max(b.sayT - dt, 0);
  if (s.extraCredits > s.seenExtra) { // something was destroyed: often about what it was
    const kind = ['thin', 'fat'].includes(s.lastKill) ? 'rival' : s.lastKill;
    say(s, rng() < 0.6 ? `talkKill-${kind}` : 'talkKill', rng);
    s.seenExtra = s.extraCredits;
  }
  if (s.closeCall) {
    s.closeCall = false;
    say(s, 'talkCloseCall', rng);
  }
  if (s.best > 0 && s.score > s.best && !s.recordSaid) {
    s.recordSaid = true;
    say(s, 'talkRecord', rng, { force: true });
  }
  if (s.zone !== s.seenZone) {
    if (s.score > 0) say(s, 'talkZone', rng, { force: true });
    s.seenZone = s.zone;
  }
  if (s.shieldTime > 0 && !s.shieldWasOn) say(s, 'talkShield', rng, { force: true });
  if (s.doubleTime > 0 && !s.doubleWasOn) say(s, 'talkDouble', rng, { force: true });
  s.shieldWasOn = s.shieldTime > 0;
  s.doubleWasOn = s.doubleTime > 0;
  if (s.gatesPassed > 0 && s.gatesPassed % MILESTONE === 0 && s.milestone !== s.gatesPassed) {
    s.milestone = s.gatesPassed;
    const [first, second] = [...s.buddies].sort(() => rng() - 0.5);
    if (first) sayAt(first, `${s.gatesPassed}!`); // one shouts the number...
    if (second) sayAt(second, line(s, 'talkGates', rng)); // ...another one a quote
    s.talkPause = TALK_PAUSE;
  }
  s.idleIn -= dt;
  if (s.idleIn <= 0) {
    s.idleIn = IDLE_MIN + rng() * IDLE_RANGE;
    say(s, 'talkIdle', rng);
  }
}

// What comes into view (ZR-132): obstacles, special gates and mystery boxes on
// the right side of the screen that nobody talked about yet.
export function inView(s) {
  const things = [
    ...s.enemies.filter((e) => !e.destroyed && !e.splat).map((e) => [e, { thin: 'rival' }[e.kind] ?? e.kind]),
    ...s.gates.filter((g) => ['move', 'valve', 'tilt', 'shadow'].includes(g.kind)).map((g) => [g, g.kind]),
    ...s.boxes.map((b) => [b, b.kind]),
  ];
  return things.filter(([o]) => !o.seen && o.x > W * 0.6 && o.x < W - 10);
}

// Now and then a buddy says something funny about what is coming, or about
// the hunt when the squad is armed.
export function remark(s, dt, rng) {
  s.seeIn -= dt;
  if (s.seeIn > 0 || s.talkPause > 0) return;
  const things = inView(s);
  if (!things.length) return;
  const [thing, kind] = pick(things, rng);
  const hunt = s.weapon && s.enemies.includes(thing) && rng() < SEE_ARMED;
  if (!say(s, `talkSee-${hunt ? 'armed' : kind}`, rng)) return;
  thing.seen = true;
  s.seeIn = SEE_EVERY + rng() * SEE_RANGE;
}

// One step of the buddies, their angels and their talk.
export function updateBuddies(s, dt, rng) {
  s.trail.push({ t: s.t, y: s.cell.y });
  while (s.trail.length && s.trail[0].t < s.t - 3) s.trail.shift();
  syncBuddies(s, rng);
  assignTargets(s, s.state === 'play' ? targets(s) : []);
  s.buddies.forEach((b, i) => {
    steer(s, b, i, dt);
    if (s.state !== 'play') return;
    if (b.gun) fight(s, b, dt, rng);
    trick(s, b, dt, rng);
  });
  updateAngels(s, dt);
  if (s.state !== 'play') return;
  chatter(s, dt, rng);
  remark(s, dt, rng);
}

// After a hit (called by loseHeart, hearts already lowered): the buddies get a
// fright and one of them reacts. The last buddy left is scared; otherwise
// someone comments on what was hit: a wall, a floater or the edge.
export function scareBuddies(s, rng) {
  for (const b of s.buddies) {
    b.vx += -80 + rng() * 60;
    b.vy += -180 + rng() * 360;
  }
  const left = Math.max(s.hearts - 1, 0); // buddies after the one that is lost
  const stay = s.buddies.slice(0, left);
  if (left === 1) say(s, 'talkLastOne', rng, { who: stay[0], force: true });
  if (left < 2) return;
  const cause = { wall: 'talkHitWall', floater: 'talkHitFloater', edge: 'talkHitEdge' }[s.hitCause];
  say(s, cause && rng() < 0.7 ? cause : 'talkHit', rng, { who: pick(stay, rng), force: true });
}

// The buddy that is lost takes revenge: floaters close to the player are destroyed.
export function buddyBlast(s) {
  const { cell } = s;
  let hit = false;
  for (const e of s.enemies) {
    if (!e.destroyed && Math.hypot(e.x - cell.x, e.y - cell.y) < REVENGE_RADIUS + e.r) {
      destroyEnemy(s, e, 'boom', BUDDY_KILL_CREDITS);
      hit = true;
    }
  }
  s.bursts.push({ x: cell.x, y: cell.y, t: BURST_TIME, big: hit });
}

// The big comic word: a different one each time, never the same twice in a
// row; the rare one ("BAM JONGEUH!") at most once per BAM_RARE_PAUSE s.
export function bamWord(s, rng) {
  const words = lines(s.lang, 'bamWords').filter((w) => w !== s.lastBam);
  const rare = t(s.lang, 'bamRare');
  const word = s.t - s.rareBamAt > BAM_RARE_PAUSE && rare !== s.lastBam && rng() < BAM_RARE ? rare : pick(words, rng);
  s.lastBam = word;
  if (word === rare) s.rareBamAt = s.t;
  return word;
}

// A buddy reacts to a push, a bounce off a fat rival or a splat (s.impact of
// this step); some pushes and bounces also get the big comic word.
export function buddyReact(s, impact, rng) {
  const key = { bump: 'talkPush', bumpFat: 'talkFat', splat: 'talkSplat', strike: 'talkSplat' }[impact];
  if (!key) return;
  const chance = { talkPush: BAM_PUSH, talkFat: BAM_FAT, talkSplat: 0 }[key];
  if (s.t - s.bamAt > BAM_PAUSE && rng() < chance) {
    s.bamAt = s.t;
    s.bams.push({
      x: clamp(s.cell.x + 60, 90, W - 90), y: s.cell.y > 140 ? s.cell.y - 62 : s.cell.y + 62, t: BAM_TIME,
      text: bamWord(s, rng), tilt: between(rng, -0.18, 0.18),
    });
  }
  if (key === 'talkPush' && rng() > PUSH_TALK) return; // (ZR-132)
  if (s.talkPause <= 1) say(s, key, rng, { force: true }); // not every push gets a comment
}

export function updateBams(s, dt) {
  for (const b of s.bams) {
    b.t -= dt;
    b.y -= dt * 20;
  }
  s.bams = s.bams.filter((b) => b.t > 0);
}

// The title of the game-over screen: a different one each run.
export const endTitle = (s) => nextQuote(s, 'endTitles', s.rng);
