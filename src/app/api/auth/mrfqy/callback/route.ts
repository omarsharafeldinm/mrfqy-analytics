import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createSessionToken } from '@/lib/auth';
import { ROLES } from '@/lib/constants';
import { uuid } from '@/lib/crypto';
import { getBaseUrl } from '@/lib/get-base-url';
import {
  exchangeAuthorizationCode,
  MRFQY_OIDC_COOKIE,
  parseOidcCookie,
  verifyIdToken,
} from '@/lib/mrfqy-id';
import { hashPassword } from '@/lib/password';
import { createUser, getUserByMrfqySub, getUserByUsername, updateUser } from '@/queries/prisma/user';
import { getRandomChars } from '@/lib/generate';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const error = url.searchParams.get('error');

  const base = getBaseUrl(new Headers(request.headers));
  const fail = (reason: string) =>
    NextResponse.redirect(new URL(`/login?mrfqy_error=${encodeURIComponent(reason)}`, base));

  if (error) return fail(error);

  const cookieStore = await cookies();
  const stash = parseOidcCookie(cookieStore.get(MRFQY_OIDC_COOKIE)?.value);
  cookieStore.delete(MRFQY_OIDC_COOKIE);

  if (!code || !state || !stash || stash.state !== state) {
    return fail('invalid_state');
  }

  const redirectUri = new URL('/api/auth/mrfqy/callback', base).toString();

  try {
    const tokens = await exchangeAuthorizationCode({
      code,
      redirectUri,
      codeVerifier: stash.codeVerifier,
    });
    if (!tokens.id_token) return fail('no_id_token');

    const claims = await verifyIdToken(tokens.id_token, stash.nonce);
    const email = claims.email!.toLowerCase();

    let user =
      (await getUserByMrfqySub(claims.sub!)) ||
      (await getUserByUsername(email, { includePassword: true }));

    if (!user) {
      const id = uuid();
      const password = hashPassword(getRandomChars(64));
      await createUser({
        id,
        username: email,
        password,
        role: ROLES.user,
        mrfqySub: claims.sub!,
      });
      user = await getUserByUsername(email, { includePassword: true });
    } else if (!user.mrfqySub) {
      await updateUser(user.id, { mrfqySub: claims.sub! });
    }

    if (!user) return fail('user_create_failed');

    const token = await createSessionToken({
      id: user.id,
      role: user.role,
      password: user.password,
    });

    const complete = new URL('/auth/mrfqy', base);
    complete.searchParams.set('token', token);
    if (stash.returnUrl) complete.searchParams.set('returnUrl', stash.returnUrl);
    return NextResponse.redirect(complete);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'callback_failed';
    return fail(msg);
  }
}