// Persistence of the best score and the credit balance. Every access is
// guarded: storage can be missing (private mode, blocked site data) or throw.
import { TERMS_VERSION, TERMS_ASK_FROM } from './config.js';

export const BEST_KEY = 'zzr-best';
export const CREDITS_KEY = 'zzr-credits';
export const OWNED_KEY = 'zzr-owned';
export const EQUIPPED_KEY = 'zzr-equipped';
export const LANG_KEY = 'zzr-lang';
export const NAME_KEY = 'zzr-name';
export const ONBOARDED_KEY = 'zzr-onboarded';
// 'young' (under 13), 'teen' (13 to 15) or 'adult' (ZR-149). An earlier 'ok'
// only said 13 or older, so those players get the question once more.
export const AGE_KEY = 'zzr-age';
const AGES = { young: 'young', teen: 'teen', adult: 'ok' };
export const AD_RUNS_KEY = 'zzr-ad-runs'; // game overs since the last interstitial (ZR-127)
export const RUNS_TOTAL_KEY = 'zzr-runs-total'; // runs finished in total (ZR-127)
export const LAST_AD_KEY = 'zzr-last-ad'; // time of the last ad of any kind, in ms (ZR-127)
export const AD_PLAY_KEY = 'zzr-ad-play'; // seconds played since the last ad (ZR-136)
export const AD_DAY_KEY = 'zzr-ad-day'; // the day the two numbers below belong to (ZR-136)
export const AD_TODAY_KEY = 'zzr-ad-today'; // interstitials shown that day
export const REVIVES_TODAY_KEY = 'zzr-revives-today'; // revives used that day
export const REVIEW_KEY = 'zzr-review'; // time the store rating was asked, in ms (ZR-134)
export const SOUND_KEY = 'zzr-sound'; // '0' when the sound is switched off (ZR-102)
export const CONTRAST_KEY = 'zzr-contrast'; // '1' when high contrast is switched on (ZR-137)
export const AMBIENCE_KEY = 'zzr-ambience'; // '1' when the underwater murmur is switched on (ZR-148)
export const VIBRATION_KEY = 'zzr-vibration'; // '1' when vibration is switched on (ZR-148)
export const ROLE_KEY = 'zzr-role'; // the role of the buddies (ZR-139)
export const RUNS_KEY = 'zzr-waiting-runs'; // finished runs the server has not confirmed yet (ZR-135)
export const PRICES_KEY = 'zzr-prices'; // the price list this phone knows: '2' since ZR-144
export const HIDDEN_KEY = 'zzr-hidden-names'; // usernames this player reported (ZR-152)
export const TERMS_KEY = 'zzr-terms'; // the accepted terms: version and date (ZR-165)
export const AD_CHOICE_KEY = 'zzr-ad-choice'; // '1' when Google requires the ad choices button (ZR-165)
export const ERASE_KEY = 'zzr-erase'; // '1' when the device must be erased at the next start (SD-07)

export function getStorage(win) {
  try {
    return win.localStorage;
  } catch (e) {
    return null;
  }
}

// A stored whole number that is never negative; 0 when missing or invalid.
export function loadCount(storage, key) {
  try {
    const n = Math.floor(+storage.getItem(key));
    return n > 0 ? n : 0;
  } catch (e) {
    return 0;
  }
}

export function saveValue(storage, key, value) {
  try {
    storage.setItem(key, value);
  } catch (e) {
    // Ignore: the value simply is not remembered.
  }
}

// Every key the game stores on the device (ZR-89), the login included
// ('zzr-session', see backend.js).
export const ALL_KEYS = [
  BEST_KEY, CREDITS_KEY, OWNED_KEY, EQUIPPED_KEY, LANG_KEY, NAME_KEY, ONBOARDED_KEY, AGE_KEY, AD_RUNS_KEY, RUNS_TOTAL_KEY,
  LAST_AD_KEY, AD_PLAY_KEY, AD_DAY_KEY, AD_TODAY_KEY, REVIVES_TODAY_KEY, REVIEW_KEY, SOUND_KEY, CONTRAST_KEY,
  AMBIENCE_KEY, VIBRATION_KEY, ROLE_KEY, RUNS_KEY, PRICES_KEY, HIDDEN_KEY, TERMS_KEY, AD_CHOICE_KEY, ERASE_KEY, 'zzr-session',
];

// Forgets everything the game stored on this device (ZR-89).
export function clearAll(storage) {
  for (const key of ALL_KEYS) {
    try {
      storage.removeItem(key);
    } catch (e) {
      // Ignore: nothing stored, or storage blocked.
    }
  }
}

export const loadBest = (storage) => loadCount(storage, BEST_KEY);
export const saveBest = (storage, value) => saveValue(storage, BEST_KEY, value);
export const loadCredits = (storage) => loadCount(storage, CREDITS_KEY);
export const saveCredits = (storage, value) => saveValue(storage, CREDITS_KEY, value);
// The interstitial counts and the time of the last ad (ZR-127).
export function loadAdState(storage) {
  return {
    adRuns: loadCount(storage, AD_RUNS_KEY),
    runsTotal: loadCount(storage, RUNS_TOTAL_KEY),
    lastAdAt: loadCount(storage, LAST_AD_KEY),
    adPlay: loadCount(storage, AD_PLAY_KEY),
    adDay: loadCount(storage, AD_DAY_KEY),
    adToday: loadCount(storage, AD_TODAY_KEY),
    revivesToday: loadCount(storage, REVIVES_TODAY_KEY),
  };
}
export function saveAdState(storage, s) {
  saveValue(storage, AD_RUNS_KEY, s.adRuns);
  saveValue(storage, RUNS_TOTAL_KEY, s.runsTotal);
  saveValue(storage, LAST_AD_KEY, s.lastAdAt);
  saveValue(storage, AD_PLAY_KEY, s.adPlay);
  saveValue(storage, AD_DAY_KEY, s.adDay);
  saveValue(storage, AD_TODAY_KEY, s.adToday);
  saveValue(storage, REVIVES_TODAY_KEY, s.revivesToday);
}

// When a Google Play rating was last asked (ZR-134); 0 when never.
export const loadReviewAt = (storage) => loadCount(storage, REVIEW_KEY);
export const saveReviewAt = (storage, time) => saveValue(storage, REVIEW_KEY, time);

// A stored list of strings; [] when missing or invalid.
export function loadList(storage, key) {
  try {
    const list = JSON.parse(storage.getItem(key));
    return Array.isArray(list) ? list.filter((v) => typeof v === 'string') : [];
  } catch (e) {
    return [];
  }
}

export const loadOwned = (storage) => loadList(storage, OWNED_KEY);
export const saveOwned = (storage, ids) => saveValue(storage, OWNED_KEY, JSON.stringify(ids));

export const loadHidden = (storage) => loadList(storage, HIDDEN_KEY);
export const saveHidden = (storage, names) => saveValue(storage, HIDDEN_KEY, JSON.stringify(names));

// A stored plain object; {} when missing or invalid.
export function loadObject(storage, key) {
  try {
    const value = JSON.parse(storage.getItem(key));
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch (e) {
    return {};
  }
}

export const loadEquipped = (storage) => loadObject(storage, EQUIPPED_KEY);
export const saveEquipped = (storage, eq) => saveValue(storage, EQUIPPED_KEY, JSON.stringify(eq));

// A stored text; '' when missing.
export function loadText(storage, key) {
  try {
    return storage.getItem(key) ?? '';
  } catch (e) {
    return '';
  }
}

// A switch that is on unless it was stored as off ('0'), ZR-102.
export const loadSwitch = (storage, key) => loadText(storage, key) !== '0';
// A switch that is off until the player switches it on (ZR-137).
export const loadOption = (storage, key) => loadText(storage, key) === '1';
export const saveSwitch = (storage, key, on) => saveValue(storage, key, on ? '1' : '0');

export const loadLang = (storage) => loadText(storage, LANG_KEY);
export const saveLang = (storage, lang) => saveValue(storage, LANG_KEY, lang);

// Whether version `v` (such as '1.2') is `from` or later.
export function versionFrom(v, from) {
  const [a, b] = [v, from].map((x) => String(x).split('.').map(Number));
  return a[0] > b[0] || (a[0] === b[0] && a[1] >= b[1]);
}

// The agreement to the terms (ZR-165), kept on the device only.
export function loadAgreed(storage, from = TERMS_ASK_FROM) {
  const { v } = loadObject(storage, TERMS_KEY);
  return v !== undefined && versionFrom(v, from);
}
export const saveAgreed = (storage, date) => saveValue(storage, TERMS_KEY, JSON.stringify({ v: TERMS_VERSION, at: date.toISOString() }));

// The player profile: username, whether the first-launch screens were done,
// the answer to the age question ('' when not asked yet), the agreement to
// the terms and whether a run was ever finished.
export function loadProfile(storage) {
  return {
    name: loadText(storage, NAME_KEY),
    onboarded: loadText(storage, ONBOARDED_KEY) === '1',
    age: AGES[loadText(storage, AGE_KEY)] ?? '',
    agreed: loadAgreed(storage),
    played: loadCount(storage, RUNS_TOTAL_KEY) > 0,
  };
}
export const saveAge = (storage, age) => saveValue(storage, AGE_KEY, age === 'ok' ? 'adult' : age);
export const saveName = (storage, name) => saveValue(storage, NAME_KEY, name);
export const saveOnboarded = (storage) => saveValue(storage, ONBOARDED_KEY, '1');
