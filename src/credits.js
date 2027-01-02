// What a run pays (ZR-144). Every kind of extra credits has its own most for
// a number of passed gates. The server uses the same rule
// (supabase/migrations/20261226020000_zr144_prices_and_credits.sql), so the
// credits on the screen are the credits the server pays. Pure game logic.
import {
  RULE_FROM, RUN_FINISH_CREDITS, RUN_FINISH_GATES, STREAK_START, STREAK_DOUBLE, STREAK_TRIPLE, STREAK_BONUS, WEAPON_CREDITS_MAX,
} from './config.js';

// Extra credits for a gate at this point of a streak (ZR-23).
export function streakBonus(streak) {
  if (streak > STREAK_TRIPLE) return 3 * STREAK_BONUS;
  if (streak > STREAK_DOUBLE) return 2 * STREAK_BONUS;
  return streak > STREAK_START ? STREAK_BONUS : 0;
}

export const emptyEarned = () => ({ kills: 0, slips: 0, rules: 0 });

// The most each kind can pay after `gates` gates: enemies with the full team
// and loot, slipstreams, and the rules from gate 100.
export const CREDIT_CAPS = {
  kills: (gates) => 8 * gates + 50,
  slips: (gates) => 2 * gates + 12,
  rules: (gates) => 2 * Math.max(gates - RULE_FROM, 0),
};

// Adds up to `n` credits of one kind to the run and the balance. Returns
// what was paid: less, or nothing, once the most was reached.
export function earn(s, kind, n) {
  const paid = Math.max(Math.min(n, CREDIT_CAPS[kind](s.gatesPassed) - s.earned[kind]), 0);
  s.earned[kind] += paid;
  s.extraCredits += paid;
  s.runCredits += paid;
  s.credits += paid;
  return paid;
}

// What a destroyed enemy still pays: at most WEAPON_CREDITS_MAX per weapon boost.
export function killPay(s, n) {
  if (!s.weapon) return n;
  const pay = Math.min(n, WEAPON_CREDITS_MAX - (s.weapon.paid ?? 0));
  s.weapon.paid = (s.weapon.paid ?? 0) + pay;
  return pay;
}

// A little extra for a real run, paid when it ends.
export function finishRun(s) {
  if (s.gatesPassed < RUN_FINISH_GATES) return;
  s.runCredits += RUN_FINISH_CREDITS;
  s.credits += RUN_FINISH_CREDITS;
}
