// The age question (ZR-149): the year of birth on a keypad, without saying
// what depends on it. Only when the year alone leaves it open is the month
// asked too. The game keeps the age group and nothing else. Pure logic; the
// date of today comes from main.js.
import { ageKeyHit, monthHit } from './ui.js';

export const MIN_ONLINE_AGE = 13; // younger: no account, no ads, nothing goes to the server (ZR-25)
export const ADULT_ADS_AGE = 16; // from 13 to 15: only ads that are not personalised
export const OLDEST = 110; // an earlier year is a typing mistake

// 'young', 'teen' or 'ok'.
export function ageGroup(age) {
  if (age < MIN_ONLINE_AGE) return 'young';
  return age < ADULT_ADS_AGE ? 'teen' : 'ok';
}

// May this player use the online functions (account, leaderboards, ads)?
export const playsOnline = (s) => s.age === 'ok' || s.age === 'teen';

// The group for a year of birth, or null when the month decides. In the
// month of the birthday itself the player counts as not having had it yet.
export function groupFor(today, year, month = null) {
  const age = today.getFullYear() - year;
  if (month !== null) return ageGroup(today.getMonth() > month ? age : age - 1);
  return ageGroup(age) === ageGroup(age - 1) ? ageGroup(age) : null;
}

export const emptyBirth = () => ({ year: '', month: false, error: false });

// A tap on the age screen. Returns 'young', 'teen' or 'ok' once it is known.
export function birthPress(s, point) {
  const { birth, today } = s;
  if (birth.month) {
    const month = monthHit(point);
    return month === null ? null : groupFor(today, Number(birth.year), month);
  }
  const key = ageKeyHit(point);
  if (key === null) return null;
  birth.error = false;
  if (key === 'back') birth.year = birth.year.slice(0, -1);
  else if (key !== 'ok') birth.year = (birth.year + key).slice(0, 4);
  else return confirmYear(s);
  return null;
}

function confirmYear({ birth, today }) {
  const year = Number(birth.year);
  const now = today.getFullYear();
  if (birth.year.length < 4 || year > now || year < now - OLDEST) {
    birth.error = true;
    return null;
  }
  const group = groupFor(today, year);
  birth.month = group === null;
  return group;
}
