/* Mrfqy Analytics: limits HQ sets for every Mrfqy account. */

import prisma from '@/lib/prisma';
import redis from '@/lib/redis';
import { mrfqyMode, mrfqySettings, reportEvent } from '@/lib/mrfqy-config';

/** Websites a person created, on their own or in a team. */
export async function websitesCreatedBy(userId: string) {
  return prisma.client.website.count({ where: { createdBy: userId, deletedAt: null } });
}

/** A message when the person may not add another website, else null. */
export async function websiteLimitMessage(user: {
  id: string;
  role: string;
  mrfqySub?: string | null;
}) {
  if (!mrfqyMode() || user.role === 'admin') return null;
  const { maxWebsitesPerUser } = await mrfqySettings();
  if ((await websitesCreatedBy(user.id)) < maxWebsitesPerUser) return null;
  reportEvent({
    kind: 'limit_reached',
    sub: user.mrfqySub,
    detail: { limit: 'maxWebsitesPerUser', value: maxWebsitesPerUser },
  });
  return `Mrfqy Analytics includes ${maxWebsitesPerUser} websites per account. Remove one to add another.`;
}

const monthKey = (d = new Date()) =>
  `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
const warned = new Set<string>();

/**
 * Counts an event against the website owner's monthly allowance.
 * False once the owner is over it: the event is dropped, the site keeps working.
 * Without Redis there is no shared counter, so nothing is dropped.
 */
export async function countEvent(ownerId: string | null | undefined): Promise<boolean> {
  if (!mrfqyMode() || !ownerId || !redis.enabled) return true;
  const key = `mrfqy:events:${ownerId}:${monthKey()}`;
  const used = Number(await redis.client.incr(key));
  if (used === 1) await redis.client.expire(key, 40 * 86400);
  const { maxEventsPerMonth } = await mrfqySettings();
  if (used <= maxEventsPerMonth) return true;
  const warnKey = `${ownerId}:${monthKey()}`;
  if (!warned.has(warnKey)) {
    warned.add(warnKey);
    reportEvent({
      kind: 'limit_reached',
      detail: { limit: 'maxEventsPerMonth', value: maxEventsPerMonth, owner: ownerId },
    });
  }
  return false;
}

/** Events counted this month for an owner (for the usage report and page). */
export async function eventsThisMonth(ownerId: string): Promise<number> {
  if (!redis.enabled) return 0;
  return Number((await redis.client.get(`mrfqy:events:${ownerId}:${monthKey()}`)) ?? 0);
}
