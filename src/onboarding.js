// First launch (ZR-16): the language follows the phone (ZR-115), a first run
// starts right away (ZR-112), then the age question (ZR-25) and a username;
// the tips during that run replaced the intro pages. Settings (ZR-17)
// reuse the language and name screens: `s.flow` tells where they lead next.
// The settings also show and enter the recovery code (ZR-25). Pure game logic.
import {
  inRect, NAME_FIELD, NAME_CONTINUE, languageHit, STORE_BACK_BUTTON, settingsButtons,
  AGE_YES, AGE_NO, CODE_FIELD, CODE_CONFIRM, DELETE_CONFIRM, DELETE_CANCEL,
} from './ui.js';
import { startLaunch } from './launch.js';

export const NAME_MIN = 3;
export const NAME_MAX = 20; // was 16 (ZR-70)
export const ONBOARDING_STATES = ['lang', 'age', 'name'];
export const RECOVERY_STATES = ['recovery', 'restore'];
// Players younger than this play without online functions (no account,
// no username on the server).
export const MIN_ONLINE_AGE = 13;
export const CODE_LENGTH = 12; // recovery code without dashes

// The characters a username may use (ZR-70): Latin letters with accents
// (Latin-1 and Latin Extended, without × and ÷), the digits 0-9, spaces,
// combining accents, Devanagari (Hindi) and Chinese characters. No symbols,
// punctuation, emoji or "fancy font" letters, not even '_' or '-'. The
// server (is_valid_username) uses the same ranges.
export const NAME_CHARS = 'A-Za-z0-9 \\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u024F\\u1E00-\\u1EFF'
  + '\\u0300-\\u036F\\u0900-\\u097F\\u3400-\\u4DBF\\u4E00-\\u9FFF';

// 3 to 20 of those characters, after trimming.
export function isValidName(name) {
  return new RegExp(`^[${NAME_CHARS}]{${NAME_MIN},${NAME_MAX}}$`, 'u').test(name.trim());
}

// The first character that is not allowed in a username, or null (ZR-74).
export function badNameChar(name) {
  return [...name].find((ch) => !new RegExp(`^[${NAME_CHARS}]$`, 'u').test(ch)) ?? null;
}

// Why a name cannot be used (ZR-74): a forbidden character, too short, or
// null when it is fine.
export function nameProblem(name) {
  const trimmed = name.trim();
  if (badNameChar(trimmed)) return 'nameBadChar';
  return isValidName(trimmed) ? null : 'nameTooShort';
}

export function startOnboarding(s, rng) {
  s.nameDraft = s.name;
  s.nameError = false;
  s.nameCheck = null;
  startFirstRun(s, rng);
}

// The first run of a new player (ZR-112): right after the language, with a
// hand that shows where to tap and a tip the first time something appears.
export function startFirstRun(s, rng) {
  s.flow = 'first-run';
  s.tutorial = { taps: 0, tip: null, shown: [] };
  startLaunch(s, rng);
}

// After the first run: the age question and the username follow.
export function afterFirstRun(s) {
  s.flow = 'onboarding';
  s.tutorial = null;
  s.state = 'age';
}

// A returning player who never answered the age question gets it once.
export function startAgeCheck(s) {
  s.flow = 'age-check';
  s.state = 'age';
}

// The server refused the username (taken or blocked): back to the name
// screen with that message, but never in the middle of a run.
export function reopenName(s, errorKey) {
  if (s.state === 'play' || s.state === 'dead') return false;
  s.flow = s.onboarded ? 'settings' : 'onboarding';
  s.state = 'name';
  s.nameDraft = s.name;
  s.nameError = errorKey;
  s.nameCheck = null;
  return true;
}

// What the player typed so far, never longer than allowed. A forbidden
// character is reported right away (ZR-74).
export function setNameDraft(s, text) {
  if (s.nameCheck) return; // the name being checked stays as it is (ZR-83)
  s.nameDraft = [...text].slice(0, NAME_MAX).join('');
  s.nameError = badNameChar(s.nameDraft) ? 'nameBadChar' : false;
}

export function confirmName(s) {
  if (s.nameCheck) return undefined; // already being checked (ZR-83)
  const name = s.nameDraft.trim();
  const problem = nameProblem(name);
  if (problem) {
    s.nameError = problem; // what to fix (ZR-74)
    return undefined;
  }
  // Players of 13 and older appear on leaderboards, so the server first
  // checks that nobody else uses the name (ZR-83). The screen waits.
  if (s.age === 'ok') {
    s.nameCheck = { name };
    return 'check-name';
  }
  return acceptName(s, name);
}

// The name is accepted: back to the settings, or (first launch) the
// onboarding is done and the home screen follows.
export function acceptName(s, name) {
  s.nameCheck = null;
  s.name = name;
  if (s.flow === 'settings') {
    s.state = 'settings';
  } else {
    s.onboarded = true;
    s.state = 'start';
  }
  return 'name';
}

// A tap (with `point`) or key (without) during onboarding. Returns what
// changed: 'lang', 'name', or 'focus-name' when the name field was tapped so
// the keyboard can open. The language screen opens only from the settings.
export function onboardingPress(s, point) {
  // From the settings, the language and name screens have a back button.
  if (s.flow === 'settings' && point && inRect(point, STORE_BACK_BUTTON)) {
    s.state = 'settings';
    return undefined;
  }
  if (s.state === 'lang') {
    const code = point ? languageHit(point) : null;
    if (!code) return undefined;
    s.lang = code;
    s.state = 'settings';
    return 'lang';
  }
  if (s.state === 'age') return agePress(s, point);
  if (s.state === 'name') {
    if (!point) return undefined;
    if (inRect(point, NAME_FIELD)) return 'focus-name';
    if (inRect(point, NAME_CONTINUE)) return confirmName(s);
  }
  return undefined;
}

// The age question: 13 or older plays online, younger plays offline only.
function agePress(s, point) {
  if (!point) return undefined;
  const answer = (inRect(point, AGE_YES) && 'ok') || (inRect(point, AGE_NO) && 'young');
  if (!answer) return undefined;
  s.age = answer;
  if (s.flow === 'age-check') {
    s.flow = null;
    s.state = 'start';
  } else {
    s.state = 'name';
  }
  return 'age';
}

// Settings: change the language or the username later, or go back home.
export function openSettings(s) {
  s.flow = 'settings';
  s.state = 'settings';
}

// The settings buttons shown, in order (ZR-68: ad privacy only where Google
// requires it). Google sign-in was removed in ZR-97.
export function settingsKeys(s) {
  return [
    // No username row: the name is chosen once at the first start (ZR-90).
    'lang', 'sound', // ZR-102
    'recovery', 'restore', 'privacy', ...(s.ads?.privacy ? ['adPrivacy'] : []), 'deleteAccount',
  ];
}

const SETTINGS_ACTIONS = {
  lang: (s) => { s.state = 'lang'; },
  // The sound switch (ZR-102): main.js saves the choice and gives a sample.
  sound: (s) => {
    s.sound = !s.sound;
    return 'sound';
  },
  recovery: (s) => {
    s.state = 'recovery';
    s.recovery = { status: 'loading', code: '' };
    return 'recovery';
  },
  restore: (s) => {
    s.state = 'restore';
    s.restore = { draft: '', status: '' };
  },
  privacy: () => 'privacy',
  adPrivacy: () => 'ad-privacy',
  deleteAccount: (s) => {
    s.state = 'delete';
    s.deletion = { status: '' };
  },
};

// The question before deleting the account (ZR-89): everything goes, it
// cannot be undone. Returns 'delete-account' when confirmed.
export function deletePress(s, point) {
  if (!point || s.deletion.status === 'loading') return undefined;
  if (inRect(point, DELETE_CANCEL)) {
    s.state = 'settings';
    return undefined;
  }
  if (!inRect(point, DELETE_CONFIRM)) return undefined;
  s.deletion.status = 'loading';
  return 'delete-account';
}

export function settingsPress(s, point) {
  if (!point) return undefined;
  const hit = settingsButtons(settingsKeys(s)).find((b) => inRect(point, b.rect));
  if (hit) return SETTINGS_ACTIONS[hit.key](s);
  if (inRect(point, STORE_BACK_BUTTON)) {
    s.flow = null;
    s.state = 'start';
  }
  return undefined;
}

// The recovery code as typed: capitals, never longer than XXXX-XXXX-XXXX.
export function setCodeDraft(s, text) {
  s.restore.draft = text.toUpperCase().slice(0, CODE_LENGTH + 2);
  s.restore.status = '';
}

// Checks the typed code before it goes to the server.
export function confirmRestore(s) {
  if (s.restore.draft.replace(/[^A-Z0-9]/g, '').length !== CODE_LENGTH) {
    s.restore.status = 'restoreInvalid';
    return undefined;
  }
  s.restore.status = 'loading';
  return 'restore';
}

// The recovery screens: show the code, or enter a code from another device.
// Returns 'focus-code' when the code field was tapped, 'restore' to send it.
export function recoveryPress(s, point) {
  if (!point) return undefined;
  if (inRect(point, STORE_BACK_BUTTON)) {
    s.state = 'settings';
    return undefined;
  }
  if (s.state !== 'restore') return undefined;
  if (inRect(point, CODE_FIELD)) return 'focus-code';
  if (inRect(point, CODE_CONFIRM)) return confirmRestore(s);
  return undefined;
}
