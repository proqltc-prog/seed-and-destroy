// Sound (ZR-102): a cheerful "pong, poing, poing" on every
// swim tap, a lower "poing" on a collision and a deep one on the last heart.
// It is one short cartoon sound (drop_004 from Kenney's Interface Sounds,
// CC0, see sounds/LICENSE.txt), played with the Web Audio API at different
// speeds: slower sounds lower and bigger. Taps vary a little in speed, so no
// two sound the same. Tried and dropped by the owner: sounds made in code
// (they sounded like a bird) and recorded water splashes.
// An underwater murmur of two recordings plays below it when the player
// switches it on (ZR-148). The window is passed in; without Web Audio the
// game simply stays silent.

export const SOUND_DIR = 'sounds/';
export const SOUND_FILES = ['drop_004.ogg'];
export const FILE_GAIN = [1]; // loudness per file

export const AMBIENCE_FILE = 'underwater.ogg'; // a loop of 24 s, loaded only when switched on
export const AMBIENCE_GAIN = 0.15;
export const AMBIENCE_FADE = 0.8; // about how slowly it comes in

// Per kind: which files (index in SOUND_FILES), how loud, and the playback
// speed: `rate` up to `rate * (1 + spread)`.
export const SPLASHES = {
  stroke: { files: [0], gain: 0.5, rate: 0.9, spread: 0.35 }, // a swim tap: "pong, poing, poing"
  hit: { files: [0], gain: 0.9, rate: 0.7, spread: 0 }, // a heart lost: lower
  last: { files: [0], gain: 1, rate: 0.45, spread: 0 }, // the last heart: a deep "poooing"
  bump: { files: [0], gain: 0.7, rate: 1.5, spread: 0.2 }, // a thin rival pushed away: a high "boink" (ZR-110)
  bumpFat: { files: [0], gain: 0.8, rate: 1.05, spread: 0.1 }, // bouncing off a fat rival (ZR-110)
  strike: { files: [0], gain: 1, rate: 2.1, spread: 0.1 }, // a flung rival bowls over a floater: a bright "ping!" (ZR-117)
  splat: { files: [0], gain: 0.9, rate: 0.6, spread: 0.1 }, // a flung rival splats against a wall: a low "plop" (ZR-117)
  slip: { files: [0], gain: 0.35, rate: 2.6, spread: 0.1 }, // a slipstream: a soft high "ting" (ZR-138)
};

// Loads and decodes one file; null when that fails: the sound is then simply
// not played.
export async function loadSample(ctx, fetchFile, file) {
  try {
    const response = await fetchFile(SOUND_DIR + file);
    return await ctx.decodeAudioData(await response.arrayBuffer());
  } catch (e) {
    return null;
  }
}

export const loadSamples = (ctx, fetchFile) => Promise.all(SOUND_FILES.map((file) => loadSample(ctx, fetchFile, file)));

// Starts the murmur, softly coming in. Returns the source, to stop it.
export function playLoop(ctx, buffer) {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.gain.setTargetAtTime(AMBIENCE_GAIN, ctx.currentTime, AMBIENCE_FADE);
  source.connect(gain);
  gain.connect(ctx.destination);
  source.start();
  return source;
}

// The murmur is silent while an ad shows or the game is in the background.
export const ambienceWanted = (win, s) => Boolean(s.ambience)
  && !win.document?.hidden && !s.ads?.closed && !s.ending?.ad;

// Plays one sound file at the given loudness and speed.
export function playSample(ctx, buffer, volume, rate) {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(gain);
  gain.connect(ctx.destination);
  source.start();
}

// The sound for the game. Browsers only allow sound after a tap,
// so `unlock` is called on every tap; the audio context is made then and the
// sound starts loading. Until it is loaded the game stays silent.
export function createFeedback(win, rng = Math.random) {
  let ctx = null;
  let samples = null;
  let water = null; // the murmur: { buffer } once asked for
  let loop = null; // and playing
  function context() {
    const AudioCtx = win.AudioContext ?? win.webkitAudioContext;
    if (!ctx && AudioCtx) {
      try {
        ctx = new AudioCtx();
        loadSamples(ctx, (url) => win.fetch(url)).then((loaded) => { samples = loaded; });
      } catch (e) {
        ctx = null;
      }
    }
    return ctx;
  }
  function unlock() {
    const c = context();
    if (c?.state === 'suspended') c.resume().catch(() => {});
  }
  // One sound of this kind (a file picked at random), once loaded.
  function splash(kind) {
    const c = context();
    const p = SPLASHES[kind];
    const index = p.files[Math.floor(rng() * p.files.length)];
    const buffer = samples?.[index];
    if (!c || !buffer) return;
    try {
      playSample(c, buffer, p.gain * FILE_GAIN[index], p.rate * (1 + rng() * p.spread));
    } catch (e) {
      // Ignore: no sound this time.
    }
  }
  // A collision: 'hit' or 'last', a push: 'bump' or 'bumpFat' (ZR-110), or
  // a flung rival: 'strike' or 'splat' (ZR-117), when the sound is switched on.
  function impact(s, kind) {
    if (s.sound) splash(kind);
  }
  // A swim tap.
  function stroke(s) {
    if (s.sound) splash('stroke');
  }
  // Keeps the murmur in line with the game; called every frame.
  function ambience(s) {
    const on = Boolean(ctx) && ambienceWanted(win, s);
    if (!on) {
      loop?.stop();
      loop = null;
      return;
    }
    if (!water) {
      water = { buffer: null };
      loadSample(ctx, (url) => win.fetch(url), AMBIENCE_FILE).then((buffer) => { water.buffer = buffer; });
    }
    if (!loop && water.buffer) loop = playLoop(ctx, water.buffer);
  }
  return { unlock, splash, impact, stroke, ambience };
}
