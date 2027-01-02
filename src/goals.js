// The goals of the player (ZR-146): three missions at once, three tasks a
// day and the daily streak. The server decides and pays; this file picks what
// to show and handles the goals screen. Pure logic, no drawing.
import { t } from './i18n.js';
import { GOALS_AREA, STORE_BACK_BUTTON, inRect } from './ui.js';

const TEXT_KEYS = {
  runs: 'goalRuns', gates: 'goalGates', buy: 'goalBuy', friend: 'goalFriend', runs_day: 'goalRuns', gates_day: 'goalGatesDay',
};

// What a mission or task asks: "20 gates in one run".
export function goalText(lang, goal) {
  let key = TEXT_KEYS[goal.key];
  if (goal.key === 'days') key = goal.target === 2 ? 'goalTomorrow' : 'goalDays';
  return t(lang, key, { n: goal.target });
}

// How far a goal is, from 0 to 1.
export const goalShare = (goal) => Math.min(goal.progress / goal.target, 1);

const nearest = (goals) => goals.reduce((best, g) => (!best || goalShare(g) > goalShare(best) ? g : best), null);

// The one goal for the home screen and the results: the mission that is
// nearest to done, after all missions the nearest task. Null when all is done.
export function nextGoal(s) {
  const mission = nearest(s.goals.missions);
  if (mission) return { kind: 'mission', goal: mission };
  const task = nearest(s.goals.tasks.filter((g) => !g.done));
  return task && { kind: 'task', goal: task };
}

// A tap on the goal of the home screen opens the goals screen.
export function openGoals(s, point) {
  if (!s.goals || !inRect(point, GOALS_AREA)) return false;
  s.state = 'goals';
  return true;
}

export function goalsPress(s, point) {
  if (point && inRect(point, STORE_BACK_BUTTON)) s.state = 'start';
}
