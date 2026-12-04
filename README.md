# KaloSight frontend

Vercel serves only the frontend. The Django API must run separately on HTTPS;
the worker and database are not deployed by this project.

- Use the repository root (`./`) as the Vercel Root Directory.
- `vercel.json` configures Vite, `npm run build`, `dist`, API rewrites and SPA
  deep links. Set `KALOSIGHT_BACKEND_ORIGIN` to the HTTPS origin of the API for
  the target environment. Do not include `/api`, a path, credentials, query or
  trailing slash. The API rewrite uses a deployment-scoped environment reference.
- The `prebuild` check rejects missing or unsafe origins on Vercel; local builds
  still use the local development proxy without requiring a cloud API origin.
- The production API origin is `https://kalosight-api-production.up.railway.app`.
  Configure it for Production only; do not share it with preview deployments.
- Use an isolated staging API, database and worker for preview. Never put secrets
  in frontend files or variables prefixed with `VITE_`.
- Before use, verify deep links, login, cookies, CSRF, API caching and permissions
  on the deployed preview. This configuration has not been verified on Vercel.
