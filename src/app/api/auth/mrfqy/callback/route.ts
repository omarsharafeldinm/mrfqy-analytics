import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createSessionToken } from '@/lib/auth';
import { ROLES } from '@/lib/constants';
import { uuid } from '@/lib/crypto';
import { getRandomChars } from '@/lib/generate';
import { mrfqyAccessAllowed, mrfqySettings, reportEvent } from '@/lib/mrfqy-config';
import {
  exchangeAuthorizationCode,
  MRFQY_OIDC_COOKIE,
  mrfqyPublicUrl,
  parseOidcCookie,
  safeReturnPath,
  verifyIdToken,
} from '@/lib/mrfqy-id';
import { hashPassword } from '@/lib/password';
import {
  createUser,
  getUserByMrfqySub,
  getUserByUsername,
  updateUser,
} from '@/queries/prisma/user';

/** Errors the login page knows how to explain. */
const KNOWN = new Set([
  'access_denied',
  'invalid_state',
  'email_not_verified',
  'account_conflict',
  'paused',
  'blocked',
  'new_accounts_closed',
]);

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const error = url.searchParams.get('error');

  // Always our own address: never built from request headers.
  const base = mrfqyPublicUrl();
  const fail = (reason: string) =>
    NextResponse.redirect(
      new URL(
        `/login?mrfqy_error=${encodeURIComponent(KNOWN.has(reason) ? reason : 'sign_in_failed')}`,
        base,
      ),
    );

  const cookieStore = await cookies();
  const stash = parseOidcCookie(cookieStore.get(MRFQY_OIDC_COOKIE)?.value);
  cookieStore.delete(MRFQY_OIDC_COOKIE);

  if (error) return fail(error === 'access_denied' ? 'access_denied' : 'sign_in_failed');
  if (!code || !state || !stash || stash.state !== state) return fail('invalid_state');

  const redirectUri = new URL('/api/auth/mrfqy/callback', base).toString();

  try {
    const tokens = await exchangeAuthorizationCode({
      code,
      redirectUri,
      codeVerifier: stash.codeVerifier,
    });
    if (!tokens.id_token) return fail('sign_in_failed');

    const claims = await verifyIdToken(tokens.id_token, stash.nonce);
    const sub = claims.sub!;
    const email = claims.email!.toLowerCase();

    const settings = await mrfqySettings();
    if (!settings.enabled) return fail('paused');
    if (!(await mrfqyAccessAllowed(sub))) {
      reportEvent({ kind: 'sign_in_refused', sub, detail: { reason: 'blocked' } });
      return fail('blocked');
    }

    let user = await getUserByMrfqySub(sub, { includePassword: true });

    if (!user) {
      const byEmail = await getUserByUsername(email, { includePassword: true });
      if (byEmail?.mrfqySub && byEmail.mrfqySub !== sub) {
        // Same email, different Mrfqy account: never hand one person's data to another.
        return fail('account_conflict');
      }
      if (byEmail) {
        await updateUser(byEmail.id, { mrfqySub: sub });
        user = await getUserByMrfqySub(sub, { includePassword: true });
      } else {
        if (!settings.newAccounts) return fail('new_accounts_closed');
        await createUser({
          id: uuid(),
          username: email,
          // Nobody knows this password: Mrfqy ID is the only way in.
          password: hashPassword(getRandomChars(64)),
          role: claims.mrfqy_admin === true ? ROLES.admin : ROLES.user,
          mrfqySub: sub,
        });
        user = await getUserByMrfqySub(sub, { includePassword: true });
        reportEvent({ kind: 'account_created', sub });
      }
    }

    if (!user) return fail('sign_in_failed');

    // Admin follows Mrfqy: HQ super admins are admins here, nobody else is.
    const role =
      claims.mrfqy_admin === true
        ? ROLES.admin
        : user.role === ROLES.admin
          ? ROLES.user
          : user.role;
    if (role !== user.role) {
      await updateUser(user.id, { role });
      user = { ...user, role };
    }

    const token = await createSessionToken({
      id: user.id,
      role: user.role,
      password: user.password,
    });

    reportEvent({ kind: 'signed_in', sub });

    // The token travels in the fragment, which browsers never send to servers or in Referer.
    const complete = new URL('/auth/mrfqy', base);
    const fragment = new URLSearchParams({ token });
    const returnPath = safeReturnPath(stash.returnUrl);
    if (returnPath) fragment.set('returnUrl', returnPath);
    complete.hash = fragment.toString();
    return NextResponse.redirect(complete);
  } catch (e) {
    const msg = e instanceof Error ? e.message : '';
    // eslint-disable-next-line no-console
    console.warn('Mrfqy ID sign-in failed:', msg.split(':')[0]);
    return fail(msg === 'email_not_verified' ? 'email_not_verified' : 'sign_in_failed');
  }
}
