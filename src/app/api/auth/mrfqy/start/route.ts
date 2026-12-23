import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getBaseUrl } from '@/lib/get-base-url';
import {
  buildAuthorizeUrl,
  MRFQY_OIDC_COOKIE,
  mrfqyOidcConfigured,
  newNonce,
  newOidcState,
  pkceChallengePair,
  serializeOidcCookie,
} from '@/lib/mrfqy-id';

export async function GET(request: Request) {
  if (!mrfqyOidcConfigured()) {
    return NextResponse.json({ error: 'mrfqy_oidc_not_configured' }, { status: 503 });
  }

  const { codeVerifier, codeChallenge } = pkceChallengePair();
  const state = newOidcState();
  const nonce = newNonce();
  const base = getBaseUrl(new Headers(request.headers));
  const redirectUri = new URL('/api/auth/mrfqy/callback', base).toString();
  const returnUrl = new URL(request.url).searchParams.get('returnUrl') || undefined;

  const cookieStore = await cookies();
  cookieStore.set(MRFQY_OIDC_COOKIE, serializeOidcCookie({ state, nonce, codeVerifier, returnUrl }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 600,
  });

  const authorize = buildAuthorizeUrl({ state, nonce, codeChallenge, redirectUri });
  return NextResponse.redirect(authorize);
}