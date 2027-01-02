// Reporting (ZR-152): an unsuitable username on the leaderboard, or an ad
// that does not belong in the game. The question before it goes to the owner,
// and the names this player no longer wants to see. Pure game logic; the
// server call is in sync.js, the stored names in storage.js.
import { inRect, REPORT_SEND, REPORT_CANCEL } from './ui.js';

// Opens the question. `kind` is 'name' (with the username) or 'ad'.
export function openReport(s, kind, name = '') {
  s.report = { kind, name, from: s.state, status: '' };
  s.state = 'report';
}

// True when this player reported the name of a leaderboard row: it is hidden
// for them right away, for others only after the owner looked at it.
export const isHidden = (s, row) => !row.me && s.hiddenNames.includes(row.username);

// Send or go back. Returns 'send-report' when it must go to the server; a
// failed report can be sent again.
export function reportPress(s, point) {
  const { report } = s;
  if (!point || report.status === 'loading') return undefined;
  if (inRect(point, REPORT_CANCEL)) {
    s.state = report.from;
    return undefined;
  }
  if (report.status === 'reportSent' || !inRect(point, REPORT_SEND)) return undefined;
  report.status = 'loading';
  if (report.kind === 'name' && !s.hiddenNames.includes(report.name)) s.hiddenNames.push(report.name);
  return 'send-report';
}
