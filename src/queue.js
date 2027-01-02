// Finished runs waiting for the server (ZR-135). Every run gets its own id
// and stays on the phone until the server has answered for it, so nothing is
// lost without a connection and nothing counts twice. Pure logic; the storage
// is passed in.
import { loadText, saveValue, RUNS_KEY } from './storage.js';

// More waiting runs than this never happen in practice; it keeps the storage
// small. The run with the fewest credits then makes room.
export const QUEUE_MAX = 1000;

// A random id (UUID version 4) for a run.
export function runId(random = Math.random) {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(random() * 16);
    return (c === 'x' ? r : 8 + (r % 4)).toString(16);
  });
}

const isRun = (r) => Boolean(r) && typeof r.id === 'string'
  && ['score', 'gates', 'ms', 'streak', 'kills', 'slips', 'rules', 'credits'].every((k) => Number.isFinite(r[k]));

// A run stored before ZR-144 has one number for all extra credits.
const upgrade = (r) => (r && r.extra !== undefined
  ? { id: r.id, score: r.score, gates: r.gates, ms: r.ms, streak: r.bonus, kills: r.extra, slips: 0, rules: 0, credits: r.credits }
  : r);

export function loadRuns(storage) {
  try {
    const list = JSON.parse(loadText(storage, RUNS_KEY));
    return Array.isArray(list) ? list.map(upgrade).filter(isRun) : [];
  } catch (e) {
    return [];
  }
}

export const saveRuns = (storage, s) => saveValue(storage, RUNS_KEY, JSON.stringify(s.runs ?? []));

// Adds the run that just ended. Players under 13 play offline only: their
// runs never go to a server, so they do not wait either.
export function queueRun(s, id = runId()) {
  if (s.age === 'young') return null;
  const run = {
    id, score: s.score, gates: s.gatesPassed, ms: Math.round(s.playTime * 1000),
    streak: s.streakBonus, ...s.earned, credits: s.runCredits, // per kind (ZR-144)
  };
  s.lastRun = id; // may be doubled on the results (ZR-147)
  s.runs = [...(s.runs ?? []), run];
  if (s.runs.length > QUEUE_MAX) {
    const least = s.runs.reduce((a, b) => (b.credits < a.credits ? b : a));
    s.runs = s.runs.filter((r) => r !== least);
  }
  return run;
}

export function dropRuns(s, gone) {
  s.runs = (s.runs ?? []).filter((r) => !gone(r));
}

// What the waiting runs add to the progress the server knows.
export const waitingCredits = (s) => (s.runs ?? []).reduce((sum, r) => sum + r.credits, 0);
export const waitingBest = (s) => (s.runs ?? []).reduce((best, r) => Math.max(best, r.score), 0);
