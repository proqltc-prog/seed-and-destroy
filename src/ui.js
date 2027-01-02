// Screen layout of buttons and their hit testing, shared by input and drawing.
import { W } from './config.js';
import { CATEGORIES, CATALOG } from './shop.js';
import { ROLES } from './roles.js';
import { LANGUAGES } from './i18n.js';

// Home screen: the store on the left, the leaderboard (ZR-20) on the right.
export const START_STORE_BUTTON = { x: W / 2 - 150, y: 540, w: 140, h: 40 };
export const LEADERBOARD_BUTTON = { x: W / 2 + 10, y: 540, w: 140, h: 40 };
export const STORE_BACK_BUTTON = { x: W / 2 - 70, y: 588, w: 140, h: 38 };

// The goal lines on the home screen (ZR-146): a tap opens the goals screen.
export const GOALS_AREA = { x: 20, y: 388, w: W - 40, h: 54 };
// The goals screen: rows for the missions and, below them, for the tasks.
export const GOAL_ROW_H = 58;
export const MISSIONS_Y = 100;
export const TASKS_Y = 320;

// Rewarded ads (ZR-14): a small button on the home screen, top left.
export const AD_HOME_BUTTON = { x: 12, y: 12, w: 176, h: 42 };
// The revive question after the last heart (ZR-69).
export const REVIVE_WATCH = { x: 30, y: 330, w: W - 60, h: 52 };
export const REVIVE_SKIP = { x: W / 2 - 80, y: 400, w: 160, h: 40 };


// The results after a run (ZR-136): "Again" big and low, within reach of the
// thumb; "Home" smaller and well away from it.
// The credits of the run once more for a video (ZR-147), well above "Again".
export const RESULT_DOUBLE = { x: 50, y: 344, w: 260, h: 42 };
export const RESULT_RETRY = { x: 30, y: 456, w: 300, h: 64 };
export const RESULT_HOME = { x: W / 2 - 75, y: 556, w: 150, h: 42 };

// Settings (ZR-17): gear icon on the home screen and the settings screen.
export const GEAR_BUTTON = { x: W - 54, y: 12, w: 42, h: 42 };
// The settings buttons stand in one column; the optional ad privacy button
// (ZR-68) only takes a row when shown, the buttons below it move down.
export const SETTINGS_TOP = 140;
export const SETTINGS_STEP = 48; // 9 rows fit above the back button (ZR-152)
export const settingsRow = (i) => ({ x: 30, y: SETTINGS_TOP + i * SETTINGS_STEP, w: W - 60, h: 42 });
// The fixed rows. No username row since ZR-90.
export const SETTINGS_LANG = settingsRow(0);
export const SETTINGS_DISPLAY = settingsRow(1); // "Picture and sound" (ZR-148)
// Privacy and recovery (ZR-25)
export const SETTINGS_RECOVERY = settingsRow(2);
export const SETTINGS_RESTORE = settingsRow(3);
export const SETTINGS_PRIVACY = settingsRow(4);
export const SETTINGS_TERMS = settingsRow(5); // ZR-151
// Google's ad privacy choices (ZR-68), only where Google requires them.
export const SETTINGS_AD_PRIVACY = settingsRow(6);
// The switches on the screen "Picture and sound".
export const SETTINGS_SOUND = settingsRow(0); // ZR-102
export const SETTINGS_AMBIENCE = settingsRow(1);
export const SETTINGS_CONTRAST = settingsRow(2); // ZR-137
export const SETTINGS_VIBRATION = settingsRow(3);

// The buttons shown, in order, with their rectangles.
export function settingsButtons(keys) {
  return keys.map((key, i) => ({ key, rect: settingsRow(i) }));
}

// Deleting the account (ZR-89): the box to tick first (ZR-151), confirm or cancel.
export const DELETE_CHECK = { x: 30, y: 352, w: W - 60, h: 66 };
export const DELETE_CONFIRM = { x: 30, y: 440, w: W - 60, h: 52 };
export const DELETE_CANCEL = { x: 30, y: 506, w: W - 60, h: 48 };

// Reporting a username or an ad (ZR-152): send or go back.
export const REPORT_SEND = { x: 30, y: 400, w: W - 60, h: 52 };
export const REPORT_CANCEL = { x: 30, y: 466, w: W - 60, h: 48 };

// The age question (ZR-149): the year in a field above a keypad, or the
// twelve months in the same grid.
export const AGE_FIELD = { x: W / 2 - 80, y: 216, w: 160, h: 56 };
export const AGE_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'ok'];
export const ageCell = (i) => ({ x: 45 + (i % 3) * 94, y: 300 + Math.floor(i / 3) * 66, w: 82, h: 56 });
const ageCellHit = (point) => AGE_KEYS.findIndex((key, i) => inRect(point, ageCell(i)));
export const ageKeyHit = (point) => AGE_KEYS[ageCellHit(point)] ?? null;
export const monthHit = (point) => {
  const i = ageCellHit(point);
  return i < 0 ? null : i;
};
// The recovery code entry reuses the place of the name field and button.
export const CODE_FIELD = { x: 30, y: 250, w: W - 60, h: 52 };
export const CODE_CONFIRM = { x: W / 2 - 70, y: 380, w: 140, h: 44 };

// Onboarding (ZR-16). The name screen keeps everything needed to go on in the
// upper half, so an open phone keyboard does not cover it (ZR-165).
export const NAME_FIELD = { x: 30, y: 72, w: W - 60, h: 52 };
export const NAME_CHECK = { x: 14, y: 164, w: W - 28, h: 56 };
export const NAME_CONTINUE = { x: W / 2 - 90, y: 232, w: 180, h: 54 };
// The two texts to read on it (ZR-151, ZR-165).
export const NAME_TERMS = { x: 20, y: 322, w: 155, h: 54 };
export const NAME_PRIVACY = { x: 185, y: 322, w: 155, h: 54 };
// The agreement screen of a returning player (ZR-165). 54 game pixels are at
// least 48 dp on screens of 320 dp and wider.
export const AGREE_TERMS = { x: 20, y: 236, w: 155, h: 54 };
export const AGREE_PRIVACY = { x: 185, y: 236, w: 155, h: 54 };
export const AGREE_CHECK = { x: 14, y: 370, w: W - 28, h: 60 };
export const AGREE_CONTINUE = { x: 30, y: 444, w: W - 60, h: 56 };
export const AGREE_DELETE = { x: 70, y: 560, w: W - 140, h: 54 };

// One button per language, stacked in the middle of the screen.
export function languageButtons() {
  return LANGUAGES.map((language, i) => ({ code: language.code, name: language.name, rect: { x: W / 2 - 120, y: 200 + i * 64, w: 240, h: 50 } }));
}

export function languageHit(p) {
  return languageButtons().find((b) => inRect(p, b.rect))?.code ?? null;
}

const TAB_Y = 96;
const TAB_H = 36;
const ROW_Y = 146;
const ROW_H = 47;

export function inRect(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

// The categories and the team tab (ZR-139): the role of the buddies.
export const STORE_TABS = [...CATEGORIES, 'team'];

export function storeTabs() {
  const w = (W - 24 - 3 * 6) / STORE_TABS.length;
  return STORE_TABS.map((category, i) => ({
    category, rect: { x: 12 + i * (w + 6), y: TAB_Y, w, h: TAB_H },
  }));
}

// The team tab (ZR-139): a taller row per role, below them how boxes work.
export function roleRows() {
  return ROLES.map((role, i) => {
    const row = { x: 12, y: ROW_Y + i * 78, w: W - 24, h: 72 };
    return { role, row, button: { x: row.x + row.w - 104, y: row.y + 6, w: 96, h: 28 } };
  });
}
export const BOX_HELP_Y = ROW_Y + 3 * 78 + 24;

// One row per item in the open tab, with a buy button on the right.
export function storeRows(tab) {
  return CATALOG[tab].map((item, i) => {
    const row = { x: 12, y: ROW_Y + i * ROW_H, w: W - 24, h: ROW_H - 6 };
    return { item, row, button: { x: row.x + row.w - 104, y: row.y + 6, w: 96, h: row.h - 12 } };
  });
}

// What a tap at point p hits on the store screen.
export function storeHit(tab, p) {
  if (inRect(p, STORE_BACK_BUTTON)) return { action: 'back' };
  const t = storeTabs().find((tb) => inRect(p, tb.rect));
  if (t) return { action: 'tab', category: t.category };
  if (tab === 'team') {
    const hit = roleRows().find((rw) => inRect(p, rw.button));
    return hit ? { action: 'role', id: hit.role.id } : null;
  }
  const r = storeRows(tab).find((rw) => inRect(p, rw.button));
  if (r) return { action: 'buy', id: r.item.id };
  return null;
}

// Leaderboard (ZR-20): two tabs, World and Friends (the week tab of ZR-23
// was removed in ZR-108), and a list of
// rows that scrolls between LEADERBOARD_ROW_Y and LEADERBOARD_LIST_BOTTOM
// (ZR-60).
export const LEADERBOARD_ROW_Y = 150;
export const LEADERBOARD_ROW_H = 36;
export const LEADERBOARD_LIST_BOTTOM = 578; // just above the back buttons
export const LEADERBOARD_FLAG_X = W - 52; // from here to the edge a row has its flag, to report the name (ZR-152)
export const LEADERBOARD_GAP = 24; // space for "…" before the player's own row

export function leaderboardTabs() {
  const w = (W - 24 - 8) / 2;
  return ['global', 'friends'].map((scope, i) => ({ scope, rect: { x: 12 + i * (w + 8), y: TAB_Y, w, h: TAB_H } }));
}

// Friends tab (ZR-82): above the list a panel with the player's code and
// "Delen", and a field with "Toevoegen" to add a friend by code. The list
// of friends starts below it.
export const FRIEND_SHARE = { x: W - 12 - 110, y: 142, w: 110, h: 40 };
export const FRIEND_FIELD = { x: 12, y: 192, w: W - 24 - 118, h: 40 };
export const FRIEND_ADD = { x: W - 12 - 110, y: 192, w: 110, h: 40 };
export const FRIEND_MESSAGE_Y = 252;
export const FRIENDS_ROW_Y = 266;

// Where the list of rows starts on a tab.
export function listTop(tab) {
  return tab === 'friends' ? FRIENDS_ROW_Y : LEADERBOARD_ROW_Y;
}

// What a tap at point p hits on the leaderboard screen.
export function leaderboardHit(p, tab = 'global') {
  if (inRect(p, STORE_BACK_BUTTON)) return { action: 'back' };
  if (tab === 'friends') {
    if (inRect(p, FRIEND_SHARE)) return { action: 'share' };
    if (inRect(p, FRIEND_FIELD)) return { action: 'field' };
    if (inRect(p, FRIEND_ADD)) return { action: 'add' };
  }
  const hit = leaderboardTabs().find((tb) => inRect(p, tb.rect));
  return hit ? { action: 'tab', scope: hit.scope } : null;
}
