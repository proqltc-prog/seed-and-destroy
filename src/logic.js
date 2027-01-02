// Game rules and state, free of any drawing or browser code so it can be
// unit tested. Randomness is injected as `rng` (a function returning [0, 1)).
import {
  W, H, GRAVITY, SWIM, SPEED_START, SPEED_MAX, SPEED_RAMP_SCORE, GATE_W,
  GATE_SPACING, GATE_MAX_STEP, GAP_MEAN_START, GAP_MEAN_END, GAP_SHRINK_SCORE, GAP_VARIATION, GAP_MIN, GAP_MAX,
  BUBBLE_COUNT,
  START_HEARTS, MAX_HEARTS, INVULNERABLE_TIME, HEART_PICKUP_MIN_SCORE,
  HEART_PICKUP_CHANCE, HEART_PICKUP_CHANCE_LATE, RICH_SCORE, PICKUP_R,
  ENEMY_MIN_SCORE, ENEMY_RAMP_SCORE, ENEMY_CHANCE_START, ENEMY_CHANCE_MAX, ENEMY_MARGIN,
  WBC_SHARE, FAT_SHARE, WBC_R, FLOATERS, FAT_R, THIN_R, FAT_SWIM, THIN_SWIM, WBC_AMPLITUDE,
  WBC_OMEGA_START, WBC_OMEGA_MAX, PUFF_EVERY_MIN, PUFF_EVERY_RANGE, PUFF_TIME,
  OVERTAKE_GROUP, OVERTAKE_GROUP_SPEED, OVERTAKE_FAT_DELAY, OVERTAKE_FAT_SPEED, OVERTAKE_FAT_R,
  THIN_R as OVERTAKE_R,
  CREDITS_PER_GATE, REVIVE_DECIDE_TIME, REVIVE_INVULNERABLE, REVIVE_CLEAR_RADIUS, REVIVE_MIN_GATES, REVIVE_DAILY,
  PUSH_THIN, PUSH_FAT, FAT_BOUNCE, PUSH_DRAG, PUSH_SIDE, BUMP_TIME, DEBRIS_COLORS, LAUGH_TIME,
  TUTORIAL_TAPS, TIP_TIME, ZONE_GATES, ZONE_COUNT, MOVING_MIN_SCORE, MOVING_CHANCE, MOVING_AMP, MOVING_PERIOD,
  VALVE_MIN_SCORE, VALVE_CHANCE, VALVE_AMP, VALVE_PERIOD, FLOATER_EVERY,
  FLING_MIN, SPLAT_TIME, SPLAT_SLIDE, JELLY_TIME,
  IDLE_MIN, CLOSE_CALL, BOOST_WAVE, BOOST_WAVE_RIVALS, BOOST_STREAM_EVERY, BOOST_STREAM_RANGE,
  BOOST_ENEMY_CHANCE, BOOST_ENEMY_SCORE, HEART_PICKUP_CHANCE_DEEP, RULE_FROM, TILT_MAX, TILT_PERIOD, TILT_ROOM,
} from './config.js';
import { buy, equip, normalizeOwned, normalizeEquipped } from './shop.js';
import {
  inRect, START_STORE_BUTTON, GEAR_BUTTON, LEADERBOARD_BUTTON, AD_HOME_BUTTON, storeHit,
  REVIVE_WATCH, REVIVE_SKIP,
} from './ui.js';
import { adsShown, adAvailable } from './ads.js';
import { emptyBirth } from './age.js';
import { openLeaderboard, leaderboardPress } from './leaderboard.js';
import { reportPress } from './report.js';
import { startLaunch, finishLaunch, updateLaunch } from './launch.js';
import { updateCalm } from './calm.js';
import { goalsPress, openGoals } from './goals.js';
import { emptyEarned, finishRun, streakBonus } from './credits.js';
import { chooseRole, guardBounce, scoutPull, updateGuard } from './roles.js';
import { beats, driftEnemies, driftGate, openingAt, payRules, ruleKind, spaceIn, tiltSlope, updateRules } from './rules.js';
import { slipGate, slipObstacle } from './slipstream.js';
import { resultsPress, updateResults } from './results.js';
import {
  maybeSpawnBox, isProtected, updateEffects, gainHeart, addSparks, destroyEnemy, addComic, updateComics,
} from './weapons.js';
import {
  ONBOARDING_STATES, startOnboarding, onboardingPress, openSettings, settingsPress, displayPress,
  RECOVERY_STATES, recoveryPress, startAgeCheck, deletePress, resumeOnboarding, startAgreement, agreementPress,
} from './onboarding.js';
import {
  updateBuddies, updateAngels, scareBuddies, buddyBlast, followWeapon, buddyReact, updateBams, endTitle,
} from './buddies.js';

export function newBubble(rng, x) {
  return { x, y: rng() * H, r: 1 + rng() * 3.5, s: 0.2 + rng() * 0.6 };
}

// Store results and the text key shown for each (see src/i18n.js).
export const STORE_MESSAGES = {
  bought: 'msgBought',
  'too-expensive': 'msgTooExpensive',
  equipped: 'msgEquipped',
  active: 'msgActive',
  locked: 'msgLocked',
};
export const STORE_MESSAGE_TIME = 2; // seconds a store message stays visible
export const TOAST_TIME = 4; // seconds a home screen message stays visible

// A short message on the home screen, e.g. a new friend (ZR-21). While one
// is visible, later messages wait in line and follow one by one (ZR-23).
export function showToast(s, key, vars = {}) {
  const toast = { key, vars, time: TOAST_TIME };
  if (s.toast?.time > 0) (s.toastQueue ??= []).push(toast);
  else s.toast = toast;
}

// Counts the visible message down and shows the next one when it is gone.
export function updateToast(s, dt) {
  if (!s.toast) return;
  s.toast.time = Math.max(s.toast.time - dt, 0);
  if (s.toast.time === 0 && s.toastQueue?.length) s.toast = s.toastQueue.shift();
}

// `profile` holds the username and whether onboarding was done; callers pass
// the stored profile, so a fresh player starts with the onboarding screens.
export function createGame(rng, best = 0, credits = 0, owned = [], equipped = {}, lang = 'nl', profile = { name: '', onboarded: true, age: 'ok', agreed: true }) {
  const s = {
    lang, name: profile.name, onboarded: profile.onboarded, age: profile.age, best, credits,
    agreed: profile.agreed ?? true, agreeBox: false, agreeTried: false, // the terms (ZR-165)
    owned: normalizeOwned(owned), store: { tab: 'skins', message: '', messageTime: 0 },
    adRuns: 0, runsTotal: 0, lastAdAt: 0, adPlay: 0, adDay: 0, adToday: 0, revivesToday: 0, // for the ads (ZR-127, ZR-136)
    sound: true, // sound effects (ZR-102), switched in the settings
    role: 'cheer', // the role of the buddies (ZR-139)
    plainBoxes: 0, // boxes since the last super box (ZR-139), also across runs
    today: new Date(0), // kept up to date by main.js
    birth: emptyBirth(), // what was entered on the age screen (ZR-149)
    ambience: false, // the underwater murmur and vibration (ZR-148), switched in the settings
    vibration: false,
    vibrates: false, // this device can vibrate
    hiddenNames: [], // usernames this player reported (ZR-152)
    contrast: false, // high contrast (ZR-137), switched in the settings
  };
  s.equipped = normalizeEquipped(equipped, s.owned);
  s.rng = rng; // for the words of the effects (ZR-132)
  s.quotes = {}; // the quotes already used, per list: not reset between runs (ZR-132)
  s.startPick = rng(); // which home screen texts this start shows (ZR-128)
  reset(s, rng);
  if (!s.onboarded) {
    if (profile.played) resumeOnboarding(s); // one run before the agreement (ZR-165)
    else startOnboarding(s, rng);
  } else if (!s.agreed) startAgreement(s);
  else if (!s.age) startAgeCheck(s);
  return s;
}

export function reset(s, rng) {
  s.state = 'start'; // start | launch | play | revive | dead
  s.cell = { x: 110, y: H / 2, vy: 0, r: 13, phase: 0 };
  s.gates = [];
  s.pickups = [];
  s.enemies = [];
  s.boxes = []; // mystery boxes
  s.bullets = [];
  s.missiles = [];
  s.bursts = []; // flashes where something was destroyed
  s.weapon = null; // the running weapon effect
  s.shieldTime = 0;
  s.doubleTime = 0;
  s.score = 0;
  s.runCredits = 0; // credits earned in this run
  s.extraCredits = 0; // of those: everything that is not for the gates themselves (ZR-64)
  s.earned = emptyEarned(); // the extra credits per kind, sent to the server (ZR-144)
  s.popups = []; // "+5" texts floating up (ZR-64)
  s.sparks = []; // impact sparks and debris (ZR-73)
  s.flashes = []; // white hit flashes (ZR-73)
  s.zaps = []; // chain-laser bolts (ZR-78)
  s.gatesPassed = 0; // gates passed in this run (sent to the server)
  s.playTime = 0; // seconds of play in this run (sent to the server)
  s.streak = 0; // gates in a row without losing a heart (ZR-23)
  s.streakBonus = 0; // extra credits from streaks in this run (sent to the server)
  s.speed = SPEED_START;
  s.hearts = START_HEARTS;
  s.invulnerable = 0;
  s.t = 0;
  s.nextGateX = W + 80;
  s.lastGateCy = null; // centre of the last opening (ZR-61)
  s.lastGateSlack = 0; // how far the last opening can move away from its centre (ZR-114)
  s.lastSpecial = false; // the last gate moved or was a valve (ZR-114)
  s.gatesSinceFloater = FLOATER_EVERY; // a floater may come right away (ZR-114)
  s.zone = 0; // the zone the run is in, and the one it came from (ZR-114)
  s.zoneFrom = 0;
  s.calm = 0; // how far the calmer picture of a weapon boost is (ZR-137)
  s.zoneT = 0; // seconds since the run entered this zone
  s.gatesSpawned = 0;
  s.ending = null; // the end of the run, see results.js (ZR-136)
  s.lastRun = null; // the id of the run that just ended, and what doubling it pays (ZR-147)
  s.double = null;
  s.adDue = false; // an interstitial is loaded and may be shown now
  s.reviewAsked = false; // a rating was asked at this game over (ZR-134)
  s.newBest = false;
  s.revive = null; // the revive question after the last heart (ZR-69)
  s.reviveUsed = false; // a revive is offered once per run
  s.impact = null; // 'hit' or 'last' right after a collision (ZR-102)
  s.laughTime = 0; // the floaters laugh while this runs (ZR-111)
  s.wrecks = []; // destroyed floaters playing their animation (ZR-111)
  s.comics = []; // "STRIKE!" and "SPLAT!" popping up (ZR-117)
  // Buddies (ZR-128): the buddies, lost ones as angels, the big comic words,
  // the player's path for them to follow, and what they react to.
  s.buddies = [];
  s.angels = [];
  s.bams = [];
  s.trail = [];
  s.joinAt = null;
  s.armedFor = null;
  s.talkPause = 0;
  s.idleIn = IDLE_MIN;
  s.seeIn = 2; // seconds until a buddy may comment on what is coming (ZR-132)
  s.seenExtra = 0;
  s.lastKill = null;
  s.hitCause = null;
  s.closeCall = false;
  s.recordSaid = false;
  s.seenZone = 0;
  s.shieldWasOn = false;
  s.doubleWasOn = false;
  s.milestone = 0;
  s.lastBam = null;
  s.guardIn = 0; // seconds until the guardian is ready again (ZR-139)
  s.plainGates = 99; // plain gates since the last special one (ZR-140)
  s.ruleNotice = null; // the rules announced now
  s.rulesTold = 0;
  s.slips = 0; // close passes since the last lost heart (ZR-138)
  s.slipAt = -99;
  s.waterRun = 0; // how far the water has flowed, in px (ZR-141)
  s.drift = 0; // and how far the current pushed it down
  s.bamAt = -99;
  s.rareBamAt = -99;
  s.streamIn = 0;
  s.endTitle = null;
  s.bubbles = Array.from({ length: BUBBLE_COUNT }, () => newBubble(rng, rng() * W));
}

// Difficulty rises with the score: the scroll speed grows steadily until it
// reaches its maximum. Together with the narrowing opening this makes the
// endless run progressively harder.
export function speedFor(score) {
  const progress = Math.min(score / SPEED_RAMP_SCORE, 1);
  return SPEED_START + (SPEED_MAX - SPEED_START) * progress;
}

// Average gate opening for the current score: shrinks, then stays.
export function meanGap(score) {
  const progress = Math.min(score / GAP_SHRINK_SCORE, 1);
  return GAP_MEAN_START - (GAP_MEAN_START - GAP_MEAN_END) * progress;
}

// Random opening around the average, kept between GAP_MIN and GAP_MAX.
export function gateGap(score, rng) {
  const gap = meanGap(score) + (rng() * 2 - 1) * GAP_VARIATION;
  return Math.min(Math.max(gap, GAP_MIN), GAP_MAX);
}

// A heart pickup can only appear once the game has become harder, while the
// player is below the maximum number of hearts, and then only rarely.
// Heart pickups are rare below RICH_SCORE and more common after (ZR-36).
// After gate RULE_FROM they are rarer again (ZR-140).
export function heartChance(score, gates = 0) {
  if (gates >= RULE_FROM) return HEART_PICKUP_CHANCE_DEEP;
  return score >= RICH_SCORE ? HEART_PICKUP_CHANCE_LATE : HEART_PICKUP_CHANCE;
}

export function canSpawnHeart(s, rng) {
  return s.score >= HEART_PICKUP_MIN_SCORE && s.hearts < MAX_HEARTS && rng() < heartChance(s.score, s.gatesSpawned);
}

// Chance that an enemy appears after a new gate: none at the very start,
// then more and more often as the score rises.
export function enemyChance(score) {
  if (score < ENEMY_MIN_SCORE) return 0;
  const progress = Math.min((score - ENEMY_MIN_SCORE) / ENEMY_RAMP_SCORE, 1);
  return ENEMY_CHANCE_START + (ENEMY_CHANCE_MAX - ENEMY_CHANCE_START) * progress;
}

// How fast white blood cells move up and down: faster as the score rises.
export function wbcOmega(score) {
  const progress = Math.min(score / ENEMY_RAMP_SCORE, 1);
  return WBC_OMEGA_START + (WBC_OMEGA_MAX - WBC_OMEGA_START) * progress;
}

// A new enemy at x: a white blood cell, a fat (tired) sperm cell or a thin one.
// Up-and-down floaters drift with the scroll; the others are rival sperm cells.
export const FLOATER_KINDS = ['wbc', ...FLOATERS.map((f) => f.kind)];
export const isFloater = (e) => FLOATER_KINDS.includes(e.kind);

// The floater kinds available at a score, with their weights (ZR-37).
export function floaterKinds(score) {
  return [{ kind: 'wbc', weight: 1, r: WBC_R }, ...FLOATERS.filter((f) => score >= f.minScore)];
}

// Which floater appears: a white blood cell, or from higher scores also a
// fungus, a contraceptive pill or a vaginal ring. Only draws when there is a
// choice, so the start of the game is unchanged.
export function pickFloater(score, rng) {
  const kinds = floaterKinds(score);
  if (kinds.length === 1) return kinds[0];
  let roll = rng() * kinds.reduce((sum, k) => sum + k.weight, 0);
  const last = kinds.pop();
  for (const k of kinds) {
    roll -= k.weight;
    if (roll < 0) return k;
  }
  return last;
}

export function makeEnemy(x, rng, score = 0, floaters = true) {
  // Without floaters (ZR-114) the roll is spread over the rival kinds only.
  const roll = floaters ? rng() : WBC_SHARE + rng() * (1 - WBC_SHARE);
  if (roll < WBC_SHARE) {
    const reach = ENEMY_MARGIN + WBC_AMPLITUDE;
    const baseY = reach + rng() * (H - 2 * reach);
    const { kind, r } = pickFloater(score, rng);
    return { kind, x, y: baseY, baseY, r, phase: rng() * Math.PI * 2 };
  }
  const y = ENEMY_MARGIN + rng() * (H - 2 * ENEMY_MARGIN);
  if (roll < WBC_SHARE + FAT_SHARE) {
    return {
      kind: 'fat', x, y, r: FAT_R, swim: FAT_SWIM, tail: 0,
      puff: 0, puffIn: PUFF_EVERY_MIN + rng() * PUFF_EVERY_RANGE,
    };
  }
  return { kind: 'thin', x, y, r: THIN_R, swim: THIN_SWIM, tail: 0 };
}

// Rival sperm cells swim forward too, but slower than the scroll, so they come
// from the front and drift back past the player. Fat ones puff now and then.
// White blood cells drift with the scroll and move up and down.
export function updateEnemies(s, dt, rng) {
  for (const e of s.enemies) {
    if (isFloater(e)) {
      e.x -= s.speed * dt;
      e.phase += wbcOmega(s.score) * dt;
      e.y = e.baseY + Math.sin(e.phase) * WBC_AMPLITUDE;
      continue;
    }
    if (e.splat) {
      updateSplat(e, dt);
      continue;
    }
    e.x -= (s.speed - e.swim) * dt;
    e.tail += dt * (e.kind === 'fat' ? 8 : 16);
    updatePush(e, dt);
    if (e.kind === 'fat') {
      if (e.puff > 0) e.puff = Math.max(e.puff - dt, 0);
      e.puffIn -= dt;
      if (e.puffIn <= 0) {
        e.puff = PUFF_TIME;
        e.puffIn = PUFF_EVERY_MIN + rng() * PUFF_EVERY_RANGE;
      }
    }
  }
  s.enemies = s.enemies.filter((e) => e.x > -60 && !(e.splat?.t <= 0));
}

// How the floaters look (ZR-111): laughing just after the player lost a
// heart, scared while the player has a weapon, otherwise calm.
export function floaterMood(s) {
  if (s.laughTime > 0) return 'laugh';
  return s.weapon ? 'scared' : 'calm';
}

// The first run's tips (ZR-112): the first time a rival sperm cell, a floater,
// a weapon box or a boost box comes on screen, and the first time a weapon is
// active, a short tip shows once.
const TIPS = [
  ['tipPush', (s) => s.enemies.some((e) => isSwimmer(e) && e.x < W - 20)],
  ['tipDodge', (s) => s.enemies.some((e) => !isSwimmer(e) && e.x < W - 20)],
  ['tipWeapon', (s) => s.boxes.some((b) => b.kind === 'weapon' && b.x < W - 20)],
  ['tipBoost', (s) => s.boxes.some((b) => b.kind === 'boost' && b.x < W - 20)],
  ['tipArmed', (s) => Boolean(s.weapon)],
];

export function updateTutorial(s, dt) {
  const tut = s.tutorial;
  if (tut.tip) {
    tut.tip.t -= dt;
    if (tut.tip.t > 0) return;
    tut.tip = null;
  }
  const next = TIPS.find(([key, seen]) => !tut.shown.includes(key) && seen(s));
  if (!next) return;
  tut.shown.push(next[0]);
  tut.tip = { key: next[0], t: TIP_TIME };
}

// While the hand is still showing, the cell waits for the first tap (ZR-112).
export const waitsForTap = (s) => Boolean(s.tutorial) && s.tutorial.taps === 0;
export const showsHand = (s) => Boolean(s.tutorial) && s.tutorial.taps < TUTORIAL_TAPS;

// Rival sperm cells can be pushed away (ZR-110); floaters cost a heart.
export const isSwimmer = (e) => e.kind === 'thin' || e.kind === 'fat';

// The player bumps into a rival sperm cell (ZR-110): no heart is lost. The
// cell is moved out of the overlap and pushed away from the player: a thin
// one shoots off and spins one full turn, a fat one only slides a little and
// the player bounces off it, up or down.
// The push goes mostly up or down (at least PUSH_SIDE of it), out of the
// player's lane, so the cell does not drift back into the player with the
// scroll. A cell exactly level with the player goes to the roomier side.
export function pushSwimmer(s, e) {
  const { cell } = s;
  const dx = e.x - cell.x;
  const dy = e.y - cell.y;
  const d = Math.hypot(dx, dy);
  const [nx, ny] = d > 0 ? [dx / d, dy / d] : [1, 0];
  const overlap = cell.r + e.r - d;
  e.x += nx * overlap;
  e.y += ny * overlap;
  const side = dy > 0 || (dy === 0 && cell.y < H / 2) ? 1 : -1; // 1: the cell goes down
  const py = side * Math.max(Math.abs(ny), PUSH_SIDE);
  const px = (nx < 0 ? -1 : 1) * Math.sqrt(1 - py * py);
  const fat = e.kind === 'fat';
  const push = fat ? PUSH_FAT : PUSH_THIN;
  e.kx = px * push;
  e.ky = py * push;
  // One full turn while the push slows down (the turn decays like the push).
  e.spinV = fat ? 0 : side * 2 * Math.PI * PUSH_DRAG;
  e.spin = e.spin ?? 0;
  e.bump = BUMP_TIME;
  const guarded = fat && guardBounce(s); // the guardian buddy takes it (ZR-139)
  if (fat && !guarded) cell.vy = -side * FAT_BOUNCE;
  s.impact = fat ? 'bumpFat' : 'bump';
  addSparks(s, { x: cell.x + nx * cell.r, y: cell.y + ny * cell.r, n: fat ? 4 : 6, color: DEBRIS_COLORS[e.kind], speed: 140, size: 3 });
}

// A thin rival still flying fast after a push (ZR-117): it bowls and splats.
export const isFlung = (e) => e.kind === 'thin' && !e.splat && Math.hypot(e.kx ?? 0, e.ky ?? 0) > FLING_MIN;

// Which side of a gate wall a flung rival hits (ZR-117): the left or right
// side of the wall, or the top or bottom edge of the opening.
export function splatFace(e, g) {
  if (e.x < g.x) return 'left';
  if (e.x > g.x + GATE_W) return 'right';
  return e.y < g.cy ? 'top' : 'bottom';
}

// Where a rival stuck to the edge of the opening is, flat against it.
const EDGE_Y = {
  top: (g, r, x) => openingAt(g, x).top + r * 0.5,
  bottom: (g, r, x) => openingAt(g, x).bottom - r * 0.5,
};

// Where "SPLAT!" appears, from the splatted rival: in the open water beside
// the wall, so it never covers the rival or a "STRIKE!" above it (ZR-117).
export const SPLAT_WORD = { left: [-42, 30], right: [42, 30], top: [0, 40], bottom: [0, -40] };

// A flung rival hits a gate wall (ZR-117): it sticks to it flat ("SPLAT!"),
// stops flying and spinning, with goo drops and a squish sound.
export function splat(s, e, g) {
  const face = splatFace(e, g);
  if (face === 'left') e.x = g.x - e.r * 0.5;
  else if (face === 'right') e.x = g.x + GATE_W + e.r * 0.5;
  else e.y = EDGE_Y[face](g, e.r, e.x);
  e.splat = { g, face, dx: e.x - g.x, y: e.y, t: SPLAT_TIME };
  g.jelly = JELLY_TIME; // the wall wobbles (ZR-119)
  e.kx = 0;
  e.ky = 0;
  e.spinV = 0;
  e.spin = 0;
  s.impact = 'splat';
  addComic(s, 'splat', e.x + SPLAT_WORD[face][0], e.y + SPLAT_WORD[face][1]);
  addSparks(s, { x: e.x, y: e.y, n: 7, color: '#bfe9ff', speed: 120, size: 4 });
}

// A rival stuck to a wall moves with it: down a side wall, slowly; along the
// edge of a moving opening. The time runs out, then it is gone.
export function updateSplat(e, dt) {
  const sp = e.splat;
  sp.t -= dt;
  e.x = sp.g.x + sp.dx;
  e.y = EDGE_Y[sp.face] ? EDGE_Y[sp.face](sp.g, e.r, e.x) : sp.y + (1 - Math.max(sp.t, 0) / SPLAT_TIME) * SPLAT_SLIDE;
}

// Flung thin rivals bowl over the floaters they hit ("STRIKE!", a weapon kill)
// and splat against the first gate wall they hit (ZR-117).
export function flingHits(s) {
  for (const e of s.enemies) {
    if (!isFlung(e)) continue;
    for (const f of s.enemies) {
      if (isFloater(f) && !f.destroyed && Math.hypot(f.x - e.x, f.y - e.y) < f.r + e.r) {
        destroyEnemy(s, f, 'strike');
        s.impact = 'strike';
      }
    }
    const g = s.gates.find((w) => !w.destroyed && hitsGate(e, w));
    if (g) splat(s, e, g);
  }
}

// Moves a pushed cell on and slows the push down.
export function updatePush(e, dt) {
  if (e.bump > 0) e.bump = Math.max(e.bump - dt, 0);
  if (!e.kx && !e.ky) return;
  e.x += e.kx * dt;
  e.y += e.ky * dt;
  e.spin += e.spinV * dt;
  const slow = Math.exp(-PUSH_DRAG * dt);
  e.kx *= slow;
  e.ky *= slow;
  e.spinV *= slow;
}

// Where the centre of a new opening may go: inside the screen margins and,
// after the first gate, at most GATE_MAX_STEP from the previous opening
// (ZR-61), so the next opening can always be reached.
// `slack` (ZR-114): how far the previous opening can move away from its
// centre; the step allowed is smaller by that much, so it stays reachable.
export function gateRange(gap, lastCy, slack = 0) {
  const margin = 70;
  const lo = margin + gap / 2;
  const hi = H - margin - gap / 2;
  if (lastCy === null || lastCy === undefined) return { lo, hi };
  const step = GATE_MAX_STEP - slack;
  return { lo: Math.max(lo, lastCy - step), hi: Math.min(hi, lastCy + step) };
}

// What kind of gate comes next (ZR-114): a moving gate or a valve now and
// then from a certain score, never two in a row and never in the first run.
// After gate RULE_FROM the extra rules decide (ZR-140).
export function gateKind(s, rng) {
  if (s.gatesSpawned >= RULE_FROM) return ruleKind(s, rng);
  if (s.lastSpecial || s.tutorial || s.score < MOVING_MIN_SCORE) return 'plain';
  const roll = rng();
  if (roll < MOVING_CHANCE) return 'move';
  if (s.score >= VALVE_MIN_SCORE && roll < MOVING_CHANCE + VALVE_CHANCE) return 'valve';
  return 'plain';
}

export function spawnGate(s, rng) {
  let gap = gateGap(s.score, rng);
  let kind = gateKind(s, rng);
  if (kind === 'tilt') gap += TILT_ROOM;
  // Room for the opening at its widest and for its movement.
  const room = gap + (kind === 'valve' ? 2 * VALVE_AMP : 0);
  // How far the opening can be away from its centre: a tilt moves its ends.
  const slack = { move: MOVING_AMP, tilt: Math.tan(TILT_MAX) * (GATE_W / 2) }[kind] ?? 0;
  let { lo, hi } = gateRange(room, s.lastGateCy, s.lastGateSlack);
  if (hi - lo < 2 * slack) kind = 'plain'; // no room to move here
  else { lo += slack; hi -= slack; }
  const cy = lo + rng() * (hi - lo);
  s.lastGateCy = cy;
  s.lastGateSlack = kind === 'plain' ? 0 : slack;
  s.lastSpecial = kind !== 'plain';
  s.plainGates = s.lastSpecial ? 0 : s.plainGates + 1;
  const gate = { x: s.nextGateX, cy, gap, passed: false, wob: rng() * 6, kind };
  if (kind !== 'plain') Object.assign(gate, { baseCy: cy, baseGap: gap, phase: rng() * Math.PI * 2 });
  // With the heartbeat rule all valves open and close together (ZR-140).
  if (kind === 'valve' && beats(s.gatesSpawned + 1)) gate.phase = (s.playTime * Math.PI * 2) / VALVE_PERIOD;
  driftGate(s, gate); // with the current (ZR-141)
  s.gates.push(gate);
  s.gatesSinceFloater = (s.gatesSinceFloater ?? FLOATER_EVERY) + 1;
  // A moving opening could carry a pickup into a wall: specials get none.
  if (kind !== 'plain') {
    spawnEnemyAfter(s, rng);
    s.nextGateX += GATE_SPACING;
    s.gatesSpawned++;
    return;
  }
  if (canSpawnHeart(s, rng)) {
    // Floats in the middle of the opening, so it is reachable.
    s.pickups.push({ x: s.nextGateX + GATE_W / 2, y: cy, r: PICKUP_R });
  }
  spawnEnemyAfter(s, rng);
  // A mystery box in the opening, unless a heart already floats there.
  if (s.pickups.at(-1)?.x !== s.nextGateX + GATE_W / 2) maybeSpawnBox(s, s.nextGateX + GATE_W / 2, cy, rng);
  s.nextGateX += GATE_SPACING;
  s.gatesSpawned++;
}

// Maybe an enemy in the open water halfway to the next gate, never inside a
// wall. A floater only when the last one was FLOATER_EVERY gates ago (ZR-114).
// During a weapon boost almost every gate brings an obstacle, floaters too (ZR-128).
export function spawnEnemyAfter(s, rng) {
  const boost = Boolean(s.weapon);
  const chance = boost ? Math.max(enemyChance(s.score), BOOST_ENEMY_CHANCE) : enemyChance(s.score);
  if (!(chance > 0 && rng() < chance)) return;
  const floaters = boost || s.gatesSinceFloater >= FLOATER_EVERY;
  const e = makeEnemy(s.nextGateX + GATE_W + (GATE_SPACING - GATE_W) / 2, rng, boost ? Math.max(s.score, BOOST_ENEMY_SCORE) : s.score, floaters);
  if (isFloater(e)) s.gatesSinceFloater = 0;
  s.enemies.push(e);
}

// A weapon boost starts with a wave (ZR-128): an obstacle in the open water
// after each gate ahead that has none yet (BOOST_WAVE at most), and rivals
// from the front when that gives fewer than BOOST_WAVE_RIVALS.
export function weaponWave(s, rng) {
  const score = Math.max(s.score, BOOST_ENEMY_SCORE);
  let added = 0;
  for (const g of s.gates) {
    const x = g.x + GATE_W + (GATE_SPACING - GATE_W) / 2;
    if (added < BOOST_WAVE && x > s.cell.x + 140 && !s.enemies.some((e) => Math.abs(e.x - x) < 60)) {
      s.enemies.push(makeEnemy(x, rng, score, true));
      added++;
    }
  }
  for (let i = added; i < BOOST_WAVE_RIVALS; i++) s.enemies.push(makeEnemy(W + 40 + i * 90, rng, score, false));
}

// During a weapon boost a new rival or floater comes in now and then, never
// inside a wall (ZR-128).
export function boostStream(s, dt, rng) {
  if (!s.weapon) return;
  s.streamIn -= dt;
  if (s.streamIn > 0) return;
  const x = W + 40;
  if (s.gates.some((g) => g.x < x + 40 && g.x + GATE_W > x - 40)) return; // a wall comes in: wait for open water (ZR-131)
  s.streamIn = BOOST_STREAM_EVERY + rng() * BOOST_STREAM_RANGE;
  s.enemies.push(makeEnemy(x, rng, Math.max(s.score, BOOST_ENEMY_SCORE), rng() < 0.5));
}

// A moving gate's opening slides up and down; a valve's opening widens and
// narrows, never below GAP_MIN (ZR-114).
export function updateGateMotion(g, dt) {
  if (g.kind === 'move') {
    g.phase += (dt * 2 * Math.PI) / (g.period ?? MOVING_PERIOD);
    g.cy = g.baseCy + Math.sin(g.phase) * MOVING_AMP;
  } else if (g.kind === 'valve') {
    g.phase += (dt * 2 * Math.PI) / VALVE_PERIOD;
    g.gap = Math.max(GAP_MIN, g.baseGap + Math.sin(g.phase) * VALVE_AMP);
  } else if (g.kind === 'tilt') { // the opening swings around its middle (ZR-140)
    g.phase += (dt * 2 * Math.PI) / TILT_PERIOD;
    g.slope = tiltSlope(g.phase);
  }
}

// The zone of a score (ZR-114): a new one every ZONE_GATES gates, the last
// one stays.
// After the last zone the run goes round through all of them again, by night (ZR-140).
export function zoneOf(score) {
  const zone = Math.floor(score / ZONE_GATES);
  return zone < ZONE_COUNT ? zone : ZONE_COUNT + (zone % ZONE_COUNT);
}

// Follows the score into the next zone; zoneT counts the seconds since.
export function updateZone(s, dt) {
  const zone = zoneOf(s.score);
  if (zone !== (s.zone ?? 0)) {
    s.zoneFrom = s.zone ?? 0;
    s.zone = zone;
    s.zoneT = 0;
  }
  s.zoneT = (s.zoneT ?? 0) + dt;
}

// Tap, click, space, arrow up or enter. A tap passes its position `point`
// in screen coordinates (keys pass none). Returns what changed, so the caller
// can save: 'purchase', 'equip', 'lang', 'name', 'onboarded' or 'focus-name'.
export function press(s, rng, point) {
  if (ONBOARDING_STATES.includes(s.state)) return onboardingPress(s, point);
  if (s.state === 'terms') return agreementPress(s, point); // ZR-165
  if (s.state === 'settings') return settingsPress(s, point);
  if (s.state === 'display') return displayPress(s, point);
  if (RECOVERY_STATES.includes(s.state)) return recoveryPress(s, point);
  if (s.state === 'delete') return deletePress(s, point); // ZR-89
  if (s.state === 'report') return reportPress(s, point); // ZR-152
  if (s.state === 'leaderboard') return leaderboardPress(s, point);
  if (s.state === 'store') return storePress(s, point);
  if (s.state === 'goals') return goalsPress(s, point); // (ZR-146)
  if (s.state === 'start') {
    if (point && inRect(point, GEAR_BUTTON)) {
      openSettings(s);
      return undefined;
    }
    if (point && inRect(point, LEADERBOARD_BUTTON)) return openLeaderboard(s);
    // The ad button (ZR-14); once today's ads are used it only shows that.
    if (point && adsShown(s) && inRect(point, AD_HOME_BUTTON)) return adAvailable(s) ? 'watch-ad' : undefined;
    if (point && openGoals(s, point)) return undefined;
    if (point && inRect(point, START_STORE_BUTTON)) {
      s.state = 'store';
      s.store.message = '';
      s.store.messageTime = 0;
      return undefined;
    }
    // The start animation (ZR-38) only plays before the first run after
    // opening the game (ZR-136). There is no limit on runs any more (ZR-127).
    if (s.launched) finishLaunch(s);
    else startLaunch(s, rng);
    return undefined;
  }
  if (s.state === 'launch') {
    finishLaunch(s); // a tap skips the animation
    return undefined;
  }
  if (s.state === 'revive') return revivePress(s, point);
  if (s.state === 'play') {
    if (s.tutorial) s.tutorial.taps += 1; // the first run's hand (ZR-112)
    s.cell.vy = SWIM;
    return 'swim'; // a soft splash (ZR-102)
  }
  return resultsPress(s, rng, point); // the end of a run (ZR-136)
}

// A tap on the store screen: back, switch tab, buy an item, or choose an
// owned item as the active one.
export function storePress(s, point) {
  const hit = point ? storeHit(s.store.tab, point) : null;
  if (!hit) return undefined;
  if (hit.action === 'back') { s.state = 'start'; return undefined; }
  if (hit.action === 'tab') {
    s.store.tab = hit.category;
    s.store.message = '';
    s.store.messageTime = 0;
    return undefined;
  }
  if (hit.action === 'role') { // (ZR-139)
    const chosen = chooseRole(s, hit.id);
    s.store.message = STORE_MESSAGES[chosen];
    s.store.messageTime = STORE_MESSAGE_TIME;
    return chosen === 'equipped' ? 'role' : undefined;
  }
  s.store.lastId = hit.id; // the item the server is told about
  const result = s.owned.includes(hit.id) ? equip(s, hit.id) : buy(s, hit.id);
  s.store.message = STORE_MESSAGES[result];
  s.store.messageTime = STORE_MESSAGE_TIME;
  if (result === 'bought') return 'purchase';
  return result === 'equipped' ? 'equip' : undefined;
}

export function isPressKey(code) {
  return code === 'Space' || code === 'ArrowUp' || code === 'Enter';
}

function recordBest(s) {
  s.newBest = s.score > s.best;
  if (s.newBest) s.best = s.score;
}

export function die(s) {
  s.state = 'dead';
  s.hearts = 0;
  s.invulnerable = 0;
  s.cell.vy = 0;
  s.ending = startEnding(s.cell.y);
  s.weapon = null;
  s.bullets = [];
  s.missiles = [];
  s.shieldTime = 0;
  s.doubleTime = 0;
  recordBest(s);
  finishRun(s); // (ZR-144)
  s.endTitle = endTitle(s); // a fun title instead of "out of hearts" (ZR-128)
  return 'dead';
}

// The overtaking scene: a fast group passes right away, close to the player's
// height; the fat one follows after OVERTAKE_FAT_DELAY.
export function startEnding(y) {
  const group = [];
  for (let i = 0; i < OVERTAKE_GROUP; i++) {
    const gy = Math.min(Math.max(y + (i - (OVERTAKE_GROUP - 1) / 2) * 34, 40), H - 40);
    group.push({ kind: 'thin', x: -30 - i * 50, y: gy, r: OVERTAKE_R, tail: i });
  }
  return { t: 0, group, fat: null, ad: null, done: false, lock: 0 };
}

export function updateEnding(e, y, dt) {
  e.t += dt;
  for (const c of e.group) { c.x += OVERTAKE_GROUP_SPEED * dt; c.tail += dt * 20; }
  if (!e.fat && e.t >= OVERTAKE_FAT_DELAY) {
    e.fat = { kind: 'fat', x: -OVERTAKE_FAT_R * 3, y, r: OVERTAKE_FAT_R, tail: 0, puff: 0 };
  }
  if (e.fat) {
    e.fat.x += OVERTAKE_FAT_SPEED * dt;
    e.fat.tail += dt * 8;
  }
}

// A passed gate: one point and credits. A long streak earns extra credits.
export function scoreGate(s) {
  s.score += s.doubleTime > 0 ? 2 : 1; // the score doubler boost counts double
  s.gatesPassed += 1;
  s.streak += 1;
  const bonus = streakBonus(s.streak);
  s.streakBonus += bonus;
  s.runCredits += CREDITS_PER_GATE + bonus;
  s.credits += CREDITS_PER_GATE + bonus;
}

// A collision costs one heart. The last heart ends the run, unless a revive
// can be offered (ZR-69); otherwise the cell is briefly invulnerable.
// Returns 'dead' when the run ended. A lost buddy takes revenge on the
// floaters around the player and the others react (ZR-128).
export function loseHeart(s, rng) {
  s.hearts--;
  s.streak = 0;
  s.slips = 0; // (ZR-138)
  s.laughTime = LAUGH_TIME; // the floaters laugh at the player (ZR-111)
  // A sound (ZR-102), played by main.js after this step.
  s.impact = s.hearts <= 0 ? 'last' : 'hit';
  if (s.hearts <= 0) {
    if (!canRevive(s)) return die(s);
    startRevive(s);
    return undefined;
  }
  s.invulnerable = INVULNERABLE_TIME;
  scareBuddies(s, rng);
  buddyBlast(s);
  return undefined;
}

// Revive (ZR-69): offered once per run where ads exist (app, online, 13+)
// and no other video is loading; not after a failed start, which would only
// cost time, and at most REVIVE_DAILY times a day (ZR-136).
export function canRevive(s) {
  return adsShown(s) && !s.reviveUsed && s.ads.status === 'idle'
    && s.gatesPassed >= REVIVE_MIN_GATES && s.revivesToday < REVIVE_DAILY;
}

// The run pauses on the revive question with REVIVE_DECIDE_TIME seconds.
export function startRevive(s) {
  s.state = 'revive';
  s.hearts = 0;
  s.reviveUsed = true;
  s.cell.vy = 0;
  s.revive = { time: REVIVE_DECIDE_TIME, status: 'ask' };
}

// The countdown, paused while the video loads or plays. When it runs out
// the run ends; returns 'dead' then.
export function updateRevive(s, dt) {
  if (s.revive.status !== 'ask') return undefined; // loading, or waiting for the tap (ZR-79)
  s.revive.time = Math.max(s.revive.time - dt, 0);
  if (s.revive.time > 0) return undefined;
  s.revive = null;
  return die(s);
}

// After the video: the run goes on where it ended with 1 heart, briefly
// invulnerable, without enemies close by and away from the edges.
export function applyRevive(s) {
  const { cell } = s;
  s.state = 'play';
  s.revive = null;
  s.hearts = 1;
  s.invulnerable = REVIVE_INVULNERABLE;
  cell.vy = 0;
  cell.y = Math.min(Math.max(cell.y, cell.r + 40), H - cell.r - 40);
  s.enemies = s.enemies.filter((e) => Math.hypot(e.x - cell.x, e.y - cell.y) > REVIVE_CLEAR_RADIUS);
}

// The video was watched and closed (ZR-79): the run waits for the player's
// tap, so it never goes on behind the video or before the player is ready.
export function readyRevive(s) {
  s.revive.status = 'ready';
}

// "No thanks", a skipped or failed video: the run ends in the next step.
export function declineRevive(s) {
  s.revive.status = 'ask';
  s.revive.time = 0;
}

// A tap on the revive question: watch the video or decline. Keys do nothing,
// except after the video, when anything continues the run.
export function revivePress(s, point) {
  if (s.revive.status === 'ready') { // any tap or key goes on (ZR-79)
    applyRevive(s);
    return undefined;
  }
  if (!point || s.revive.status !== 'ask') return undefined;
  if (inRect(point, REVIVE_WATCH)) {
    s.revive.status = 'loading';
    return 'watch-revive';
  }
  if (inRect(point, REVIVE_SKIP)) declineRevive(s);
  return undefined;
}

export function hitsGate(cell, g) {
  if (cell.x + cell.r > g.x && cell.x - cell.r < g.x + GATE_W) {
    const { above, below } = spaceIn(cell, g);
    return above < 0 || below < 0;
  }
  return false;
}

export function touches(cell, p) {
  return Math.hypot(cell.x - p.x, cell.y - p.y) < cell.r + p.r;
}

// Advances the game by dt seconds. Returns 'dead' when the run ends in this
// step, 'show-ad' when an interstitial must open (ZR-136), otherwise undefined. The run is endless: gates keep coming.
export function update(s, dt, rng) {
  const { cell } = s;
  s.t += dt;
  updateCalm(s, dt);
  cell.phase += dt * (s.state === 'play' ? 18 : 9);

  for (const b of s.bubbles) {
    b.x -= s.speed * b.s * dt * (s.state === 'play' ? 1 : 0.3);
    if (b.x < -10) Object.assign(b, newBubble(rng, W + 10));
  }

  if (s.state === 'launch') {
    updateLaunch(s, dt);
    return undefined;
  }
  if (s.state === 'revive') return updateRevive(s, dt);
  if (s.state !== 'play' && s.state !== 'dead') {
    cell.y = H / 2 + Math.sin(s.t * 3) * 12;
    s.store.messageTime = Math.max(s.store.messageTime - dt, 0);
    updateToast(s, dt);
    return undefined;
  }
  if (s.state === 'dead') {
    // The cell sinks to the bottom after the run ended.
    cell.vy += GRAVITY * dt;
    cell.y = Math.min(cell.y + cell.vy * dt, H - cell.r);
    updateEnding(s.ending, Math.min(Math.max(cell.y, 60), H - 60), dt);
    updateAngels(s, dt); // the last lost buddies float on (ZR-128)
    updateBams(s, dt);
    updateToast(s, dt); // e.g. a completed mission, shown on the results
    return updateResults(s, dt);
  }

  // A new player's first run waits for the first tap, the cell bobbing (ZR-112).
  if (waitsForTap(s)) {
    cell.vy = 0;
    cell.y = H / 2 + Math.sin(s.t * 3) * 8;
    return undefined;
  }
  if (s.tutorial) updateTutorial(s, dt);
  s.playTime += dt;
  s.speed = speedFor(s.score);
  s.waterRun += s.speed * dt; // how far the water has come
  if (s.invulnerable > 0) s.invulnerable = Math.max(s.invulnerable - dt, 0);
  s.laughTime = Math.max((s.laughTime ?? 0) - dt, 0);
  cell.vy += GRAVITY * dt;
  cell.y += cell.vy * dt;

  // Gates
  while (s.nextGateX < W + 100) spawnGate(s, rng);
  updateZone(s, dt);
  for (const g of s.gates) {
    g.x -= s.speed * dt;
    if (g.jelly > 0) g.jelly = Math.max(g.jelly - dt, 0); // the jelly wobble dies out (ZR-119)
    updateGateMotion(g, dt);
    // How close the cell came to this wall, for a buddy's "that was close!" (ZR-128).
    if (!g.passed && cell.x + cell.r > g.x && cell.x - cell.r < g.x + GATE_W) {
      const { above, below } = spaceIn(cell, g);
      if (Math.min(above, below) < (g.minClear ?? Infinity)) {
        g.minClear = Math.min(above, below);
        g.minSide = above < below ? -1 : 1;
      }
      if (isProtected(s)) g.guarded = true; // no risk, no slipstream (ZR-138)
    }
    // Every passed gate scores, also when it was hit or passed while invulnerable.
    if (!g.passed && g.x + GATE_W < cell.x - cell.r) {
      g.passed = true;
      scoreGate(s);
      payRules(s); // (ZR-140)
      slipGate(s, g);
      if (g.minClear >= 0 && g.minClear < CLOSE_CALL && !(s.invulnerable > 0)) s.closeCall = true;
    }
  }
  s.nextGateX -= s.speed * dt;
  s.gates = s.gates.filter((g) => g.x > -GATE_W - 10);

  // Heart pickups
  for (const p of s.pickups) {
    p.x -= s.speed * dt;
    if (touches(cell, p)) {
      p.taken = true;
      gainHeart(s, p.x, p.y - 20); // +10 credits when the hearts are full (ZR-64)
    }
  }
  s.pickups = s.pickups.filter((p) => !p.taken && p.x > -p.r);

  updateGuard(s, dt); // the buddies' role (ZR-139)
  scoutPull(s, dt);
  updateRules(s, dt); // from gate 100 (ZR-140)
  driftEnemies(s, dt);
  updateEnemies(s, dt, rng);
  flingHits(s); // bowling and splat (ZR-117)
  updateEffects(s, dt, rng);
  updateComics(s, dt);

  // Screen edges: a hit costs a heart (unless invulnerable); the cell is kept
  // on screen and bounces up from the bottom.
  const atTop = cell.y - cell.r < 0;
  const atBottom = cell.y + cell.r > H;
  if (atTop || atBottom) {
    s.hitCause = 'edge';
    if (!isProtected(s) && loseHeart(s, rng)) return 'dead';
    if (atTop) { cell.y = cell.r; cell.vy = 0; } else { cell.y = H - cell.r; cell.vy = SWIM; }
    if (s.state === 'revive') return undefined; // the last heart: the revive question
  }

  // Rival sperm cells are pushed away, also while protected (ZR-110).
  for (const e of s.enemies) {
    if (isSwimmer(e) && !e.destroyed && !e.splat && !(e.bump > 0) && touches(cell, e)) pushSwimmer(s, e);
  }
  // Obstacles passed closely (ZR-138).
  for (const e of s.enemies) if (isFloater(e)) slipObstacle(s, e);
  // The buddies (ZR-128): their reaction to a push, bounce or splat; the
  // weapon boost arms them and brings a wave and a stream of obstacles.
  if (s.impact) buddyReact(s, s.impact, rng);
  if (followWeapon(s, rng)) weaponWave(s, rng);
  boostStream(s, dt, rng);
  updateBuddies(s, dt, rng);
  updateBams(s, dt);
  // Gate walls and the other enemies cost a heart.
  // A wall the player touches wobbles like jelly, also while protected (ZR-119).
  const wallHit = s.gates.find((g) => !g.destroyed && hitsGate(cell, g));
  if (wallHit && !(wallHit.jelly > 0)) wallHit.jelly = JELLY_TIME; // not restarted while it wobbles
  if (!isProtected(s) && (wallHit || s.enemies.some((e) => !isSwimmer(e) && touches(cell, e)))) {
    s.hitCause = wallHit ? 'wall' : 'floater';
    return loseHeart(s, rng);
  }
  return undefined;
}
