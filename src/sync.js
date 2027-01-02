// Game progress on the server (ZR-33). Once connected, the server is the
// source of truth for credits, owned items, active items and best score; the
// game state follows every server answer. Offline nothing here changes the
// game: every function resolves to null without a connection.
import { AD_DOUBLE_MIN, AD_DOUBLE_MAX } from './config.js';
import { playsOnline } from './age.js';
import { syncProfile } from './backend.js';
import { normalizeOwned, normalizeEquipped } from './shop.js';
import { STORE_MESSAGES, STORE_MESSAGE_TIME } from './logic.js';
import { reopenName, acceptName } from './onboarding.js';
import { LEADERBOARD_SIZE } from './leaderboard.js';
import { showToast } from './logic.js';
import { formatNumber, t } from './i18n.js';
import { dropRuns, waitingCredits, waitingBest } from './queue.js';

// Server answers about a username and the message shown for each (ZR-25).
export const NAME_PROBLEMS = { taken: 'nameTaken', blocked: 'nameBlocked' };

// How long the name check may take before the name is accepted anyway; the
// server checks it again when the player connects (ZR-83).
export const NAME_CHECK_MS = 6000;

// A promise that gives null when it takes longer than `ms`. The timer is
// cleared as soon as the answer comes. `timers` holds setTimeout and
// clearTimeout (injected in tests).
export function withTimeout(promise, ms, timers = globalThis) {
  let id;
  const timeout = new Promise((resolve) => { id = timers.setTimeout(() => resolve(null), ms); });
  return Promise.race([promise, timeout]).finally(() => timers.clearTimeout(id));
}

// Checks on the server that no other player uses the typed name (ZR-83),
// at the first start and when it is changed in the settings. Taken or
// blocked: the name screen stays with the reason. Free: the name is
// accepted. No answer (offline, error, too slow): the name is accepted and
// checked again when connecting, as before. Returns 'name' when accepted.
export async function checkName(backend, s, timers = globalThis) {
  const { name } = s.nameCheck;
  const status = await withTimeout(backend.call('username_status', { p_username: name }), NAME_CHECK_MS, timers);
  if (s.nameCheck?.name !== name || s.state !== 'name') return undefined;
  if (NAME_PROBLEMS[status]) {
    s.nameCheck = null;
    s.nameError = NAME_PROBLEMS[status];
    return undefined;
  }
  return acceptName(s, name);
}

// The credits of a run that is still going on, the revive question included.
const runningCredits = (s) => (s.state === 'play' || s.state === 'revive' ? s.runCredits : 0);

// Takes over the server's state. The credits of the current run and of the
// runs still waiting (ZR-135) are not on the server yet, so they are kept on
// top; the record is the highest of both.
export function applyServerState(s, state) {
  s.credits = state.credits + waitingCredits(s) + runningCredits(s);
  s.best = Math.max(state.best, waitingBest(s));
  s.owned = normalizeOwned(state.owned);
  s.equipped = normalizeEquipped(state.equipped, s.owned);
  if (state.friend_code) s.friendCode = state.friend_code;
}

// Checks the username, registers the player, imports existing local
// progress once, and then follows the server. Returns the server state, or
// null when offline, younger than 13, or when the username is refused (the
// name screen then opens with the reason).
//
// The import takes the credits on the phone, the waiting runs included, so
// those runs are marked first and dropped once the import is done (ZR-135).
// `save` stores the waiting runs. When the answer to the import gets lost the
// marks tell, at the next connection, which runs the server already has.
export async function connect(backend, s, save = () => {}) {
  if (!s.name || !playsOnline(s)) return null;
  const status = await backend.call('username_status', { p_username: s.name });
  if (NAME_PROBLEMS[status]) {
    reopenName(s, NAME_PROBLEMS[status]);
    return null;
  }
  let state = await syncProfile(backend, s);
  if (!state) return null;
  if (state.imported) {
    dropRuns(s, (r) => r.imported);
  } else {
    for (const r of s.runs ?? []) r.imported = true;
    save();
    const result = await backend.call('import_progress', {
      p_credits: s.credits - runningCredits(s), p_owned: s.owned, p_best: s.best,
    });
    if (!result) return null; // nothing is taken over: the progress on the phone stays
    state = result.state;
    if (result.status === 'imported') dropRuns(s, (r) => r.imported);
    else for (const r of s.runs ?? []) delete r.imported;
  }
  save();
  applyServerState(s, state);
  s.online = true;
  return state;
}

// Sends one waiting run. The server pays the credits (with the streak bonus,
// ZR-23) and keeps the best score.
// The same run sent twice counts once ('duplicate'). 'later': more play time
// than really passed, so the run waits. 'rejected': an impossible run, dropped.
async function sendRun(backend, s, run) {
  const result = await backend.call('finish_run', {
    p_run_id: run.id, p_score: run.score, p_gates: run.gates, p_duration_ms: run.ms,
    p_streak: run.streak, p_kills: run.kills, p_slips: run.slips, p_rules: run.rules,
  });
  if (!result?.state) return null;
  if (result.status !== 'later') dropRuns(s, (r) => r.id === run.id);
  applyServerState(s, result.state);
  // The run on the results screen may be doubled for a video (ZR-147).
  if (result.status === 'accepted' && run.id === s.lastRun && result.credits >= AD_DOUBLE_MIN) {
    s.double = { runId: run.id, amount: Math.min(result.credits, AD_DOUBLE_MAX) };
  }
  return result;
}

// Sends the waiting runs, oldest first, until none is left or the server
// does not take the next one (ZR-135). A call while another is busy waits for
// that one, which also takes the runs added meanwhile. `save` stores the
// waiting runs after each answer. Returns the last answer, or null.
export function submitRuns(backend, s, save = () => {}) {
  if (!s.online) return Promise.resolve(null);
  s.sending ??= (async () => {
    let last = null;
    while (s.runs?.length) {
      const result = await sendRun(backend, s, s.runs[0]);
      if (!result) break;
      last = result;
      save();
      if (result.status === 'later') break;
    }
    return last;
  })().finally(() => { s.sending = null; });
  return s.sending;
}

// Claims the daily reward (ZR-23) once a day and says how much it was, and
// when a shield saved the streak (ZR-146).
export async function claimDaily(backend, s) {
  if (!s.online) return null;
  const result = await backend.call('claim_daily');
  if (result?.status !== 'granted') return result;
  applyServerState(s, result.state);
  if (result.shields_used > 0) showToast(s, 'shieldUsed');
  showToast(s, 'dailyReward', { day: result.day, n: result.credits });
  return result;
}

const PAID_KEYS = { mission: 'missionPaid', task: 'taskPaid' };

// The missions and the tasks of today (ZR-146): the server pays what was
// reached, each once and with a message, and tells what is still open.
export async function claimGoals(backend, s) {
  if (!s.online) return null;
  const result = await backend.call('claim_goals');
  if (!result) return null;
  s.goals = {
    missions: result.missions, done: result.missions_done, count: result.missions_count,
    tasks: result.tasks, day: result.day, shields: result.shields,
  };
  if (!result.paid.length) return null;
  applyServerState(s, result.state);
  for (const { kind, reward } of result.paid) showToast(s, PAID_KEYS[kind], { n: reward });
  return result; // the caller saves the new balance
}

// Repeats a purchase on the server. When the server refuses it (not enough
// credits there) the game follows the server and says so.
export async function buyOnServer(backend, s, id) {
  if (!s.online) return null;
  const result = await backend.call('buy_store_item', { p_item: id });
  if (result?.state) applyServerState(s, result.state);
  if (result?.status === 'too-expensive') {
    s.store.message = STORE_MESSAGES['too-expensive'];
    s.store.messageTime = STORE_MESSAGE_TIME;
  }
  return result;
}

// Says once how much came back because items are cheaper now (ZR-144). The
// server paid it already.
export async function tellRefund(backend, s) {
  if (!s.online) return null;
  const n = await backend.call('claim_refund_notice');
  if (n > 0) showToast(s, 'priceRefund', { n: formatNumber(s.lang, n) });
  return n;
}

// Repeats choosing an active item on the server.
export async function equipOnServer(backend, s, id) {
  if (!s.online) return null;
  const result = await backend.call('equip_item', { p_item: id });
  if (result?.state) applyServerState(s, result.state);
  return result;
}

// Asks the server for a new recovery code (ZR-25) and shows it.
export async function fetchRecoveryCode(backend, s) {
  const result = s.online ? await backend.call('create_recovery_code') : null;
  s.recovery = result?.code ? { status: 'ready', code: result.code } : { status: 'offline', code: '' };
  return result;
}

// Restore results and the message shown for each.
export const RESTORE_MESSAGES = { restored: 'restoreOk', invalid: 'restoreInvalid', limit: 'restoreLimit' };

// Moves the account of a recovery code to this device and follows it.
export async function restoreAccount(backend, s) {
  const result = s.online ? await backend.call('restore_account', { p_code: s.restore.draft }) : null;
  s.restore.status = RESTORE_MESSAGES[result?.status] ?? 'offline';
  if (result?.status === 'restored') {
    applyServerState(s, result.state);
    s.name = result.state.username;
    backend.found(); // the account is reachable again (ZR-165)
  }
  return result;
}

// Loads the rows of the open leaderboard tab (ZR-20). Players under 13 have
// no leaderboard; offline the screen says so. An answer for a tab that is no
// longer open is ignored.
// While the game is still connecting (or offline), `whenConnected` waits for
// the connection attempt (or starts a new one) before the board gives up
// with "no connection" (ZR-106).
export async function fetchLeaderboard(backend, s, whenConnected = async () => null) {
  const board = s.leaderboard;
  if (!playsOnline(s)) {
    board.status = 'young';
    return null;
  }
  if (!s.online) await whenConnected();
  if (s.leaderboard !== board) return null;
  const result = s.online ? await backend.call('leaderboard', { p_scope: board.tab, p_limit: LEADERBOARD_SIZE }) : null;
  if (s.leaderboard !== board) return result;
  if (result) Object.assign(board, { status: 'ready', top: result.top, me: result.me, players: result.players });
  else board.status = 'offline';
  return result;
}

// Add-friend results and the message shown for each (ZR-21).
export const FRIEND_MESSAGES = {
  added: 'friendAdded', already: 'friendAlready', unknown: 'friendUnknown', self: 'friendSelf', limit: 'friendLimit',
};

// Adds a friend by code; the friends screen shows the result.
export async function addFriend(backend, s, code) {
  const result = s.online ? await backend.call('add_friend', { p_code: code }) : null;
  if (s.friends) {
    s.friends.status = FRIEND_MESSAGES[result?.status] ?? 'offline';
    s.friends.name = result?.username ?? '';
  }
  return result;
}

// Accepts the invite of a share link (?friend=CODE) once online, with a
// message on the home screen. Returns true when the invite is handled.
export async function acceptInvite(backend, s) {
  if (!s.pendingFriend || !s.online) return false;
  const result = await backend.call('add_friend', { p_code: s.pendingFriend });
  if (!result) return false;
  if (result.status === 'added' || result.status === 'already') showToast(s, 'friendAdded', { name: result.username });
  s.pendingFriend = null;
  return true;
}

// Shows the inviter's new referral rewards (ZR-22): a friend they invited is
// now active, and they received a skin (already in the owned items from the
// server) or credits. One message, for the first new reward.
export async function claimRewards(backend, s) {
  if (!s.online) return null;
  const rewards = await backend.call('claim_referral_rewards');
  if (!rewards?.length) return rewards ?? null;
  const { username, item, credits } = rewards[0];
  showToast(s, 'referralReward', { name: username, reward: rewardLabel(s.lang, item, credits) });
  return rewards;
}

// The reward in words: the skin's name, or the number of credits.
export function rewardLabel(lang, item, credits) {
  return item ? t(lang, item) : t(lang, 'creditsReward', { n: credits });
}

// Deletes the player's account (ZR-89). Everything on the server goes; without
// an answer (offline, error) nothing is deleted. Without a login, so without
// an account, nothing is sent (ZR-162, ZR-165). Returns 'deleted', 'failed'
// or 'unreachable'.
export const deleteAccount = (backend) => backend.deleteAccount();

// The message for each answer to a report (ZR-152). A name reported before
// counts as sent; a name that is gone needs no report any more.
export const REPORT_MESSAGES = { reported: 'reportSent', already: 'reportSent', unknown: 'reportSent', limit: 'reportLimit' };

// Sends the open report to the owner. `details` says which app and when the
// last ad was, to find the ad back. Without an answer it can be sent again.
export async function sendReport(backend, s, details) {
  const { report } = s;
  const result = s.online
    ? await backend.call('send_report', { p_kind: report.kind, p_username: report.name || null, p_details: details }) : null;
  report.status = REPORT_MESSAGES[result?.status] ?? 'offline';
  return result;
}
