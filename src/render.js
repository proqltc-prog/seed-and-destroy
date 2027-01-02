// Drawing. Every function receives the 2D context, so tests can pass a
// recording fake instead of a real canvas.
import { W, H, GATE_W, PUFF_TIME, BUDDY_SCALE, ANGEL_TUMBLE, TRICK_TIME, BAM_TIME, VERSION, BURST_TIME, WRECK_TIME, TIP_TIME, ZONE_FADE, GAME_NAME, EGG_R, AD_REWARD, AD_DAILY, WEAPON_FX, POPUP_TIME, SPARK_TIME, FLASH_TIME, ZAP_TIME, SPLAT_TIME, COMIC_TIME, COMIC_WIDTH, JELLY_TIME, RULE_NOTICE, CURRENT_SPEED } from './config.js';
import { adsShown, doubleShown, formatWait } from './ads.js';
import { floaterMood, showsHand } from './logic.js';
import { streakBonus } from './credits.js';
import { goalShare, goalText, nextGoal } from './goals.js';
import { isHidden } from './report.js';
import { hasFlag, leaderboardLines, leaderboardTitle, leaderboardContentHeight, maxLeaderboardScroll, leaderboardViewHeight } from './leaderboard.js';
import { isEquipped, equippedSkin } from './shop.js';
import { calmLevels } from './calm.js';
import { recordGate, recordNear } from './ghost.js';
import { guardReady, roleUnlocked } from './roles.js';
import { currentSpeed, shadowAlpha } from './rules.js';
import { t, lines as textList, formatNumber } from './i18n.js';

const TAB_KEYS = { skins: 'tabSkins', boosts: 'tabBoosts', weapons: 'tabWeapons', team: 'tabTeam' };
import {
  START_STORE_BUTTON, STORE_BACK_BUTTON, storeTabs, storeRows,
  NAME_FIELD, NAME_CONTINUE, languageButtons,
  GEAR_BUTTON, settingsButtons, REPORT_SEND, REPORT_CANCEL, DELETE_CONFIRM, DELETE_CANCEL, DELETE_CHECK, NAME_TERMS, NAME_PRIVACY, NAME_CHECK, AGREE_TERMS, AGREE_PRIVACY, AGREE_CHECK, AGREE_CONTINUE, AGREE_DELETE, AGE_FIELD, AGE_KEYS, ageCell, CODE_FIELD, CODE_CONFIRM,
  GOALS_AREA, GOAL_ROW_H, MISSIONS_Y, TASKS_Y, LEADERBOARD_BUTTON, AD_HOME_BUTTON, leaderboardTabs, listTop, LEADERBOARD_ROW_H,
  FRIEND_SHARE, FRIEND_FIELD, FRIEND_ADD, FRIEND_MESSAGE_Y, REVIVE_WATCH, REVIVE_SKIP, RESULT_RETRY, RESULT_HOME, RESULT_DOUBLE,
  roleRows, BOX_HELP_Y,
} from './ui.js';
import { LANGUAGES } from './i18n.js';
import { badNameChar, settingsKeys, displayKeys, showsTerms } from './onboarding.js';
import { groupX, eggX } from './launch.js';
import { muzzlePoint, targetPoint } from './weapons.js';
import { drawIcon } from './icons.js';

const FONT = '"Trebuchet MS", system-ui, sans-serif';

// The zones of a run (ZR-114): colours of the water, the walls and the decor
// behind everything. No names on screen. Zone 0 is the look from before.
export const ZONE_LOOKS = [
  { top: '#163a6b', bottom: '#0b1d3a', wall: '#e8708a', edge: '#b8445f', cilia: 1, wave: 5, decor: 'none' },
  { top: '#2a2f6e', bottom: '#141640', wall: '#ef7fa0', edge: '#c04a6e', cilia: 1.8, wave: 5, decor: 'drops' },
  { top: '#5a2b62', bottom: '#2a1236', wall: '#e85d86', edge: '#a8345a', cilia: 0.6, wave: 3, decor: 'cells' },
  { top: '#3a1450', bottom: '#1a0828', wall: '#e0479a', edge: '#9c1f66', cilia: 2.4, wave: 9, decor: 'cilia' },
  { top: '#7a3c5a', bottom: '#3a1a2c', wall: '#f0a3a0', edge: '#c97a6a', cilia: 1.2, wave: 5, decor: 'egg' },
];

// The same zones by night (ZR-140): darker water, walls a little cooler but
// still bright, so they stand out more.
const hexMix = (a, b, k) => `#${[1, 3, 5].map((i) => {
  const [p, q] = [a, b].map((c) => parseInt(c.slice(i, i + 2), 16));
  return Math.round(p + (q - p) * k).toString(16).padStart(2, '0');
}).join('')}`;
for (const z of ZONE_LOOKS.slice()) {
  ZONE_LOOKS.push({
    ...z, top: hexMix(z.top, '#05060f', 0.55), bottom: hexMix(z.bottom, '#05060f', 0.7),
    wall: hexMix(z.wall, '#a58bff', 0.3), edge: hexMix(z.edge, '#4a3a9c', 0.4),
  });
}

// One colour between a and b ('#rrggbb'), k from 0 (a) to 1 (b).
export function mixColor(a, b, k) {
  const c = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(c(a, i) + (c(b, i) - c(a, i)) * k)).join(', ')})`;
}

// Where the run is: the zone it came from, the zone it is in, and how far the
// change is (0 to 1). Outside a run it is the first zone.
export function zoneView(s) {
  if (!['play', 'dead', 'revive'].includes(s.state)) return { from: 0, to: 0, k: 1 };
  return { from: s.zoneFrom ?? 0, to: s.zone ?? 0, k: Math.min((s.zoneT ?? ZONE_FADE) / ZONE_FADE, 1) };
}

// The decor of a zone, drawn with alpha `a`; it drifts slowly, from the time.
const DECOR = {
  none() {},
  drops(ctx, t) { // slime drops sinking slowly
    ctx.fillStyle = 'rgba(200, 220, 255, 0.22)';
    for (let i = 0; i < 9; i++) {
      const x = ((i * 97 + 30 - t * 18) % (W + 40) + W + 40) % (W + 40) - 20;
      const y = ((i * 173 + t * 22) % (H + 40)) - 20;
      ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.quadraticCurveTo(x + 6, y + 2, x, y + 6); ctx.quadraticCurveTo(x - 6, y + 2, x, y - 9); ctx.fill();
    }
  },
  cells(ctx, t) { // big blurry cells deep in the water
    for (let i = 0; i < 5; i++) {
      const r = 40 + (i % 3) * 15;
      const x = ((i * 131 + 60 - t * 10) % (W + 2 * r) + W + 2 * r) % (W + 2 * r) - r;
      const y = 90 + i * 115;
      ctx.fillStyle = 'rgba(255, 190, 220, 0.10)';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255, 190, 220, 0.12)';
      ctx.beginPath(); ctx.arc(x + r * 0.2, y - r * 0.1, r * 0.3, 0, Math.PI * 2); ctx.fill();
    }
  },
  cilia(ctx, t) { // long waving hairs along the top and the bottom
    ctx.strokeStyle = 'rgba(230, 160, 255, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 18; i++) {
      const x = i * (W / 17);
      const sway = Math.sin(t * 2 + i * 0.7) * 10;
      ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + sway, 20, x + sway * 1.6, 44 + (i % 3) * 8);
      ctx.moveTo(x, H); ctx.quadraticCurveTo(x - sway, H - 20, x - sway * 1.6, H - 44 - (i % 3) * 8);
    }
    ctx.stroke();
  },
  egg(ctx, t) { // the egg, big and blurry in the distance, with glitters
    const g = ctx.createRadialGradient(W - 30, H / 2, 20, W - 30, H / 2, 170);
    g.addColorStop(0, 'rgba(255, 210, 225, 0.40)');
    g.addColorStop(1, 'rgba(255, 210, 225, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 10; i++) {
      const tw = Math.abs(Math.sin(t * 2 + i * 1.3));
      ctx.fillStyle = `rgba(255, 236, 170, ${(0.15 + tw * 0.45).toFixed(3)})`;
      ctx.beginPath(); ctx.arc((i * 71 + 20) % W, (i * 113 + 40) % H, 1.5 + tw * 1.5, 0, Math.PI * 2); ctx.fill();
    }
  },
};

export function drawDecor(ctx, zone, t, a) {
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  DECOR[ZONE_LOOKS[zone].decor](ctx, t);
  ctx.restore();
}

export function drawBackground(ctx, s) {
  const { from, to, k } = zoneView(s);
  const a = ZONE_LOOKS[from];
  const b = ZONE_LOOKS[to];
  const grd = ctx.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, k >= 1 ? b.top : mixColor(a.top, b.top, k));
  grd.addColorStop(1, k >= 1 ? b.bottom : mixColor(a.bottom, b.bottom, k));
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, W, H);
  // Calmer during a weapon boost, and darker, behind everything that matters (ZR-137).
  const calm = calmLevels(s);
  if (k < 1) drawDecor(ctx, from, s.t, (1 - k) * calm.decor);
  drawDecor(ctx, to, s.t, k * calm.decor);
  ctx.fillStyle = `rgba(180, 215, 255, ${0.18 * calm.decor})`;
  for (const bub of s.bubbles) {
    ctx.beginPath(); ctx.arc(bub.x, bub.y, bub.r, 0, Math.PI * 2); ctx.fill();
  }
  if (calm.dim > 0) {
    ctx.fillStyle = `rgba(3, 6, 18, ${calm.dim})`;
    ctx.fillRect(0, 0, W, H);
  }
}

// How far the round cap of a wall bulges into the opening (ZR-119): more in
// a zone with long hairs, waving with the zone's own speed.
export function capBulge(t, wob, look, part) {
  return 7 + look.cilia * 2.5 + Math.sin(t * look.wave + wob + part * 2.1) * 2;
}

// One wall of a gate in cartoon sticker style (ZR-119): a thick dark outline,
// a round bulging cap at the opening with two soft lumps, a darker shadow
// band on the right and a rounded white shine. The fill colour comes in as
// ctx.fillStyle and the shade (the zone's edge colour) as ctx.strokeStyle.
// `squish` (0 when still) makes the cap bulge more while the wall wobbles.
// `solid` below 1 makes everything but the outline see-through (ZR-140).
export function wall(ctx, t, x, y, h, isTop, wob, look = ZONE_LOOKS[0], squish = 0, solid = 1) {
  const fill = ctx.fillStyle;
  const shade = ctx.strokeStyle;
  const edge = isTop ? y + h : y;
  const far = isTop ? y : y + h;
  const dir = isTop ? 1 : -1; // the cap bulges toward the opening
  const lump = (part) => edge + dir * capBulge(t, wob, look, part) * (1 + squish * 3);
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(x, far);
    ctx.lineTo(x, edge);
    ctx.quadraticCurveTo(x + GATE_W * 0.25, lump(0), x + GATE_W * 0.5, edge + dir * 3);
    ctx.quadraticCurveTo(x + GATE_W * 0.75, lump(1), x + GATE_W, edge);
    ctx.lineTo(x + GATE_W, far);
    ctx.closePath();
  };
  outline();
  ctx.save();
  ctx.globalAlpha = solid;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = shade; // the shadow side
  ctx.fillRect(x + GATE_W - 12, Math.min(far, edge) - 20, 12, Math.abs(edge - far) + 40);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)'; // the shine
  const shine = Math.max(h - 18, 0);
  ctx.beginPath();
  ctx.roundRect(x + 9, isTop ? y - 4 : edge + 14, 7, shine + 4, 3.5);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 12.5, edge - dir * 7, 2.5, 0, Math.PI * 2); // a gloss dot near the cap
  ctx.fill();
  ctx.restore();
  outline();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.strokeStyle = shade;
}

// How a gate wobbles like jelly after a bump or a splat (ZR-119): a squish
// that swings and dies out over JELLY_TIME.
export function jellySquish(jelly) {
  if (!(jelly > 0)) return 0;
  return Math.sin((JELLY_TIME - jelly) * 28) * 0.14 * (jelly / JELLY_TIME);
}

// Slants what is drawn next like a tilting gate (ZR-140), around its middle.
function slant(ctx, g) {
  if (g.slope) ctx.transform(1, g.slope, 0, 1, 0, -g.slope * (g.x + GATE_W / 2));
}

// A gate in the look of the zone (ZR-114), in cartoon style (ZR-119). A
// valve shows thick lips at its opening, so the player sees it breathe. A
// gate that was just hit wobbles like jelly around its middle.
// `solid`: how solid the wall of a shadow gate looks (ZR-140).
export function drawGate(ctx, t, g, view = { from: 0, to: 0, k: 1 }, solid = 1) {
  const top = g.cy - g.gap / 2;
  const bot = g.cy + g.gap / 2;
  const a = ZONE_LOOKS[view.from];
  const b = ZONE_LOOKS[view.to];
  const look = view.k >= 0.5 ? b : a;
  const squish = jellySquish(g.jelly);
  ctx.save();
  if (squish) {
    const mid = g.x + GATE_W / 2;
    ctx.translate(mid, 0);
    ctx.scale(1 + squish, 1);
    ctx.translate(-mid, 0);
  }
  slant(ctx, g);
  ctx.fillStyle = view.k >= 1 ? b.wall : mixColor(a.wall, b.wall, view.k);
  ctx.strokeStyle = view.k >= 1 ? b.edge : mixColor(a.edge, b.edge, view.k);
  // A slanted wall runs past the screen edge, so no corner shows.
  const past = g.slope === undefined ? 0 : 20;
  wall(ctx, t, g.x, 0 - past, top + past, true, g.wob, look, squish, solid);
  wall(ctx, t, g.x, bot, H - bot + past, false, g.wob, look, squish, solid);
  if (g.kind === 'valve') {
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = 3;
    for (const y of [top, bot]) {
      ctx.beginPath(); ctx.ellipse(g.x + GATE_W / 2, y, GATE_W / 2 + 4, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }
  ctx.restore();
}

// High contrast (ZR-137): a thick dark and yellow edge around the opening,
// over all effects, so nothing hides it.
export function drawOpening(ctx, g) {
  ctx.save();
  slant(ctx, g);
  for (const [color, width] of [['#0b0b14', 9], ['#ffe14d', 4]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    for (const dir of [-1, 1]) {
      const y = g.cy + dir * (g.gap / 2);
      ctx.beginPath();
      ctx.moveTo(g.x, y + dir * 40); ctx.lineTo(g.x, y); ctx.lineTo(g.x + GATE_W, y); ctx.lineTo(g.x + GATE_W, y + dir * 40);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// The record line (ZR-137) through the gate where the record is beaten, with
// a see-through buddy waiting in the opening of a plain gate.
export function drawRecordLine(ctx, s) {
  const g = recordGate(s);
  if (!g) return;
  const x = g.x + GATE_W / 2;
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.setLineDash([9, 8]);
  for (const [from, to] of [[138, g.cy - g.gap / 2 - 14], [g.cy - g.gap / 2 + 14, g.cy + g.gap / 2 - 14], [g.cy + g.gap / 2 + 14, H]]) {
    if (to > from) { ctx.beginPath(); ctx.moveTo(x, from); ctx.lineTo(x, to); ctx.stroke(); }
  }
  ctx.restore();
  textAt(ctx, t(s.lang, 'recordLine', { n: s.best }), x, 130, 14, '#7ee0a8');
  if (g.kind === 'plain') drawMiniCell(ctx, equippedSkin(s), x, g.cy + Math.sin(s.t * 6) * 4, BUDDY_SCALE, 0, s.t * 16, 0.5);
}

// The rules that start now (ZR-140), under the score.
export function drawRuleNotice(ctx, s) {
  if (!s.ruleNotice) return;
  const { rules, t: left } = s.ruleNotice;
  ctx.save();
  ctx.globalAlpha = Math.max(Math.min((RULE_NOTICE - left) / 0.15, left / 0.3, 1), 0);
  text(ctx, t(s.lang, 'newRule'), 142, 13, '#f4f7ff');
  rules.forEach((rule, i) => text(ctx, t(s.lang, `rule-${rule}`), 170 + i * 30, 25, '#ffb3f0', '900'));
  ctx.restore();
}

// The current (ZR-140): small arrows drifting the way it pushes the others.
export function drawCurrent(ctx, s) {
  const speed = currentSpeed(s);
  if (!speed) return;
  const dir = Math.sign(speed);
  ctx.save();
  ctx.strokeStyle = '#8fe3ff';
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.3 * Math.abs(speed) / CURRENT_SPEED;
  for (let i = 0; i < 10; i++) {
    const x = W + 20 - ((s.waterRun + i * 79) % (W + 40)); // as fast as the walls
    const y = 40 + ((((i * 167 + 2 * s.drift) % (H - 80)) + H - 80) % (H - 80));
    ctx.beginPath(); ctx.moveTo(x - 6, y - dir * 6); ctx.lineTo(x, y); ctx.lineTo(x + 6, y - dir * 6);
    ctx.moveTo(x, y); ctx.lineTo(x, y - dir * 16); ctx.stroke();
  }
  ctx.restore();
}

// A small cell in a skin's colours (ZR-128): a buddy, a lost buddy to pick up,
// an angel, the lives in the corner. Like the player's cell, at `scale`.
export function drawMiniCell(ctx, skin, x, y, scale, angle, phase, alpha = 1) {
  const r = 13;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [color, extra] of [[INK, 2.5], [skin.tail, 0]]) { // the tail, outlined
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.5 + extra;
    ctx.beginPath();
    ctx.moveTo(-r + 2, 0);
    for (let i = 1; i <= 12; i++) ctx.lineTo(-r - i * 3.2, Math.sin(phase - i * 0.6) * (i * 0.55));
    ctx.stroke();
  }
  ctx.fillStyle = skin.head;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(0, 0, r * 1.15, r * 0.85, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'; // shine
  ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.45, r * 0.32, r * 0.14, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; // eye
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(r * 0.45, -r * 0.18, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(r * 0.45 + 1.2, -r * 0.18, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// The lives in the top left (ZR-128): a small cell and "x3"; red when only
// the player's own cell is left.
export function drawLives(ctx, s) {
  ctx.fillStyle = 'rgba(11, 29, 58, 0.55)';
  ctx.beginPath(); ctx.roundRect(8, 8, 96, 32, 14); ctx.fill();
  drawMiniCell(ctx, equippedSkin(s), 30, 24, 0.75, 0, s.t * 14);
  textAt(ctx, `x${s.hearts}`, 72, 31, 20, s.hearts <= 1 ? '#ff7a8f' : '#f4f7ff', 'bold');
}

// A lost buddy to pick up (ZR-128, was a heart): it bobs in a green glow, "+1" above it.
export function drawPickup(ctx, p, s) {
  const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 28);
  glow.addColorStop(0, 'rgba(126, 240, 180, 0.55)');
  glow.addColorStop(1, 'rgba(126, 240, 180, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(p.x, p.y, 28, 0, Math.PI * 2); ctx.fill();
  drawMiniCell(ctx, equippedSkin(s), p.x, p.y + Math.sin(s.t * 4) * 3, 0.8, Math.sin(s.t * 2) * 0.2, s.t * 12);
  textAt(ctx, '+1', p.x, p.y - 20, 14, '#7ef0b4', 'bold');
}

// A rival sperm cell facing right, outlined like the player (ZR-120). Fat
// ones look tired: a heavy eyelid and, now and then, a little puff of breath.
export function drawRivalSperm(ctx, e) {
  const fat = e.kind === 'fat';
  ctx.save();
  ctx.translate(e.x, e.y);
  if (e.spin) ctx.rotate(e.spin); // spinning away after a push (ZR-110)
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [color, extra] of [[INK, 2], [fat ? '#cfd8ea' : '#b9c9e6', 0]]) { // the tail, outlined (ZR-120)
    ctx.strokeStyle = color;
    ctx.lineWidth = (fat ? 4 : 2.5) + extra;
    ctx.beginPath();
    ctx.moveTo(-e.r + 2, 0);
    for (let i = 1; i <= 12; i++) {
      ctx.lineTo(-e.r - i * (fat ? 3.4 : 2.6), Math.sin(e.tail - i * 0.6) * (i * (fat ? 0.45 : 0.5)));
    }
    ctx.stroke();
  }
  ctx.fillStyle = fat ? '#dfe6f5' : '#c9d6ee';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, e.r * 1.2, e.r * 0.95, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#0b1d3a';
  ctx.beginPath(); ctx.arc(e.r * 0.45, -e.r * 0.2, fat ? 3 : 2, 0, Math.PI * 2); ctx.fill();
  if (fat) {
    // Heavy, tired eyelid
    ctx.fillStyle = '#dfe6f5';
    ctx.fillRect(e.r * 0.45 - 4, -e.r * 0.2 - 4, 8, 4);
    // Cheeks
    ctx.fillStyle = 'rgba(255, 150, 170, 0.35)';
    ctx.beginPath(); ctx.arc(e.r * 0.2, e.r * 0.35, 3.5, 0, Math.PI * 2); ctx.fill();
    if (e.puff > 0) drawPuff(ctx, e.r, e.puff / PUFF_TIME);
  }
  ctx.restore();
}

// A small cloud of breath in front of a tired fat cell; fades as it rises.
export function drawPuff(ctx, r, life) {
  const rise = (1 - life) * 12;
  ctx.fillStyle = `rgba(230, 236, 248, ${(0.75 * life).toFixed(3)})`;
  for (const [dx, dy, pr] of [[r * 1.4, -r * 0.6, 3], [r * 1.9, -r, 4], [r * 2.5, -r * 1.3, 3]]) {
    ctx.beginPath(); ctx.arc(dx, dy - rise, pr, 0, Math.PI * 2); ctx.fill();
  }
}


// A floater's face (ZR-111) in cartoon style (ZR-123), drawn around (0, 0) at
// the size of a 14 px floater, scaled by `k`. Moods:
// - 'calm': big googly eyes (white, a pupil looking toward the player, a
//   highlight) and a smile, or grumpy brows and a frown for the fungus;
// - 'scared': bigger eyes with tiny pupils, raised brows, an "O" mouth, a
//   sweat drop, trembling;
// - 'laugh': closed happy eyes and a big open mouth with a tongue, bobbing;
// - 'dizzy': X eyes and a wavy mouth, for a destroyed floater.
export function drawFloaterFace(ctx, mood, t, k = 1, grumpy = false) {
  ctx.save();
  if (mood === 'scared') ctx.translate(Math.sin(t * 70) * 0.6, 0);
  if (mood === 'laugh') ctx.translate(0, Math.sin(t * 20) * 0.7);
  ctx.scale(k, k);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  if (mood === 'dizzy') {
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const cx of [-4.4, 4.4]) { ctx.moveTo(cx - 2.2, -4); ctx.lineTo(cx + 2.2, 0); ctx.moveTo(cx + 2.2, -4); ctx.lineTo(cx - 2.2, 0); }
    ctx.moveTo(-4, 5); ctx.quadraticCurveTo(-2, 3, 0, 5); ctx.quadraticCurveTo(2, 7, 4, 5);
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (mood === 'laugh') {
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(-4.4, -1, 2.6, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(4.4, -1, 2.6, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 2.5, 4.2, 0, Math.PI); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff8fb1';
    ctx.beginPath(); ctx.arc(0, 5.2, 2, Math.PI, Math.PI * 2); ctx.fill();
    ctx.restore();
    return;
  }
  const scared = mood === 'scared';
  const eye = scared ? 4.2 : 3.6;
  for (const x of [-4.4, 4.4]) {
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(x, -2, eye, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK; // the pupil looks toward the player (to the left)
    ctx.beginPath(); ctx.arc(x - 1.2 + Math.sin(t * 2) * 0.4, -1.6, scared ? 1 : 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x - 1.6, -2.4, 0.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (scared) {
    ctx.moveTo(-8, -8.5); ctx.lineTo(-3, -8); ctx.moveTo(8, -8.5); ctx.lineTo(3, -8); // raised brows
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(0, 5, 1.8, 2.4, 0, 0, Math.PI * 2); ctx.fill(); // "O" mouth
    ctx.fillStyle = '#8fdcff'; // a sweat drop
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(9, -9); ctx.quadraticCurveTo(12, -4, 9.5, -3); ctx.quadraticCurveTo(7, -4, 9, -9); ctx.fill(); ctx.stroke();
  } else if (grumpy) {
    ctx.moveTo(-8, -7.5); ctx.lineTo(-2, -5.2); ctx.moveTo(8, -7.5); ctx.lineTo(2, -5.2);
    ctx.moveTo(-3, 5.5); ctx.quadraticCurveTo(0, 3.5, 3, 5.5);
    ctx.stroke();
  } else {
    ctx.moveTo(-3, 3.6); ctx.quadraticCurveTo(0, 6.5, 3, 3.6);
    ctx.stroke();
  }
  ctx.restore();
}

// A white shine on a floater.
export function floaterShine(ctx, x, y, rx, ry) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, -0.5, 0, Math.PI * 2); ctx.fill();
}

// A white blood cell (ZR-111, ZR-123): a wobbling blob with a dark outline,
// pale nucleus spots, a shine and two little arms waving.
export function drawWbc(ctx, e, t, mood = 'calm') {
  const r = e.r;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) { // the arms, outlined, with round hands
    ctx.save();
    ctx.translate(side * r * 0.9, r * 0.1);
    ctx.rotate(side * (0.4 + Math.sin(t * 6 + side) * 0.5));
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(side * 6, -2, side * 8, -7);
    ctx.strokeStyle = INK; ctx.lineWidth = 4.5; ctx.stroke();
    ctx.strokeStyle = '#f3eefc'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#f3eefc'; ctx.strokeStyle = INK; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(side * 8, -7.5, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (1 + Math.sin(a * 3 + t * 3) * 0.08);
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = '#f3eefc'; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = 'rgba(176, 140, 230, 0.35)'; // nucleus
  for (const [x, y, k] of [[-0.45, 0.45, 0.22], [0.5, 0.4, 0.2], [0.1, 0.62, 0.16]]) {
    ctx.beginPath(); ctx.arc(x * r, y * r, k * r, 0, Math.PI * 2); ctx.fill();
  }
  floaterShine(ctx, -r * 0.45, -r * 0.6, r * 0.22, r * 0.1);
  drawFloaterFace(ctx, mood, t, r / 14);
  ctx.restore();
}

// The lumps of a fungus: [x, y, size] as parts of its radius.
export const FUNGUS_LUMPS = [[0, 0, 0.75], [-0.6, -0.45, 0.5], [0.6, -0.45, 0.52], [-0.62, 0.45, 0.5], [0.6, 0.5, 0.5]];

// A fungus (ZR-37, ZR-123): a green lumpy cluster in one outlined shape,
// yellow spots, a shine, a grumpy face and spore puffs rising above it.
export function drawFungus(ctx, e, t, mood = 'calm') {
  const r = e.r;
  ctx.save();
  ctx.translate(e.x, e.y);
  for (let i = 0; i < 3; i++) { // spores rising
    const k = (t * 0.6 + i / 3) % 1;
    ctx.fillStyle = `rgba(190, 240, 120, ${((1 - k) * 0.8).toFixed(3)})`;
    ctx.strokeStyle = `rgba(42, 15, 51, ${((1 - k) * 0.8).toFixed(3)})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc((i - 1) * 6 + Math.sin(t * 3 + i) * 2, -r - 2 - k * 14, 1.6 + k * 1.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  drawBlobs(ctx, FUNGUS_LUMPS.map(([x, y, k]) => [x * r, y * r, k * r, k * r]), '#8bd650', 2);
  ctx.fillStyle = '#d7f56b'; // spots
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  for (const [x, y, k] of [[-0.75, -0.6, 0.13], [0.8, 0.6, 0.12], [0.75, -0.7, 0.1], [-0.8, 0.65, 0.1]]) {
    ctx.beginPath(); ctx.arc(x * r, y * r, k * r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  floaterShine(ctx, -r * 0.55, -r * 0.75, r * 0.18, r * 0.08);
  drawFloaterFace(ctx, mood, t, r / 14, true);
  ctx.restore();
}

// A pill (ZR-37, ZR-123): a pink and white capsule with a dark outline that
// rocks gently, a plaster on its white half, a shine and a face on the pink
// half.
export function drawPill(ctx, e, t = 0, mood = 'calm') {
  const len = e.r * 2.7;
  const h = e.r * 1.35;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(Math.sin(e.phase) * 0.3);
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.fillStyle = '#ff6f9c';
  ctx.beginPath(); ctx.roundRect(-len / 2, -h / 2, len / 2, h, [h / 2, 0, 0, h / 2]); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.roundRect(0, -h / 2, len / 2, h, [0, h / 2, h / 2, 0]); ctx.fill(); ctx.stroke();
  ctx.save(); // the plaster
  ctx.translate(len * 0.33, h * 0.05);
  ctx.rotate(0.6);
  ctx.fillStyle = '#f2c79a';
  ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.roundRect(-6, -2.2, 12, 4.4, 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d9a274';
  for (const x of [-1.5, 1.5]) for (const y of [-0.8, 0.8]) { ctx.beginPath(); ctx.arc(x, y, 0.45, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-len / 2 + 5, -h / 2 + 3.5); ctx.lineTo(-3, -h / 2 + 3.5); ctx.stroke();
  ctx.translate(-len * 0.2, 1);
  drawFloaterFace(ctx, mood, t, e.r / 15);
  ctx.restore();
}

// A bacterium (ZR-123, in place of the ring; the game kind stays 'ring'): a
// purple jelly bean with a dark outline, a few darker dots, a shine and
// little legs wiggling underneath.
export function drawRing(ctx, e, t = 0, mood = 'calm') {
  const r = e.r;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) { // the legs
    const x = -r * 0.9 + i * r * 0.36;
    ctx.beginPath(); ctx.moveTo(x, r * 0.55); ctx.quadraticCurveTo(x + Math.sin(t * 9 + i) * 3, r * 0.95, x - 1, r * 1.25); ctx.stroke();
  }
  ctx.fillStyle = '#c483ff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(-r * 1.2, -r * 0.65, r * 2.4, r * 1.3, r * 0.65); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(90, 30, 150, 0.3)';
  for (const [x, y] of [[-0.8, 0.2], [0.8, -0.1], [0.55, 0.3]]) { ctx.beginPath(); ctx.arc(x * r, y * r, r * 0.12, 0, Math.PI * 2); ctx.fill(); }
  floaterShine(ctx, -r * 0.7, -r * 0.35, r * 0.2, r * 0.08);
  drawFloaterFace(ctx, mood, t, r / 15);
  ctx.restore();
}

const DRAW_FLOATER = { wbc: drawWbc, fungus: drawFungus, pill: drawPill, ring: drawRing };

export function drawEnemy(ctx, e, t, mood = 'calm') {
  const drawFloater = DRAW_FLOATER[e.kind];
  if (drawFloater) drawFloater(ctx, e, t, mood);
  else drawRivalSperm(ctx, e);
}

// The egg (ZR-38): a soft glowing cell with a ring around it.
export function drawEgg(ctx, x, y, t) {
  const pulse = 1 + Math.sin(t * 3) * 0.03;
  const r = EGG_R * pulse;
  const glow = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 1.8);
  glow.addColorStop(0, 'rgba(255, 196, 214, 0.55)');
  glow.addColorStop(1, 'rgba(255, 196, 214, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, r * 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd9e4';
  ctx.strokeStyle = '#ff9ebd';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255, 158, 189, 0.55)';
  ctx.beginPath(); ctx.arc(x - r * 0.2, y - r * 0.1, r * 0.35, 0, Math.PI * 2); ctx.fill();
}

// The start animation (ZR-38): the egg as the goal and the group the player
// breaks out of. The player itself is drawn as usual.
export function drawLaunch(ctx, s) {
  const { t, group } = s.launch;
  drawEgg(ctx, eggX(t), H / 2, s.t);
  const x = groupX(t);
  for (const g of group) drawRivalSperm(ctx, { ...g, x: x + g.dx, y: H / 2 + g.dy });
}

// The end of a run (ZR-136): the group overtakes and the fat one follows; the
// word "Ad" before an interstitial; then the results with their buttons.
export function drawEnding(ctx, s) {
  const e = s.ending;
  for (const c of e.group) drawRivalSperm(ctx, c);
  if (e.fat) drawRivalSperm(ctx, e.fat);
  if (e.ad) {
    ctx.fillStyle = 'rgba(5, 12, 30, 0.65)';
    ctx.fillRect(0, 0, W, H);
    text(ctx, t(s.lang, 'adBreak'), H / 2, 26);
    return;
  }
  if (!e.done) return;
  // A new player's first run ends with praise; the tap goes on to the age and
  // name (ZR-112).
  if (s.flow === 'first-run') {
    const done = t(s.lang, 'firstRunDone');
    text(ctx, done, 260, fitSize(ctx, done, 32), '#ffcc4d');
    text(ctx, t(s.lang, 'firstRunGates', { n: s.score }), 300, 20);
    text(ctx, t(s.lang, 'firstRunNext'), 380, 18, '#f4f7ff', 'normal');
    return;
  }
  const title = s.endTitle; // a fun title instead of "out of hearts" (ZR-128)
  ctx.fillStyle = 'rgba(5, 12, 30, 0.45)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, title, 170, fitSize(ctx, title, 32), '#ffcc4d');
  text(ctx, String(s.score), 250, 72);
  text(ctx, s.newBest ? t(s.lang, 'newBest') : t(s.lang, 'best', { n: s.best }), 290, 20, s.newBest ? '#7ee0a8' : '#ffd9e4');
  text(ctx, t(s.lang, 'runCreditsTotal', { n: s.runCredits, total: formatNumber(s.lang, s.credits) }), 330, 16, '#ffcc4d', 'normal');
  drawDouble(ctx, s);
  drawGoal(ctx, s);
  drawButton(ctx, RESULT_RETRY, t(s.lang, 'again'), '#ffcc4d', '#0b1d3a', 26);
  drawButton(ctx, RESULT_HOME, t(s.lang, 'home'), '#34466f', '#f4f7ff', 16);
  drawToast(ctx, s);
}

// A purple ad button with a play icon, a label and a small second line
// (ZR-14). `dim` shows it greyed out once today's ads are used.
export function drawAdButton(ctx, r, label, sub, dim = false) {
  const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  g.addColorStop(0, '#b07cff');
  g.addColorStop(1, '#7a4dff');
  ctx.save();
  ctx.globalAlpha = dim ? 0.45 : 1;
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 10); ctx.fill();
  const cx = r.x + 22;
  const cy = r.y + r.h / 2;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(cx, cy, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a4dff';
  ctx.beginPath(); ctx.moveTo(cx - 4, cy - 6); ctx.lineTo(cx + 7, cy); ctx.lineTo(cx - 4, cy + 6); ctx.closePath(); ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(label, r.x + 42, cy - 2);
  // The second line shrinks to fit the button (long languages).
  const room = r.w - 50;
  ctx.font = `12px ${FONT}`;
  const width = ctx.measureText(sub)?.width ?? 0;
  if (width > room) ctx.font = `${Math.max(Math.floor((12 * room) / width), 9)}px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(sub, r.x + 42, cy + 14);
  ctx.restore();
}

// The credits of this run once more for a video, on the results (ZR-147).
export function drawDouble(ctx, s) {
  if (!doubleShown(s)) return;
  const loading = s.ads.status === 'loading';
  const sub = t(s.lang, loading ? 'adLoading' : 'adDoubleSub', { left: s.ads.doubles });
  drawAdButton(ctx, RESULT_DOUBLE, t(s.lang, 'adDouble', { n: s.double.amount }), sub);
}

// The ad button on the home screen: ads left today, the countdown to the
// next video (ZR-67), or back tomorrow. Dimmed while it cannot be tapped.
export function drawAdHome(ctx, s) {
  if (!adsShown(s)) return;
  const { left, status, wait } = s.ads;
  const vars = { n: AD_REWARD, left, max: AD_DAILY };
  const waiting = left > 0 && wait > 0;
  let sub = t(s.lang, 'adHomeSub', vars);
  if (status === 'loading') sub = t(s.lang, 'adLoading');
  else if (left <= 0) sub = t(s.lang, 'adHomeDone', vars);
  else if (waiting) sub = t(s.lang, 'adHomeWait', { time: formatWait(wait) });
  drawAdButton(ctx, AD_HOME_BUTTON, t(s.lang, 'adHome', vars), sub, left <= 0 || waiting);
}

// The revive question (ZR-69): the run behind a dark veil, the countdown,
// the video button (or "loading") and "No thanks".
export function drawRevive(ctx, s) {
  ctx.fillStyle = 'rgba(5, 12, 30, 0.65)';
  ctx.fillRect(0, 0, W, H);
  if (s.revive.status === 'ready') { // after the video (ZR-79)
    const ready = t(s.lang, 'reviveReady');
    text(ctx, ready, 300, fitSize(ctx, ready, 26), '#ffcc4d');
    return;
  }
  text(ctx, t(s.lang, 'reviveTitle'), 200, 30, '#ffcc4d');
  text(ctx, String(Math.ceil(s.revive.time)), 270, 48);
  const label = s.revive.status === 'loading' ? t(s.lang, 'adLoading') : t(s.lang, 'reviveWatch');
  drawButton(ctx, REVIVE_WATCH, label, '#ffcc4d', '#0b1d3a', fitSize(ctx, label, 17));
  drawButton(ctx, REVIVE_SKIP, t(s.lang, 'reviveSkip'), 'rgba(255,255,255,0.14)', '#f4f7ff', 15);
}

// Box colours per kind (ZR-36): green for a boost, red for a weapon.
export const BOX_STYLE = {
  boost: { glow: 'rgba(94, 224, 138, 0.5)', glowEnd: 'rgba(94, 224, 138, 0)', fill: '#5ee08a', edge: '#1f9e55', icon: '#ffffff' },
  weapon: { glow: 'rgba(255, 106, 77, 0.5)', glowEnd: 'rgba(255, 106, 77, 0)', fill: '#ff7a59', edge: '#c23b1d', icon: '#ffffff' },
};
export const RIBBON = '#ffe14d';

// A mystery box as a cartoon gift box (ZR-36, ZR-122): it bounces and
// squashes a little, with a soft glow, a dark outline, a darker lid, a
// yellow ribbon with a bow and a shine. A boost box shows a white arrow up
// (power-up), a weapon box a white crosshair, both outlined, so the kind is
// clear at a glance, also without colour.
export function drawBox(ctx, box, t) {
  const style = BOX_STYLE[box.kind];
  const hop = Math.abs(Math.sin(t * 4));
  const pulse = 1 + Math.sin(t * 5) * 0.06;
  const glow = ctx.createRadialGradient(box.x, box.y, box.r * 0.5, box.x, box.y, box.r * 2.2 * pulse);
  glow.addColorStop(0, style.glow);
  glow.addColorStop(1, style.glowEnd);
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(box.x, box.y, box.r * 2.2 * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(box.x, box.y + box.r - hop * 3);
  ctx.scale(1 + (1 - hop) * 0.08, 1 - (1 - hop) * 0.08); // squash when it lands
  ctx.translate(0, -box.r);
  const s = box.r * 2;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.fillStyle = style.fill; // the box
  ctx.beginPath(); ctx.roundRect(-s / 2, -s / 2 + 3, s, s - 3, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = style.edge; // the lid
  ctx.beginPath(); ctx.roundRect(-s / 2 - 2, -s / 2, s + 4, s * 0.3, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = RIBBON; // the ribbon and the bow
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.rect(-s * 0.1, -s / 2, s * 0.2, s); ctx.fill(); ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(side * s * 0.17, -s / 2 - 3, s * 0.16, s * 0.1, side * 0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'; // a shine
  ctx.beginPath(); ctx.roundRect(-s / 2 + 3, -s / 2 + s * 0.3 + 3, 3, s * 0.4, 1.5); ctx.fill();
  const u = box.r * 0.5;
  const cy = s * 0.12;
  if (box.kind === 'boost') {
    ctx.beginPath();
    ctx.moveTo(0, cy - u);
    ctx.lineTo(u, cy);
    ctx.lineTo(u * 0.4, cy);
    ctx.lineTo(u * 0.4, cy + u);
    ctx.lineTo(-u * 0.4, cy + u);
    ctx.lineTo(-u * 0.4, cy);
    ctx.lineTo(-u, cy);
    ctx.closePath();
    ctx.fillStyle = style.icon;
    ctx.lineWidth = 1.6;
    ctx.fill(); ctx.stroke();
  } else {
    ctx.lineCap = 'round';
    for (const [width, color] of [[5, INK], [2.4, style.icon]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath(); ctx.arc(0, cy, u * 0.75, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-u * 1.15, cy); ctx.lineTo(u * 1.15, cy);
      ctx.moveTo(0, cy - u * 1.15); ctx.lineTo(0, cy + u * 1.15);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawBullets(ctx, bullets) {
  for (const b of bullets) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.x - b.r - 3, b.y - 1.5); ctx.lineTo(b.x - b.r - 10, b.y - 1.5);
    ctx.moveTo(b.x - b.r - 5, b.y + 1.5); ctx.lineTo(b.x - b.r - 13, b.y + 1.5);
    ctx.stroke();
    ctx.fillStyle = '#ffe14d';
    ctx.strokeStyle = INK;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
}

// Toy rockets (ZR-120) pointing where they fly: a white body with a red nose,
// big red fins, a little face and a flickering flame, all outlined.
export function drawMissiles(ctx, missiles, t = 0) {
  for (const m of missiles) {
    // Pointing where it flies: the front of its wall (ZR-81, ZR-88).
    const p = targetPoint(m);
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(Math.atan2(p.y - m.y, p.x - m.x));
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = INK;
    const flame = 6 + Math.sin(t * 50 + m.x) * 2;
    ctx.fillStyle = '#ffb020'; // flame
    ctx.beginPath(); ctx.moveTo(-9, -3); ctx.quadraticCurveTo(-9 - flame * 1.6, 0, -9, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff4d6d'; // fins
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(-9, side * 2); ctx.lineTo(-13, side * 9); ctx.lineTo(-6, side * 9); ctx.lineTo(-2, side * 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#f4f7ff'; // body
    ctx.beginPath(); ctx.roundRect(-9, -4, 15, 8, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff4d6d'; // nose
    ctx.beginPath(); ctx.moveTo(5, -4); ctx.quadraticCurveTo(13, 0, 5, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK; // a determined little face
    ctx.beginPath(); ctx.arc(1.5, -1.2, 0.9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-0.5, 1.6); ctx.lineTo(2.5, 1.6); ctx.stroke();
    ctx.restore();
  }
}

// Expanding, fading rings where something was destroyed.
export function drawBursts(ctx, bursts) {
  for (const b of bursts) {
    const life = b.t / BURST_TIME;
    if (b.big) { // a rocket's shockwave grows to its full radius (ZR-77)
      ctx.strokeStyle = `rgba(255, 159, 67, ${life.toFixed(3)})`;
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(b.x, b.y, 10 + (1 - life) * WEAPON_FX['weapon-missile'].blast, 0, Math.PI * 2); ctx.stroke();
      continue;
    }
    ctx.strokeStyle = `rgba(255, 224, 102, ${life.toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(b.x, b.y, 6 + (1 - life) * 26, 0, Math.PI * 2); ctx.stroke();
  }
}

// A destroyed floater's animation (ZR-111, ZR-123), `a` going from 0 to 1
// over WRECK_TIME: the white blood cell pops into outlined bubbles, the
// fungus puffs into a spore cloud while its dizzy face spins up, the pill
// snaps into its two outlined halves and the bacterium spins and shrinks
// away.
const WRECKS = {
  wbc(ctx, w, a, t) {
    ctx.fillStyle = '#f3eefc';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2 + w.phase;
      const d = w.r * (0.4 + a * 2.2);
      ctx.beginPath(); ctx.arc(Math.cos(ang) * d, Math.sin(ang) * d, w.r * 0.35 * (1 - a * 0.6), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    drawFloaterFace(ctx, 'dizzy', t, w.r / 14);
  },
  fungus(ctx, w, a, t) {
    ctx.fillStyle = 'rgba(139, 214, 80, 0.5)';
    for (const [dx, dy] of [[0, 0], [-0.8, -0.5], [0.8, -0.4], [-0.6, 0.6], [0.7, 0.6]]) {
      ctx.beginPath(); ctx.arc(dx * w.r * (1 + a), dy * w.r * (1 + a), w.r * (0.6 + a * 1.2), 0, Math.PI * 2); ctx.fill();
    }
    ctx.translate(0, -a * 30);
    ctx.rotate(a * Math.PI * 4);
    drawFloaterFace(ctx, 'dizzy', t);
  },
  pill(ctx, w, a) {
    const len = w.r * 2.7;
    const h = w.r * 1.35;
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    for (const [side, fill] of [[-1, '#ff6f9c'], [1, '#ffffff']]) {
      ctx.save();
      ctx.translate(side * a * 24, -a * 14 + a * a * 34);
      ctx.rotate(w.phase * 0.5 + side * a * 6);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(side < 0 ? -len / 2 : 0, -h / 2, len / 2, h, side < 0 ? [h / 2, 0, 0, h / 2] : [0, h / 2, h / 2, 0]);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  },
  ring(ctx, w, a, t) {
    ctx.translate(0, -a * 20);
    ctx.rotate(a * Math.PI * 3);
    ctx.scale(1 - a, 1 - a);
    ctx.fillStyle = '#c483ff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-w.r * 1.2, -w.r * 0.65, w.r * 2.4, w.r * 1.3, w.r * 0.65); ctx.fill(); ctx.stroke();
    drawFloaterFace(ctx, 'dizzy', t, w.r / 15);
  },
};

// How each weapon destroys an obstacle (ZR-130), in the colours and with the
// face of the obstacle. `a` goes from 0 to 1 over WRECK_TIME.
export const BODY_COLOR = { wbc: '#f3eefc', fungus: '#8bd650', pill: '#ff6f9c', ring: '#c483ff', thin: '#c9d6ee', fat: '#dfe6f5' };

// The obstacle itself around (0, 0), dizzy.
const wreckBody = (ctx, w, t) => drawEnemy(ctx, { kind: w.kind, x: 0, y: 0, r: w.r, phase: w.phase, tail: 0 }, t, 'dizzy');

// An outlined ball, for holes, crumbs, smoke and ash.
function ball(ctx, x, y, r, fill, line = 1.5) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = line;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
}

export const CUT_ANGLE = -0.45; // the slant of the sword's cut
export const SHARDS = 6; // pieces of a shotgun hit
// The holes of the minigun, as parts of the radius, in the order they appear.
export const HOLES = [[-0.45, -0.3], [0.5, 0.25], [0.15, -0.6], [-0.3, 0.5], [0.65, -0.35]];

export const WEAPON_WRECKS = {
  // Cut in two halves that slide apart along the cut and drop.
  'weapon-sword'(ctx, w, a, t) {
    const R = w.r * 3;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * a * 13, side * (2 + a * 12) + a * a * 22);
      ctx.rotate(CUT_ANGLE + side * a * 0.7);
      ctx.beginPath(); ctx.rect(-R, side < 0 ? -R : 0, R * 2, R); ctx.clip();
      ctx.rotate(-CUT_ANGLE);
      wreckBody(ctx, w, t);
      ctx.restore();
    }
    if (a < 0.3) { // the flash of the blade
      ctx.rotate(CUT_ANGLE);
      for (const [width, color] of [[6, INK], [3, '#ffffff']]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath(); ctx.moveTo(-w.r * 2.2, 0); ctx.lineTo(w.r * 2.2, 0); ctx.stroke();
      }
    }
  },
  // Knocked back, spinning away while little stars circle where it was hit.
  'weapon-handgun'(ctx, w, a, t) {
    for (let i = 0; i < 3; i++) {
      const ang = a * 7 + (i / 3) * Math.PI * 2;
      const x = Math.cos(ang) * w.r * 1.5;
      const y = Math.sin(ang) * w.r * 0.7 - w.r;
      drawStar(ctx, x, y, 6.5, INK, 5);
      drawStar(ctx, x, y, 4.5, '#ffe14d', 5);
    }
    ctx.translate(a * 52, -a * 30 + a * a * 34);
    ctx.rotate(a * Math.PI * 3);
    ctx.scale(1 - a * 0.4, 1 - a * 0.4);
    wreckBody(ctx, w, t);
  },
  // Blown to shards: slices of the obstacle flying away in a fan.
  'weapon-standard'(ctx, w, a, t) {
    const step = (Math.PI * 2) / SHARDS;
    for (let i = 0; i < SHARDS; i++) {
      const from = i * step;
      const way = ((i + 0.5) / SHARDS - 0.5) * 2.2; // the direction in the fan
      const d = w.r * 0.25 + (1 - (1 - a) ** 2) * (40 + (i % 3) * 9);
      ctx.save();
      ctx.translate(Math.cos(way) * d, Math.sin(way) * d + a * a * 14);
      ctx.rotate((i % 2 ? 1 : -1) * a * 4);
      ctx.scale(1 - a * 0.3, 1 - a * 0.3);
      const edge = w.r * (i % 2 ? 1.15 : 0.95);
      const corner = (angle, k) => ctx.lineTo(Math.cos(angle) * edge * k, Math.sin(angle) * edge * k);
      ctx.beginPath(); ctx.moveTo(0, 0); corner(from, 1); corner(from + step * 0.45, 1.25); corner(from + step, 0.9); ctx.closePath();
      ctx.fillStyle = BODY_COLOR[w.kind];
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fill();
      ctx.clip();
      wreckBody(ctx, w, t);
      ctx.restore();
    }
  },
  // Shakes while the holes appear, then crumbles.
  'weapon-minigun'(ctx, w, a, t) {
    if (a < 0.5) {
      ctx.translate(Math.sin(t * 95) * 2.5, Math.cos(t * 80) * 2);
      wreckBody(ctx, w, t);
      const holes = Math.ceil((a / 0.5) * HOLES.length);
      for (const [x, y] of HOLES.slice(0, holes)) ball(ctx, x * w.r, y * w.r, w.r * 0.17, '#4a2a5c', 1.2);
      return;
    }
    const k = (a - 0.5) / 0.5;
    for (let i = 0; i < 9; i++) {
      const ang = i * 2.4;
      const d = w.r * 0.26 * Math.sqrt(i) * (1 + k * 1.1);
      const y = Math.sin(ang) * d + k * k * (30 + (i % 4) * 9);
      ball(ctx, Math.cos(ang) * d, y, w.r * (0.24 + (i % 3) * 0.08) * (1 - k * 0.4), BODY_COLOR[w.kind]);
    }
  },
  // A fireball, then smoke; the obstacle flies off, blackened, eyes blinking.
  'weapon-missile'(ctx, w, a) {
    const fire = Math.min(a / 0.45, 1);
    ctx.save(); // smoke rising behind the fire
    ctx.translate(0, -a * 14);
    drawGooCloud(ctx, w.r * (0.5 + a * 0.75), '#8d8399');
    ctx.restore();
    if (fire < 1) {
      const R = w.r * (1 + Math.sqrt(fire) * 1.3);
      drawComicStar(ctx, R * 1.35, 11, '#ff4a1c', 2.5);
      drawStar(ctx, 0, 0, R * 1.05, '#ffb020', 10);
      drawStar(ctx, 0, 0, R * 0.65 * (1 - fire * 0.5), '#fff6c9', 8);
    }
    ctx.translate(a * 64, -a * 16 + a * a * 30); // to the right, clear of the word above
    ctx.rotate(a * 5);
    ball(ctx, 0, 0, w.r * 0.85, BODY_COLOR[w.kind], 2);
    ctx.fillStyle = '#3a3040'; // soot all over, a few clean spots left
    for (const [x, y, k] of [[0, -0.1, 0.62], [-0.4, 0.15, 0.36], [0.42, 0.1, 0.34], [0.05, 0.45, 0.3]]) {
      ctx.beginPath(); ctx.arc(x * w.r, y * w.r, k * w.r, 0, Math.PI * 2); ctx.fill();
    }
    for (const x of [-0.3, 0.3]) {
      ball(ctx, x * w.r, -w.r * 0.1, w.r * 0.22, '#ffffff', 1);
      ball(ctx, x * w.r, -w.r * 0.1, w.r * 0.06, INK, 0.5);
    }
  },
  // Lights up with a skeleton flash, then falls down as ash.
  'weapon-laser'(ctx, w, a, t) {
    if (a < 0.45) {
      if (Math.floor(a * 9) % 2) { wreckBody(ctx, w, t); return; }
      drawComicStar(ctx, w.r * 1.9, 12, '#ff5fa2', 2);
      ball(ctx, 0, 0, w.r * 1.1, '#3b1a5e', 2);
      ball(ctx, 0, -w.r * 0.15, w.r * 0.62, '#ffffff', 1.2); // the skull
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.roundRect(-w.r * 0.32, w.r * 0.25, w.r * 0.64, w.r * 0.38, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK;
      for (const x of [-0.25, 0.25]) { ctx.beginPath(); ctx.arc(x * w.r, -w.r * 0.15, w.r * 0.17, 0, Math.PI * 2); ctx.fill(); }
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const x of [-0.11, 0.11]) { ctx.moveTo(x * w.r, w.r * 0.27); ctx.lineTo(x * w.r, w.r * 0.6); }
      ctx.stroke();
      return;
    }
    const k = (a - 0.45) / 0.55;
    for (let i = 0; i < 14; i++) {
      const x = Math.sin(i * 2.4) * w.r * (0.9 + k * 0.5) + Math.sin(t * 8 + i) * 1.5;
      const y = Math.cos(i * 1.7) * w.r * 0.7 * (1 - k) + k * (20 + (i % 5) * 7);
      ball(ctx, x, y, w.r * (0.2 - k * 0.08), [BODY_COLOR[w.kind], '#8d8399', '#564d61'][i % 3], 0.8);
    }
  },
};

export function drawWrecks(ctx, wrecks, t) {
  for (const w of wrecks) {
    const a = 1 - w.t / WRECK_TIME;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1 - a) * 2);
    ctx.translate(w.x, w.y);
    (WEAPON_WRECKS[w.by] ?? WRECKS[w.kind])(ctx, w, a, t);
    ctx.restore();
  }
}

// Impact effects (ZR-73): white flashes that grow and fade, and sparks and
// debris that fade as they fly.
export function drawSparks(ctx, s) {
  for (const f of s.flashes ?? []) {
    const life = f.t / FLASH_TIME;
    ctx.fillStyle = `rgba(255, 255, 255, ${(life * 0.9).toFixed(3)})`;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (1.4 - life * 0.4), 0, Math.PI * 2); ctx.fill();
  }
  const calm = calmLevels(s); // the newest ones, fainter during a weapon boost (ZR-137)
  for (const p of (s.sparks ?? []).slice(-calm.sparkMax)) {
    ctx.globalAlpha = Math.min((p.t / SPARK_TIME) * 1.5, 1) * calm.sparks;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

// The jagged path of a lightning bolt through `points`: each part is split
// in four with small sideways kinks that flicker with time (no randomness).
export function boltPath(points, t) {
  const path = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    for (let k = 1; k <= 4; k++) {
      const f = k / 4;
      const kink = k === 4 ? 0 : Math.sin(t * 60 + i * 2.3 + k * 1.7) * 9;
      path.push({ x: a.x + (b.x - a.x) * f - ((b.y - a.y) / len) * kink, y: a.y + (b.y - a.y) * f + ((b.x - a.x) / len) * kink });
    }
  }
  return path;
}

// Chain-laser bolts (ZR-78, ZR-120): a dark outline, a bright pink layer and
// a white-hot core along the jagged path, fading out.
export function drawZaps(ctx, s) {
  for (const z of s.zaps ?? []) {
    const life = z.t / ZAP_TIME;
    const path = boltPath(z.points, s.t);
    // A thick cartoon beam (ZR-120): dark outline, pink, white-hot core.
    for (const [width, color] of [[10, `rgba(42, 15, 51, ${(life * 0.9).toFixed(3)})`],
      [6, `rgba(255, 95, 162, ${life.toFixed(3)})`], [2.5, `rgba(255, 255, 255, ${life.toFixed(3)})`]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(path[0].x, path[0].y);
      for (const p of path.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
  }
}

// "+5" / "+10" credits floating up where they were earned (ZR-64).
export function drawPopups(ctx, popups) {
  for (const p of popups ?? []) {
    ctx.globalAlpha = Math.min(p.t / POPUP_TIME * 2, 1);
    textAt(ctx, p.text, p.x, p.y, 14, p.color ?? '#ffcc4d', 'bold', 'center');
  }
  ctx.globalAlpha = 1;
}

// Cartoon effects (ZR-117): everything gets a thick dark comic outline.
export const INK = '#2a0f33';

// A spiky comic star around (0, 0) with a dark outline; every other spike
// is a little shorter, so it looks hand drawn.
export function drawComicStar(ctx, r, points, fill, line = 3) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? r * 0.6 : r * (i % 4 === 0 ? 1 : 0.84);
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = line;
  ctx.stroke();
}

// A comic goo cloud around (0, 0): overlapping drops in one outlined shape.
export const GOO_DROPS = [[0, 0, 1], [-0.8, -0.25, 0.62], [0.82, -0.2, 0.6], [-0.45, 0.45, 0.55], [0.5, 0.42, 0.58], [0.05, -0.55, 0.5]];
export function drawGooCloud(ctx, r, fill) {
  drawBlobs(ctx, GOO_DROPS.map(([dx, dy, k]) => [dx * r, dy * r, k * r, k * r]), fill, 3);
}

// How big a comic word is `age` seconds after it appeared: it pops in, grows
// past its size, settles and then wobbles a little.
export function comicScale(age) {
  if (age < 0.12) return 0.3 + (age / 0.12);
  if (age < 0.24) return 1.3 - ((age - 0.12) / 0.12) * 0.3;
  return 1 + Math.sin((age - 0.24) * 9) * 0.03;
}

// The look of each comic word: a yellow-orange explosion for "STRIKE!", a
// light blue goo cloud for "SPLAT!".
export const COMIC_STYLE = {
  strike: {
    fill: '#ffffff', shadow: '#d61f4a', size: 20,
    back(ctx) { drawComicStar(ctx, 40, 12, '#ffe14d'); drawComicStar(ctx, 27, 12, '#ff7a1f'); },
  },
  splat: {
    fill: '#ffffff', shadow: '#2a7fc0', size: 18,
    back(ctx) { drawGooCloud(ctx, 20, '#8fdcff'); },
  },
  // Weapon words (ZR-118), each with its own colours.
  pow: {
    fill: '#ffffff', shadow: '#b4135b', size: 21,
    back(ctx) { drawComicStar(ctx, 36, 11, '#ffe14d'); drawComicStar(ctx, 24, 11, '#ff4d8d'); },
  },
  bam: {
    fill: '#ffffff', shadow: '#0b3d91', size: 21,
    back(ctx) { drawComicStar(ctx, 36, 10, '#8fe8ff'); drawComicStar(ctx, 24, 10, '#2f80ff'); },
  },
  boom: {
    fill: '#ffffff', shadow: '#b3261e', size: 21,
    back(ctx) { drawComicStar(ctx, 40, 13, '#ffb020'); drawComicStar(ctx, 27, 13, '#ff4a1c'); },
  },
  kapow: {
    fill: '#ffffff', shadow: '#5b1a9e', size: 19,
    back(ctx) { drawComicStar(ctx, 42, 12, '#ffe14d'); drawComicStar(ctx, 28, 12, '#a855f7'); },
  },
  slash: {
    fill: '#ffffff', shadow: '#1d4ed8', size: 20,
    back(ctx) { drawSwoosh(ctx); },
  },
  ratata: { // the minigun: a row of bullet bursts (ZR-130)
    fill: '#ffffff', shadow: '#a3470b', size: 18,
    back(ctx) { for (const x of [-36, 36, 0]) { ctx.save(); ctx.translate(x, x / 9); drawComicStar(ctx, x ? 22 : 29, 9, x ? '#ffb020' : '#ffe14d'); ctx.restore(); } },
  },
  zap: { // the laser: a lightning bolt (ZR-130)
    fill: '#ffffff', shadow: '#c0146e', size: 22,
    back(ctx) { drawBolt(ctx); },
  },
};

// The lightning bolt behind ZAP! (ZR-130): pink with a light core.
export function drawBolt(ctx) {
  ctx.lineJoin = 'round';
  for (const [k, fill] of [[1, '#ff5fa2'], [0.62, '#ffd0e6']]) {
    ctx.beginPath();
    for (const [x, y] of [[8, -42], [-34, 8], [-8, 6], [-16, 42], [34, -10], [8, -8]]) ctx.lineTo(x * k, y * k);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (k === 1) { ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); }
  }
}

// A sword swoosh behind SLASH! (ZR-118): a curved white streak with a dark
// outline and a light blue edge, and two short speed lines.
export function drawSwoosh(ctx) {
  ctx.lineCap = 'round';
  for (const [width, color] of [[24, INK], [17, '#ffffff'], [5, '#9fd8ff']]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(-52, 18); ctx.quadraticCurveTo(-4, -26, 52, -12); ctx.stroke();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-48, 34); ctx.lineTo(-28, 27); ctx.moveTo(36, 10); ctx.lineTo(56, 5); ctx.stroke();
}

export const BURST_FIT = 150; // a word up to this many letters x px fits on the burst as it is

// Comic words (ZR-117): a burst behind thick white letters with a dark
// outline and a coloured shadow, popping in, tilted, rising and fading out.
export function drawComics(ctx, s) {
  const calm = calmLevels(s); // smaller during a weapon boost (ZR-137)
  for (const c of s.comics ?? []) {
    const age = COMIC_TIME - c.t;
    const style = COMIC_STYLE[c.word];
    const size = Math.min(style.size, COMIC_WIDTH / c.text.length);
    const k = comicScale(age) * calm.word;
    ctx.save();
    ctx.globalAlpha = Math.min((c.t / COMIC_TIME) * 3, 1) * calm.wordAlpha;
    ctx.translate(c.x, c.y - age * 16);
    ctx.rotate(c.tilt);
    ctx.scale(k, k);
    ctx.save(); // a long word gets a wider burst (ZR-132)
    ctx.scale(Math.max((c.text.length * size) / BURST_FIT, 1), 1);
    style.back(ctx);
    ctx.restore();
    ctx.font = `900 ${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.fillStyle = style.shadow;
    ctx.fillText(c.text, 2, 3);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.strokeText(c.text, 0, 0);
    ctx.fillStyle = style.fill;
    ctx.fillText(c.text, 0, 0);
    ctx.restore();
  }
}

// Turns the drawing so the wall a rival is stuck to lies at +x (ZR-117).
export const SPLAT_TURN = {
  left: (ctx) => {},
  right: (ctx) => ctx.scale(-1, 1),
  top: (ctx) => ctx.rotate(-Math.PI / 2),
  bottom: (ctx) => ctx.rotate(Math.PI / 2),
};

// Goo shapes in one outlined silhouette: the dark shapes a little bigger
// behind the light ones. A shape is [x, y, rx, ry].
export function drawBlobs(ctx, shapes, fill, line) {
  for (const [color, extra] of [[INK, line], [fill, 0]]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [x, y, rx, ry] of shapes) {
      ctx.moveTo(x + rx + extra, y);
      ctx.ellipse(x, y, rx + extra, ry + extra, 0, 0, Math.PI * 2);
    }
    ctx.fill();
  }
}

// The splash on a wall at (x, 0) (ZR-117): a classic cartoon splat, a blob
// with bulging lobes of different lengths, stretched along the wall, and a
// few loose drops beyond the longest lobes. `grow` goes from 0.4 to 1 as the
// splash spreads.
export const SPLAT_LOBES = [1, 1.55, 1.1, 1.8, 1, 1.45, 1.2, 1.7, 1.05, 1.5];
export function drawSplash(ctx, x, R, grow) {
  const n = SPLAT_LOBES.length;
  const step = (Math.PI * 2) / n;
  const at = (a, rr) => [x + Math.cos(a) * rr * grow, Math.sin(a) * rr * grow * 1.35];
  ctx.fillStyle = '#bfe9ff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(...at(0, R * 0.8));
  for (let i = 0; i < n; i++) {
    const tip = at(i * step + step / 2, R * SPLAT_LOBES[i] * 1.2);
    ctx.quadraticCurveTo(...tip, ...at((i + 1) * step, R * 0.8));
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  for (const i of [1, 3, 7]) { // loose drops beyond the longest lobes
    ctx.beginPath();
    ctx.arc(...at(i * step + step / 2, R * SPLAT_LOBES[i] * 1.45), 1.8 + (i % 3) * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}
export const SPLAT_SIZE = 1.5; // a splatted rival spreads out bigger than it was

// A thin rival splatted against a wall (ZR-117): a goo splash with flying
// drops on the wall, the rival flat as a pancake (jiggling at first) with a
// limp tail and dizzy X eyes, little stars circling above it and, on a side
// wall, a drip running down. It fades out at the end.
export function drawSplat(ctx, e, time) {
  const sp = e.splat;
  const age = SPLAT_TIME - sp.t;
  const r = e.r;
  const grow = Math.min(1, 0.4 + age * 6); // the splash spreads out fast
  const wob = 1 + Math.sin(age * 32) * 0.3 * Math.max(0, 1 - age * 3);
  const face = r * 0.5; // where the wall is
  ctx.save();
  ctx.globalAlpha = Math.min((sp.t / SPLAT_TIME) * 4, 1);
  ctx.translate(e.x, e.y);
  ctx.scale(SPLAT_SIZE, SPLAT_SIZE);
  ctx.save();
  SPLAT_TURN[sp.face](ctx);
  if (sp.face === 'left' || sp.face === 'right') { // a drip running down the wall
    ctx.fillStyle = '#bfe9ff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(face - 3.5, r, 5, r * 0.6 + age * 22, 2.5); ctx.fill(); ctx.stroke();
  }
  drawSplash(ctx, face, r * 1.1, grow);
  ctx.strokeStyle = '#b9c9e6'; // the limp tail
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-r * 0.3, r * 0.9); ctx.quadraticCurveTo(-r * 1.4, r * 1.6 + Math.sin(time * 6) * 2, -r * 1.1, r * 2.6); ctx.stroke();
  ctx.fillStyle = '#c9d6ee'; // flat as a pancake
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 0, (r * 0.45) / wob, r * 1.45 * wob, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
  drawFloaterFace(ctx, 'dizzy', time, 0.55);
  for (let i = 0; i < 3; i++) { // little stars circling above it
    const a = time * 7 + i * ((Math.PI * 2) / 3);
    ctx.save();
    ctx.translate(Math.cos(a) * 11, -r * 2 + Math.sin(a) * 3.5);
    drawComicStar(ctx, 4.5, 5, '#ffe14d', 1.2);
    ctx.restore();
  }
  ctx.restore();
}

// The active shield (ZR-122): a cartoon soap bubble around the cell that
// wobbles, with a dark outline, a cyan inner ring, a big white shine and two
// little sparkles circling. In its last second it blinks.
export const SHIELD_BLINK = 1;
export function drawShield(ctx, cell, t, time) {
  if (time < SHIELD_BLINK && Math.floor(time * 10) % 2 === 1) return;
  const wob = Math.sin(t * 6) * 1.5;
  const rx = cell.r * 2 + wob;
  const ry = cell.r * 2 - wob;
  ctx.save();
  ctx.translate(cell.x, cell.y);
  ctx.fillStyle = 'rgba(126, 224, 255, 0.2)';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#7ee0ff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 0, rx - 2.5, ry - 2.5, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'; // the shine
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.72, ry * 0.72, 0, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(-rx * 0.3, -ry * 0.62, 1.8, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 2; i++) { // sparkles
    const a = t * 3 + i * Math.PI;
    ctx.save();
    ctx.translate(Math.cos(a) * rx, Math.sin(a) * ry);
    drawComicStar(ctx, 3.5, 4, '#ffffff', 1);
    ctx.restore();
  }
  ctx.restore();
}

// The double score boost running (ZR-122): a yellow comic star badge "x2"
// bobbing above the cell.
export function drawDoubleBadge(ctx, s) {
  const { cell } = s;
  ctx.save();
  ctx.translate(cell.x + 14, cell.y - cell.r - 14 + Math.sin(s.t * 5) * 2);
  ctx.rotate(-0.15);
  drawComicStar(ctx, 11, 8, '#ffe14d', 1.6);
  const word = t(s.lang, 'doubleBadge');
  ctx.font = `900 10px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeText(word, 0, 0.5);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(word, 0, 0.5);
  ctx.restore();
}

// Effects around the cell: shield bubble and laser beams.
export function drawCellEffects(ctx, s) {
  const { cell } = s;
  if (s.shieldTime > 0) drawShield(ctx, cell, s.t, s.shieldTime);
  if (s.doubleTime > 0) drawDoubleBadge(ctx, s);
  if (s.weapon?.kind === 'laser' && s.weapon.charge > 0) {
    // Charging (ZR-71): a thin beam builds up straight ahead.
    const power = 1 - s.weapon.charge / WEAPON_FX[s.weapon.id].charge;
    const tip = muzzlePoint(cell, 'weapon-laser'); // from the laser gun (ZR-72)
    const end = tip.x + power * (W - tip.x);
    // A glowing beam with a hot core builds up (ZR-78: more intense).
    for (const [width, color] of [[6 + power * 6, `rgba(255, 80, 140, ${(0.15 + power * 0.25).toFixed(3)})`],
      [1 + power * 2, `rgba(255, 80, 140, ${(0.2 + power * 0.6).toFixed(3)})`]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(end, tip.y); ctx.stroke();
    }
  } else if (s.weapon?.kind === 'laser') {
    // Ready to zap: a hot pink glow at the tip of the laser gun (ZR-78).
    const tip = muzzlePoint(cell, 'weapon-laser');
    const pulse = 0.6 + 0.4 * Math.sin(s.t * 20);
    ctx.fillStyle = `rgba(255, 80, 140, ${(0.35 * pulse).toFixed(3)})`;
    ctx.beginPath(); ctx.arc(tip.x, tip.y, 10, 0, Math.PI * 2); ctx.fill();
  }
}

// How long the muzzle flash shows after a shot (seconds).
export const MUZZLE_TIME = 0.08;

// True right after a shot of a gun, while its muzzle flash shows.
export function justFired(weapon) {
  return weapon.cooldown > WEAPON_FX[weapon.id].fireEvery - MUZZLE_TIME;
}

// A toy part (ZR-120): a rounded box in a bright colour with a dark outline.
export function toyPart(ctx, x, y, w, h, r, color, line = 1.8) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = line;
  ctx.stroke();
}

// A white shine line along the top of a toy part.
export function toyShine(ctx, x, y, w) {
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke();
}

// A comic star flash pointing right from (x, y), only right after a shot
// (ZR-120).
export function drawMuzzleFlash(ctx, weapon, x, y) {
  if (!justFired(weapon)) return;
  ctx.save();
  ctx.translate(x + 6, y);
  drawComicStar(ctx, 8, 6, '#ffe14d', 1.5);
  ctx.restore();
}

// A toy pump shotgun held in front of the cell (ZR-54, ZR-120): purple
// barrel, darker magazine tube, a yellow pump and an orange wooden stock.
export function drawShotgun(ctx, cell, weapon) {
  const x = cell.x + cell.r - 4;
  const y = cell.y + 6;
  ctx.fillStyle = '#e8892e'; // stock
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x - 10, y - 2); ctx.lineTo(x + 2, y - 3); ctx.lineTo(x + 2, y + 3); ctx.lineTo(x - 12, y + 7); ctx.closePath(); ctx.fill(); ctx.stroke();
  toyPart(ctx, x + 4, y, 18, 4, 2, '#5a3fd6'); // magazine tube
  toyPart(ctx, x, y - 5, 26, 5, 2.5, '#7b61ff'); // barrel
  toyPart(ctx, x + 9, y - 1, 10, 6, 3, '#ffd23f'); // pump
  toyShine(ctx, x + 2, y - 3.8, 20);
  const muzzle = muzzlePoint(cell, 'weapon-standard'); // where the pellets leave (ZR-72)
  drawMuzzleFlash(ctx, weapon, muzzle.x, muzzle.y);
}

// A toy pistol (ZR-57, ZR-120): orange grip, blue slide, yellow tip.
export function drawPistol(ctx, cell, weapon) {
  const x = cell.x + cell.r - 2;
  const y = cell.y + 5;
  toyPart(ctx, x, y, 5, 8, 2, '#ff8a3d'); // grip
  toyPart(ctx, x, y - 5, 15, 6, 3, '#4dabff'); // slide
  toyPart(ctx, x + 13, y - 4.5, 3.5, 5, 1.5, '#ffd23f'); // tip
  toyShine(ctx, x + 2, y - 3.6, 9);
  const muzzle = muzzlePoint(cell, 'weapon-handgun'); // where the bullets leave (ZR-72)
  drawMuzzleFlash(ctx, weapon, muzzle.x, muzzle.y);
}

// A toy minigun (ZR-57, ZR-120): a red body, three teal barrels with a
// shine that turns from barrel to barrel, and a yellow front ring.
export function drawMinigun(ctx, cell, weapon, t) {
  const x = cell.x + cell.r - 6;
  const y = cell.y + 6;
  toyPart(ctx, x - 1, y - 6, 12, 12, 3.5, '#ff4d6d'); // body
  for (let i = 0; i < 3; i++) toyPart(ctx, x + 10, y - 5.5 + i * 3.7, 17, 3.3, 1.6, '#2fd3b1', 1.2); // barrels
  toyPart(ctx, x + 25, y - 6.5, 3.5, 13, 1.7, '#ffd23f', 1.5); // front ring
  toyShine(ctx, x + 11, y - 4.6 + (Math.floor(t * 30) % 3) * 3.7, 13); // the shine turns
  const muzzle = muzzlePoint(cell, 'weapon-minigun'); // where the bullets leave (ZR-72)
  drawMuzzleFlash(ctx, weapon, muzzle.x, muzzle.y);
}

// A toy rocket launcher on the cell's shoulder (ZR-57, ZR-120): a green tube
// with a white stripe, a yellow back ring and a red rocket nose peeking out.
export function drawLauncher(ctx, cell) {
  const x = cell.x - 10;
  const y = cell.y - cell.r - 2;
  ctx.fillStyle = '#ff4d6d'; // rocket nose
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(x + 28, y - 4); ctx.quadraticCurveTo(x + 39, y - 0.5, x + 28, y + 3); ctx.closePath(); ctx.fill(); ctx.stroke();
  toyPart(ctx, x, y - 5, 30, 9, 4.5, '#3ddc84'); // tube
  toyPart(ctx, x + 12, y - 5, 4, 9, 1, '#ffffff', 1.2); // stripe
  toyPart(ctx, x - 3, y - 6.5, 4.5, 12, 2, '#ffd23f'); // back ring
  toyShine(ctx, x + 3, y - 2.8, 7);
}

// A toy ray gun (ZR-57, ZR-120): a white body, a pink grip and a pink dish
// with a pulsing glow, bigger while charging (ZR-71).
export function drawLaserGun(ctx, cell, t, charge = 0) {
  const x = cell.x + cell.r - 3;
  const y = cell.y + 5;
  toyPart(ctx, x + 2, y + 1, 5, 7, 2, '#ff7ab6'); // grip
  toyPart(ctx, x, y - 5, 16, 7, 3.5, '#f4f7ff'); // body
  toyPart(ctx, x + 5, y - 6, 2.5, 9, 1.2, '#a855f7', 1.2); // a ring around the body
  toyShine(ctx, x + 9, y - 3.4, 5);
  const glow = 0.5 + 0.5 * Math.sin(t * 12);
  ctx.fillStyle = `rgba(255, 80, 140, ${glow.toFixed(3)})`;
  ctx.beginPath(); ctx.arc(x + 20, y - 1.5, 4 + charge * 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff4d9d'; // the dish
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(x + 17, y - 1.5, 2.2, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
}

// The sword's angle: it swings up and down in front of the cell (ZR-53).
export const SWORD_SWING = 0.7; // radians up and down
export function swordAngle(t) {
  return Math.sin(t * 12) * SWORD_SWING;
}

// A toy sword held at the front of the cell (ZR-53, ZR-120): blue grip, a
// yellow pommel and crossguard and a wide, pointed light blade with a shine,
// all outlined.
export function drawSword(ctx, cell, t) {
  ctx.save();
  ctx.translate(cell.x + cell.r + 4, cell.y + 3);
  ctx.rotate(swordAngle(t));
  toyPart(ctx, -9, -2.5, 9, 5, 2, '#4dabff'); // grip
  ctx.fillStyle = '#ffd23f'; // pommel
  ctx.beginPath(); ctx.arc(-10.5, 0, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e8f4ff'; // blade
  ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(3, -4); ctx.lineTo(40, -4); ctx.lineTo(48, 0); ctx.lineTo(40, 4); ctx.lineTo(3, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  toyShine(ctx, 6, -1.5, 32);
  toyPart(ctx, -1, -8, 4, 16, 2, '#ffd23f'); // crossguard
  ctx.restore();
}

// The small weapon the cell holds while a weapon runs (ZR-53, ZR-54, ZR-57).
export const HELD_WEAPONS = {
  'weapon-sword': (ctx, s) => drawSword(ctx, s.cell, s.t),
  'weapon-handgun': (ctx, s) => drawPistol(ctx, s.cell, s.weapon),
  'weapon-standard': (ctx, s) => drawShotgun(ctx, s.cell, s.weapon),
  'weapon-minigun': (ctx, s) => drawMinigun(ctx, s.cell, s.weapon, s.t),
  'weapon-missile': (ctx, s) => drawLauncher(ctx, s.cell),
  'weapon-laser': (ctx, s) => drawLaserGun(ctx, s.cell, s.t, s.weapon.charge),
};

// The weapon the cell holds, drawn in front of it.
export function drawHeldWeapon(ctx, s) {
  if (s.weapon) HELD_WEAPONS[s.weapon.id](ctx, s);
}

// What is running, with seconds left, under the hearts.
export function effectLabels(s) {
  const labels = [];
  const label = (key, time) => t(s.lang, 'effect', { name: t(s.lang, key), n: Math.ceil(time) });
  if (s.weapon) labels.push(label(s.weapon.id, s.weapon.time));
  if (s.shieldTime > 0) labels.push(label('boost-shield', s.shieldTime));
  if (s.doubleTime > 0) labels.push(label('boost-double-short', s.doubleTime));
  return labels;
}

export function drawEffectLabels(ctx, s) {
  const labels = effectLabels(s);
  labels.forEach((label, i) => textAt(ctx, label, 14, 56 + i * 18, 13, '#ffe066', 'bold', 'left'));
  if (s.weapon?.kind === 'missile') drawRocketIcons(ctx, s.weapon.rockets, 56 + labels.length * 18 - 6);
}

// The rockets left (ZR-77): small white rockets with a red tip in a row.
export function drawRocketIcons(ctx, rockets, y) {
  for (let i = 0; i < rockets; i++) {
    const x = 16 + i * 16;
    ctx.fillStyle = '#e8eef9';
    ctx.fillRect(x, y - 2, 9, 4);
    ctx.fillStyle = '#ff5a5a';
    ctx.beginPath(); ctx.moveTo(x + 9, y - 2); ctx.lineTo(x + 13, y); ctx.lineTo(x + 9, y + 2); ctx.closePath(); ctx.fill();
  }
}

// The cell blinks while it is invulnerable after a hit.
export function cellVisible(invulnerable) {
  return invulnerable <= 0 || Math.floor(invulnerable * 10) % 2 === 0;
}

export function cellTilt(state, vy) {
  return state === 'start' ? 0 : Math.max(-0.5, Math.min(vy / 700, 0.9));
}

// The trail of the three dearest skins (ZR-144): sparks of the skin that
// stay behind in the water and fade, fainter during a weapon boost.
export const TRAIL_SPARKS = 9;
export function drawTrail(ctx, s, colors) {
  const { cell } = s;
  ctx.save();
  for (let i = 0; i < TRAIL_SPARKS; i++) {
    const age = (s.t * 0.9 + i / TRAIL_SPARKS) % 1;
    ctx.globalAlpha = (1 - age) * (1 - 0.5 * s.calm);
    const x = cell.x - cell.r - 6 - age * 64;
    const y = cell.y + Math.sin(i * 2.4 + s.t * 2) * (4 + age * 8) - cell.vy * age * 0.12;
    drawStar(ctx, x, y, 2 + (1 - age) * 3.5, colors[i % colors.length], 4);
  }
  ctx.restore();
}

// The player cell in cartoon style (ZR-120): an outlined tail and head in the
// skin's colours, a shine on the head, a big eye with a white highlight and
// a little blush.
export function drawCell(ctx, s) {
  const { cell } = s;
  const skin = equippedSkin(s);
  if (skin.trail) drawTrail(ctx, s, skin.trail);
  ctx.save();
  ctx.translate(cell.x, cell.y);
  ctx.rotate(cellTilt(s.state, cell.vy));
  const tail = [];
  for (let i = 1; i <= 14; i++) tail.push([-cell.r - i * 3.2, Math.sin(cell.phase - i * 0.6) * (i * 0.55)]);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [color, extra] of [[INK, 2.5], [skin.tail, 0]]) { // the tail, outlined
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.5 + extra;
    ctx.beginPath();
    ctx.moveTo(-cell.r + 2, 0);
    for (const [x, y] of tail) ctx.lineTo(x, y);
    ctx.stroke();
  }
  ctx.fillStyle = skin.head; // head
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, cell.r * 1.15, cell.r * 0.85, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'; // shine
  ctx.beginPath(); ctx.ellipse(-cell.r * 0.35, -cell.r * 0.45, cell.r * 0.32, cell.r * 0.14, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255, 120, 160, 0.35)'; // blush
  ctx.beginPath(); ctx.ellipse(cell.r * 0.2, cell.r * 0.42, 3, 1.8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; // eye
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(cell.r * 0.45, -cell.r * 0.18, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(cell.r * 0.45 + 1.2, -cell.r * 0.18, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(cell.r * 0.45 + 1.9, -cell.r * 0.18 - 0.9, 0.9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function textAt(ctx, str, x, y, size, color = '#f4f7ff', weight = 'bold', align = 'center') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.lineJoin = 'round'; // no spikes on sharp letters
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(11, 29, 58, 0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function text(ctx, str, y, size, color = '#f4f7ff', weight = 'bold') {
  textAt(ctx, str, W / 2, y, size, color, weight);
}

// A rounded button with a centred label.
export function drawButton(ctx, r, label, fill = '#ffcc4d', color = '#0b1d3a', size = 16) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, 10);
  ctx.fill();
  // Plain label without outline, so dark text on a light button stays crisp.
  // A label wider than the button is made smaller (long names, ZR-70).
  ctx.font = `bold ${fitTo(ctx, label, size, r.w - 16)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + size * 0.35);
}

// The largest bold font size, at most `size`, at which `str` fits in `room`
// pixels (never below 9). Leaves that font set on the context.
export function fitTo(ctx, str, size, room) {
  ctx.font = `bold ${size}px ${FONT}`;
  const width = ctx.measureText(str)?.width ?? 0;
  if (width <= room) return size;
  const smaller = Math.max(Math.floor((size * room) / width), 9);
  ctx.font = `bold ${smaller}px ${FONT}`;
  return smaller;
}

// The store: balance, four tabs, one row per item, a toast and a back button.
export function drawStore(ctx, s) {
  ctx.fillStyle = 'rgba(11, 29, 58, 0.6)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, t(s.lang, 'store'), 50, 30, '#ffcc4d');
  // A message briefly takes the place of the balance, away from the rows.
  if (s.store.messageTime > 0) {
    drawButton(ctx, { x: 20, y: 61, w: W - 40, h: 28 }, t(s.lang, s.store.message), '#f4f7ff', '#0b1d3a', 14);
  } else {
    text(ctx, t(s.lang, 'credits', { n: formatNumber(s.lang, s.credits) }), 80, 16, '#ffcc4d', 'normal');
  }
  for (const { category, rect } of storeTabs()) {
    const active = category === s.store.tab;
    drawButton(ctx, rect, t(s.lang, TAB_KEYS[category]), active ? '#ffcc4d' : 'rgba(255,255,255,0.14)', active ? '#0b1d3a' : '#f4f7ff', 14);
  }
  if (s.store.tab === 'team') {
    drawTeam(ctx, s);
    return;
  }
  for (const { item, row, button } of storeRows(s.store.tab)) {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.roundRect(row.x, row.y, row.w, row.h, 8); ctx.fill();
    let nameX = row.x + 14;
    if (item.head) {
      ctx.fillStyle = item.head;
      ctx.strokeStyle = item.tail;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(row.x + 22, row.y + row.h / 2, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      nameX = row.x + 42;
      // The skins with a trail show it (ZR-144).
      item.trail?.forEach((color, i) => drawStar(ctx, row.x + 9 + i * 5, row.y + row.h - 7 - i * 13, 4, color, 4));
    }
    textAt(ctx, t(s.lang, item.id), nameX, row.y + row.h / 2 + 5, 15, '#f4f7ff', 'bold', 'left');
    if (isEquipped(s, item.id)) {
      drawButton(ctx, button, t(s.lang, 'active'), '#7ee0a8', '#0b1d3a', 13);
    } else if (s.owned.includes(item.id)) {
      drawButton(ctx, button, t(s.lang, 'choose'), 'rgba(255,255,255,0.22)', '#f4f7ff', 14);
    } else {
      const affordable = s.credits >= item.price;
      drawButton(ctx, button, formatNumber(s.lang, item.price), affordable ? '#ffcc4d' : 'rgba(255,204,77,0.35)', '#0b1d3a', 14);
    }
  }
  drawButton(ctx, STORE_BACK_BUTTON, t(s.lang, 'back'));
}

// The team tab (ZR-139): the role of the buddies and how boxes work.
export function drawTeam(ctx, s) {
  for (const { role, row, button } of roleRows()) {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.roundRect(row.x, row.y, row.w, row.h, 8); ctx.fill();
    textAt(ctx, t(s.lang, `role-${role.id}`), row.x + 14, row.y + 26, 16, '#f4f7ff', 'bold', 'left');
    textList(s.lang, `roleInfo-${role.id}`).forEach((line, i) => {
      textAt(ctx, line, row.x + 14, row.y + 49 + i * 15, 12, '#b9c7e6', 'normal', 'left');
    });
    if (s.role === role.id) drawButton(ctx, button, t(s.lang, 'active'), '#7ee0a8', '#0b1d3a', 13);
    else if (roleUnlocked(s, role)) drawButton(ctx, button, t(s.lang, 'choose'), 'rgba(255,255,255,0.22)', '#f4f7ff', 14);
    else drawButton(ctx, button, t(s.lang, 'roleRuns', { n: role.runs }), 'rgba(255,204,77,0.35)', '#0b1d3a', 13);
  }
  text(ctx, t(s.lang, 'boxHelpTitle'), BOX_HELP_Y, 17, '#ffcc4d');
  textList(s.lang, 'boxHelp').forEach((line, i) => text(ctx, line, BOX_HELP_Y + 24 + i * 19, 12, '#f4f7ff', 'normal'));
  drawButton(ctx, STORE_BACK_BUTTON, t(s.lang, 'back'));
}

// The guardian's shield sign above the front buddy, faint until ready (ZR-139).
export function drawGuard(ctx, s) {
  if (s.role !== 'guardian' || !s.buddies.length || s.state !== 'play') return;
  const { x, y } = s.buddies[0];
  ctx.save();
  ctx.globalAlpha = guardReady(s) ? 1 : 0.3;
  ctx.fillStyle = '#7ee0a8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 24); ctx.lineTo(x + 6, y - 24); ctx.lineTo(x + 6, y - 17); ctx.lineTo(x, y - 11); ctx.lineTo(x - 6, y - 17);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

// A gear icon: a ring with eight teeth.
// The settings icon (ZR-87): a solid gear with 8 square teeth and a round
// hole, instead of loose strokes that looked like a stretched sun.
export const GEAR_TEETH = 8;
export function gearPoints(cx, cy, outer = 13, inner = 9.5) {
  const points = [];
  const step = (Math.PI * 2) / GEAR_TEETH;
  for (let i = 0; i < GEAR_TEETH; i++) {
    const a = i * step - Math.PI / 2;
    // base of the tooth, top of the tooth (slightly narrower), base again
    for (const [da, r] of [[-0.42, inner], [-0.26, outer], [0.26, outer], [0.42, inner]]) {
      points.push({ x: cx + Math.cos(a + da * step) * r, y: cy + Math.sin(a + da * step) * r });
    }
  }
  return points;
}

export function drawGear(ctx, r) {
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 10); ctx.fill();
  ctx.fillStyle = '#f4f7ff';
  ctx.beginPath();
  gearPoints(cx, cy).forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.arc(cx, cy, 4.5, 0, Math.PI * 2, true); // the hole
  ctx.fill('evenodd');
}

// Settings: change language or username, or go back.
export function drawSettings(ctx, s) {
  text(ctx, t(s.lang, 'settings'), 120, 30, '#ffcc4d');
  const languageName = LANGUAGES.find((l) => l.code === s.lang).name;
  const labels = {
    lang: `${t(s.lang, 'language')}: ${languageName}`,
    display: t(s.lang, 'display'), // ZR-148
    recovery: t(s.lang, 'recoveryShow'),
    restore: t(s.lang, 'recoveryEnter'),
    privacy: t(s.lang, 'privacy'),
    terms: t(s.lang, 'terms'), // ZR-151
    adPrivacy: t(s.lang, 'adPrivacy'),
    reportAd: t(s.lang, 'reportAd'), // ZR-152
    deleteAccount: t(s.lang, 'deleteAccount'),
  };
  drawSettingsRows(ctx, s, settingsKeys(s), labels);
}

// "Picture and sound" (ZR-148): the switches show on/off by colour and icon.
export function drawDisplay(ctx, s) {
  text(ctx, t(s.lang, 'display'), 120, fitTo(ctx, t(s.lang, 'display'), 30, W - 40), '#ffcc4d');
  drawSettingsRows(ctx, s, displayKeys(s), Object.fromEntries(displayKeys(s).map((key) => [key, t(s.lang, key)])));
}

function drawSettingsRows(ctx, s, keys, labels) {
  for (const { key, rect } of settingsButtons(keys)) {
    const danger = key === 'deleteAccount'; // in red (ZR-89)
    // A switch (ZR-102): green when on; grey and crossed out when off.
    const on = SWITCHES.includes(key) ? s[key] : undefined;
    const fill = on ? '#7ee0a8' : 'rgba(255,255,255,0.14)';
    const color = on ? '#0b1d3a' : danger ? '#ff8a8a' : '#f4f7ff';
    drawIconButton(ctx, rect, SETTINGS_ICONS[key], labels[key], fill, color, on === false);
  }
  drawButton(ctx, STORE_BACK_BUTTON, t(s.lang, 'back'));
}

// The icon per settings button (ZR-102) and the switches among them.
export const SETTINGS_ICONS = {
  lang: 'globe', display: 'sliders', sound: 'speaker', ambience: 'waves', vibration: 'phone', contrast: 'contrast', recovery: 'key', restore: 'restore', privacy: 'lock', terms: 'page',
  adPrivacy: 'megaphone', reportAd: 'flag', deleteAccount: 'trash',
};
const SWITCHES = ['sound', 'ambience', 'contrast', 'vibration'];

// A rounded button with an icon on the left and its label next to it (ZR-102).
export function drawIconButton(ctx, r, icon, label, fill, color, crossed = false, size = 17) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, 10);
  ctx.fill();
  drawIcon(ctx, icon, r.x + 24, r.y + r.h / 2, 22, color, crossed);
  ctx.font = `bold ${fitTo(ctx, label, size, r.w - 56)}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = color;
  ctx.fillText(label, r.x + 44, r.y + r.h / 2 + size * 0.35);
}

// A button with only an icon in the middle: the store and the leaderboard on
// the home screen (ZR-102).
export function drawIconOnly(ctx, r, icon) {
  ctx.fillStyle = '#ffcc4d';
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, 10);
  ctx.fill();
  drawIcon(ctx, icon, r.x + r.w / 2, r.y + r.h / 2, 32, '#0b1d3a');
}

// The question before a report goes to the owner (ZR-152), and afterwards
// what became of it.
export function drawReport(ctx, s) {
  const { kind, name, status } = s.report;
  const title = t(s.lang, kind === 'name' ? 'reportNameTitle' : 'reportAdTitle');
  text(ctx, title, 150, fitTo(ctx, title, 26, W - 24), '#ffcc4d');
  if (name) text(ctx, name, 196, fitTo(ctx, name, 22, W - 40));
  lines(ctx, t(s.lang, kind === 'name' ? 'reportNameText' : 'reportAdText'), 240, 15);
  if (status && status !== 'loading') {
    text(ctx, t(s.lang, status), 376, fitTo(ctx, t(s.lang, status), 17, W - 24), status === 'reportSent' ? '#7ee0a8' : '#ff8a8a');
  }
  const sent = status === 'reportSent';
  if (!sent) drawButton(ctx, REPORT_SEND, t(s.lang, status === 'loading' ? 'reportBusy' : 'reportSend'), '#ffcc4d', '#0b1d3a', 17);
  drawButton(ctx, REPORT_CANCEL, t(s.lang, sent ? 'back' : 'deleteCancel'), 'rgba(255,255,255,0.14)', '#f4f7ff', 16);
}

// The question before deleting the account (ZR-89): what goes, how many
// credits (ZR-151), that it cannot be undone, a box to tick, and confirm
// (dimmed until the box is ticked) or cancel.
export function drawDeleteAccount(ctx, s) {
  // Erased, but an earlier account is out of reach (SD-07): only that, and on.
  if (s.deletion.status === 'deleteUnreachable') {
    text(ctx, t(s.lang, 'deleteDone'), 200, fitTo(ctx, t(s.lang, 'deleteDone'), 24, W - 24), '#ffcc4d');
    lines(ctx, t(s.lang, 'deleteUnreachable'), 260, 15);
    drawButton(ctx, DELETE_CONFIRM, t(s.lang, 'deleteRestart'), '#ffcc4d', '#0b1d3a', 17);
    return;
  }
  text(ctx, t(s.lang, 'deleteTitle'), 120, fitTo(ctx, t(s.lang, 'deleteTitle'), 26, W - 24), '#ff8a8a');
  lines(ctx, t(s.lang, 'deleteText'), 180, 15);
  const loss = t(s.lang, 'deleteCredits', { n: formatNumber(s.lang, s.deletion.credits ?? s.credits) });
  text(ctx, loss, 296, fitTo(ctx, loss, 20, W - 24), '#ffcc4d');
  text(ctx, t(s.lang, 'deleteWarning'), 328, fitTo(ctx, t(s.lang, 'deleteWarning'), 16, W - 24), '#ffcc4d');
  drawDeleteCheck(ctx, s);
  const busy = s.deletion.status === 'loading';
  drawButton(ctx, DELETE_CONFIRM, t(s.lang, busy ? 'deleteBusy' : 'deleteConfirm'), s.deletion.understood ? '#ff6b6b' : 'rgba(255,107,107,0.35)', '#0b1d3a', 17);
  drawButton(ctx, DELETE_CANCEL, t(s.lang, 'deleteCancel'), 'rgba(255,255,255,0.14)', '#f4f7ff', 16);
  if (s.deletion.status === 'deleteFailed') text(ctx, t(s.lang, 'deleteFailed'), 580, fitTo(ctx, t(s.lang, 'deleteFailed'), 15, W - 24), '#ff8a8a', 'normal');
}

// The box to tick (ZR-151), with its two lines next to it.
function drawDeleteCheck(ctx, s) {
  const r = DELETE_CHECK;
  const box = { x: r.x + 4, y: r.y + r.h / 2 - 13, size: 26 };
  ctx.strokeStyle = '#f4f7ff';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(box.x, box.y, box.size, box.size, 5); ctx.stroke();
  if (s.deletion.understood) {
    ctx.strokeStyle = '#7ee0a8';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(box.x + 6, box.y + 14); ctx.lineTo(box.x + 11, box.y + 19); ctx.lineTo(box.x + 20, box.y + 7); ctx.stroke();
  }
  t(s.lang, 'deleteUnderstood').split('\n').forEach((line, i) => {
    textAt(ctx, line, r.x + 42, r.y + 28 + i * 21, fitTo(ctx, line, 15, r.w - 46), '#f4f7ff', 'normal', 'left');
  });
}

// Several centred lines of text, split on '\n'.
export function lines(ctx, str, y, size, color = '#f4f7ff') {
  str.split('\n').forEach((line, i) => text(ctx, line, y + i * (size + 8), size, color, 'normal'));
}

// The age question (ZR-25): the question, two answers and a note. No
// privacy button here since ZR-93 (it is in the settings).
const AGE_LABELS = { back: '←', ok: 'OK' };
export function drawAge(ctx, s) {
  text(ctx, GAME_NAME, 120, 30, '#ffcc4d');
  const { year, month, error } = s.birth;
  const question = t(s.lang, month ? 'birthMonth' : 'birthYear');
  text(ctx, question, 180, fitTo(ctx, question, 22, W - 30));
  ctx.fillStyle = '#f4f7ff';
  ctx.beginPath(); ctx.roundRect(AGE_FIELD.x, AGE_FIELD.y, AGE_FIELD.w, AGE_FIELD.h, 10); ctx.fill();
  ctx.font = `bold 30px ${FONT}`; // no outline: dark digits on a light field
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0b1d3a';
  ctx.fillText(year.padEnd(4, '·'), W / 2, AGE_FIELD.y + 39);
  if (error) text(ctx, t(s.lang, 'birthError'), 292, 14, '#ff8a8a', 'normal');
  const names = new Intl.DateTimeFormat(s.lang, { month: 'short' });
  AGE_KEYS.forEach((key, i) => {
    const label = month ? names.format(new Date(2026, i, 15)) : AGE_LABELS[key] ?? key;
    const ok = !month && key === 'ok';
    drawButton(ctx, ageCell(i), label, ok ? '#ffcc4d' : 'rgba(255,255,255,0.14)', ok ? '#0b1d3a' : '#f4f7ff', month ? 17 : 22);
  });
}

// The player's recovery code (ZR-25), or why it cannot be shown.
export function drawRecovery(ctx, s) {
  text(ctx, t(s.lang, 'recoveryTitle'), 120, 26, '#ffcc4d');
  if (s.recovery.status === 'ready') {
    text(ctx, s.recovery.code, 290, 30, '#ffcc4d');
    lines(ctx, t(s.lang, 'recoveryHint'), 370, 14);
  } else {
    text(ctx, t(s.lang, s.recovery.status === 'offline' ? 'offline' : 'loading'), 290, 17, '#f4f7ff', 'normal');
  }
  drawButton(ctx, STORE_BACK_BUTTON, t(s.lang, 'back'));
}

// Entering a recovery code from another device (ZR-25).
const RESTORE_COLORS = { restoreOk: '#7ee0a8', restoreInvalid: '#ff8a8a', restoreLimit: '#ff8a8a', offline: '#ff8a8a' };
export function drawRestore(ctx, s) {
  text(ctx, t(s.lang, 'restoreTitle'), 120, 26, '#ffcc4d');
  lines(ctx, t(s.lang, 'restoreHint'), 165, 15);
  ctx.fillStyle = '#f4f7ff';
  ctx.beginPath(); ctx.roundRect(CODE_FIELD.x, CODE_FIELD.y, CODE_FIELD.w, CODE_FIELD.h, 10); ctx.fill();
  const typed = s.restore.draft.length > 0;
  ctx.font = `bold 20px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = typed ? '#0b1d3a' : 'rgba(11,29,58,0.45)';
  ctx.fillText(typed ? s.restore.draft : t(s.lang, 'tapToType'), W / 2, CODE_FIELD.y + 33);
  if (s.restore.status) {
    text(ctx, t(s.lang, s.restore.status), 338, 15, RESTORE_COLORS[s.restore.status] ?? '#f4f7ff', 'normal');
  }
  drawButton(ctx, CODE_CONFIRM, t(s.lang, 'restoreButton'));
  drawButton(ctx, STORE_BACK_BUTTON, t(s.lang, 'back'));
}

// The back button on the language and name screens, only when they were
// opened from the settings.
export function drawSettingsBack(ctx, s) {
  if (s.flow === 'settings') drawButton(ctx, STORE_BACK_BUTTON, t(s.lang, 'back'));
}

// Settings: one button per language, each in its own language (three since
// ZR-115; the first start follows the phone).
export function drawLanguagePicker(ctx, s) {
  text(ctx, GAME_NAME, 110, 30, '#ffcc4d');
  text(ctx, t(s.lang, 'chooseLanguage'), 160, 18, '#f4f7ff', 'normal');
  for (const b of languageButtons()) {
    const current = b.code === s.lang;
    drawButton(ctx, b.rect, b.name, current ? '#ffcc4d' : 'rgba(255,255,255,0.14)', current ? '#0b1d3a' : '#f4f7ff', 19);
  }
}

// Username entry: a field showing what was typed (or a hint), a blinking
// cursor, the rules, an error if needed and a continue button.
// The agreement to the terms (ZR-165), shared by the name screen and the
// agreement screen: the box, the two texts to read and the line for minors.
const DIMMED = 'rgba(255,204,77,0.35)';

function drawAgreeCheck(ctx, s, r) {
  const box = { x: r.x + 6, y: r.y + r.h / 2 - 14, size: 28 };
  ctx.strokeStyle = '#f4f7ff';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(box.x, box.y, box.size, box.size, 5); ctx.stroke();
  if (s.agreeBox) {
    ctx.strokeStyle = '#7ee0a8';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(box.x + 6, box.y + 15); ctx.lineTo(box.x + 12, box.y + 21); ctx.lineTo(box.x + 22, box.y + 7); ctx.stroke();
  }
  const rows = t(s.lang, 'agreeCheck').split('\n');
  rows.forEach((line, i) => {
    const y = r.y + r.h / 2 + 6 + (i - (rows.length - 1) / 2) * 20;
    textAt(ctx, line, r.x + 44, y, fitTo(ctx, line, 16, r.w - 48), '#f4f7ff', 'normal', 'left');
  });
}

// Why the button does not work yet; brighter once it was tapped.
function drawAgreeHint(ctx, s, y) {
  const hint = t(s.lang, 'agreeFirst');
  text(ctx, hint, y, fitTo(ctx, hint, 15, W - 24), s.agreeTried ? '#ff8a8a' : '#b9d4ff', s.agreeTried ? 'bold' : 'normal');
}

function drawReadButtons(ctx, s, terms, privacy) {
  drawButton(ctx, terms, t(s.lang, 'terms'), 'rgba(255,255,255,0.14)', '#f4f7ff', 17);
  drawButton(ctx, privacy, t(s.lang, 'privacy'), 'rgba(255,255,255,0.14)', '#f4f7ff', 17);
}

function drawMinorsLine(ctx, s, y) {
  t(s.lang, 'agreeMinors').split('\n').forEach((line, i) => {
    text(ctx, line, y + i * 22, fitTo(ctx, line, 15, W - 24), '#f4f7ff', 'normal');
  });
}

// The agreement screen of a returning player.
export function drawAgreement(ctx, s) {
  const title = t(s.lang, 'agreeTitle');
  text(ctx, title, 100, fitTo(ctx, title, 28, W - 24), '#ffcc4d');
  t(s.lang, 'agreeText').split('\n').forEach((line, i) => {
    text(ctx, line, 150 + i * 24, fitTo(ctx, line, 16, W - 24), '#f4f7ff', 'normal');
  });
  drawReadButtons(ctx, s, AGREE_TERMS, AGREE_PRIVACY);
  drawMinorsLine(ctx, s, 322);
  drawAgreeCheck(ctx, s, AGREE_CHECK);
  drawButton(ctx, AGREE_CONTINUE, t(s.lang, 'agreeContinue'), s.agreeBox ? '#ffcc4d' : DIMMED, '#0b1d3a', 19);
  if (!s.agreeBox) drawAgreeHint(ctx, s, 526);
  drawButton(ctx, AGREE_DELETE, t(s.lang, 'deleteAccount'), 'rgba(255,255,255,0.08)', '#f4f7ff', 15);
}

export function drawNameEntry(ctx, s) {
  text(ctx, t(s.lang, 'yourName'), 50, 22, '#ffcc4d');
  ctx.fillStyle = '#f4f7ff';
  ctx.beginPath(); ctx.roundRect(NAME_FIELD.x, NAME_FIELD.y, NAME_FIELD.w, NAME_FIELD.h, 10); ctx.fill();
  const typed = s.nameDraft.length > 0;
  const cursor = Math.floor(s.t * 2) % 2 === 0 ? '|' : '';
  const shown = typed ? s.nameDraft + cursor : t(s.lang, 'tapToType');
  fitTo(ctx, `${s.nameDraft}|`, 20, NAME_FIELD.w - 20); // a long name gets smaller (ZR-70)
  ctx.textAlign = 'center';
  ctx.fillStyle = typed ? '#0b1d3a' : 'rgba(11,29,58,0.45)';
  ctx.fillText(shown, W / 2, NAME_FIELD.y + 33);
  // nameError is a message key: what to fix (ZR-74) or the server's answer;
  // `true` (older state) means a generic invalid name.
  const error = s.nameError === true ? 'nameInvalid' : s.nameError;
  const message = error ? t(s.lang, error, { char: `“${badNameChar(s.nameDraft) ?? ''}”` }) : t(s.lang, 'nameHint');
  if (error) { // a red border around the field
    ctx.strokeStyle = '#ff8a8a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(NAME_FIELD.x, NAME_FIELD.y, NAME_FIELD.w, NAME_FIELD.h, 10); ctx.stroke();
  }
  text(ctx, message, 148, fitTo(ctx, message, 15, W - 24), error ? '#ff8a8a' : '#f4f7ff', 'normal');
  const locked = showsTerms(s) && !s.agreeBox; // ZR-165
  drawButton(ctx, NAME_CONTINUE, t(s.lang, s.nameCheck ? 'nameChecking' : 'continue'), locked ? DIMMED : '#ffcc4d'); // ZR-83
  if (!showsTerms(s)) return;
  drawAgreeCheck(ctx, s, NAME_CHECK);
  if (locked) drawAgreeHint(ctx, s, 304);
  drawReadButtons(ctx, s, NAME_TERMS, NAME_PRIVACY);
  drawMinorsLine(ctx, s, 410);
}

// The first run of a new player (ZR-112): a blinking hand under the cell
// with "Tap to swim" until a few taps, and a tip at the top when something
// appears for the first time.
export function drawHand(ctx, x, y, t) {
  const press = Math.abs(Math.sin(t * 4));
  ctx.save();
  ctx.translate(x, y + press * 6);
  ctx.scale(1.5, 1.5);
  ctx.globalAlpha = 0.55 + press * 0.45;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0b1d3a';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(-4, -18, 8, 20, 4); ctx.fill(); ctx.stroke(); // finger
  ctx.beginPath(); ctx.roundRect(-11, -2, 22, 20, 7); ctx.fill(); ctx.stroke(); // palm
  ctx.beginPath(); ctx.roundRect(-16, 2, 8, 12, 4); ctx.fill(); ctx.stroke(); // thumb
  ctx.restore();
  ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - press).toFixed(3)})`;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y - 30, 6 + press * 14, 0, Math.PI * 2); ctx.stroke(); // the tap ripple
}

export function drawTutorial(ctx, s) {
  const tut = s.tutorial;
  if (showsHand(s)) {
    drawHand(ctx, s.cell.x + 4, s.cell.y + 62, s.t);
    const label = t(s.lang, 'tipTap');
    text(ctx, label, s.cell.y + 118, fitSize(ctx, label, 20), '#ffcc4d');
  }
  if (!tut.tip) return;
  const label = t(s.lang, tut.tip.key);
  ctx.save();
  ctx.globalAlpha = Math.min(1, tut.tip.t / (TIP_TIME * 0.2));
  ctx.fillStyle = 'rgba(11, 29, 58, 0.75)';
  ctx.beginPath(); ctx.roundRect(12, 118, W - 24, 40, 12); ctx.fill();
  text(ctx, label, 145, fitTo(ctx, label, 19, W - 44), '#ffcc4d'); // always inside the box
  ctx.restore();
}

// One leaderboard row: rank, username and best score; the player's own row
// is highlighted. Other players have a flag to report the name; a reported
// name is hidden for this player (ZR-152). The scores stand left of the flags.
const SCORE_X = W - 46;
export function drawLeaderboardRow(ctx, s, row, y) {
  ctx.fillStyle = row.me ? 'rgba(255,204,77,0.28)' : 'rgba(255,255,255,0.08)';
  ctx.beginPath(); ctx.roundRect(12, y, W - 24, LEADERBOARD_ROW_H - 4, 8); ctx.fill();
  const base = y + LEADERBOARD_ROW_H / 2 + 3;
  textAt(ctx, `${row.rank}.`, 46, base, 15, '#ffcc4d', 'bold', 'right');
  const best = formatNumber(s.lang, row.best);
  const bestWidth = ctx.measureText(best)?.width ?? 0;
  // A long name gets smaller so it never runs into the score (ZR-70).
  const name = isHidden(s, row) ? t(s.lang, 'nameHidden') : row.username;
  textAt(ctx, name, 58, base, fitTo(ctx, name, 15, SCORE_X - bestWidth - 12 - 58), '#f4f7ff', 'bold', 'left');
  textAt(ctx, best, SCORE_X, base, 15, '#f4f7ff', 'bold', 'right');
  if (hasFlag(s, row)) drawIcon(ctx, 'flag', W - 27, y + LEADERBOARD_ROW_H / 2 - 2, 16, 'rgba(244,247,255,0.55)');
}

// A milestone (ZR-145): a medal instead of a rank and no box, so it does not
// look like a player. A check mark once the player's record reaches it. With
// players who earned it: their number and an arrow to open them (ZR-167).
export function drawMilestone(ctx, s, { key, best, color, count, open }, y) {
  const base = y + LEADERBOARD_ROW_H / 2 + 3;
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(29, y + 3); ctx.lineTo(45, y + 3); ctx.lineTo(39, y + 14); ctx.lineTo(35, y + 14); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(37, y + 21, 9, 0, Math.PI * 2); ctx.fill();
  drawStar(ctx, 37, y + 21, 5, INK, 5);
  if (count) { // pointing right when closed, down when open
    ctx.fillStyle = color;
    ctx.translate(17, y + 20);
    ctx.rotate(open ? Math.PI / 2 : 0);
    ctx.beginPath(); ctx.moveTo(-3, -6); ctx.lineTo(5, 0); ctx.lineTo(-3, 6); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  const label = `${t(s.lang, key)}${s.best >= best ? ' ✓' : ''}${count ? ` (${count})` : ''}`;
  textAt(ctx, label, 58, base, fitTo(ctx, label, 15, SCORE_X - 40 - 58), color, 'bold', 'left');
  textAt(ctx, formatNumber(s.lang, best), SCORE_X, base, 15, color, 'bold', 'right');
}

// What each line of the list draws (leaderboardLines).
const LEADERBOARD_LINES = {
  player: drawLeaderboardRow,
  milestone: drawMilestone,
  gap: (ctx, s, value, y) => text(ctx, '…', y + 16, 16, 'rgba(244,247,255,0.6)', 'normal'),
  noMedal: (ctx, s, value, y) => textAt(ctx, t(s.lang, 'noMedal'), 58, y + 24, 15, 'rgba(244,247,255,0.7)', 'bold', 'left'),
};

// The rows of the board, scrolled and cut off at the edges of the list
// area, with a thin scroll bar when the list is longer than the screen
// (ZR-60).
export function drawLeaderboardList(ctx, s, board) {
  const scroll = board.scroll ?? 0;
  const top = listTop(board.tab); // lower on the friends tab (ZR-82)
  const view = leaderboardViewHeight(board);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, top - 2, W, view + 2); ctx.clip();
  ctx.translate(0, -scroll);
  let y = top;
  for (const { kind, value, h } of leaderboardLines(board)) {
    LEADERBOARD_LINES[kind](ctx, s, value, y);
    y += h;
  }
  ctx.restore();
  const max = maxLeaderboardScroll(board);
  if (max > 0) {
    const thumb = Math.max((view * view) / leaderboardContentHeight(board), 30);
    const thumbY = top + (scroll / max) * (view - thumb);
    ctx.fillStyle = 'rgba(244,247,255,0.45)';
    ctx.beginPath(); ctx.roundRect(W - 9, thumbY, 4, thumb, 2); ctx.fill();
  }
}

const LEADERBOARD_MESSAGES = { loading: 'loading', offline: 'offline', young: 'leaderboardAge' };
const SCOPE_KEYS = { global: 'tabGlobal', friends: 'tabFriends' };

// The leaderboard (ZR-20): two tabs (all time, friends; ZR-108), the top rows and, when the player is
// not in the top, their own row below a gap.
export function drawLeaderboard(ctx, s) {
  ctx.fillStyle = 'rgba(11, 29, 58, 0.6)';
  ctx.fillRect(0, 0, W, H);
  const board = s.leaderboard;
  text(ctx, t(s.lang, leaderboardTitle(board)), 50, 30, '#ffcc4d');
  for (const { scope, rect } of leaderboardTabs()) {
    const active = scope === board.tab;
    drawButton(ctx, rect, t(s.lang, SCOPE_KEYS[scope]),
      active ? '#ffcc4d' : 'rgba(255,255,255,0.14)', active ? '#0b1d3a' : '#f4f7ff', 14);
  }
  const messageY = board.tab === 'friends' ? 340 : 300;
  if (board.status !== 'ready') {
    text(ctx, t(s.lang, LEADERBOARD_MESSAGES[board.status]), messageY, 17, '#f4f7ff', 'normal');
  } else if (leaderboardLines(board).length === 0) {
    text(ctx, t(s.lang, 'noFriends'), messageY, 17, '#f4f7ff', 'normal');
  } else {
    drawLeaderboardList(ctx, s, board);
  }
  if (board.tab === 'friends') drawFriendsPanel(ctx, s);
  drawButton(ctx, STORE_BACK_BUTTON, t(s.lang, 'back'));
}

// Messages of the friends panel and their colours (ZR-21).
const FRIEND_COLORS = {
  friendAdded: '#7ee0a8', friendAlready: '#7ee0a8', linkCopied: '#7ee0a8', shareManual: '#ffcc4d',
  friendUnknown: '#ff8a8a', friendSelf: '#ff8a8a', friendLimit: '#ff8a8a', shareFailed: '#ff8a8a', offline: '#ff8a8a',
};

// The friends panel on the friends tab (ZR-82): the player's code with
// "Delen", a field for a friend's code with "Toevoegen", and one message.
export function drawFriendsPanel(ctx, s) {
  const code = t(s.lang, 'yourCodeLine', { code: s.friendCode ?? '—' });
  textAt(ctx, code, 14, FRIEND_SHARE.y + 27, fitTo(ctx, code, 17, FRIEND_SHARE.x - 24), '#ffcc4d', 'bold', 'left');
  drawButton(ctx, FRIEND_SHARE, t(s.lang, 'shareButton'), '#7ee0a8', '#0b1d3a', 16);
  ctx.fillStyle = '#f4f7ff';
  ctx.beginPath(); ctx.roundRect(FRIEND_FIELD.x, FRIEND_FIELD.y, FRIEND_FIELD.w, FRIEND_FIELD.h, 10); ctx.fill();
  const typed = s.friends.draft.length > 0;
  const shown = typed ? s.friends.draft : t(s.lang, 'friendCodeHint');
  ctx.font = `bold ${fitTo(ctx, shown, typed ? 20 : 15, FRIEND_FIELD.w - 16)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = typed ? '#0b1d3a' : 'rgba(11,29,58,0.45)';
  ctx.fillText(shown, FRIEND_FIELD.x + FRIEND_FIELD.w / 2, FRIEND_FIELD.y + 27);
  drawButton(ctx, FRIEND_ADD, t(s.lang, 'addButton'), '#ffcc4d', '#0b1d3a', fitSize(ctx, t(s.lang, 'addButton'), 16));
  if (s.friends.status) {
    const message = t(s.lang, s.friends.status, { name: s.friends.name, code: s.friendCode ?? '' });
    text(ctx, message, FRIEND_MESSAGE_Y, fitTo(ctx, message, 15, W - 24), FRIEND_COLORS[s.friends.status] ?? '#f4f7ff', 'normal');
  }
}

// A short message on the home screen (ZR-21), fading out at the end.
export function drawToast(ctx, s) {
  if (!s.toast || s.toast.time <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(s.toast.time, 1);
  drawButton(ctx, { x: 20, y: 64, w: W - 40, h: 34 }, t(s.lang, s.toast.key, s.toast.vars), '#7ee0a8', '#0b1d3a', 15);
  // A completed mission or task sparkles (ZR-113, ZR-146).
  if (['missionPaid', 'taskPaid'].includes(s.toast.key)) {
    const twinkle = 7 + Math.abs(Math.sin(s.t * 6)) * 5;
    drawStar(ctx, 24, 66, twinkle, '#ffcc4d', 5);
    drawStar(ctx, W - 24, 66, twinkle, '#ffcc4d', 5);
  }
  ctx.restore();
}

// A window of Google is loading and taps wait (SD-06): says so, on any screen.
export function drawWait(ctx, s) {
  drawButton(ctx, { x: 60, y: 64, w: W - 120, h: 34 }, t(s.lang, 'oneMoment'), '#f4f7ff', '#0b1d3a', 15);
}

// The title font (ZR-35): Luckiest Guy, stored in fonts/ and loaded by
// main.js; until it is loaded the system font is used.
export const TITLE_FONT = '"Lucky", "Trebuchet MS", system-ui, sans-serif';

// One title line: tilted, with a vertical gradient, a thick outline and a
// hard drop shadow.
export function drawTitleLine(ctx, str, y, size, top, bottom) {
  ctx.save();
  ctx.translate(W / 2, y);
  ctx.rotate(-0.06);
  ctx.font = `${size}px ${TITLE_FONT}`;
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowOffsetY = 5;
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#0b1d3a';
  ctx.strokeText(str, 0, 0);
  ctx.shadowColor = 'transparent';
  const fill = ctx.createLinearGradient(0, -size * 0.85, 0, 0);
  fill.addColorStop(0, top);
  fill.addColorStop(1, bottom);
  ctx.fillStyle = fill;
  ctx.fillText(str, 0, 0);
  ctx.restore();
}

// The home screen title (ZR-35): "SEED &" in gold over "DESTROY" in pink.
// The brand name is the same in every language.
export function drawTitle(ctx) {
  const [first, second] = GAME_NAME.toUpperCase().split(' & ');
  drawTitleLine(ctx, `${first} &`, 150, 52, '#fff38a', '#ffb02e');
  drawTitleLine(ctx, second, 205, 60, '#ff9ebd', '#ff4f8b');
}

// Colourful soft glows behind the home screen (ZR-34).
export const GLOWS = [
  [40, 120, 140, 'rgba(255, 79, 139, 0.22)'],
  [330, 300, 150, 'rgba(0, 229, 255, 0.16)'],
  [80, 470, 130, 'rgba(176, 124, 255, 0.2)'],
  [300, 80, 90, 'rgba(255, 224, 102, 0.14)'],
];

export function drawGlows(ctx, t) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  GLOWS.forEach(([x, y, r, color], i) => {
    const rr = r * (1 + 0.06 * Math.sin(t * 0.8 + i * 1.7));
    const glow = ctx.createRadialGradient(x, y, 0, x, y, rr);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();
}

// A cartoon sperm cell with a face and a weapon (ZR-34), in the look of the
// player cell (ZR-123): an outlined tail and head, a shine, two googly eyes,
// brows and a mouth by mood (happy, laugh, serious, angry) and a toy weapon:
// a blue pistol with a comic star flash, or a small sword.
export function drawFighter(ctx, f, t) {
  const size = f.size;
  ctx.save();
  ctx.translate(f.x, f.y);
  if (f.flip) ctx.scale(-1, 1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [color, extra] of [[INK, 2.5], [f.tail, 0]]) { // the tail
    ctx.strokeStyle = color;
    ctx.lineWidth = 3 + extra;
    ctx.beginPath();
    ctx.moveTo(-size, 0);
    for (let i = 1; i <= 12; i++) ctx.lineTo(-size - i * 3, Math.sin(i * 0.7 + t * 14) * i * 0.45);
    ctx.stroke();
  }
  ctx.fillStyle = f.head; // the head
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(0, 0, size * 1.25, size, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath(); ctx.ellipse(-size * 0.45, -size * 0.5, size * 0.35, size * 0.15, -0.3, 0, Math.PI * 2); ctx.fill();
  for (const x of [0.3, 0.85]) { // googly eyes
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(size * x, -size * 0.25, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(size * x + 0.8, -size * 0.22, 1.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  if (f.mood === 'laugh') {
    ctx.fillStyle = INK;
    ctx.arc(size * 0.6, size * 0.25, size * 0.36, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
  } else if (f.mood === 'serious' || f.mood === 'angry') {
    const brow = f.mood === 'angry' ? 0.75 : 0.65;
    ctx.moveTo(size * 0.05, -size * brow); ctx.lineTo(size * 0.5, -size * 0.52);
    ctx.moveTo(size * 1.1, -size * brow); ctx.lineTo(size * 0.65, -size * 0.52);
    ctx.moveTo(size * 0.35, size * 0.42);
    if (f.mood === 'angry') ctx.quadraticCurveTo(size * 0.6, size * 0.22, size * 0.9, size * 0.47);
    else ctx.lineTo(size * 0.85, size * 0.42);
    ctx.stroke();
  } else {
    ctx.arc(size * 0.6, size * 0.15, size * 0.35, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  if (f.weapon === 'gun') {
    toyPart(ctx, size * 0.9, size * 0.45, 4, 6, 1.5, '#ff8a3d', 1.4); // grip
    toyPart(ctx, size * 0.9, size * 0.2, size * 1.2, 5, 2.5, '#4dabff', 1.4); // slide
    if (Math.sin(t * 9 + f.x) > 0.3) {
      ctx.save();
      ctx.translate(size * 2.35, size * 0.45);
      drawComicStar(ctx, 6, 6, '#ffe14d', 1.2);
      ctx.restore();
    }
  } else {
    ctx.save();
    ctx.translate(size * 0.9, size * 0.5);
    ctx.rotate(Math.sin(t * 7 + f.y) * 0.5 - Math.PI / 4);
    ctx.fillStyle = '#e8f4ff'; // blade
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(2, -2.2); ctx.lineTo(size * 1.6, -2.2); ctx.lineTo(size * 1.9, 0); ctx.lineTo(size * 1.6, 2.2); ctx.lineTo(2, 2.2); ctx.closePath(); ctx.fill(); ctx.stroke();
    toyPart(ctx, 0, -5, 3, 10, 1.5, '#ffd23f', 1.2); // crossguard
    ctx.restore();
  }
  ctx.restore();
}

// A spiky star burst, used for flashes, sparks and comic bursts.
export function drawStar(ctx, x, y, r, color, points = 8) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

// The fighters around the cloud, relative to its centre (ZR-34).
export const BRAWL_FIGHTERS = [
  { dx: -52, dy: -30, head: '#ffc2d6', tail: '#ff9ebd', mood: 'laugh', weapon: 'sword', flip: true },
  { dx: 58, dy: -25, head: '#c4f5df', tail: '#8de8c0', mood: 'angry', weapon: 'gun', flip: false },
  { dx: -55, dy: 35, head: '#fff3a8', tail: '#ffe066', mood: 'serious', weapon: 'gun', flip: true },
  { dx: 0, dy: -42, head: '#ffffff', tail: '#ffffff', mood: 'happy', weapon: 'sword', flip: false },
];
const PUFFS = [[0, 0, 38], [-30, -15, 26], [30, -20, 28], [-35, 20, 24], [38, 25, 26], [0, -30, 22], [0, 35, 22]];

// The home screen brawl (option C, chosen by the owner): a comic dust cloud
// with fighters, weapons and foes sticking out, sparks and POW / ZAP bursts.
// Everything moves with the time t.
export function drawBrawl(ctx, s, cx, cy) {
  const time = s.t;
  // The dust cloud in one outlined shape (ZR-123).
  drawBlobs(ctx, PUFFS.map(([dx, dy, r], i) => {
    const rr = r * (1 + 0.08 * Math.sin(time * 6 + i * 1.3));
    return [cx + dx + Math.sin(time * 3 + i) * 3, cy + dy, rr, rr];
  }), '#eef2fb', 3);
  drawWbc(ctx, { x: cx + 56 + Math.sin(time * 4) * 4, y: cy + 37, r: 14 }, time);
  drawPill(ctx, { x: cx + 32, y: cy - 50, r: 10, phase: time * 3 });
  for (const f of BRAWL_FIGHTERS) {
    const jiggle = Math.sin(time * 8 + f.dx) * 4;
    drawFighter(ctx, { ...f, x: cx + f.dx + jiggle, y: cy + f.dy + Math.cos(time * 7 + f.dy) * 2, size: 12 }, time);
  }
  [[-68, -45], [75, 5], [-30, 60]].forEach(([dx, dy], i) => {
    const pop = Math.max(Math.sin(time * 5 + i * 2.1), 0);
    if (pop > 0.05) {
      ctx.save();
      ctx.translate(cx + dx, cy + dy);
      drawComicStar(ctx, 7 * pop, 5, '#ffe14d', 1.2);
      ctx.restore();
    }
  });
  // POW and ZAP take turns, as comic words (ZR-123).
  const phase = (time % 2.4) / 2.4;
  const word = phase < 0.5 ? 'pow' : 'zap';
  const k = Math.sin((phase % 0.5) * 2 * Math.PI);
  if (k > 0) {
    const pow = word === 'pow';
    ctx.save();
    ctx.translate(cx + (pow ? 105 : -110), cy + (pow ? -40 : 5));
    ctx.rotate(pow ? 0.15 : -0.2);
    ctx.scale(k, k);
    drawComicStar(ctx, 28, 10, pow ? '#ff4f8b' : '#ffe14d', 2.5);
    ctx.font = `15px ${TITLE_FONT}`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.strokeText(t(s.lang, word), 0, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(t(s.lang, word), 0, 5);
    ctx.restore();
  }
}

// The greeting is split in two lines, with the name on a line of its own,
// when it does not fit on one line (long usernames, ZR-42).
export function greetingLines(template, name) {
  const at = template.indexOf('{name}');
  const before = template.slice(0, at).trim();
  const after = template.slice(at + '{name}'.length);
  if (before) return [before, name + after];
  return [name + after[0], after.slice(1).trim()];
}

export const GREETING_MAX = W - 32; // widest greeting on one line, in px

// The largest font size up to `size` at which the text fits the screen.
export function fitSize(ctx, str, size) {
  ctx.font = `bold ${size}px ${FONT}`;
  const width = ctx.measureText(str)?.width ?? 0;
  return width <= GREETING_MAX ? size : Math.max(Math.floor((size * GREETING_MAX) / width), 12);
}

// The home screen texts of this start (ZR-128): one of five sets, each a
// greeting, two lines and the tap text, chosen when the game starts.
export const START_SETS = 5;
export function startTexts(s) {
  return textList(s.lang, `start${1 + Math.floor(s.startPick * START_SETS)}`);
}

export function drawGreeting(ctx, s) {
  const template = startTexts(s)[0];
  const line = template.replace('{name}', s.name);
  if (fitSize(ctx, line, 20) === 20) {
    text(ctx, line, 250, 20);
    return;
  }
  const [first, second] = greetingLines(template, s.name);
  text(ctx, first, 240, fitSize(ctx, first, 18));
  text(ctx, second, 262, fitSize(ctx, second, 18), '#ffcc4d');
}

// Credits earned in this run, top right while playing, and below it what a
// streak pays extra per gate (ZR-23, ZR-144).
export function drawRunCredits(ctx, s) {
  textAt(ctx, t(s.lang, 'runCredits', { n: s.runCredits }), W - 14, 30, 14, '#ffcc4d', 'bold', 'right');
  const bonus = streakBonus(s.streak);
  if (bonus) textAt(ctx, t(s.lang, 'streak', { n: bonus }), W - 14, 50, 14, '#ff7ab6', 'bold', 'right');
}

// The next goal in two lines (ZR-146): on the home screen and the results
// (ZR-136). False when the server did not tell any goals.
const GOAL_LINES = { mission: 'goalMission', task: 'goalTask' };

export function drawGoal(ctx, s) {
  if (!s.goals) return false;
  const next = nextGoal(s);
  if (!next) {
    text(ctx, t(s.lang, 'goalsDone'), 422, 16, '#7ee0a8', 'normal');
    return true;
  }
  const line = t(s.lang, GOAL_LINES[next.kind], { g: goalText(s.lang, next.goal) });
  text(ctx, line, 410, fitTo(ctx, line, 16, W - 70), '#f4f7ff', 'normal');
  text(ctx, goalProgress(s, next.goal), 432, 16, '#ffcc4d', 'normal');
  return true;
}

const goalProgress = (s, g) => t(s.lang, 'goalProgress', { p: Math.min(g.progress, g.target), n: g.target, r: g.reward });

// A plate behind the goal on the home screen: a tap opens all goals.
export function drawGoalPlate(ctx, s) {
  if (!s.goals) return;
  const r = GOALS_AREA;
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 12); ctx.fill();
  textAt(ctx, '›', r.x + r.w - 14, r.y + r.h / 2 + 8, 24, '#ffcc4d');
}

// One mission or task: what it asks, a bar with the progress and the reward.
export function drawGoalRow(ctx, s, goal, y) {
  const h = GOAL_ROW_H - 6;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath(); ctx.roundRect(12, y, W - 24, h, 10); ctx.fill();
  const label = goalText(s.lang, goal);
  textAt(ctx, label, 24, y + 21, fitTo(ctx, label, 15, 226), '#f4f7ff', 'bold', 'left');
  textAt(ctx, goal.done ? '✓' : `+${goal.reward}`, W - 24, y + 21, 16, goal.done ? '#7ee0a8' : '#ffcc4d', 'bold', 'right');
  const bar = { x: 24, y: y + 31, w: W - 48 - 84, h: 10 };
  ctx.fillStyle = 'rgba(11,29,58,0.7)';
  ctx.beginPath(); ctx.roundRect(bar.x, bar.y, bar.w, bar.h, 5); ctx.fill();
  const share = goalShare(goal);
  if (share > 0) {
    ctx.fillStyle = goal.done ? '#7ee0a8' : '#ffcc4d';
    ctx.beginPath(); ctx.roundRect(bar.x, bar.y, Math.max(bar.w * share, bar.h), bar.h, 5); ctx.fill();
  }
  textAt(ctx, `${Math.min(goal.progress, goal.target)}/${goal.target}`, W - 24, y + 41, 13, '#f4f7ff', 'normal', 'right');
}

// All goals (ZR-146): the open missions, the tasks of today and the streak.
export function drawGoals(ctx, s) {
  const { missions, done, count, tasks, day, shields } = s.goals;
  ctx.fillStyle = 'rgba(11, 29, 58, 0.6)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, t(s.lang, 'goals'), 50, 30, '#ffcc4d');
  text(ctx, t(s.lang, 'missionsTitle', { n: done, c: count }), MISSIONS_Y - 12, 16);
  missions.forEach((goal, i) => drawGoalRow(ctx, s, goal, MISSIONS_Y + i * GOAL_ROW_H));
  if (!missions.length) text(ctx, t(s.lang, 'missionsDone'), MISSIONS_Y + 40, 16, '#7ee0a8', 'normal');
  text(ctx, t(s.lang, 'tasksTitle'), TASKS_Y - 12, 16);
  tasks.forEach((goal, i) => drawGoalRow(ctx, s, goal, TASKS_Y + i * GOAL_ROW_H));
  text(ctx, t(s.lang, shields === 1 ? 'streakLineOne' : 'streakLine', { day, n: shields }), 526, 16, '#ffcc4d');
  const help = t(s.lang, 'shieldHelp');
  text(ctx, help, 550, fitSize(ctx, help, 13), '#f4f7ff', 'normal');
  drawButton(ctx, STORE_BACK_BUTTON, t(s.lang, 'back'));
}

export function draw(ctx, s) {
  drawBackground(ctx, s);
  if (s.state === 'start') drawGlows(ctx, s.t);
  if (s.state === 'store') {
    drawStore(ctx, s);
    return;
  }
  if (s.state === 'goals') {
    drawGoals(ctx, s);
    return;
  }
  if (s.state === 'display') {
    drawDisplay(ctx, s);
    return;
  }
  if (s.state === 'terms') {
    drawAgreement(ctx, s); // ZR-165
    return;
  }
  if (s.state === 'settings') {
    drawSettings(ctx, s);
    return;
  }
  if (s.state === 'age') {
    drawAge(ctx, s);
    return;
  }
  if (s.state === 'delete') {
    drawDeleteAccount(ctx, s);
    return;
  }
  if (s.state === 'report') {
    drawReport(ctx, s);
    return;
  }
  if (s.state === 'leaderboard') {
    drawLeaderboard(ctx, s);
    return;
  }
  if (s.state === 'recovery') {
    drawRecovery(ctx, s);
    return;
  }
  if (s.state === 'restore') {
    drawRestore(ctx, s);
    return;
  }
  if (s.state === 'lang') {
    drawLanguagePicker(ctx, s);
    drawSettingsBack(ctx, s);
    return;
  }
  if (s.state === 'name') {
    drawNameEntry(ctx, s);
    drawSettingsBack(ctx, s);
    return;
  }
  ctx.save();
  if (s.state === 'play') {
    drawCurrent(ctx, s); // (ZR-140)
  }
  // Enemies swim behind the gate walls; pickups and the player are in front.
  const mood = floaterMood(s); // the floaters react to the player (ZR-111)
  for (const e of s.enemies) if (!e.splat) drawEnemy(ctx, e, s.t, mood);
  const view = zoneView(s); // the walls follow the zone (ZR-114)
  for (const g of s.gates) if (!g.destroyed) drawGate(ctx, s.t, g, view, g.kind === 'shadow' ? shadowAlpha(g, s.cell) : 1);
  if (s.state === 'play') drawRecordLine(ctx, s);
  for (const e of s.enemies) if (e.splat) drawSplat(ctx, e, s.t); // stuck on a wall, in front of it (ZR-117)
  for (const p of s.pickups) drawPickup(ctx, p, s);
  for (const b of s.boxes) drawBox(ctx, b, s.t);
  drawBullets(ctx, s.bullets);
  drawMissiles(ctx, s.missiles, s.t);
  drawBursts(ctx, s.bursts);
  drawWrecks(ctx, s.wrecks ?? [], s.t);
  drawSparks(ctx, s);
  drawZaps(ctx, s);
  drawComics(ctx, s); // "STRIKE!" and "SPLAT!" (ZR-117)
  if (s.contrast) for (const g of s.gates) if (!g.destroyed) drawOpening(ctx, g); // ZR-137
  drawPopups(ctx, s.popups);
  if (s.state === 'launch') drawLaunch(ctx, s);
  drawCellEffects(ctx, s);
  // On the home screen the brawl takes the place of the player cell (ZR-34).
  if (s.state !== 'start' && s.state !== 'launch') drawBuddies(ctx, s); // behind the player (ZR-128)
  if (s.state !== 'start' && cellVisible(s.invulnerable)) drawCell(ctx, s);
  if (s.state === 'play') drawHeldWeapon(ctx, s);
  if (s.state !== 'start' && s.state !== 'launch') drawBuddyTalk(ctx, s);
  ctx.restore();

  if (s.state === 'play' || s.state === 'revive' || (s.state === 'dead' && !s.ending.done)) {
    text(ctx, String(s.score), 80, 44);
    drawLives(ctx, s);
    drawRunCredits(ctx, s);
    drawEffectLabels(ctx, s);
    if (s.state === 'play') {
      drawRuleNotice(ctx, s); // (ZR-140)
    }
    const near = s.state === 'play' ? recordNear(s) : 0; // ZR-137
    if (near) text(ctx, t(s.lang, 'toRecord', { n: near }), 104, 15, '#7ee0a8');
  }
  if (s.state === 'revive') drawRevive(ctx, s);
  if (s.state === 'play' && s.tutorial) drawTutorial(ctx, s);
  if (s.state === 'start') {
    drawTitle(ctx);
    if (s.name) drawGreeting(ctx, s);
    drawBrawl(ctx, s, W / 2, 330);
    drawGoalPlate(ctx, s);
    if (!drawGoal(ctx, s)) {
      text(ctx, startTexts(s)[1], 410, 16, '#f4f7ff', 'normal');
      text(ctx, startTexts(s)[2], 432, 16, '#f4f7ff', 'normal');
    }
    text(ctx, startTexts(s)[3], 470, 20);
    if (s.best) text(ctx, t(s.lang, 'best', { n: s.best }), 504, 16, '#ffd9e4', 'normal');
    text(ctx, t(s.lang, 'credits', { n: formatNumber(s.lang, s.credits) }), 528, 16, '#ffcc4d', 'normal');
    drawIconOnly(ctx, START_STORE_BUTTON, 'cart'); // icons instead of words (ZR-102)
    drawIconOnly(ctx, LEADERBOARD_BUTTON, 'trophy');
    drawGear(ctx, GEAR_BUTTON);
    drawAdHome(ctx, s);
    drawToast(ctx, s);
    text(ctx, `v${VERSION}`, 620, 12, 'rgba(244,247,255,0.5)', 'normal');
  }
  if (s.state === 'dead') drawEnding(ctx, s);
}

// ---------- Buddies (ZR-128) ----------

// The buddies behind the player, nose in the direction they swim; a buddy in
// a loop turns once around. Lost buddies as angels.
export function drawBuddies(ctx, s) {
  const speed = s.speed || 150;
  for (let i = s.buddies.length - 1; i >= 0; i--) {
    const b = s.buddies[i];
    const tilt = Math.max(-0.6, Math.min(Math.atan2(b.vy, speed + b.vx), 0.8));
    const loop = b.loop > 0 ? (1 - b.loop / TRICK_TIME) * Math.PI * 2 : 0;
    drawMiniCell(ctx, b.skin, b.x, b.y - Math.sin(loop / 2) * 10, BUDDY_SCALE, tilt - loop, s.t * b.beat + b.wp);
  }
  drawGuard(ctx, s); // (ZR-139)
  for (const f of s.angels) drawAngel(ctx, s, f);
}

// In front of the player: the buddies' weapons and shields, what they say,
// and the big comic words.
export function drawBuddyTalk(ctx, s) {
  for (const b of s.buddies) {
    const cell = { x: b.x, y: b.y, r: 13, vy: b.vy, phase: 0 };
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(BUDDY_SCALE, BUDDY_SCALE);
    ctx.translate(-b.x, -b.y);
    if (b.weapon && s.state === 'play') HELD_WEAPONS[b.weapon.id](ctx, { ...s, cell, weapon: b.weapon });
    if (s.shieldTime > 0) drawShield(ctx, cell, s.t, s.shieldTime);
    ctx.restore();
  }
  // During a weapon boost only the newest line, or none (ZR-137).
  const talking = s.buddies.filter((b) => b.sayT > 0).sort((a, b) => b.sayT - a.sayT).slice(0, calmLevels(s).talk);
  for (const b of talking) drawSay(ctx, b.x, b.y, b.say, Math.min(b.sayT * 4, 1));
  for (const f of s.angels) if (f.age > ANGEL_TUMBLE && f.age < 1.9) drawSay(ctx, f.x, f.y, f.say, Math.min(f.t * 1.2, 1));
  for (const b of s.bams) drawBam(ctx, b);
}

// A lost buddy: it tumbles away, then floats up as an angel with wings and a halo.
export function drawAngel(ctx, s, f) {
  const alpha = Math.min(f.t * 1.2, 1);
  const angel = Math.min(Math.max((f.age - ANGEL_TUMBLE) * 3, 0), 1);
  if (angel > 0) {
    ctx.save();
    ctx.globalAlpha = alpha * angel;
    const flap = Math.sin(f.age * 14) * 0.35;
    for (const side of [-1, 1]) { // wings
      ctx.save();
      ctx.translate(f.x - 3, f.y - 4);
      ctx.rotate(side * (0.6 + flap));
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(0, side * -11, 7, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  drawMiniCell(ctx, f.skin, f.x, f.y, BUDDY_SCALE, f.spin, s.t * 20, alpha);
  if (angel > 0) {
    ctx.save();
    ctx.globalAlpha = alpha * angel;
    ctx.strokeStyle = '#ffd84a'; // halo
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(f.x + 1, f.y - 14 + Math.sin(f.age * 5) * 1.5, 8, 3, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

// A speech bubble up and to the right of a buddy, kept on screen.
export function drawSay(ctx, x, y, say, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `13px ${TITLE_FONT}`;
  const w = (ctx.measureText(say)?.width ?? 0) + 14;
  const bx = Math.min(x + 12, W - w - 4);
  const by = y - 38;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(bx, by, w, 22, 10); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx + 6, by + 21); ctx.lineTo(bx - 2, by + 30); ctx.lineTo(bx + 14, by + 21); ctx.closePath(); ctx.fill();
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.fillText(say, bx + 7, by + 16);
  ctx.restore();
}

// The big comic word on a push or bounce: it pops up, tilted, and fades.
export function drawBam(ctx, b) {
  const age = BAM_TIME - b.t;
  const pop = age < 0.12 ? 0.5 + (age / 0.12) * 0.7 : 1.2 - Math.min((age - 0.12) * 0.6, 0.2);
  ctx.save();
  ctx.globalAlpha = Math.min(b.t * 3, 1);
  ctx.translate(b.x, b.y);
  ctx.rotate(b.tilt);
  ctx.scale(pop, pop);
  ctx.font = `28px ${TITLE_FONT}`;
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 9;
  ctx.strokeStyle = INK;
  ctx.strokeText(b.text, 0, 0);
  const g = ctx.createLinearGradient(0, -20, 0, 6);
  g.addColorStop(0, '#fff27a');
  g.addColorStop(1, '#ff8a2a');
  ctx.fillStyle = g;
  ctx.fillText(b.text, 0, 0);
  ctx.restore();
}
