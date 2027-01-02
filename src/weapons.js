// Mystery boxes, boost effects and weapon effects (ZR-13). Pure game logic:
// no drawing or browser code. Randomness is injected as `rng`.
import {
  W, H, GATE_W, MAX_HEARTS, MYSTERY_MIN_SCORE, MYSTERY_R, RICH_SCORE,
  BOOST_BOX_CHANCE, BOOST_BOX_CHANCE_LATE, BOOST_BOX_CHANCE_DEEP, RULE_FROM, WEAPON_BOX_CHANCE,
  SHIELD_TIME, DOUBLE_TIME, WEAPON_FX, WEAPON_MUZZLE, BULLET_SPEED, MISSILE_SPEED, BURST_TIME,
  HEART_FULL_CREDITS, KILL_CREDITS, BUDDY_KILL_CREDITS, POPUP_TIME, POPUP_RISE,
  SPARK_TIME, FLASH_TIME, SPARK_MAX, SPARK_DRAG, DEBRIS_COLORS, ZAP_TIME, WRECK_TIME, COMIC_TIME, COMIC_MARGIN, COMIC_LETTER,
  SUPER_CHANCE, SUPER_SURE, SUPER_LONGER, SUPER_LOOT, SUPER_TIME, SUPER_ROCKETS, SUPER_CREDITS, SUPER_SHIELD,
} from './config.js';
import { nextQuote } from './quotes.js';
import { earn, killPay } from './credits.js';
import { t } from './i18n.js';
import { openingAt } from './rules.js';

const overlaps = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r;

// Chance per new gate of a boost box and of a weapon box (ZR-36): both rare
// below RICH_SCORE; from there on boost boxes come more often.
// After gate RULE_FROM they are scarcer again (ZR-140).
export function boxChances(score, gates = 0) {
  const late = gates >= RULE_FROM ? BOOST_BOX_CHANCE_DEEP : BOOST_BOX_CHANCE_LATE;
  return { boost: score >= RICH_SCORE ? late : BOOST_BOX_CHANCE, weapon: WEAPON_BOX_CHANCE };
}

// A box may appear in a new gate opening once the run is under way, and
// only one at a time. One draw decides: boost box, weapon box or nothing.
export function maybeSpawnBox(s, x, y, rng) {
  if (s.score < MYSTERY_MIN_SCORE || s.boxes.length > 0) return;
  const chance = boxChances(s.score, s.gatesSpawned);
  const draw = rng();
  if (draw < chance.boost) s.boxes.push({ kind: 'boost', x, y, r: MYSTERY_R });
  else if (draw < chance.boost + chance.weapon) s.boxes.push({ kind: 'weapon', x, y, r: MYSTERY_R });
}

// The muzzle of a held weapon (ZR-72): where its shots leave.
export function muzzlePoint(cell, id) {
  const m = WEAPON_MUZZLE[id];
  return { x: cell.x + m.x + m.rx * cell.r, y: cell.y + m.y + m.ry * cell.r };
}

// Damage is ignored while invulnerable after a hit or shielded by a boost.
export function isProtected(s) {
  return s.invulnerable > 0 || s.shieldTime > 0;
}

// Extra credits earned in a run (ZR-64), with a small "+n" where it happened.
// Returns what was paid: nothing, and no "+n", once the most of this kind
// was reached (ZR-144).
export function earnExtra(s, kind, n, x, y) {
  const paid = earn(s, kind, n);
  if (paid) s.popups.push({ x, y, text: `+${paid}`, t: POPUP_TIME });
  return paid;
}

// Extra credits without a "+n" (ZR-140), for something that comes with every gate.
export function earnQuiet(s, kind, n) {
  s.seenExtra += earn(s, kind, n);
}

// Extra credits that are not for a kill: the buddies do not talk about one (ZR-138).
export function earnBonus(s, kind, n, x, y) {
  const paid = earnExtra(s, kind, n, x, y);
  s.seenExtra += paid;
  return paid;
}

// A heart: one more, or HEART_FULL_CREDITS when all hearts are already full (ZR-64).
// The new buddy swims in from (x, y) (ZR-128).
export function gainHeart(s, x, y) {
  if (s.hearts >= MAX_HEARTS) {
    earnBonus(s, 'kills', HEART_FULL_CREDITS, x, y);
    return;
  }
  s.hearts += 1;
  s.joinAt = { x, y: y + 20 };
}

// Popups float up and fade; they drift with the scroll.
export function updatePopups(s, dt) {
  for (const p of s.popups ?? []) {
    p.t -= dt;
    p.y -= (POPUP_RISE / POPUP_TIME) * dt;
    if (!p.still) p.x -= s.speed * dt;
  }
  s.popups = (s.popups ?? []).filter((p) => p.t > 0);
}

// Starts the effect of the active boost.
export function applyBoost(s) {
  const id = s.equipped.boost;
  if (id === 'boost-heart') gainHeart(s, s.cell.x, s.cell.y - 24);
  else if (id === 'boost-shield') s.shieldTime = SHIELD_TIME;
  else s.doubleTime = DOUBLE_TIME;
}

// Starts the effect of the active weapon; a new box restarts it.
export function startWeapon(s) {
  const id = s.equipped.weapon;
  const fx = WEAPON_FX[id];
  s.weapon = { id, kind: fx.kind, time: fx.time, cooldown: 0, charge: fx.charge ?? 0, rockets: fx.rockets ?? 0 };
}

// Whether this box is a super box (ZR-139), and which surprise it holds:
// 'longer', 'loot' or 'shield', or null for an ordinary box.
export function superKind(s, rng) {
  s.plainBoxes += 1;
  if (rng() >= SUPER_CHANCE && s.plainBoxes < SUPER_SURE) return null;
  s.plainBoxes = 0;
  const roll = rng();
  if (roll < SUPER_LONGER) return 'longer';
  return roll < SUPER_LONGER + SUPER_LOOT ? 'loot' : 'shield';
}

// The surprise comes on top of what the box always gives: the player's own
// choice never changes. An extra buddy cannot last longer: that is loot.
export function applySuper(s, boxKind, kind) {
  const { x, y } = s.cell;
  let key = kind;
  if (kind === 'longer' && boxKind === 'boost' && s.equipped.boost === 'boost-heart') key = 'loot';
  if (key === 'loot') {
    earnQuiet(s, 'kills', SUPER_CREDITS);
  } else if (key === 'shield') {
    s.shieldTime = Math.max(s.shieldTime, SUPER_SHIELD);
  } else if (boxKind === 'boost') {
    if (s.equipped.boost === 'boost-shield') s.shieldTime *= SUPER_TIME;
    else s.doubleTime *= SUPER_TIME;
  } else if (s.weapon.kind === 'missile') {
    s.weapon.rockets += SUPER_ROCKETS;
    s.weapon.time += SUPER_ROCKETS * WEAPON_FX[s.weapon.id].every;
    key = 'rockets';
  } else s.weapon.time *= SUPER_TIME;
  // Ahead of the player, staying there, so it can be read.
  s.popups.push({ x: x + 110, y: Math.max(s.cell.y - 64, 130), still: true, text: t(s.lang, `super-${key}`), t: POPUP_TIME * 1.6, color: '#ffe066' });
  addSparks(s, { x, y, n: 14, color: '#ffe066', speed: 200, size: 4 });
}

// Impact effects (ZR-73): `n` pieces fly out from (x, y), spread evenly over
// the angle `arc` starting at `from` (radians), with slightly different
// speeds. No randomness, so it stays testable; the spot turns the pattern a
// little so no two look the same. Never more than SPARK_MAX at once.
export function addSparks(s, { x, y, n, color, speed, size, from = 0, arc = Math.PI * 2 }) {
  const sparks = (s.sparks ??= []);
  const turn = ((x * 7 + y * 13) % 10) / 10;
  for (let i = 0; i < n && sparks.length < SPARK_MAX; i++) {
    const a = from + (arc * (i + turn)) / n;
    const v = speed * (0.6 + 0.1 * (i % 5));
    sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: SPARK_TIME, color, size });
  }
}

// A short white flash of radius r where something was hit (ZR-73).
export function addFlash(s, x, y, r) {
  (s.flashes ??= []).push({ x, y, r, t: FLASH_TIME });
}

// Pieces fly on, slow down and drift with the scroll; flashes fade.
export function updateSparks(s, dt) {
  const keep = Math.max(1 - SPARK_DRAG * dt, 0);
  for (const p of s.sparks ?? []) {
    p.x += (p.vx - s.speed) * dt;
    p.y += p.vy * dt;
    p.vx *= keep;
    p.vy *= keep;
    p.t -= dt;
  }
  s.sparks = (s.sparks ?? []).filter((p) => p.t > 0);
  for (const f of s.flashes ?? []) { f.t -= dt; f.x -= s.speed * dt; }
  s.flashes = (s.flashes ?? []).filter((f) => f.t > 0);
  for (const z of s.zaps ?? []) z.t -= dt; // chain-laser bolts fade (ZR-78)
  s.zaps = (s.zaps ?? []).filter((z) => z.t > 0);
}

// Comic words (ZR-117, ZR-118): how each one is tilted.
export const COMIC_TILT = { strike: -0.16, splat: 0.14, pow: -0.12, bam: 0.12, boom: -0.08, kapow: 0.1, slash: -0.2, ratata: -0.1, zap: 0.12 };

// A comic word popping up at (x, y), tilted its own way, starting inside
// the screen; then it drifts with the scroll like the thing it belongs to.
// `word` is the look of the burst, the text a different quote each time (ZR-132).
export function addComic(s, word, x, y) {
  const quote = nextQuote(s, `hit-${word}`, s.rng);
  const margin = Math.max(COMIC_MARGIN, quote.length * COMIC_LETTER); // a long word stays on screen
  const at = Math.min(Math.max(x, margin), W - margin);
  (s.comics ??= []).push({ word, text: quote, x: at, y, t: COMIC_TIME, tilt: COMIC_TILT[word] });
}

// Comic words drift with the scroll and disappear after COMIC_TIME.
export function updateComics(s, dt) {
  for (const c of s.comics ?? []) {
    c.t -= dt;
    c.x -= s.speed * dt;
  }
  s.comics = (s.comics ?? []).filter((c) => c.t > 0);
}

// The comic word of each weapon (ZR-118, ZR-130).
export const WEAPON_WORD = {
  'weapon-sword': 'slash',
  'weapon-handgun': 'pow',
  'weapon-standard': 'bam',
  'weapon-minigun': 'ratata',
  'weapon-missile': 'boom',
  'weapon-laser': 'zap',
};
export const HIT_WORDS = [...Object.values(WEAPON_WORD), 'kapow'];

// The comic word for an enemy destroyed by the weapon `by`: the one that
// really hit it, of the player or of a buddy (ZR-129). One in KAPOW_EVERY
// shots says KAPOW! instead, chosen by the spot (no randomness, so it stays
// testable). `by` can also be a word itself: 'strike' for bowling (ZR-117),
// 'boom' for the revenge of a lost buddy (ZR-128).
export const KAPOW_EVERY = 12;
export function hitWord(by, e) {
  const word = WEAPON_WORD[by];
  if (!word) return by;
  const surprise = Math.floor(Math.abs(e.x * 7 + e.y * 13)) % KAPOW_EVERY === 0;
  return surprise && word !== 'slash' ? 'kapow' : word;
}

// The "+10" of a destroyed enemy stands this far beside its comic word.
export const WORD_POPUP_DX = 54;
export const WORD_ABOVE = 28; // px from the obstacle to its word, so the animation stays visible (ZR-130)

// A weapon word only when no other weapon word is on screen (ZR-118): the
// minigun and the laser can destroy several enemies per second. STRIKE! from
// bowling always shows.
export function wordBusy(s, word) {
  return word !== 'strike' && (s.comics ?? []).some((c) => HIT_WORDS.includes(c.word));
}

// Floaters that play their own animation when destroyed (ZR-111).
export const WRECK_KINDS = ['wbc', 'fungus', 'pill', 'ring'];

// A destroyed enemy flashes white, bursts into pieces in its own colour
// (ZR-73) and pays KILL_CREDITS (ZR-64), or BUDDY_KILL_CREDITS when a buddy
// destroyed it (ZR-128). The buddies talk about what it was (s.lastKill). It
// leaves a wreck that plays the animation of the weapon `by` (ZR-130); without
// a weapon a floater plays its own: it pops, puffs, snaps or spins away
// (ZR-111). A comic word pops up above it, the "+10" beside it (ZR-117, ZR-118).
export function destroyEnemy(s, e, by = 'weapon-handgun', credits = KILL_CREDITS) {
  const weapon = WEAPON_WORD[by] ? by : null;
  const word = hitWord(by, e);
  e.destroyed = true;
  s.lastKill = e.kind;
  if (weapon || WRECK_KINDS.includes(e.kind)) {
    s.wrecks = s.wrecks ?? [];
    s.wrecks.push({ kind: e.kind, x: e.x, y: e.y, r: e.r, phase: e.phase ?? 0, t: WRECK_TIME, by: weapon });
  }
  s.bursts.push({ x: e.x, y: e.y, t: BURST_TIME });
  addFlash(s, e.x, e.y, e.r * 1.6);
  addSparks(s, { x: e.x, y: e.y, n: 8, color: DEBRIS_COLORS[e.kind] ?? '#f4f7ff', speed: 150, size: 3 });
  const paid = earnExtra(s, 'kills', killPay(s, credits), e.x, e.y - e.r - 6);
  if (wordBusy(s, word)) return;
  if (paid) s.popups.at(-1).x += WORD_POPUP_DX;
  addComic(s, word, e.x, e.y - e.r - WORD_ABOVE);
}

// Gates and enemies ahead of the cell and on screen, nearest first.
export function targetsAhead(s) {
  const gates = s.gates.filter((g) => !g.destroyed && !g.passed && g.x + GATE_W > s.cell.x && g.x < W);
  const enemies = s.enemies.filter((e) => !e.destroyed && e.x > s.cell.x && e.x < W + e.r);
  return { gates: gates.sort((a, b) => a.x - b.x), enemies };
}

// A rocket hit (ZR-77): the opening of the wall is blasted wider (the wall
// stays), with debris and a big burst; the shockwave destroys the flying
// objects around the opening. It never harms or moves the player.
// The big burst is drawn where the rocket hit the wall (ZR-81).
export function blastGate(s, g, at = { x: g.x + GATE_W / 2, y: g.cy }) {
  if (g.blasted) return;
  const fx = WEAPON_FX['weapon-missile'];
  g.blasted = true;
  g.gap *= 1 + fx.widen;
  const x = g.x + GATE_W / 2;
  s.bursts.push({ x: at.x, y: at.y, t: BURST_TIME, big: true });
  for (const y of [g.cy - g.gap / 2, g.cy + g.gap / 2]) {
    addSparks(s, { x, y, n: 8, color: '#e8708a', speed: 230, size: 4 }); // pieces of the wall
  }
  for (const e of s.enemies) {
    if (!e.destroyed && Math.hypot(e.x - x, e.y - g.cy) < fx.blast + e.r) destroyEnemy(s, e, 'weapon-missile');
  }
}

// Fires one rocket at the next wall ahead within range that no rocket has
// been sent to yet. Returns true when a rocket left.
export function fireRocket(s, fx) {
  const g = targetsAhead(s).gates.find((gate) => !gate.blasted && !gate.targeted && gate.x - s.cell.x < fx.range);
  if (!g) return false;
  g.targeted = true;
  const muzzle = muzzlePoint(s.cell, 'weapon-missile'); // from the launcher (ZR-72)
  s.missiles.push({ ...muzzle, target: g, type: 'gate', side: muzzle.y <= g.cy ? -1 : 1 });
  s.weapon.rockets--;
  return true;
}

// One zap of the chain laser (ZR-78): the nearest enemy ahead, then from
// each hit enemy the nearest one within chainRange, at most `chain` enemies.
// The bolt (muzzle and hit enemies) glows for ZAP_TIME. Returns true when it
// hit something.
export function zapChain(s, fx) {
  const left = targetsAhead(s).enemies;
  const start = muzzlePoint(s.cell, 'weapon-laser');
  const points = [start];
  let from = start;
  for (let i = 0; i < fx.chain; i++) {
    const reach = i === 0 ? Infinity : fx.chainRange;
    const next = left
      .filter((e) => !e.destroyed && Math.hypot(e.x - from.x, e.y - from.y) < reach + e.r)
      .sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))[0];
    if (!next) break;
    destroyEnemy(s, next, 'weapon-laser');
    points.push({ x: next.x, y: next.y });
    from = next;
  }
  if (points.length === 1) return false;
  (s.zaps ??= []).push({ points, t: ZAP_TIME });
  return true;
}

// Rockets fly to the front of the wall itself (ZR-81), never into the
// opening: to the upper half (side -1) or the lower half (side 1), the one
// nearest to the launcher when it fired, `into` px past the edge of the
// opening, kept on screen.
export function targetPoint(m) {
  const g = m.target;
  const into = WEAPON_FX['weapon-missile'].into;
  const y = g.cy + m.side * (g.gap / 2 + into);
  return { x: g.x, y: Math.min(Math.max(y, 0), H) };
}

export function updateMissiles(s, dt) {
  for (const m of s.missiles) {
    const p = targetPoint(m);
    const d = Math.hypot(p.x - m.x, p.y - m.y);
    const step = MISSILE_SPEED * dt;
    if (d <= step) {
      m.done = true;
      addSparks(s, { x: p.x, y: p.y, n: 6, color: '#ff9f43', speed: 180, size: 3 }); // explosion (ZR-73)
      blastGate(s, m.target, p);
    } else {
      m.x += ((p.x - m.x) / d) * step;
      m.y += ((p.y - m.y) / d) * step;
    }
  }
  s.missiles = s.missiles.filter((m) => !m.done);
}

// Bullets fly to the right and destroy the first enemy they hit. A gate wall
// stops them: guns never destroy walls (ZR-55).
export function updateBullets(s, dt) {
  for (const b of s.bullets) {
    b.x += BULLET_SPEED * dt;
    b.y += b.vy * dt;
    const enemy = s.enemies.find((e) => !e.destroyed && overlaps(b, e));
    if (enemy) {
      destroyEnemy(s, enemy, b.by, b.buddy ? BUDDY_KILL_CREDITS : KILL_CREDITS); // a buddy's bullet pays less (ZR-128)
      b.done = true;
      continue;
    }
    const gate = s.gates.find((g) => !g.destroyed && b.x > g.x && b.x < g.x + GATE_W
      && (b.y < openingAt(g, b.x).top || b.y > openingAt(g, b.x).bottom));
    if (gate) {
      b.done = true;
      // A few yellow sparks bounce back off the wall (ZR-73).
      addSparks(s, { x: gate.x, y: b.y, n: 4, color: '#ffe066', speed: 120, size: 2, from: Math.PI * 0.7, arc: Math.PI * 0.6 });
    }
  }
  s.bullets = s.bullets.filter((b) => !b.done && b.x < W + 10);
}

// Vertical speeds of the shotgun pellets: evenly spread from up to down.
export function shotgunFan(fx) {
  return Array.from({ length: fx.pellets }, (_, i) => fx.fan * ((2 * i) / (fx.pellets - 1) - 1));
}

// Runs the active weapon for one step.
export function updateWeapon(s, dt, rng) {
  const w = s.weapon;
  const fx = WEAPON_FX[w.id];
  const { cell } = s;
  if (w.kind === 'melee') {
    // The sword cuts the enemies right in front of the cell; never gates.
    for (const e of s.enemies) {
      if (!e.destroyed && e.x > cell.x && e.x - cell.x < fx.reach + e.r && Math.abs(e.y - cell.y) < 35) {
        destroyEnemy(s, e, w.id);
      }
    }
  } else if (w.kind === 'gun') {
    w.cooldown -= dt;
    if (w.cooldown <= 0) {
      w.cooldown = fx.fireEvery;
      // The shotgun fires a fan of pellets (ZR-54); other guns one bullet.
      const speeds = fx.pellets ? shotgunFan(fx) : [(rng() * 2 - 1) * fx.spread];
      const muzzle = muzzlePoint(cell, w.id); // from the end of the barrel (ZR-72)
      for (const vy of speeds) s.bullets.push({ x: muzzle.x, y: muzzle.y, vy, r: 3, by: w.id });
    }
  } else if (w.kind === 'missile') {
    // One rocket at a time at the next wall in range, until all are used (ZR-77).
    w.cooldown -= dt;
    if (w.cooldown <= 0 && fireRocket(s, fx)) w.cooldown = fx.every;
    if (w.rockets <= 0) w.time = 0;
  } else if (w.kind === 'laser' && w.charge > 0) {
    // First the laser charges up; nothing is destroyed yet (ZR-71).
    w.charge = Math.max(w.charge - dt, 0);
  } else if (w.kind === 'laser') {
    // Then a chain zap every fx.every seconds; walls stay standing (ZR-76, ZR-78).
    w.cooldown -= dt;
    if (w.cooldown <= 0 && zapChain(s, fx)) w.cooldown = fx.every;
  }
  w.time -= dt;
  if (w.time <= 0) s.weapon = null;
}

// One step of boxes and all effects; called while playing.
export function updateEffects(s, dt, rng) {
  s.shieldTime = Math.max(s.shieldTime - dt, 0);
  s.doubleTime = Math.max(s.doubleTime - dt, 0);
  for (const box of s.boxes) {
    box.x -= s.speed * dt;
    if (overlaps(s.cell, box)) {
      box.taken = true;
      if (box.kind === 'boost') applyBoost(s);
      else startWeapon(s);
      const surprise = superKind(s, rng); // (ZR-139)
      if (surprise) applySuper(s, box.kind, surprise);
    }
  }
  s.boxes = s.boxes.filter((b) => !b.taken && b.x > -b.r);
  if (s.weapon) updateWeapon(s, dt, rng);
  updateBullets(s, dt);
  updateMissiles(s, dt);
  s.enemies = s.enemies.filter((e) => !e.destroyed);
  for (const b of s.bursts) { b.t -= dt; b.x -= s.speed * dt; }
  for (const w of s.wrecks ?? []) { w.t -= dt; w.x -= s.speed * dt; }
  s.wrecks = (s.wrecks ?? []).filter((w) => w.t > 0);
  s.bursts = s.bursts.filter((b) => b.t > 0);
  updateSparks(s, dt);
  updatePopups(s, dt);
}
