// Browser wiring: canvas scaling, input and the animation loop.
// All browser objects are passed in, so this module is unit testable too.
import { connectApp } from './app.js';
import {
  initAds, watchAd, watchDouble, refreshAdWait, openAdPrivacy, watchReviveAd, countRun, rollAdDay, prepareInterstitial, interstitialReady,
  showInterstitial, windowHolds,
} from './ads.js';
import { reviewDue, askReview, reviewHolds } from './review.js';
import { VERSION, W, H, MAX_DPR, MAX_DT, GAME_NAME, WEB_URL, PLAY_URL, APP_STORE_URL } from './config.js';
import { createGame, press, update, isPressKey, showToast } from './logic.js';
import { newRole, normalizeRole } from './roles.js';
import { draw, drawWait } from './render.js';
import {
  getStorage, clearAll, loadBest, saveBest, loadCredits, saveCredits, loadOwned, saveOwned, loadEquipped, saveEquipped,
  loadLang, saveLang, loadProfile, saveName, saveOnboarded, saveAge, loadAdState, saveAdState,
  loadReviewAt, saveReviewAt,
  loadSwitch, loadOption, saveSwitch, SOUND_KEY, CONTRAST_KEY, AMBIENCE_KEY, VIBRATION_KEY, ROLE_KEY, loadText, saveValue, PRICES_KEY,
  loadHidden, saveHidden, AD_CHOICE_KEY, ERASE_KEY,
  saveAgreed, loadAgreed,
} from './storage.js';
import { refundFor } from './shop.js';
import { createFeedback } from './sound.js';
import { buzz, canVibrate } from './haptics.js';
import { setNameDraft, confirmName, setCodeDraft, confirmRestore, NAME_MAX } from './onboarding.js';
import { setFriendDraft, confirmFriend, FRIEND_CODE_LENGTH } from './friends.js';
import { scrollLeaderboard, listPress } from './leaderboard.js';

import { isLanguage, detectLanguage, formatNumber, t } from './i18n.js';
import { createBackend, syncProfile } from './backend.js';
import {
  connect, checkName, deleteAccount, submitRuns, buyOnServer, equipOnServer, fetchRecoveryCode, restoreAccount, fetchLeaderboard,
  addFriend, acceptInvite, claimRewards, claimDaily, claimGoals, tellRefund, sendReport,
} from './sync.js';
import { loadRuns, saveRuns, queueRun, waitingCredits } from './queue.js';
import { playsOnline } from './age.js';

// Fonts stored next to index.html (ZR-35), loaded in the background. Canvas
// text uses them as soon as they are ready; until then the system font.
export const FONT_FILES = [{ family: 'Lucky', url: 'fonts/LuckiestGuy-Regular.ttf' }];

export function loadFonts(win) {
  if (!win.FontFace || !win.document?.fonts) return Promise.resolve([]);
  return Promise.all(FONT_FILES.map((f) => new win.FontFace(f.family, `url(${f.url})`).load()
    .then((face) => {
      win.document.fonts.add(face);
      return face;
    })
    .catch(() => null)));
}

// The friend code of a share link (?friend=CODE), or null (ZR-21).
export function inviteCode(win) {
  const code = new URLSearchParams(win.location?.search ?? '').get('friend')?.toUpperCase() ?? '';
  return new RegExp(`^[A-Z0-9]{${FRIEND_CODE_LENGTH}}$`).test(code) ? code : null;
}

// True inside the Android app (Capacitor), false in a browser (ZR-40).
export function isApp(win) {
  return win.Capacitor?.isNativePlatform?.() === true;
}

// What goes along with a report (ZR-152): the version, the device kind and
// when the last ad was shown. Nothing about the player.
export function reportDetails(win, s) {
  const ad = s.lastAdAt ? new Date(s.lastAdAt).toISOString() : '-';
  return `${VERSION} ${win.Capacitor?.getPlatform?.() ?? 'web'} last ad ${ad}`;
}

// The privacy page or the terms (ZR-151): in the app the public page, opened outside the app.
export function pageUrl(win, page) {
  return isApp(win) ? `${WEB_URL}${page}` : page;
}

// Shares the invite (ZR-82): the friend code and the Google Play link,
// never the web version. In the app the phone's share sheet of the Share
// plugin; in a browser its share sheet. Without one, or when it fails, the
// text is copied; when copying is not allowed either, the panel shows the
// code to pass on by hand (ZR-86), so "Delen" never ends in only an error.
// A cancelled share sheet is not an error. The friends panel shows the result.
const cancelled = (e) => /cancel|abort/i.test(`${e?.name ?? ''} ${e?.message ?? ''}`);

// The older way of copying, for pages without clipboard permission: select
// the text in a hidden field and copy it. Returns true when it worked.
export function copyByCommand(doc, text) {
  if (!doc?.createElement || !doc.execCommand) return false;
  const field = doc.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  Object.assign(field.style, { position: 'fixed', top: '0', left: '0', opacity: '0' });
  doc.body.appendChild(field);
  let copied = false;
  try {
    field.select();
    copied = doc.execCommand('copy') === true;
  } catch (e) {
    copied = false;
  }
  field.remove();
  return copied;
}

// Copies the text: the clipboard first, then the older way. True when copied.
export async function copyText(win, text) {
  try {
    await win.navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    return copyByCommand(win.document, text);
  }
}

// Opens a share sheet when there is one. Returns 'shared', 'cancelled' or
// null (no share sheet, or it failed).
async function openShareSheet(win, s, text, url) {
  const plugin = win.Capacitor?.Plugins?.Share;
  const link = url ? { url } : {};
  try {
    if (plugin) {
      await plugin.share({ title: GAME_NAME, text, ...link, dialogTitle: t(s.lang, 'shareInvite') });
      return 'shared';
    }
    if (win.navigator?.share) {
      await win.navigator.share({ title: GAME_NAME, text, ...link });
      return 'shared';
    }
  } catch (e) {
    if (cancelled(e)) return 'cancelled';
  }
  return null;
}

// The text and the link of the invite: on iPhone the App Store and never
// Google Play (ZR-153); no link as long as the app is not in the App Store.
export function inviteFor(win) {
  return win.Capacitor?.getPlatform?.() === 'ios' ? { key: 'shareTextIos', url: APP_STORE_URL } : { key: 'shareText', url: PLAY_URL };
}

export async function shareInvite(win, s) {
  if (!s.friendCode) {
    s.friends.status = 'offline';
    return;
  }
  const { key, url } = inviteFor(win);
  const text = t(s.lang, key, { code: s.friendCode });
  if (await openShareSheet(win, s, text, url)) {
    s.friends.status = '';
    return;
  }
  s.friends.status = (await copyText(win, `${text} ${url}`.trim())) ? 'linkCopied' : 'shareManual';
}

// The text field is shared by the name, recovery code and friend code
// screens: what typing and Enter do per screen.
const TEXT_FIELDS = {
  restore: { set: setCodeDraft, confirm: confirmRestore },
  leaderboard: { set: setFriendDraft, confirm: confirmFriend }, // friends tab (ZR-82)
};
const NAME_FIELD_MODE = { set: setNameDraft, confirm: confirmName };
export const fieldMode = (state) => TEXT_FIELDS[state] ?? NAME_FIELD_MODE;

// The text of the field per screen, after the screen cleaned it up.
const FIELD_TEXT = {
  name: (s) => s.nameDraft,
  restore: (s) => s.restore.draft,
  leaderboard: (s) => s.friends.draft,
};
// Only these screens have a text field; elsewhere the phone keyboard never
// shows (ZR-42).
export const TEXT_STATES = Object.keys(FIELD_TEXT);

// True while the screen shows a text field; on the leaderboard only the
// friends tab has one (ZR-82).
export function hasTextField(s) {
  if (s.state === 'leaderboard') return s.leaderboard.tab === 'friends';
  return TEXT_STATES.includes(s.state);
}

// The privacy policy (ZR-25), next to index.html.
export const PRIVACY_URL = 'privacy.html';
// The terms of service (ZR-151), next to it.
export const TERMS_URL = 'terms.html';
// The languages of each page; other players get the English part.
const PAGE_LANGUAGES = { [PRIVACY_URL]: ['nl', 'fr', 'en'], [TERMS_URL]: ['nl', 'fr', 'en'] };
const PAGE_TITLES = { [PRIVACY_URL]: 'privacy', [TERMS_URL]: 'terms' };

// The privacy page or the terms shown inside the game (ZR-42, ZR-151): a
// full-screen frame with the bundled page and a back button. It
// works the same in the app, where opening a link did nothing, and in a browser.
export function makePageView(doc, page, lang, onClose) {
  const view = doc.createElement('div');
  Object.assign(view.style, {
    position: 'fixed', inset: '0', zIndex: '10', display: 'flex', flexDirection: 'column',
    background: '#0b1d3a', padding: 'env(safe-area-inset-top) 0 env(safe-area-inset-bottom)',
  });
  const frame = doc.createElement('iframe');
  frame.src = `${page}#${PAGE_LANGUAGES[page].includes(lang) ? lang : 'en'}`;
  frame.title = t(lang, PAGE_TITLES[page]);
  Object.assign(frame.style, { flex: '1', width: '100%', border: '0' });
  const back = doc.createElement('button');
  back.textContent = t(lang, 'back');
  Object.assign(back.style, {
    margin: '12px auto', padding: '10px 40px', border: '0', borderRadius: '10px',
    background: '#ffcc4d', color: '#0b1d3a', font: 'bold 16px system-ui, sans-serif',
  });
  back.addEventListener('click', onClose);
  view.appendChild(frame);
  view.appendChild(back);
  doc.body.appendChild(view);
  return view;
}

// The stored language, otherwise the browser's language if supported, otherwise English.
export function startLanguage(stored, win) {
  return isLanguage(stored) ? stored : detectLanguage(win.navigator?.language);
}

// The invisible text field for the username; null without a document.
export function makeNameInput(doc) {
  if (!doc) return null;
  const input = doc.createElement('input');
  input.type = 'text';
  input.maxLength = NAME_MAX;
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.inputMode = 'text';
  input.enterKeyHint = 'done';
  input.setAttribute('aria-label', 'username');
  input.setAttribute('dir', 'ltr');
  // No suggestions, autocorrect or capitals from the phone keyboard (ZR-42).
  input.setAttribute('autocapitalize', 'off');
  input.setAttribute('autocorrect', 'off');
  Object.assign(input.style, {
    // A normal-sized but invisible field: a 1 px field confuses phone keyboards.
    position: 'fixed', left: '0', top: '0', width: '100%', height: '40px', opacity: '0',
    fontSize: '16px', pointerEvents: 'none', color: 'transparent', caretColor: 'transparent', border: '0',
  });
  doc.body.appendChild(input);
  return input;
}

// A finger may move this much (game pixels) and still count as a tap (ZR-152).
export const TAP_SLOP = 8;
// A run from its start animation to its results.
const RUN_STATES = ['launch', 'play', 'revive', 'dead'];

export function start({
  canvas, win, storage = getStorage(win), rng = Math.random,
  backend = createBackend({ fetch: win.fetch?.bind(win), storage }), clock = () => new Date(),
}) {
  const ctx = canvas.getContext('2d');
  // A deletion that erased the device but was closed before the restart (SD-07).
  if (loadText(storage, ERASE_KEY)) clearAll(storage);

  // Support high-resolution screens
  function fitDPR() {
    const dpr = Math.min(win.devicePixelRatio || 1, MAX_DPR);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  fitDPR();
  win.addEventListener('resize', fitDPR);
  const fonts = loadFonts(win);

  const s = createGame(
    rng, loadBest(storage), loadCredits(storage), loadOwned(storage), loadEquipped(storage),
    startLanguage(loadLang(storage), win), loadProfile(storage),
  );
  s.pendingFriend = inviteCode(win);
  Object.assign(s, loadAdState(storage)); // the interstitial counts (ZR-127)
  s.reviewAt = loadReviewAt(storage); // the only rating request (ZR-134, ZR-160)
  s.hiddenNames = loadHidden(storage); // reported usernames (ZR-152)
  s.adPrivacy = s.age !== 'teen' && loadOption(storage, AD_CHOICE_KEY); // ZR-165
  s.runs = loadRuns(storage); // finished runs waiting for the server (ZR-135)
  // Sound effects (ZR-102), as switched in the settings.
  s.sound = loadSwitch(storage, SOUND_KEY);
  s.contrast = loadOption(storage, CONTRAST_KEY); // ZR-137
  s.ambience = loadOption(storage, AMBIENCE_KEY); // ZR-148
  s.vibration = loadOption(storage, VIBRATION_KEY);
  s.vibrates = canVibrate(win);
  s.role = normalizeRole(s, loadText(storage, ROLE_KEY)); // ZR-139
  // Cheaper items (ZR-144): players under 13 have no server, so the phone
  // pays the difference back, once.
  if (loadText(storage, PRICES_KEY) !== '2') {
    const n = s.age === 'young' ? refundFor(s.owned) : 0;
    if (n) {
      s.credits += n;
      saveCredits(storage, s.credits);
      showToast(s, 'priceRefund', { n: formatNumber(s.lang, n) });
    }
    saveValue(storage, PRICES_KEY, '2');
  }
  const feedback = createFeedback(win, rng);
  // The waiting time until the next credit video follows the clock (ZR-67).
  function followClock() {
    s.today = clock();
    refreshAdWait(s, clock().getTime());
    rollAdDay(s, clock().getTime());
  }
  followClock();

  // Keeps the local copy of the progress in line with the game state.
  function saveProgress() {
    saveCredits(storage, s.credits);
    saveBest(storage, s.best);
    saveOwned(storage, s.owned);
    saveEquipped(storage, s.equipped);
  }

  // The waiting runs (ZR-135) are stored at every change, together with the
  // credits and the record they belong to.
  function saveWaiting() {
    saveRuns(storage, s);
  }
  // Sends the waiting runs; without a connection it first tries to connect.
  async function sendRuns() {
    if (!s.online) return whenConnected();
    const result = await submitRuns(backend, s, saveWaiting);
    followServer(result);
    return goals();
  }

  // Connects to the server in the background; the game never waits. Once
  // connected the server's progress is used and saved locally.
  // The connection attempt in progress, so a screen that needs the server
  // can wait for it instead of saying "no connection" (ZR-106).
  let connecting = null;
  function goOnline() {
    // Nothing goes to the server before the terms are accepted (ZR-165).
    if (!s.agreed) return Promise.resolve();
    const attempt = connect(backend, s, saveWaiting);
    connecting = attempt;
    attempt.then(() => { if (connecting === attempt) connecting = null; });
    return attempt.then(async (state) => {
      if (!state) return;
      followServer({ state });
      followServer(await submitRuns(backend, s, saveWaiting)); // what was played offline (ZR-135)
      // An invite link adds the friend once online; then the link is cleaned up.
      if (await acceptInvite(backend, s)) win.history?.replaceState(null, '', win.location.pathname);
      // Rewards for friends who became active (ZR-22).
      const rewards = await claimRewards(backend, s);
      if (rewards?.length) await connect(backend, s, saveWaiting).then((fresh) => followServer({ state: fresh }));
      await tellRefund(backend, s); // cheaper items (ZR-144)
      followServer(await claimDaily(backend, s)); // daily reward (ZR-23)
      await goals();
      await startAds(); // rewarded ads in the app (ZR-14)
    });
  }
  const time = () => clock().getTime();
  // Ads that did not start (no consent answer yet, ZR-165) are tried again.
  async function startAds() {
    if (!s.ads) await initAds(win, backend, s, clock().getTime(), time);
    saveAdChoice();
  }
  // Whether the ad choices button is needed (ZR-68) is kept, so it is there
  // too when Google cannot be asked (ZR-165).
  function saveAdChoice() {
    saveSwitch(storage, AD_CHOICE_KEY, s.adPrivacy);
  }
  const ready = goOnline();
  // Back online (ZR-135); a consent form never opens in the middle of a run.
  win.addEventListener('online', () => {
    if (!s.online) whenConnected();
    else if (s.state !== 'play' && s.state !== 'revive') startAds();
  });
  // Waits for the attempt in progress, or tries once more when there is none.
  function whenConnected() {
    if (!connecting) goOnline();
    return connecting;
  }

  // Saves the progress locally when the server sent its new state.
  function followServer(result) {
    if (result?.state) saveProgress();
  }

  // Checks the missions and the tasks of today (ZR-146) and saves what they paid.
  function goals() {
    return claimGoals(backend, s).then(followServer);
  }

  // A hidden text field, so phones open their keyboard for the username.
  const input = makeNameInput(win.document);
  // The same field is used for the recovery code on the restore screen.
  // Puts the cursor at the end of the field, where the screen shows it.
  function cursorToEnd() {
    const end = input.value.length;
    input.setSelectionRange?.(end, end);
  }
  // Typing: the screen takes the text. While the phone keyboard is still
  // composing a word the field is left alone; changing it then would move the
  // cursor to the start, so letters came out right to left (ZR-42). Only when
  // the screen cleaned the text up (e.g. capitals in a code) the field
  // follows, with the cursor at the end.
  function onType(e) {
    fieldMode(s.state).set(s, input.value);
    if (e?.isComposing) return;
    const shown = FIELD_TEXT[s.state]?.(s);
    if (shown === undefined || shown === input.value) return;
    input.value = shown;
    cursorToEnd();
  }
  input?.addEventListener('input', onType);
  input?.addEventListener('compositionend', onType);
  // The privacy page or the terms in the game; without a document (tests) in a new tab.
  let pageView = null;
  function showPage(page) {
    if (!win.document) {
      win.open?.(pageUrl(win, page), '_blank', 'noopener');
      return;
    }
    pageView = makePageView(win.document, page, s.lang, closePage);
    s.pageOpen = true;
  }
  function closePage() {
    pageView?.remove();
    pageView = null;
    s.pageOpen = false;
  }
  // Opens the phone keyboard on the field with the screen's text.
  function focusField(text) {
    input.value = text;
    input.focus();
    cursorToEnd();
  }
  // Hides the phone keyboard once the screen has no text field (ZR-42).
  function hideKeyboard() {
    if (input && win.document.activeElement === input && !hasTextField(s)) input.blur();
  }
  input?.addEventListener('keydown', (e) => {
    // Keys typed in the text field never reach the game itself.
    e.stopPropagation();
    if (e.key === 'Enter') {
      e.preventDefault();
      apply(fieldMode(s.state).confirm(s));
    }
  });

  // The delete screen shows the credits the server has (ZR-165). They are only
  // read and only shown: opening the screen and cancelling changes nothing and
  // makes no account. Without an account or a connection the phone's own count
  // stays. Deleting waits for this read.
  let refreshing = Promise.resolve();
  function refreshCredits() {
    const { deletion } = s;
    if (!playsOnline(s)) return;
    refreshing = backend.readPlayer().then((row) => {
      // Before the progress is imported the server's count is not the player's.
      if (row?.imported) deletion.credits = row.credits + waitingCredits(s);
    });
  }

  // Everything on the device is forgotten and the game starts as new (ZR-89).
  function startAsNew() {
    clearAll(storage);
    win.location.reload();
  }

  // Saves or reacts to whatever a tap or key changed.
  function apply(changed) {
    if (changed === 'open-delete') refreshCredits();
    if (changed === 'agree') {
      saveAgreed(storage, clock());
      goOnline();
    }
    if (changed === 'purchase') {
      saveCredits(storage, s.credits);
      saveOwned(storage, s.owned);
      // The waiting runs first: their credits may pay for it (ZR-135).
      const { lastId } = s.store;
      submitRuns(backend, s, saveWaiting).then(() => buyOnServer(backend, s, lastId)).then(followServer).then(goals);
    }
    if (changed === 'equip') {
      saveEquipped(storage, s.equipped);
      equipOnServer(backend, s, s.store.lastId).then(followServer);
    }
    if (changed === 'lang') {
      saveLang(storage, s.lang);
      syncProfile(backend, s);
    }
    if (changed === 'name') {
      saveName(storage, s.name);
      if (s.onboarded) saveOnboarded(storage); // the name ends the first launch (ZR-112)
      if (s.agreed && !loadAgreed(storage)) saveAgreed(storage, clock()); // ZR-165
      input?.blur();
      goOnline();
    }
    // Deleting the account (ZR-89): when the server removed it, everything
    // on the device is forgotten too and the game starts as new.
    if (changed === 'delete-account') {
      refreshing.then(() => deleteAccount(backend)).then((result) => {
        if (result === 'failed') s.deletion.status = 'deleteFailed';
        else if (result === 'deleted') startAsNew();
        else {
          // An earlier account is out of reach (ZR-165): the device is erased
          // all the same, so nothing comes back on the server (SD-07), and the
          // screen says once what could not be deleted. A next start erases
          // again, whatever was saved meanwhile.
          clearAll(storage);
          saveValue(storage, ERASE_KEY, '1');
          s.deletion.status = 'deleteUnreachable';
        }
      });
    }
    if (changed === 'restart') startAsNew();
    // The name is checked on the server before the screen moves on (ZR-83).
    if (changed === 'check-name') checkName(backend, s).then(apply);
    if (changed === 'swim') feedback.stroke(s); // a soft splash per tap (ZR-102)
    // Switching the sound on gives a sample right away (ZR-102).
    if (changed === 'sound') {
      saveSwitch(storage, SOUND_KEY, s.sound);
      if (s.sound) feedback.splash('hit');
    }
    if (changed === 'ambience') saveSwitch(storage, AMBIENCE_KEY, s.ambience); // ZR-148
    if (changed === 'vibration') {
      saveSwitch(storage, VIBRATION_KEY, s.vibration);
      buzz(win, s, 'hit', win.performance.now());
    }
    if (changed === 'role') saveValue(storage, ROLE_KEY, s.role); // ZR-139
    if (changed === 'contrast') saveSwitch(storage, CONTRAST_KEY, s.contrast); // ZR-137
    if (changed === 'focus-name' && input) focusField(s.nameDraft);
    if (changed === 'focus-code' && input) focusField(s.restore.draft);
    if (changed === 'focus-friend' && input) focusField(s.friends.draft);
    if (changed === 'share') shareInvite(win, s);
    if (changed === 'add-friend') {
      input?.blur();
      // A new friend shows up on the friends board right away (ZR-82).
      addFriend(backend, s, s.friends.draft).then((result) => {
        if (result?.status === 'added' && s.state === 'leaderboard' && s.leaderboard.tab === 'friends') {
          fetchLeaderboard(backend, s, whenConnected);
        }
        if (result?.status === 'added') goals();
      });
    }
    if (changed === 'age') {
      saveAge(storage, s.age);
      if (s.age === 'young') { // nothing of a player under 13 goes to the server (ZR-135)
        s.runs = [];
        saveWaiting();
      }
      goOnline();
    }
    if (changed === 'watch-ad' || changed === 'watch-double') {
      const watch = changed === 'watch-ad' ? watchAd : watchDouble; // chest or run (ZR-147)
      watch(win, backend, s, { now: () => clock().getTime() }).then((result) => {
        saveAdState(storage, s);
        followServer(result);
      });
    }
    if (changed === 'watch-revive') {
      watchReviveAd(win, s, undefined, () => clock().getTime()).then(() => saveAdState(storage, s));
    }
    if (changed === 'privacy') showPage(PRIVACY_URL);
    if (changed === 'terms') showPage(TERMS_URL);
    if (changed === 'ad-privacy') {
      openAdPrivacy(win, s, time).then((shown) => {
        if (shown) startAds(); // ads may be allowed now (ZR-165)
      });
    }
    if (changed === 'close-page') closePage();
    if (changed === 'send-report') { // ZR-152
      saveHidden(storage, s.hiddenNames);
      sendReport(backend, s, reportDetails(win, s));
    }
    if (changed === 'recovery') fetchRecoveryCode(backend, s);
    if (changed === 'leaderboard') fetchLeaderboard(backend, s, whenConnected);
    if (changed === 'restore') {
      input?.blur();
      restoreAccount(backend, s).then((result) => {
        if (result?.status !== 'restored') return;
        saveName(storage, s.name);
        saveProgress();
        goals(); // the missions and tasks of that account (ZR-146)
      });
    }
  }

  // Screen position of a pointer event in game coordinates.
  function toGame(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height };
  }

  // A finger or mouse held down on the leaderboard drags the list (ZR-60).
  // Lifted again without dragging it is a tap: on a medal (ZR-167) or on the flag
  // of a row (ZR-152).
  let dragY = null;
  let tap = null;
  // A window is coming: the store's rating (ZR-134) or Google's (SD-06).
  const holds = () => reviewHolds(s, time()) || windowHolds(s, time());
  function onPointerDown(e) {
    e.preventDefault();
    feedback.unlock(); // sound is only allowed after a tap (ZR-102)
    if (holds()) return;
    const point = toGame(e);
    dragY = s.state === 'leaderboard' ? point.y : null;
    tap = dragY === null ? null : point;
    apply(press(s, rng, point));
  }
  function onPointerMove(e) {
    if (dragY === null) return;
    const { y } = toGame(e);
    if (tap && Math.abs(y - tap.y) > TAP_SLOP) tap = null;
    if (scrollLeaderboard(s, dragY - y)) dragY = y;
    else dragY = null;
  }
  function onPointerCancel() {
    dragY = null;
    tap = null;
  }
  function onPointerUp() {
    if (tap) listPress(s, tap);
    onPointerCancel();
  }
  function onWheel(e) {
    if (scrollLeaderboard(s, e.deltaY)) e.preventDefault();
  }
  function onKeyDown(e) {
    // While typing a username the keys belong to the text field.
    if (s.state !== 'name' && isPressKey(e.code)) {
      e.preventDefault();
      feedback.unlock();
      if (holds()) return;
      apply(press(s, rng));
    }
  }
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  win.addEventListener('keydown', onKeyDown);
  win.document?.addEventListener?.('visibilitychange', () => feedback.ambience(s)); // silent in the background (ZR-148)
  // In the Android app the system back button walks back (ZR-40).
  const app = connectApp(win, s, rng, apply);

  let last = win.performance.now();
  function frame(now) {
    const dt = Math.min((now - last) / 1000, MAX_DT);
    last = now;
    if (s.state === 'dead') s.adDue = interstitialReady(s, clock().getTime()); // for the ad break (ZR-136)
    const ended = update(s, dt, rng);
    if (s.impact) {
      feedback.impact(s, s.impact);
      buzz(win, s, s.impact, now); // ZR-148
      s.impact = null;
    }
    // Between the end of a run and its results (ZR-136).
    if (ended === 'show-ad') showInterstitial(win, s, clock().getTime()).then(() => saveAdState(storage, s));
    if (ended === 'dead') {
      saveCredits(storage, s.credits);
      if (s.newBest) {
        saveBest(storage, s.best);
        buzz(win, s, 'record', now); // ZR-148
      }
      // Counts the run and loads the interstitial in advance when due (ZR-127).
      countRun(s);
      if (newRole(s)) showToast(s, 'roleNew', { role: t(s.lang, `role-${newRole(s).id}`) }); // ZR-139
      saveAdState(storage, s);
      prepareInterstitial(win, s, clock().getTime());
      queueRun(s);
      saveWaiting();
      sendRuns();
    }
    // A new record: once the results show, ask for a rating (ZR-134).
    if (reviewDue(win, s)) askReview(win, s, clock().getTime(), () => saveReviewAt(storage, s.reviewAt));
    feedback.ambience(s); // ZR-148
    hideKeyboard();
    // A deletion whose answer got lost did arrive (SD-08); never in a run.
    if (backend.erased() && !RUN_STATES.includes(s.state)) {
      startAsNew();
      return;
    }
    // Google's window waited for the start screen (ZR-165).
    if (s.adsWaiting && s.state === 'start') {
      s.adsWaiting = false;
      startAds();
    }
    followClock();
    draw(ctx, s);
    if (windowHolds(s, time())) drawWait(ctx, s); // why taps wait (SD-06)
    win.requestAnimationFrame(frame);
  }
  win.requestAnimationFrame(frame);

  return { state: s, frame, fitDPR, onPointerDown, onKeyDown, input, backend, ready, fonts, app, feedback };
}
