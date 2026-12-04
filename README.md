# KaloSight frontend

Vercel serves only the frontend. The Django API must run separately on HTTPS;
the worker and database are not deployed by this project.

- Use the repository root (`./`) as the Vercel Root Directory.
- `vercel.json` uses `npm run build:vercel`: Vite builds `dist`, then
  `scripts/vercel-build.mjs` writes static files and explicit API/SPA routes to
  `.vercel/output` using Vercel's Build Output API. Set `KALOSIGHT_BACKEND_ORIGIN` to the HTTPS origin of the API for
  the target environment. Do not include `/api`, a path, credentials, query or
  trailing slash. The API origin is resolved during the deployment build.
- The `prebuild` check rejects missing or unsafe origins on Vercel.
  Local `npm run build` does not require a cloud API origin.
- The production API origin is `https://kalosight-api-production.up.railway.app`.
  Configure it for Production only; do not share it with preview deployments.
- Use an isolated staging API, database and worker for preview. Never put secrets
  in frontend files or variables prefixed with `VITE_`.
- Production smoke checks passed on `https://frontend-rocky.vercel.app`: assets,
  deep links and refresh, JSON health/session APIs, anonymous access denial,
  Secure CSRF cookies, POST/CSRF checks and uncached independent sessions.
- Successful account login and authenticated data pages still require a user
  to sign in directly. AI jobs, workers and report generation were not tested.
  Preview deployments still require their own isolated API and verification.

## Tracking

- Charts, tooltips, series legends and preview headers use the shared Retro
  paper, ink and brand color tokens.
- Tracking stores the counters returned by yt-dlp without rounding them in the
  app. TikTok can return rounded or independently updated counters: a recorded
  delta of zero means the received value is unchanged, not proof of no growth.
