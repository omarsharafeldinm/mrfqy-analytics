import { createHash, createPublicKey, randomBytes } from 'crypto';
import jwt from 'jsonwebtoken';
export { safeReturnPath } from './mrfqy-path';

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
  // Mrfqy Analytics: Mrfqy ID is the way in. Password login is a break-glass
  // switch for the operator only.
  return !mrfqyOidcConfigured() || process.env.MRFQY_ALLOW_PASSWORD_LOGIN === '1';
}

/** Where people open Mrfqy Analytics. Never taken from request headers. */
export function mrfqyPublicUrl() {
  return (process.env.MRFQY_PUBLIC_URL || 'https://analytics.mrfqy.com').replace(/\/$/, '');
}

/** Server-to-server Mrfqy API origin (e.g. http://api:3001); defaults to the issuer's. */
export function mrfqyApiBase() {
  return (process.env.MRFQY_API_URL || new URL(mrfqyOidcIssuer()).origin).replace(/\/$/, '');
}

/** An issuer endpoint reached directly, while tokens still name the public issuer. */
function issuerServerUrl(path: string) {
  const issuerPath = new URL(mrfqyOidcIssuer()).pathname.replace(/\/$/, '');
  return `${mrfqyApiBase()}${issuerPath}${path}`;
}

export function mrfqyClientAuthHeader() {
  const id = process.env.MRFQY_OIDC_CLIENT_ID || '';
  const secretValue = process.env.MRFQY_OIDC_CLIENT_SECRET || '';
  return `Basic ${Buffer.from(`${id}:${secretValue}`).toString('base64')}`;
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
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code: opts.code,
    redirect_uri: opts.redirectUri,
    client_id: process.env.MRFQY_OIDC_CLIENT_ID!,
    client_secret: process.env.MRFQY_OIDC_CLIENT_SECRET!,
    code_verifier: opts.codeVerifier,
  });
  const res = await fetch(issuerServerUrl('/token'), {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`token_exchange_failed:${res.status}:${text.slice(0, 200)}`);
  }
  return (await res.json()) as { id_token?: string; access_token?: string };
}

type Jwks = { keys: JsonWebKey[] };
let jwksCache: { at: number; keys: JsonWebKey[] } | null = null;

async function signingKey(kid: string) {
  const fresh = jwksCache && Date.now() - jwksCache.at < 10 * 60_000;
  if (!fresh || !jwksCache!.keys.some(k => (k as { kid?: string }).kid === kid)) {
    const res = await fetch(issuerServerUrl('/jwks'), { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error('jwks_unavailable');
    jwksCache = { at: Date.now(), keys: ((await res.json()) as Jwks).keys ?? [] };
  }
  const jwk = jwksCache!.keys.find(k => (k as { kid?: string }).kid === kid);
  if (!jwk) throw new Error('jwks_key_missing');
  return createPublicKey({ key: jwk, format: 'jwk' });
}

export type MrfqyClaims = {
  iss?: string;
  aud?: string | string[];
  exp?: number;
  iat?: number;
  email?: string;
  email_verified?: boolean;
  sub?: string;
  nonce?: string;
  name?: string;
  mrfqy_admin?: boolean;
};

export async function verifyIdToken(idToken: string, nonce: string) {
  const issuer = mrfqyOidcIssuer();
  const clientId = process.env.MRFQY_OIDC_CLIENT_ID!;
  const decoded = jwt.decode(idToken, { complete: true });
  if (!decoded || typeof decoded === 'string' || !decoded.header.kid) {
    throw new Error('invalid_id_token');
  }
  const payload = jwt.verify(idToken, await signingKey(decoded.header.kid), {
    algorithms: ['RS256'],
    issuer,
    audience: clientId,
  }) as MrfqyClaims;
  if (payload.nonce !== nonce) throw new Error('nonce_mismatch');
  if (payload.email_verified !== true) throw new Error('email_not_verified');
  if (!payload.sub || !payload.email) throw new Error('missing_claims');
  return payload;
}

export function mrfqyAdminMarketingUrl(websiteId: string, locale = 'en') {
  const base = (process.env.NEXT_PUBLIC_MRFQY_ADMIN_URL || 'https://admin.mrfqy.com').replace(
    /\/$/,
    '',
  );
  const url = new URL(`${base}/${locale}/dashboard/marketing`);
  url.searchParams.set('pixel', 'umami');
  url.searchParams.set('websiteId', websiteId.trim());
  return url.toString();
}
