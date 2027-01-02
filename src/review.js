// Store rating (ZR-134). In the app the official rating window of Google (on
// Android) or Apple (on an iPhone) opens after a new record, only once (ZR-160).
// The store decides whether it really appears and never tells the app; Google
// forbids asking the player anything first, so the game shows no text or
// button of its own. Apple never shows it in TestFlight.
// In a browser there is no plugin and nothing here runs.
import { playsOnline } from './age.js';
import { REVIEW_FIRST_RUNS, REVIEW_HOLD } from './config.js';

// The rating plugin inside the app, or null.
export function reviewPlugin(win) {
  return win.Capacitor?.Plugins?.InAppReview ?? null;
}

// True when a rating may be asked now: a new record, the
// results are on screen, not asked yet at this game over, 13+, online, not
// one of a new player's first runs, and never asked before (ZR-160).
export function reviewDue(win, s) {
  return s.state === 'dead' && s.newBest && Boolean(s.ending?.done) && !s.reviewAsked
    && reviewPlugin(win) !== null && playsOnline(s) && Boolean(s.online)
    && s.runsTotal >= REVIEW_FIRST_RUNS && !s.reviewAt;
}

// Asks the store to show the rating window at time `now` (ms). `save` stores
// s.reviewAt: before the window opens, so closing the app meanwhile does not
// lead to a second request, and again when the request failed (no store, no
// connection). Then it does not count and a next record may try again.
export async function askReview(win, s, now, save) {
  s.reviewAsked = true;
  s.reviewAt = now;
  save();
  s.reviewHold = now + REVIEW_HOLD;
  try {
    await reviewPlugin(win).requestReview();
  } catch {
    s.reviewAt = 0;
    save();
  }
  s.reviewHold = 0;
}

// True while taps wait for the rating window to open.
export const reviewHolds = (s, now) => now < (s.reviewHold ?? 0);
