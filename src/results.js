// The end of a run (ZR-136): a short scene the player can skip, now and then
// an ad break, then the results with a big "Again" button that starts the
// next run at once. Pure game logic, no drawing or browser code.
//
//   scene    DYING_TIME s without taps (it catches the last panic tap), then
//            a tap skips the rest; over after ENDING_TIME s
//   ad break only when an interstitial is loaded and due (s.adDue, set by
//            main.js): the word "Ad" for AD_NOTICE s, then the ad. There is
//            never a game button on the screen while an ad opens.
//   results  buttons wait RESULT_LOCK s, or AD_LOCK s after an ad
import { DYING_TIME, ENDING_TIME, AD_NOTICE, AD_OPEN_MAX, RESULT_LOCK, AD_LOCK } from './config.js';
import { inRect, RESULT_RETRY, RESULT_HOME, RESULT_DOUBLE } from './ui.js';
import { doubleShown } from './ads.js';
import { reset } from './logic.js';
import { finishLaunch } from './launch.js';
import { afterFirstRun } from './onboarding.js';

export function showResults(s, lock = RESULT_LOCK) {
  s.ending.ad = null;
  s.ending.done = true;
  s.ending.lock = lock;
}

// The scene is over: the ad break when one is due, otherwise the results.
export function finishScene(s) {
  if (s.adDue) s.ending.ad = { status: 'notice', t: AD_NOTICE };
  else showResults(s);
}

// Advances the end of the run by dt seconds. Returns 'show-ad' at the moment
// the interstitial must open.
export function updateResults(s, dt) {
  const e = s.ending;
  if (e.done) {
    e.lock = Math.max(e.lock - dt, 0);
    return undefined;
  }
  if (!e.ad) {
    if (e.t >= ENDING_TIME) finishScene(s);
    return undefined;
  }
  e.ad.t -= dt;
  if (e.ad.t > 0) return undefined;
  if (e.ad.status === 'open') { // nothing opened: the game goes on
    showResults(s);
    return undefined;
  }
  e.ad = { status: 'open', t: AD_OPEN_MAX };
  return 'show-ad';
}

// The ad is gone, or it did not open. Buttons wait a little longer: the
// close button of an ad can be in the same place.
export function endAdBreak(s) {
  if (s.state === 'dead') showResults(s, AD_LOCK);
}

// A tap or key after the last heart. A key on the results means "Again".
export function resultsPress(s, rng, point) {
  const e = s.ending;
  if (!e.done) {
    if (!e.ad && e.t >= DYING_TIME) finishScene(s);
    return undefined;
  }
  if (e.lock > 0) return undefined;
  if (s.flow === 'first-run') { // on to the age and the name (ZR-112)
    reset(s, rng);
    afterFirstRun(s);
    return undefined;
  }
  if (!point || inRect(point, RESULT_RETRY)) {
    reset(s, rng);
    finishLaunch(s); // no start animation: this tap is the first stroke
    return 'swim';
  }
  if (doubleShown(s) && inRect(point, RESULT_DOUBLE)) return 'watch-double'; // ZR-147
  if (inRect(point, RESULT_HOME)) reset(s, rng);
  return undefined;
}
