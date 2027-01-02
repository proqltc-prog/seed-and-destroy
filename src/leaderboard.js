// Leaderboards (ZR-20): the global board and the friends board, opened from
// the home screen. The weekly board (ZR-23) was removed again (ZR-108). Pure game logic; the rows come from the server (sync.js).
import { leaderboardHit, listTop, LEADERBOARD_ROW_H, LEADERBOARD_LIST_BOTTOM, LEADERBOARD_GAP, LEADERBOARD_FLAG_X } from './ui.js';
import { emptyFriends, confirmFriend } from './friends.js';
import { isHidden, openReport } from './report.js';

export const LEADERBOARD_SIZE = 25; // rows shown per board (ZR-60)
export const FEW_PLAYERS = 10;

// Goals on the World board (ZR-145), highest first. They have a medal and no
// name: the invented players of ZR-121 are gone. Each heads the players who
// earned it, closed until tapped (ZR-167).
export const MILESTONES = [
  { key: 'milestoneDiamond', best: 150, color: '#8fe3ff' },
  { key: 'milestonePlatinum', best: 100, color: '#dfe8f2' },
  { key: 'milestoneGold', best: 50, color: '#ffcc4d' },
  { key: 'milestoneSilver', best: 25, color: '#b9c4d0' },
  { key: 'milestoneBronze', best: 10, color: '#d99058' },
];

// Opens the board on the given tab and asks for its rows.
// The friends tab starts with an empty friends panel (ZR-82).
export function openLeaderboard(s, tab = 'global') {
  s.state = 'leaderboard';
  s.leaderboard = { tab, status: 'loading', top: [], me: null, scroll: 0, open: [] };
  if (tab === 'friends') s.friends = emptyFriends();
  return 'leaderboard';
}

// A tap on the leaderboard screen: back home, switch tab (which loads that
// board) or, on the friends tab, share the code, type a code or add the
// friend (ZR-82). Returns 'leaderboard' when rows must be fetched, or
// 'share', 'focus-friend' or 'add-friend'.
const FRIEND_ACTIONS = { share: () => 'share', field: () => 'focus-friend', add: confirmFriend };

export function leaderboardPress(s, point) {
  const hit = point ? leaderboardHit(point, s.leaderboard.tab) : null;
  if (!hit) return undefined;
  if (hit.action === 'back') {
    s.state = 'start';
    return undefined;
  }
  if (FRIEND_ACTIONS[hit.action]) return FRIEND_ACTIONS[hit.action](s);
  if (hit.scope === s.leaderboard.tab) return undefined;
  return openLeaderboard(s, hit.scope);
}

// True when the player's own row is shown below the top rows.
export function showsOwnRow(board) {
  return Boolean(board.me) && !board.top.some((row) => row.me);
}

// Height of the scrolling list (ZR-60).
export function leaderboardContentHeight(board) {
  if (board.status !== 'ready') return 0;
  return leaderboardLines(board).reduce((sum, line) => sum + line.h, 0);
}

// Everything in the list, from top to bottom: the players; on the World board
// under the medal they earned (ZR-167), those without one below their own
// heading; "…" and the player's own row when they are not in the top. A closed
// medal shows only the player's own row.
export function leaderboardLines(board) {
  const row = (kind, value) => ({ kind, value, h: LEADERBOARD_ROW_H });
  const playerRow = (player) => row('player', player);
  const lines = board.tab === 'global' ? medalLines(board, row, playerRow) : board.top.map(playerRow);
  if (showsOwnRow(board)) lines.push({ kind: 'gap', h: LEADERBOARD_GAP }, playerRow(board.me));
  return lines;
}

// The World board by medal. A medal nobody in a full list comes near is left
// out (ZR-145).
function medalLines(board, row, playerRow) {
  const lines = [];
  let above = Infinity;
  for (const milestone of MILESTONES) {
    const earners = board.top.filter((p) => p.best >= milestone.best && p.best < above);
    above = milestone.best;
    if (!earners.length && board.top.length >= LEADERBOARD_SIZE && !board.top.some((p) => p.best < milestone.best)) continue;
    const open = Boolean(board.open?.includes(milestone.key));
    lines.push(row('milestone', { ...milestone, count: earners.length, open }));
    lines.push(...earners.filter((p) => open || p.me).map(playerRow));
  }
  const others = board.top.filter((p) => p.best < above);
  if (others.length) lines.push(row('noMedal'), ...others.map(playerRow));
  return lines;
}

// "First swimmers" as long as the World board has few players (ZR-145).
export const leaderboardTitle = (board) => (
  board.tab === 'global' && board.status === 'ready' && board.players < FEW_PLAYERS ? 'firstSwimmers' : 'leaderboard');

// Height of the visible list: shorter on the friends tab, below the
// friends panel (ZR-82).
export function leaderboardViewHeight(board) {
  return LEADERBOARD_LIST_BOTTOM - listTop(board.tab);
}

// How far the list can scroll: 0 when everything fits.
export function maxLeaderboardScroll(board) {
  return Math.max(leaderboardContentHeight(board) - leaderboardViewHeight(board), 0);
}

// Scrolls the open leaderboard by dy pixels (positive = further down the
// list), kept within the list. Returns true when a leaderboard is open.
export function scrollLeaderboard(s, dy) {
  if (s.state !== 'leaderboard') return false;
  const board = s.leaderboard;
  board.scroll = Math.min(Math.max((board.scroll ?? 0) + dy, 0), maxLeaderboardScroll(board));
  return true;
}

// The flag of a row (ZR-152): other players only, and not once it is hidden.
export const hasFlag = (s, row) => !row.me && !isHidden(s, row);

// A finger lifted on the list without dragging it: on a medal it opens or
// closes its players (ZR-167), on the flag of a row it asks whether to report
// that name. Returns true when it did something.
export function listPress(s, point) {
  if (s.state !== 'leaderboard') return false;
  const board = s.leaderboard;
  if (board.status !== 'ready' || point.y >= LEADERBOARD_LIST_BOTTOM || point.y < listTop(board.tab)) return false;
  let y = listTop(board.tab) - board.scroll;
  const line = leaderboardLines(board).find(({ h }) => {
    y += h;
    return point.y < y;
  });
  if (line?.kind === 'milestone') return toggleMedal(board, line.value);
  if (point.x < LEADERBOARD_FLAG_X || line?.kind !== 'player' || !hasFlag(s, line.value)) return false;
  openReport(s, 'name', line.value.username);
  return true;
}

// Opens or closes a medal somebody earned; the list stays within its length.
function toggleMedal(board, { key, count, open }) {
  if (!count) return false;
  board.open = open ? board.open.filter((k) => k !== key) : [...(board.open ?? []), key];
  board.scroll = Math.min(board.scroll, maxLeaderboardScroll(board));
  return true;
}
