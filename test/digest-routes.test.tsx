import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

let runsDir: string;

function makeApp() {
  return createApp({ adapter: 'shim', installed: '2026-10-29T14:06:00+01:00', beatEverySeconds: 60, runsDir });
}

type DigestJson = { night: string; rows: { job: string }[]; badLines: number };

beforeAll(() => {
  runsDir = mkdtempSync(join(tmpdir(), 'rig-digest-'));
  // Real night, copied byte for byte (5 jobs, 1 bad line).
  copyFileSync(join('runs', '2026-10-28.jsonl'), join(runsDir, '2026-10-28.jsonl'));
  // Night with a file but no lines.
  writeFileSync(join(runsDir, '2026-11-01.jsonl'), '');
  // Night with two good lines for one job and one bad line.
  writeFileSync(
    join(runsDir, '2026-11-02.jsonl'),
    [
      '{"at":"2026-11-02T09:00:00+01:00","job":"lane/sync","status":"ok","owner":"rook"}',
      '{"at":"2026-11-02T10:00:00+01:00","job":"lane/sync","status":"fail","owner":"rook","error":"lock held"}',
      '{"at":',
      '',
    ].join('\n'),
  );
});

afterAll(() => {
  rmSync(runsDir, { recursive: true, force: true });
});

describe('digest page', () => {
  it('renders the night with a job row', async () => {
    const res = await makeApp().request('/digest/2026-10-28');
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain('fixtures/refresh');
  });

  it('404s for a night with no file', async () => {
    const res = await makeApp().request('/digest/2026-01-01');
    expect(res.status).toBe(404);
  });

  it('says "nothing ran" for an empty night', async () => {
    const res = await makeApp().request('/digest/2026-11-01');
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('nothing ran');
  });

  it('renders a night with a bad line and mentions its job', async () => {
    const res = await makeApp().request('/digest/2026-11-02');
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('lane/sync');
  });
});

describe('digest JSON', () => {
  it('returns rows and the bad line count for a real night', async () => {
    const res = await makeApp().request('/api/digest/2026-10-28');
    expect(res.status).toBe(200);
    const body = (await res.json()) as DigestJson;
    expect(body.rows.length).toBe(5);
    expect(body.badLines).toBe(1);
  });

  it('404s with an error body for a night with no file', async () => {
    const res = await makeApp().request('/api/digest/2026-01-01');
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: expect.any(String), night: '2026-01-01' });
  });

  it('returns no rows for an empty night', async () => {
    const res = await makeApp().request('/api/digest/2026-11-01');
    expect(res.status).toBe(200);
    const body = (await res.json()) as DigestJson;
    expect(body.rows).toEqual([]);
  });

  it('counts the bad line for a night with one', async () => {
    const res = await makeApp().request('/api/digest/2026-11-02');
    expect(res.status).toBe(200);
    const body = (await res.json()) as DigestJson;
    expect(body.badLines).toBe(1);
  });

  it('lists jobs in the same order as the page', async () => {
    const app = makeApp();
    const html = await (await app.request('/digest/2026-10-28')).text();
    const body = (await (await app.request('/api/digest/2026-10-28')).json()) as DigestJson;
    const jobs = body.rows.map((row) => row.job);
    for (const job of jobs) {
      expect(html.indexOf(job)).toBeGreaterThanOrEqual(0);
    }
    const jobsInPageOrder = [...jobs].sort((a, b) => html.indexOf(a) - html.indexOf(b));
    expect(jobs).toEqual(jobsInPageOrder);
  });
});
