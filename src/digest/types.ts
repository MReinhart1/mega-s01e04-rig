// Contract for the morning digest (plan.md sections 1 and 2). Types only, no logic.
// The reader implements `ReadNight`; the page, the JSON route, the board link and the route
// tests code against these types.

// Status of one run-log line.
export type RunStatus = 'ok' | 'retry' | 'fail';

// One parsed line of runs/<night>.jsonl.
export type RunLine = {
  at: string; // exactly as in the log, offset kept (e.g. "2026-10-28T23:00:02+01:00"), never UTC
  job: string;
  status: RunStatus;
  owner: string | null; // null when the log has no owner; views render it as "—"
  error?: string;
};

// One row per job.
export type DigestRow = {
  job: string;
  owner: string | null; // null: keep the row, show "—"
  runs: number; // number of lines for this job
  retries: number; // number of lines with status 'retry'
  lastStatus: RunStatus;
  lastError: string | null; // error of the last line, null if it had none
  first: string; // `at` of the first line, exactly as in the log (offset kept)
  last: string; // `at` of the last line, exactly as in the log (offset kept)
};

// A night that has a file on disk.
export type Night = {
  night: string; // "YYYY-MM-DD"
  // One row per job, sorted by job (plain ascending string order). The page and the JSON
  // must both use this order as given; neither re-sorts.
  // Empty array = the file exists but has no usable lines: the page renders "nothing ran".
  rows: DigestRow[];
  // Lines that did not parse. Counted, never thrown; the night still renders.
  badLines: number;
};

// Reads runs/<night>.jsonl from `runsDir`.
// Returns null when there is no file for that night (route answers 404).
// Returns a Night (possibly with rows: []) when the file exists. Never throws on bad lines.
export type ReadNight = (runsDir: string, night: string) => Night | null;
