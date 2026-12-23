/*
 * Mrfqy Analytics background work, started once per server process:
 * - every 30 minutes: usage and the website list per Mrfqy account → HQ
 * - daily: delete visits older than HQ's retention, in small batches
 */

import prisma from '@/lib/prisma';
import { mrfqyMode, mrfqySettings, reportUsage, reportWebsites } from '@/lib/mrfqy-config';
import { eventsThisMonth } from '@/lib/mrfqy-limits';

const g = globalThis as unknown as { __mrfqyJobs?: boolean };

async function syncToHq() {
  const users = await prisma.client.user.findMany({
    where: { mrfqySub: { not: null }, deletedAt: null },
    select: { id: true, mrfqySub: true },
  });
  if (!users.length) return;
  const subOf = new Map(users.map(u => [u.id, u.mrfqySub as string]));
  const websites = await prisma.client.website.findMany({
    where: { deletedAt: null, createdBy: { in: users.map(u => u.id) } },
    select: { id: true, name: true, domain: true, createdBy: true, createdAt: true },
  });
  await reportWebsites(
    websites.map(w => ({
      sub: subOf.get(w.createdBy as string)!,
      id: w.id,
      name: w.name,
      domain: w.domain,
      createdAt: w.createdAt ?? new Date(0),
    })),
    true,
  );
  const perUser = new Map<string, number>();
  for (const w of websites)
    perUser.set(w.createdBy as string, (perUser.get(w.createdBy as string) ?? 0) + 1);
  const usage: Array<{ sub: string; metric: string; value: number }> = [];
  for (const u of users) {
    usage.push({ sub: u.mrfqySub as string, metric: 'websites', value: perUser.get(u.id) ?? 0 });
    usage.push({ sub: u.mrfqySub as string, metric: 'events', value: await eventsThisMonth(u.id) });
  }
  for (let i = 0; i < usage.length; i += 400) await reportUsage(usage.slice(i, i + 400));
}

const BATCH = 5000;
const MAX_BATCHES = 400;

async function deleteOlder(table: string, cutoff: Date, extra = '') {
  let total = 0;
  for (let i = 0; i < MAX_BATCHES; i++) {
    const n = await prisma.client.$executeRawUnsafe(
      `DELETE FROM "${table}" WHERE ctid IN (SELECT ctid FROM "${table}" t WHERE t.created_at < $1 ${extra} LIMIT ${BATCH})`,
      cutoff,
    );
    total += Number(n);
    if (Number(n) < BATCH) break;
    await new Promise(r => setTimeout(r, 200));
  }
  return total;
}

async function applyRetention() {
  const { retentionMonths } = await mrfqySettings();
  const cutoff = new Date();
  cutoff.setUTCMonth(cutoff.getUTCMonth() - retentionMonths);
  for (const table of ['event_data', 'revenue', 'website_event', 'session_data']) {
    try {
      await deleteOlder(table, cutoff);
    } catch (e) {
      // eslint-disable-next-line no-console
      console.warn(`Mrfqy retention: ${table} skipped`, e instanceof Error ? e.message : e);
    }
  }
  try {
    await deleteOlder(
      'session',
      cutoff,
      `AND NOT EXISTS (SELECT 1 FROM website_event e WHERE e.session_id = t.session_id)
       AND NOT EXISTS (SELECT 1 FROM session_data d WHERE d.session_id = t.session_id)`,
    );
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn('Mrfqy retention: sessions skipped', e instanceof Error ? e.message : e);
  }
}

function every(ms: number, firstInMs: number, run: () => Promise<unknown>) {
  const tick = () =>
    run().catch(e => {
      // eslint-disable-next-line no-console
      console.warn('Mrfqy job failed:', e instanceof Error ? e.message : e);
    });
  setTimeout(() => {
    void tick();
    setInterval(tick, ms).unref?.();
  }, firstInMs).unref?.();
}

export function startMrfqyJobs() {
  if (g.__mrfqyJobs || !mrfqyMode()) return;
  g.__mrfqyJobs = true;
  every(30 * 60_000, 2 * 60_000, syncToHq);
  // Spread across the day so several instances don't all delete at once.
  every(24 * 3600_000, 10 * 60_000 + Math.floor(Math.random() * 3600_000), applyRetention);
}
