// Rewarded ads (ZR-14/15). In the Android app the AdMob plugin shows a
// video; when it was watched to the end the server pays the reward: the chest
// on the home screen (AD_DAILY per day, one every AD_COOLDOWN, ZR-67) or the
// credits of a run once more (ZR-147). In a browser, offline, or for players under 13 there are
// no ads at all and the ad buttons are not shown.
import {
  AD_DAILY, AD_DOUBLE_DAILY, AD_COOLDOWN, AD_LIVE, AD_PERSONAL, AD_CONTENT_RATING, AD_TEST_UNIT, AD_LIVE_UNITS, AD_TEST_INTERSTITIAL,
  INTERSTITIAL_EVERY, INTERSTITIAL_GAP, INTERSTITIAL_FIRST_RUNS, INTERSTITIAL_PLAY, INTERSTITIAL_DAILY, WINDOW_HOLD,
} from './config.js';
import { playsOnline } from './age.js';
import { applyServerState } from './sync.js';
import { showToast, readyRevive, declineRevive } from './logic.js';
import { endAdBreak } from './results.js';

// The ad unit for a kind of ad ('credits', 'revive' or 'interstitial'): the
// owner's live unit in the Play Store build, Google's test unit otherwise (ZR-46).
export function adUnit(kind, live = AD_LIVE) {
  if (live) return AD_LIVE_UNITS[kind];
  return kind === 'interstitial' ? AD_TEST_INTERSTITIAL : AD_TEST_UNIT;
}

// The AdMob plugin inside the Android app, or null.
export function adPlugin(win) {
  return win.Capacitor?.Plugins?.AdMob ?? null;
}

// True when an ad button may be shown at all (ads ready, 13+, online).
export function adsShown(s) {
  return Boolean(s.ads?.ready) && playsOnline(s) && Boolean(s.online);
}

// True when an ad can be watched now: shown, ads left today, no waiting
// time (ZR-67) and none running.
export function adAvailable(s) {
  return adsShown(s) && s.ads.left > 0 && !(s.ads.wait > 0) && s.ads.status === 'idle';
}

// True when the results may offer the credits of this run once more for a
// video (ZR-147): the server accepted the run and today's places are left.
export function doubleShown(s) {
  return Boolean(s.double) && adsShown(s) && s.ads.doubles > 0;
}

// The waiting time until the next credit video (ZR-67), from the moment it
// becomes available; kept up to date from the clock, so it also runs on
// while the app is in the background.
export function refreshAdWait(s, now) {
  if (!s.ads?.nextAt) return;
  s.ads.wait = Math.max(s.ads.nextAt - now, 0);
}

// Starts the waiting time after a paid credit video.
export function startAdWait(s, now) {
  s.ads.nextAt = now + AD_COOLDOWN;
  s.ads.wait = AD_COOLDOWN;
}

// Asks Google's EU consent service whether the consent form is needed and
// shows it. Returns whether that step worked, whether Google allows asking for
// ads now (ZR-165) and whether it requires a way to change the choice later
// (ZR-68). A failed step never allows ads. From 13 to 15 (`teen`) no window is
// ever shown. When `mayShow` says no, the form is not opened and `wait` is set.
// The form opens through `show`, so the caller can hold the game meanwhile.
export async function askConsent(admob, teen = false, mayShow = () => true, show = (open) => open()) {
  try {
    let consent = await admob.requestConsentInfo({ tagForUnderAgeOfConsent: teen });
    const needed = !teen && consent?.isConsentFormAvailable && consent.status === 'REQUIRED';
    const privacy = () => !teen && consent?.privacyOptionsRequirementStatus === 'REQUIRED';
    if (needed && !mayShow()) return { ok: false, allowed: false, privacy: privacy(), wait: true };
    if (needed) consent = (await show(() => admob.showConsentForm())) ?? consent; // the answer updates the status
    return { ok: true, allowed: consent?.canRequestAds === true, privacy: privacy() };
  } catch {
    return { ok: false, allowed: false, privacy: false };
  }
}

// Google's plugin loads a window and shows it in one step, which cannot be
// stopped once asked (SD-06). So while `open` runs, taps wait: no run starts
// under a window that is still loading. Never longer than WINDOW_HOLD (a
// window that hangs must not lock the game); `clock` gives the time in ms.
export async function holdWhile(s, clock, open) {
  s.windowHold = clock() + WINDOW_HOLD;
  try {
    return await open();
  } finally {
    s.windowHold = 0;
  }
}

// True while taps wait for a window of Google to open.
export const windowHolds = (s, now) => now < (s.windowHold ?? 0);

// Opens Google's privacy options form, where the player changes the ad
// choice (personalised or not, ZR-68). Afterwards Google is asked again what
// is allowed, and an ad loaded under the old choice is not shown (ZR-165).
// Returns false when the form could not be shown.
export async function openAdPrivacy(win, s, clock = () => Date.now()) {
  const admob = adPlugin(win);
  if (s.age === 'teen') return false;
  try {
    // The form needs Google's information of this start; without internet the
    // earlier one is used.
    await holdWhile(s, clock, async () => {
      await admob.requestConsentInfo({ tagForUnderAgeOfConsent: false }).catch(() => null);
      await admob.showPrivacyOptionsForm();
    });
  } catch {
    return false;
  }
  if (s.ads) s.ads.interstitial = false;
  const consent = await askConsent(admob, false, () => false);
  if (consent.ok) {
    s.adPrivacy = consent.privacy;
    if (s.ads) s.ads.ready = consent.allowed;
  }
  return true;
}

// Consent first (ZR-165): AdMob only starts, and ads are only asked for, once
// Google says that is allowed. Then the number of ads left today and the
// waiting time come from the server. Players under 13 never get here. Returns
// true when ads are ready. Otherwise nothing is set and a later call tries
// again; one attempt runs at a time.
export async function initAds(win, backend, s, now = Date.now(), clock = () => Date.now()) {
  const admob = adPlugin(win);
  if (!admob || !playsOnline(s) || !s.online || s.adsStarting) return false;
  s.adsStarting = true;
  try {
    return await startAds(admob, backend, s, now, clock);
  } finally {
    s.adsStarting = false;
  }
}

async function startAds(admob, backend, s, now, clock) {
  const teen = s.age === 'teen'; // 13 to 15: Google shows no personalised ads (ZR-149)
  // Google's window only opens on the start screen (ZR-165), and no run
  // starts while it loads (SD-06).
  const consent = await askConsent(admob, teen, () => s.state === 'start', (open) => holdWhile(s, clock, open));
  s.adsWaiting = Boolean(consent.wait);
  if (consent.ok || consent.wait) s.adPrivacy = consent.privacy; // also after a refusal
  if (!consent.allowed) return false;
  try {
    await admob.initialize({
      initializeForTesting: !AD_LIVE, maxAdContentRating: AD_CONTENT_RATING, ...(teen ? { tagForUnderAgeOfConsent: true } : {}),
    });
  } catch {
    return false;
  }
  admob.addListener('onRewardedVideoAdReward', () => { s.ads.rewarded = true; });
  // The video is gone from the screen (ZR-79): closed, or it could not be shown.
  const closed = () => s.ads.closed?.();
  admob.addListener('onRewardedVideoAdDismissed', closed);
  admob.addListener('onRewardedVideoAdFailedToShow', closed);
  // An interstitial is gone from the screen, or could not be shown (ZR-136).
  const over = () => endAdBreak(s);
  admob.addListener('interstitialAdDismissed', over);
  admob.addListener('interstitialAdFailedToShow', over);
  const status = await backend.call('ad_status');
  const wait = Math.max(status?.wait ?? 0, 0) * 1000; // the server counts in seconds
  s.ads = {
    ready: true, left: status?.chests ?? AD_DAILY, doubles: status?.doubles ?? AD_DOUBLE_DAILY, status: 'idle', rewarded: false, userId: status?.id ?? null,
    wait, nextAt: now + wait,
  };
  return true;
}

// What every request for an ad says: the unit, a test ad or not, and on iPhone
// that it may not be personalised (ZR-153).
export const adRequest = (kind, live, personal = AD_PERSONAL) => ({ adId: adUnit(kind, live), isTesting: !live, ...(personal ? {} : { npa: true }) });

// The options for one rewarded video. In the Play Store build the player's
// id and the number of the server's grant (ZR-147) go to AdMob, which passes
// them to the server in its signed callback (server-side verification,
// ZR-51). The revive pays nothing, so it has no grant (ZR-69).
export function videoOptions(s, kind, live = AD_LIVE, nonce = null) {
  const options = adRequest(kind, live);
  if (live && s.ads.userId && nonce) options.ssv = { userId: s.ads.userId, customData: nonce };
  return options;
}

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
export const SSV_TRIES = 5; // checks of the server after a watched video
export const SSV_DELAY = 1500; // ms between checks

// Takes over what a server answer says about the videos left and the credits.
function followAds(s, status) {
  if (typeof status?.chests === 'number') s.ads.left = status.chests;
  if (typeof status?.doubles === 'number') s.ads.doubles = status.doubles;
  if (status?.state) applyServerState(s, status.state);
}

// After a watched video in the Play Store build: Google pays the grant
// through the server within seconds; the app checks a few times. Returns the
// server's answer once paid, otherwise null (the credits then show up with
// the next answer of the server).
export async function awaitServerReward(backend, nonce, pause = wait) {
  for (let i = 0; i < SSV_TRIES; i++) {
    await pause(SSV_DELAY);
    const status = await backend.call('ad_grant_status', { p_nonce: nonce });
    if (status?.status === 'granted') return status;
  }
  return null;
}

// Shows one video for credits (ZR-147). The server first keeps a place and
// fixes the amount (the grant). Watched to the end, the grant is paid: in the
// Play Store build Google confirms it to the server (ZR-51), in test builds
// the app asks for it. Closed early: the place is given back. When the player
// went on meanwhile, the video does not open in the middle of a run.
async function watchForCredits(win, backend, s, kind, runId, { live = AD_LIVE, pause = wait, now = () => Date.now() } = {}) {
  const admob = adPlugin(win);
  const { state, ending } = s;
  const failed = () => {
    s.ads.status = 'idle';
    showToast(s, 'adFailed');
    return null;
  };
  s.ads.status = 'loading';
  s.ads.rewarded = false;
  const grant = await backend.call('begin_ad', { p_kind: kind, p_run_id: runId });
  if (!grant?.nonce) {
    followAds(s, grant);
    return failed();
  }
  const { nonce, amount: n } = grant;
  const release = () => backend.call('release_ad', { p_nonce: nonce });
  try {
    await admob.prepareRewardVideoAd(videoOptions(s, 'credits', live, nonce));
  } catch {
    release();
    return failed();
  }
  const stayed = s.state === state && s.ending === ending;
  const rewarded = stayed && await playUntilClosed(admob, s);
  s.ads.status = 'idle';
  if (!rewarded) {
    release();
    return null;
  }
  if (kind === 'chest') startAdWait(s, now()); // from the video on, paid or not (ZR-67)
  else s.double = null; // a run is doubled once
  adSeen(s, now()); // no interstitial right after it (ZR-127)
  const paid = live ? await awaitServerReward(backend, nonce, pause) : await backend.call('claim_ad_grant', { p_nonce: nonce });
  followAds(s, paid);
  if (paid?.status === 'granted') showToast(s, 'adReward', { n });
  else showToast(s, live ? 'adPending' : 'adFailed', { n });
  return paid;
}

// The chest on the home screen: a fixed AD_REWARD.
export async function watchAd(win, backend, s, options) {
  return adAvailable(s) ? watchForCredits(win, backend, s, 'chest', null, options) : null;
}

// The credits of the run that just ended once more, on the results.
export async function watchDouble(win, backend, s, options) {
  return doubleShown(s) && s.ads.status === 'idle'
    ? watchForCredits(win, backend, s, 'double', s.double.runId, options) : null;
}

// A short countdown such as 24:13 (minutes and seconds), for the waiting
// time before the next credit video (ZR-67).
export function formatWait(ms) {
  const total = Math.max(Math.ceil(ms / 1000), 0);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

// Interstitial (ZR-127). Every finished run counts: the game overs since the
// last ad, the seconds played since then (ZR-136) and the runs in total.
export function countRun(s) {
  s.adRuns += 1;
  s.adPlay += Math.floor(s.playTime);
  s.runsTotal += 1;
}

// An ad of any kind was shown: the counts since the last ad start again.
export function adSeen(s, now) {
  s.adRuns = 0;
  s.adPlay = 0;
  s.lastAdAt = now;
}

// A new day (UTC): the numbers per day start again (ZR-136).
export function rollAdDay(s, now) {
  const day = Math.floor(now / (24 * 60 * 60 * 1000));
  if (s.adDay === day) return;
  s.adDay = day;
  s.adToday = 0;
  s.revivesToday = 0;
}

// True when an interstitial may be shown now (time `now` in ms): ads shown at
// all, none running, at least INTERSTITIAL_EVERY game overs since the last
// ad and INTERSTITIAL_PLAY seconds of play, not in a new player's first runs,
// INTERSTITIAL_GAP since the last ad of any kind, fewer than
// INTERSTITIAL_DAILY today and not after a new record (ZR-136).
export function interstitialDue(s, now) {
  return adsShown(s) && s.ads.status === 'idle' && s.adRuns >= INTERSTITIAL_EVERY
    && s.runsTotal >= INTERSTITIAL_FIRST_RUNS && now - s.lastAdAt >= INTERSTITIAL_GAP
    && s.adPlay >= INTERSTITIAL_PLAY && s.adToday < INTERSTITIAL_DAILY && !s.newBest;
}

// True when a loaded interstitial can open now, without waiting (ZR-136).
export const interstitialReady = (s, now) => Boolean(s.ads?.interstitial) && interstitialDue(s, now);

// Loads the interstitial in advance at game over, when it is due. It shows
// at this game over when it is there in time, otherwise at a next one.
// Returns true when one is loaded.
export async function prepareInterstitial(win, s, now, live = AD_LIVE) {
  if (s.ads?.interstitial || !interstitialDue(s, now)) return false;
  try {
    await adPlugin(win).prepareInterstitial(adRequest('interstitial', live));
  } catch {
    return false;
  }
  s.ads.interstitial = true;
  return true;
}

// Shows the loaded interstitial in the ad break after a run (ZR-136). Shown:
// the counts start again; the results follow when the ad is closed. It
// failed: the results follow at once. Returns true when it was shown.
export async function showInterstitial(win, s, now) {
  s.ads.interstitial = false;
  try {
    await adPlugin(win).showInterstitial();
  } catch {
    endAdBreak(s);
    return false;
  }
  adSeen(s, now);
  s.adToday += 1;
  return true;
}

// Shows a prepared video and waits until it is gone from the screen (ZR-79).
// The plugin answers showRewardVideoAd() as soon as the reward is earned,
// while the video is still on screen, and never when it is closed early;
// only the Dismissed (or FailedToShow) event says the game is visible again.
// Resolves with true when the reward was earned.
export function playUntilClosed(admob, s) {
  return new Promise((resolve) => {
    const done = () => {
      s.ads.closed = null;
      resolve(s.ads.rewarded);
    };
    s.ads.closed = done;
    admob.showRewardVideoAd().then((item) => { if (item?.amount) s.ads.rewarded = true; }, done);
  });
}

// The revive video (ZR-69). Watched to the end: once the video is closed the
// question waits for a tap, then the run goes on with 1 heart (ZR-79).
// Closed early or not available: the run ends. Pays no credits and does not
// count towards the daily credit videos or their waiting time.
// Returns 'revived' or null.
export async function watchReviveAd(win, s, live = AD_LIVE, now = () => Date.now()) {
  const admob = adPlugin(win);
  s.ads.status = 'loading';
  s.ads.rewarded = false;
  let rewarded = false;
  try {
    await admob.prepareRewardVideoAd(videoOptions(s, 'revive', live));
    rewarded = await playUntilClosed(admob, s);
  } catch {
    rewarded = false;
  }
  s.ads.status = 'idle';
  if (!rewarded) {
    declineRevive(s);
    return null;
  }
  adSeen(s, now()); // no interstitial right after it (ZR-127)
  s.revivesToday += 1;
  readyRevive(s);
  return 'revived';
}
