// Vibration (ZR-148): off until the player switches it on. A short buzz for
// what matters and never for swim taps or shots, so it stays special. Uses
// the browser's vibration (also inside the Android app, which has the
// permission for it); a device without it has no switch. The window is passed in.

// Vibrate and pause in ms, by kind.
export const BUZZES = {
  slip: [10], // a slipstream
  hit: [35], // a heart lost
  last: [50, 60, 80], // the last heart
  record: [20, 40, 20, 40, 60], // a run that ends with a new record
};
export const BUZZ_GAP = 120; // ms between the start of two buzzes; a record always comes through

export const canVibrate = (win) => typeof win.navigator?.vibrate === 'function';

// Buzzes for `kind` when that is switched on. Returns whether it did.
export function buzz(win, s, kind, now) {
  if (!s.vibration || !BUZZES[kind] || !canVibrate(win)) return false;
  if (kind !== 'record' && now - (s.buzzAt ?? -BUZZ_GAP) < BUZZ_GAP) return false;
  s.buzzAt = now;
  win.navigator.vibrate(BUZZES[kind]);
  return true;
}
