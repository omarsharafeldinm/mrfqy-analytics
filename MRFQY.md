# Mrfqy Analytics fork

Based on [Umami](https://github.com/umami-software/umami) **v3.5.1** (MIT). Product branch: **`mrfqy`**.

## Environment (Coolify)

| Variable | Purpose |
|----------|---------|
| `DISABLE_TELEMETRY=1` | No Umami telemetry pixel |
| `DISABLE_UPDATES=1` | Hide upstream update nags |
| `MRFQY_OIDC_CLIENT_ID` / `MRFQY_OIDC_CLIENT_SECRET` | From HQ Ops → Mrfqy Analytics |
| `MRFQY_OIDC_ISSUER` | Default `https://api.mrfqy.com/api/v1/oidc` |
| `NEXT_PUBLIC_MRFQY_ID_LOGIN` | Set `0` to hide Mrfqy ID button |
| `NEXT_PUBLIC_MRFQY_PASSWORD_LOGIN` | Set `1` for break-glass password login |
| `NEXT_PUBLIC_MRFQY_ADMIN_URL` | Default `https://admin.mrfqy.com` |

Redirect URI: `https://analytics.mrfqy.com/api/auth/mrfqy/callback`

## Database

Apply migration `prisma/migrations/20251223100000_mrfqy_sub`.

## Image

Target: `ghcr.io/omarsharafeldinm/mrfqy-analytics:v3.5.1-mrfqy.1`