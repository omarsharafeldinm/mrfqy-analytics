# Mrfqy Analytics fork

Based on [Umami](https://github.com/umami-software/umami) **v3.5.1** (MIT). Product branch: **`mrfqy`**.

## Environment (Coolify)

| Variable | Purpose |
|----------|---------|
| `DISABLE_TELEMETRY=1` | No Umami telemetry pixel |
| `DISABLE_UPDATES=1` | Hide upstream update nags |
| `MRFQY_OIDC_CLIENT_ID` / `MRFQY_OIDC_CLIENT_SECRET` | From HQ → Analytics & Terminal. Also used to fetch settings and report usage |
| `MRFQY_OIDC_ISSUER` | Default `https://api.mrfqy.com/api/v1/oidc` (the public issuer named in tokens) |
| `MRFQY_PUBLIC_URL` | Default `https://analytics.mrfqy.com`. Builds the redirect URI; never taken from request headers |
| `MRFQY_API_URL` | Optional internal Mrfqy API origin, e.g. `http://api:3001`. Default: the issuer's origin |
| `MRFQY_ALLOW_PASSWORD_LOGIN` | Set `1` for break-glass password login. Off by default: the server refuses passwords |
| `NEXT_PUBLIC_MRFQY_ADMIN_URL` | Default `https://admin.mrfqy.com` |

## What Mrfqy mode does

- Sign-in only through Mrfqy ID (PKCE, nonce, verified email required). A Mrfqy ID is linked to one Analytics account; an email already linked to another Mrfqy ID is refused.
- Admin follows the `mrfqy_admin` claim (Mrfqy HQ super admins).
- Settings and blocked accounts come from HQ every 30 seconds. Blocking or pausing ends access on the next request.
- Limits from HQ: websites per account, events per month (needs Redis; over the limit events are dropped, the site keeps working), data retention (daily cleanup).
- Every 30 minutes each account's websites and usage are sent to HQ, so HQ shows who uses Analytics and for which sites.

Redirect URI: `https://analytics.mrfqy.com/api/auth/mrfqy/callback`

## Database

Apply migration `prisma/migrations/20251223100000_mrfqy_sub`.

## Image

Target: `ghcr.io/omarsharafeldinm/mrfqy-analytics:v3.5.1-mrfqy.1`