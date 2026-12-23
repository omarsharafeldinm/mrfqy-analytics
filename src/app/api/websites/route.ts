import { ENTITY_TYPE } from '@/lib/constants';
import { uuid } from '@/lib/crypto';
import { isEntityIdInUse } from '@/lib/entity';
import { fetchAccount, fetchTeam } from '@/lib/load';
import { getQueryFilters, parseRequest } from '@/lib/request';
import { badRequest, json, unauthorized } from '@/lib/response';
import { getCloudWebsiteLimit } from '@/lib/subscription';
import { canCreateTeamWebsite, canCreateWebsite } from '@/permissions';
import { createShare, createWebsite, getTeamWebsiteCount, getWebsiteCount } from '@/queries/prisma';
import { getAllUserWebsitesIncludingTeamAccess, getUserWebsites } from '@/queries/prisma/website';
import { createWebsiteRequestSchema, listWebsitesQuerySchema } from './request-schema';
import { reportEvent } from '@/lib/mrfqy-config';
import { websiteLimitMessage } from '@/lib/mrfqy-limits';

export async function GET(request: Request) {
  const { auth, query, error } = await parseRequest(request, listWebsitesQuerySchema);

  if (error) {
    return error();
  }

  const userId = auth.user.id;

  const filters = await getQueryFilters(query);

  if (query.includeTeams) {
    return json(await getAllUserWebsitesIncludingTeamAccess(userId, filters));
  }

  return json(await getUserWebsites(userId, filters));
}

export async function POST(request: Request) {
  const { auth, body, error } = await parseRequest(request, createWebsiteRequestSchema);

  if (error) {
    return error();
  }

  const { id, name, domain, shareId, teamId } = body;

  if (process.env.CLOUD_MODE) {
    const account = teamId ? await fetchTeam(teamId) : await fetchAccount(auth.user.id);
    const websiteLimit = getCloudWebsiteLimit(account);

    if (websiteLimit !== null) {
      const count = teamId
        ? await getTeamWebsiteCount(teamId)
        : await getWebsiteCount(auth.user.id);

      if (count >= websiteLimit) {
        return unauthorized({ message: 'Website limit reached.' });
      }
    }
  }

  const overLimit = await websiteLimitMessage(auth.user);
  if (overLimit) {
    return unauthorized({ message: overLimit, code: 'website-limit' });
  }

  const canCreate = teamId
    ? await canCreateTeamWebsite(auth, teamId)
    : await canCreateWebsite(auth);

  if (!canCreate) {
    return unauthorized();
  }

  // Ids share one namespace with every entity and user; see isEntityIdInUse.
  if (id && (await isEntityIdInUse(id))) {
    return badRequest({ message: 'ID already in use.' });
  }

  const data: any = {
    id: id ?? uuid(),
    createdBy: auth.user.id,
    name,
    domain,
    teamId,
  };

  if (!teamId) {
    data.userId = auth.user.id;
  }

  const website = await createWebsite(data);
  reportEvent({
    kind: 'website_created',
    sub: auth.user.mrfqySub,
    detail: { websiteId: website.id },
  });

  const share = shareId
    ? await createShare({
        id: uuid(),
        entityId: website.id,
        shareType: ENTITY_TYPE.website,
        name: website.name,
        slug: shareId,
        parameters: { overview: true, events: true },
      })
    : null;

  return json({
    ...website,
    shareId: share?.slug ?? null,
  });
}
