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

## Gemini readiness and LINE delivery

- The model picker displays the summary worker's own heartbeat, separate from
  the Windows scraper and tracking worker. Model listing alone does not prove
  generation, billing or provider quota.
- Operators can send a reviewed, completed comparison report as a native Retro
  LINE Flex card and authenticated report link. The server supplies the exact message
  preview and approved recipient aliases; the browser never receives LINE
  tokens or recipient IDs.
- For v4 reports, the card includes the saved observation and experiment only
  when the highlighted clip can be matched unambiguously and has analysis.
  These observations are AI hypotheses, not proof of cause. No new Gemini call
  is made when preparing a card.
- The report shows provider token counts when available; these are not a price.
  Check Gemini billing and the LINE message quota separately.
- Set `LINE_CHANNEL_ACCESS_TOKEN`, `LINE_RECIPIENTS_JSON` and
  `KALOSIGHT_PUBLIC_ORIGIN` on the API, not Vercel. The API requires migration
  `0011_summary_worker_line_delivery`. Missing configuration is shown explicitly
  and sending remains unavailable.
- A confirmation is required for every send or manual retry. Acceptance,
  failure and uncertain outcomes are persisted. Retries reuse the original
  payload and LINE retry key; accepted messages cannot be resent through this
  flow, and retries expire after 23 hours. Acceptance does not prove receipt/read.
- Existing text deliveries retain their original payload/key after the upgrade;
  they are not silently resent as Flex. Preview/copy controls alone never send.
  Old signed card links retain their original content. New cards require the
  updated API and frontend so the sender sees their full content before sending.
- New v3 cards are sent by Rocky OA and forwarded from the LINE chat using
  LINE's native Forward menu. No LIFF login or separate share page is needed.
  A single approved recipient is shown by name without a redundant selector.
  Deploy the v3 API and frontend together before sending new cards.
- For legacy card links with user-controlled LIFF forwarding, keep a LINE Login LIFF app: Full size,
  endpoint `https://<frontend-origin>/line-share`, `openid` scope, Share target
  picker enabled, and a published channel for users outside developer roles.
  Set public `LINE_LIFF_ID` on the API. Missing LIFF configuration is explicit
  and omits the forwarding button; OA card push still works.
- `/line-share` does not require a KaloSight session, but requires a signed
  server-issued link to a reviewed, complete report. Only the card teaser,
  observations, ideas, brand names and period are exposed, not the full report/source data, OA
  token or recipient IDs. Anyone holding that link can view the card.
  Unreviewing, deleting or changing the report revokes the old link; it cannot
  erase messages already sent to LINE. Full reports remain authenticated.
- The LIFF page uses the official SDK and lets the user choose friends/groups
  (not OpenChat) through Share target picker. It sends as that user, not as the OA.
  Opening the page never sends; cancellation is not success, no automatic retry
  occurs, and a successful SDK result does not prove recipient read/receipt.
