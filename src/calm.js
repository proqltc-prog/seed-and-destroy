// How busy the screen may be (ZR-137). While a weapon boost runs everything
// that is not a wall, a player or an obstacle steps back, and with the high
// contrast setting even further. Only the picture changes: the rules, the
// randomness and the scores stay the same.
import { CALM_FADE } from './config.js';

const CALM = {
  normal: { dim: 0.25, decor: 0.5, sparks: 0.7, sparkMax: 80, word: 0.85, wordAlpha: 1, talk: 1 },
  contrast: { dim: 0.45, decor: 0, sparks: 0.35, sparkMax: 40, word: 0.6, wordAlpha: 0.6, talk: 0 },
};
const OFF = { dim: 0, decor: 1, sparks: 1, sparkMax: Infinity, word: 1, wordAlpha: 1, talk: Infinity };

// Follows the weapon boost: s.calm goes from 0 to 1 and back in CALM_FADE s.
export function updateCalm(s, dt) {
  const step = dt / CALM_FADE;
  s.calm = s.weapon ? Math.min(s.calm + step, 1) : Math.max(s.calm - step, 0);
}

// The levels to draw with now. Strengths fade; limits hold during the boost.
export function calmLevels(s) {
  const to = s.contrast ? CALM.contrast : CALM.normal;
  const k = s.calm;
  if (!(k > 0)) return OFF;
  const mix = (key) => OFF[key] + (to[key] - OFF[key]) * k;
  return {
    dim: mix('dim'), decor: mix('decor'), sparks: mix('sparks'), word: mix('word'), wordAlpha: mix('wordAlpha'),
    sparkMax: to.sparkMax, talk: to.talk,
  };
}
