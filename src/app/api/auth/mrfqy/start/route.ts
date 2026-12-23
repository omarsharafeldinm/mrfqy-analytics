import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  buildAuthorizeUrl,
  MRFQY_OIDC_COOKIE,
  mrfqyOidcConfigured,
  mrfqyPublicUrl,
  safeReturnPath,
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
  const redirectUri = new URL('/api/auth/mrfqy/callback', mrfqyPublicUrl()).toString();
  const returnUrl = safeReturnPath(new URL(request.url).searchParams.get('returnUrl'));

  const cookieStore = await cookies();
  cookieStore.set(
    MRFQY_OIDC_COOKIE,
    serializeOidcCookie({ state, nonce, codeVerifier, returnUrl }),
    {
      httpOnly: true,
      secure: mrfqyPublicUrl().startsWith('https://'),
      sameSite: 'lax',
      path: '/',
      maxAge: 600,
    },
  );

  const authorize = buildAuthorizeUrl({ state, nonce, codeChallenge, redirectUri });
  return NextResponse.redirect(authorize);
}
