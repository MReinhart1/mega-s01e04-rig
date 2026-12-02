import type { Night } from './types.js';

// Board counts for one night: JOBS by their last status (one parser: derived from readNight's
// rows). ok = jobs whose last line is ok, retry = jobs still on retry, fail = jobs whose last
// line is fail. Not run-log line counts: rows carry no per-status line totals except retries.
export type NightCounts = { ok: number; retry: number; fail: number };

export function countJobs(night: Night): NightCounts {
  const counts: NightCounts = { ok: 0, retry: 0, fail: 0 };
  for (const row of night.rows) counts[row.lastStatus] += 1;
  return counts;
}
