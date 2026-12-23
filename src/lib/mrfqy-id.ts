import { createHash, createPublicKey, randomBytes } from 'crypto';
import jwt from 'jsonwebtoken';

export const MRFQY_OIDC_COOKIE = 'mrfqy_oidc';

export type MrfqyOidcCookie = {
  state: string;
  nonce: string;
  codeVerifier: string;
  returnUrl?: string;
};

export function mrfqyOidcIssuer() {
  return (process.env.MRFQY_OIDC_ISSUER || 'https://api.mrfqy.com/api/v1/oidc').replace(/\/$/, '');
}

export function mrfqyOidcConfigured() {
  return Boolean(process.env.MRFQY_OIDC_CLIENT_ID && process.env.MRFQY_OIDC_CLIENT_SECRET);
}

export function mrfqyPasswordLoginAllowed() {
  return process.env.MRFQY_ALLOW_PASSWORD_LOGIN === '1';
}

export function pkceChallengePair() {
  const codeVerifier = randomBytes(32).toString('base64url');
  const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');
  return { codeVerifier, codeChallenge };
}

export function newOidcState() {
  return randomBytes(24).toString('base64url');
}

export function newNonce() {
  return randomBytes(24).toString('base64url');
}

export function serializeOidcCookie(payload: MrfqyOidcCookie) {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

export function parseOidcCookie(raw: string | undefined): MrfqyOidcCookie | null {
  if (!raw) return null;
  try {
    return JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as MrfqyOidcCookie;
  } catch {
    return null;
  }
}

export function buildAuthorizeUrl(params: {
  state: string;
  nonce: string;
  codeChallenge: string;
  redirectUri: string;
}) {
  const issuer = mrfqyOidcIssuer();
  const url = new URL(`${issuer}/authorize`);
  url.searchParams.set('client_id', process.env.MRFQY_OIDC_CLIENT_ID!);
  url.searchParams.set('redirect_uri', params.redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('state', params.state);
  url.searchParams.set('nonce', params.nonce);
  url.searchParams.set('code_challenge', params.codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');
  return url.toString();
}

export async function exchangeAuthorizationCode(opts: {
  code: string;
  redirectUri: string;
  codeVerifier: string;
}) {
  const issuer = mrfqyOidcIssuer();
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code: opts.code,
    redirect_uri: opts.redirectUri,
    client_id: process.env.MRFQY_OIDC_CLIENT_ID!,
    client_secret: process.env.MRFQY_OIDC_CLIENT_SECRET!,
    code_verifier: opts.codeVerifier,
  });
  const res = await fetch(`${issuer}/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`token_exchange_failed:${res.status}:${text.slice(0, 200)}`);
  }
  return (await res.json()) as { id_token?: string; access_token?: string };
}

type Jwks = { keys: JsonWebKey[] };

export async function verifyIdToken(idToken: string, nonce: string) {
  const issuer = mrfqyOidcIssuer();
  const clientId = process.env.MRFQY_OIDC_CLIENT_ID!;
  const decoded = jwt.decode(idToken, { complete: true });
  if (!decoded || typeof decoded === 'string' || !decoded.header.kid) {
    throw new Error('invalid_id_token');
  }
  const jwks = (await fetch(`${issuer}/.well-known/jwks.json`).then(r => r.json())) as Jwks;
  const jwk = jwks.keys.find(k => (k as { kid?: string }).kid === decoded.header.kid);
  if (!jwk) throw new Error('jwks_key_missing');
  const key = createPublicKey({ key: jwk, format: 'jwk' });
  const payload = jwt.verify(idToken, key, {
    algorithms: ['RS256'],
    issuer,
    audience: clientId,
  }) as jwt.JwtPayload & { email?: string; email_verified?: boolean; sub?: string; nonce?: string };
  if (payload.nonce !== nonce) throw new Error('nonce_mismatch');
  if (payload.email_verified === false) throw new Error('email_not_verified');
  if (!payload.sub || !payload.email) throw new Error('missing_claims');
  return payload;
}

export function mrfqyAdminMarketingUrl(websiteId: string, locale = 'en') {
  const base = (process.env.NEXT_PUBLIC_MRFQY_ADMIN_URL || 'https://admin.mrfqy.com').replace(/\/$/, '');
  const url = new URL(`${base}/${locale}/dashboard/marketing`);
  url.searchParams.set('pixel', 'umami');
  url.searchParams.set('websiteId', websiteId.trim());
  return url.toString();
}