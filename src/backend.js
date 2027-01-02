// Connection to the Supabase backend (ZR-24): anonymous per-device login and
// calls to the server functions. `fetch` and storage are passed in so this
// module is unit testable. The game never waits for the backend and keeps
// working offline: every failure resolves to null.
import { playsOnline } from './age.js';
import { BACKEND_URL, BACKEND_KEY } from './config.js';
import { loadObject, saveValue } from './storage.js';

export const SESSION_KEY = 'zzr-session';
// Renew the login this many milliseconds before it expires.
export const REFRESH_MARGIN = 60000;

// The answers that say the login itself is no longer valid (ZR-135). Only
// then may the app make a new anonymous player; after any other failure (no
// connection, a server error, too many requests) the login is kept.
export const LOGIN_GONE = [
  'refresh_token_not_found', 'refresh_token_already_used', 'session_not_found', 'session_expired', 'user_not_found', 'user_banned',
];
export function loginGone(res) {
  return res.status >= 400 && res.status < 500 && res.status !== 429
    && (LOGIN_GONE.includes(res.data?.error_code) || res.data?.error === 'invalid_grant');
}

// A backend that does nothing, for browsers without fetch.
export const OFFLINE = Object.freeze({
  signIn: async () => null, call: async () => null, hasSession: () => false, readPlayer: async () => null,
  deleteAccount: async () => 'deleted', found: () => {}, erased: () => false,
});

// The stored session from a login response, with an absolute expiry in ms.
export function toSession(data, nowMs) {
  if (!data?.access_token || !data.refresh_token) return null;
  const expiresAt = data.expires_at ? data.expires_at * 1000 : nowMs + (data.expires_in ?? 0) * 1000;
  return { access_token: data.access_token, refresh_token: data.refresh_token, expires_at: expiresAt };
}

export function createBackend({ fetch, storage, url = BACKEND_URL, key = BACKEND_KEY, now = Date.now }) {
  if (typeof fetch !== 'function') return OFFLINE;

  let session = loadObject(storage, SESSION_KEY);
  let pending = null;
  let closing = false; // a deletion is running or done: no new login (SD-09)

  const save = () => saveValue(storage, SESSION_KEY, JSON.stringify(session));
  function store(next) {
    // `lost` (ZR-165) stays with every later login: an earlier account of this
    // device can no longer be reached.
    session = { ...next, ...(session.lost ? { lost: true } : {}) };
    save();
    return next;
  }

  // A request to the backend; the publishable key always, the login when known.
  async function send(method, path, body, token) {
    const headers = { apikey: key, 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${url}${path}`, { method, headers, ...(body ? { body: JSON.stringify(body) } : {}) });
    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data };
  }
  const post = (path, body, token) => send('POST', path, body, token);

  async function login(signUp) {
    if (session.erased) return null;
    // `asked`: a deletion was sent and its answer never came (SD-08). The
    // server is asked first whether the login still exists.
    const { asked } = session;
    if (!asked && session.access_token && session.expires_at - REFRESH_MARGIN > now()) return session;
    if (session.refresh_token) {
      const res = await post('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refresh_token });
      const renewed = res.ok ? toSession(res.data, now()) : null;
      if (renewed) return store(renewed); // the account is still there
      if (!loginGone(res)) return null; // keep the player's account and try again later (ZR-135)
      if (asked) { // the deletion did arrive: nothing of it may come back (SD-07)
        session = { erased: true };
        save();
        return null;
      }
      session.lost = true;
      store(null);
    }
    if (!signUp || closing) return null;
    // A new anonymous player for this device.
    const res = await post('/auth/v1/signup', {});
    return store(res.ok ? toSession(res.data, now()) : null);
  }

  // Signs in once, also when several calls ask at the same time.
  // Without `signUp` only an existing login is used or renewed.
  function signIn(signUp = true) {
    pending ??= login(signUp)
      .catch(() => null)
      .finally(() => { pending = null; });
    return pending;
  }

  // Calls a server function; null when offline, not signed in or refused.
  async function call(name, args = {}, retried = false, signUp = true) {
    try {
      const current = await signIn(signUp);
      if (!current) return null;
      const res = await post(`/rest/v1/rpc/${name}`, args, current.access_token);
      if (res.status === 401 && !retried) {
        // The login was revoked or expired early: forget it and try once more.
        store({ refresh_token: current.refresh_token });
        return call(name, args, true, signUp);
      }
      return res.ok ? res.data : null;
    } catch (e) {
      return null;
    }
  }

  // The player's own row, read only (ZR-165): never signs up and never makes
  // a player. Null without a login, without a row or offline.
  async function readPlayer() {
    if (!session.refresh_token) return null;
    try {
      const current = await signIn(false);
      if (!current) return null;
      const res = await send('GET', '/rest/v1/players?select=credits,imported', null, current.access_token);
      return (res.ok && res.data?.[0]) || null;
    } catch (e) {
      return null;
    }
  }

  // Whether this device holds a login, so an account on the server (ZR-162).
  const hasSession = () => Boolean(session.refresh_token);

  // Deletes the account of this device's login (ZR-165) and never signs up: a
  // login being made is waited for, without one there is nothing to delete.
  // From the first step no new login can be made (SD-09), until it fails.
  //   'deleted'      nothing of this device is left on the server
  //   'unreachable'  the same, but an earlier account of this device could
  //                  not be reached; the caller erases the device and says so
  //   'failed'       nothing changed, or no answer came: try again
  async function deleteAccount() {
    closing = true;
    while (pending) await pending;
    const done = await remove();
    closing = done; // a failed deletion lets the game go on
    if (!done) return 'failed';
    return session.lost ? 'unreachable' : 'deleted';
  }

  // True when the server holds nothing more that this device's login reaches.
  async function remove(retried = false) {
    if (!session.refresh_token) return true;
    const current = await signIn(false);
    if (!current) return !session.refresh_token; // gone on the server, or no connection
    session.asked = true; // kept when no answer comes (SD-08)
    save();
    const res = await post('/rest/v1/rpc/delete_my_account', {}, current.access_token).catch(() => null);
    if (!res) return false;
    if (res.ok) {
      if (res.data?.status !== 'deleted') return false; // unreadable: still asked
      store(null);
      return true;
    }
    delete session.asked; // a refusal is an answer: the server did not delete it
    if (res.status !== 401 || retried) {
      save();
      return false;
    }
    store({ refresh_token: current.refresh_token }); // the login expired early: renew once
    return remove(true);
  }

  // True when a deletion that was asked earlier turned out to have arrived:
  // the device must be erased and the game starts as new (SD-08).
  const erased = () => Boolean(session.erased);

  // The player got the account back with the recovery code.
  function found() {
    if (!session.lost) return;
    delete session.lost;
    save();
  }

  return { signIn, call, hasSession, readPlayer, deleteAccount, found, erased };
}

// Tells the server the player's username and language (creates the player
// on the first call). Nothing happens before a username was chosen, and
// never for players younger than 13 (ZR-25): they play offline only.
export function syncProfile(backend, s) {
  if (!s.name || !playsOnline(s)) return Promise.resolve(null);
  return backend.call('register_player', { p_username: s.name, p_lang: s.lang });
}
