/*
 * Mrfqy Analytics ↔ Mrfqy HQ: settings and blocked accounts come from the
 * Mrfqy API every 30 seconds; activity, usage and the website list go back.
 * Authenticated with this app's Mrfqy ID client credentials.
 */

import { mrfqyApiBase, mrfqyClientAuthHeader, mrfqyOidcConfigured } from './mrfqy-id';

export type MrfqyAnalyticsSettings = {
  enabled: boolean;
  newAccounts: boolean;
  notice: string;
  maxWebsitesPerUser: number;
  maxEventsPerMonth: number;
  retentionMonths: number;
  maxTeamMembers: number;
};

export const DEFAULT_SETTINGS: MrfqyAnalyticsSettings = {
  enabled: true,
  newAccounts: true,
  notice: '',
  maxWebsitesPerUser: 10,
  maxEventsPerMonth: 1_000_000,
  retentionMonths: 13,
  maxTeamMembers: 10,
};

const REFRESH_MS = 30_000;
const KEY = 'analytics';

type State = { settings: MrfqyAnalyticsSettings; blockedSubs: Set<string>; at: number };
const g = globalThis as unknown as {
  __mrfqyAnalytics?: State;
  __mrfqyAnalyticsLoading?: Promise<void>;
};

export function mrfqyMode() {
  return mrfqyOidcConfigured();
}

function endpoint(path: string) {
  return `${mrfqyApiBase()}/api/v1/hosted-apps/${KEY}${path}`;
}

async function refresh(): Promise<void> {
  try {
    const res = await fetch(endpoint('/config'), {
      headers: { authorization: mrfqyClientAuthHeader() },
      signal: AbortSignal.timeout(5000),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`config ${res.status}`);
    const body = (await res.json()) as {
      settings?: Partial<MrfqyAnalyticsSettings>;
      blockedSubs?: string[];
    };
    g.__mrfqyAnalytics = {
      settings: { ...DEFAULT_SETTINGS, ...(body.settings ?? {}) },
      blockedSubs: new Set(body.blockedSubs ?? []),
      at: Date.now(),
    };
  } catch {
    // Keep the last good settings; mark the attempt so we retry on schedule.
    const last = g.__mrfqyAnalytics;
    g.__mrfqyAnalytics = {
      settings: last?.settings ?? DEFAULT_SETTINGS,
      blockedSubs: last?.blockedSubs ?? new Set(),
      at: Date.now(),
    };
  }
}

async function state(): Promise<State> {
  const s = g.__mrfqyAnalytics;
  if (!s || Date.now() - s.at > REFRESH_MS) {
    g.__mrfqyAnalyticsLoading ??= refresh().finally(() => {
      g.__mrfqyAnalyticsLoading = undefined;
    });
    // First load waits; later refreshes run in the background.
    if (!s) await g.__mrfqyAnalyticsLoading;
  }
  return g.__mrfqyAnalytics ?? { settings: DEFAULT_SETTINGS, blockedSubs: new Set(), at: 0 };
}

export async function mrfqySettings(): Promise<MrfqyAnalyticsSettings> {
  if (!mrfqyMode()) return DEFAULT_SETTINGS;
  return (await state()).settings;
}

/** Whether a Mrfqy account may use the app right now. */
export async function mrfqyAccessAllowed(sub: string | null | undefined): Promise<boolean> {
  if (!mrfqyMode()) return true;
  const s = await state();
  if (!s.settings.enabled) return false;
  return !(sub && s.blockedSubs.has(sub));
}

// ── Reporting ────────────────────────────────────────────────────────────

type Event = {
  kind: string;
  sub?: string | null;
  detail?: Record<string, string | number | boolean>;
};
const queue: Event[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

async function post(path: string, body: unknown) {
  await fetch(endpoint(path), {
    method: 'POST',
    headers: { authorization: mrfqyClientAuthHeader(), 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
}

export function reportEvent(event: Event) {
  if (!mrfqyMode()) return;
  queue.push(event);
  if (queue.length > 500) queue.splice(0, queue.length - 500);
  timer ??= setTimeout(() => {
    timer = null;
    const events = queue
      .splice(0, queue.length)
      .map(e => ({ kind: e.kind, sub: e.sub ?? null, detail: e.detail ?? {} }));
    post('/events', { events }).catch(() => {});
  }, 10_000);
}

export async function reportUsage(usage: Array<{ sub: string; metric: string; value: number }>) {
  if (!mrfqyMode() || !usage.length) return;
  await post('/usage', { usage });
}

export async function reportWebsites(
  websites: Array<{
    sub: string;
    id: string;
    name: string;
    domain: string | null;
    createdAt: Date;
  }>,
  complete: boolean,
) {
  if (!mrfqyMode()) return;
  await post('/resources', {
    complete,
    resources: websites.map(w => ({
      sub: w.sub,
      kind: 'website',
      externalId: w.id,
      name: w.name,
      address: w.domain ?? '',
      detail: { created: w.createdAt.toISOString().slice(0, 10) },
    })),
  });
}
