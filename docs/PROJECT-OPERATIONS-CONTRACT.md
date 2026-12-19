# MowMatter project operations contract

## Native and PWA app plan — December 17, 2026

Plan only, with nothing built: [APP-PLATFORM-PLAN.md](APP-PLATFORM-PLAN.md) proposes one Expo SDK 58 / Expo UI codebase. It would produce a Pro app (business and crew) and a Home app (homeowners), each also shipped as a PWA. It also proposes first-class multi-property customers and timed approvals: an add-on cutoff before each visit, an on-site proposal window, and quote expiry. Timeouts never approve charges. Crew remains a responsive website until a store release is verified. Owner decided on December 17, 2026 to ship two store apps: Pro (business and crew) and Home (customers). The owner also decided that timed add-on offers are triggered by AI-recommended add-ons or the "your yard is N stops away" notice, and close halfway between the offer and the estimated visit time. The approaching-stops trigger needs a real arrival estimate first: current dispatch has no ETA and excludes drive time. Until it exists, "stops away" offers use a fixed 15-minute window, which the owner approved. By default, every add-on a customer accepts needs the owner's confirmation before any charge or crew work. A company setting (`addon_owner_review`, in Office and the Pro app, enforced on the server) can switch to automatic confirmation at catalog price. On-site crew proposals give customers 20 minutes to respond by default; each company can change this from 5 to 60 minutes. Customers with several properties get one invoice per property by default; a company setting can switch to one combined invoice. Scheduled expiry and reminders will use Supabase pg_cron, with pg_net calling the API (owner decision, December 18, 2026). Phase 0 is built on branch claude/dazzling-fermat-dn10gw and **applied to production** (see below). It adds migration 20261218033610_properties_and_timed_offers.sql (properties, offer settings, timed offers, arrival estimates), packages/core/offer-window.mjs, and the scheduler SQL in supabase/scheduled/. The full API check passed with 199 tests. On December 18, the API service's own Render settings had no GOOGLE_ROUTES_API_KEY, ROUTE_SIGNING_SECRET, MOW_ROUTING_ENABLED or MOW_ROUTE_NOTICES_ENABLED; the linked environment group was not listed. Never apply MowMatter changes to the Outvision project (jzakijnkdlrxcevqakuk). The connection and activation plan is section 12 of APP-PLATFORM-PLAN.md. If the owner doesn't confirm before the visit is done, it can be confirmed for the next visit. The remaining decisions are in section 11 of the plan.

**Phase 0 applied to production — December 18, 2026.** The owner reconnected the Supabase connector to the MowMatter organization, and it now lists pzymmsfjgspvzbivzvkx. The migration `properties_and_timed_offers` was applied as version **20261218033610**; the repository file is renamed to match.
- Before the apply: 13 companies, 1 customer, 1 visit (with a customer), 1 invoice, and no plans, quotes, yard assessments, offers or subscriptions. The last recorded migration was 20261103150000.
- A rehearsal of the table structure and backfill ran inside a transaction that was deliberately rolled back, and confirmed nothing was kept. The full file was then applied as one transaction.
- After the apply: 1 property, with each customer having exactly one primary; the visit and invoice are linked; no rows are left unlinked. RLS is on for all 7 new tables. anon and authenticated have no table grants and no execute on the new functions; service_role has execute. The live halfway check returned 2026-12-16 03:00 UTC for the plan's example.
- get_advisors (security) shows only the INFO "RLS enabled, no policy" note on the new tables, which matches every existing backend-only MowMatter table. No new WARN.
- Scheduler: pg_cron 1.6.4 is installed. Job `mowmatter-close-due-offers` (jobid 2, every minute, `select public.mow_offer_close_due()`) is scheduled and active, and its first run at 2026-12-18 03:37 UTC succeeded. pg_net is **not** installed, so reminder calls to the API are not set up.
- Rechecked read-only on 2026-12-18 at about 16:16 UTC by a second session, which did not apply anything again. The stored migration text matches the repository file. Counts are unchanged: 1 customer, 1 primary property, and 1 job linked to a property. No linked table has an unlinked row. RLS and grants are as above. The cron job is still active, and its runs keep succeeding. The only security advisor warning is the unrelated `brand_drip.deliver` search_path.
- **Not MowMatter, leave untouched:** this database also holds a `brand_drip` schema, an `http` extension in that schema, and pg_cron job 1, `resend-brand-drip`. They belong to another project sharing the account.
- **Route-planning migration applied December 18, 2026:** the connector's write-approval prompt timed out four times without reaching the owner, so the owner ran `supabase/migrations/20261014115944_operational_route_planning.sql` in the Supabase SQL Editor on the MowMatter project. Read-only verification afterwards: `mow_route_usage` exists with RLS on; `mow_route_reserve` and `mow_route_plan_publish` exist with `search_path=''` and security invoker; anon/authenticated have 0 table grants and 0 execute; service_role can execute both. Security advisors show only the usual INFO "RLS enabled no policy" note (now including `mow_route_usage`) plus `brand_drip` findings that are not ours. Because it ran in the SQL Editor, the history row was added afterwards (version 20261014115944, name `operational_route_planning`, empty statements, like `supabase migration repair`) and verified; the repo file keeps its name.
- **Launch-page history recorded December 18, 2026:** the December 11 migrations were already installed through the browser. Read-only checks found `mow_launch_pages` (with `public_path`), `mow_launch_interests` (RLS on), the `mow_launch_provision_company` trigger and both indexes. `mow_launch_allocate_path` matches the repository byte for byte, and `mow_launch_provision` differs only in whitespace. History rows 20261211205504 `business_launch_drafts` and 20261211231818 `owner_launch_publication` were added with empty statements, like `supabase migration repair`. No schema changed.
- **Migration history now matches the repository:** all 28 live versions and names equal the files in supabase/migrations/, with nothing missing and nothing extra. The live database is still ahead of `main` until branch claude/dazzling-fermat-dn10gw merges.
- **Google Routes setup started December 18, 2026:** API service mowmatter-property follows `main` with auto-deploy off, and still runs `244e900` (which already contains `api/routing`). `main` is 21 commits ahead, but its only `api/` changes are the check scripts. The service's own variables still lack GOOGLE_ROUTES_API_KEY, ROUTE_SIGNING_SECRET and MOW_ROUTING_ENABLED, and live `/health` reports `routing: {provider_configured: false, enabled: false}`. The owner is creating a MowMatter-only Google Cloud key restricted to the Routes API and entering it in the Render dashboard (never in chat). Use Render's **Save and deploy** (reuses the current build) rather than a rebuild, so the live code stays at `244e900`. MOW_ROUTING_ENABLED stays off until one real test route succeeds. Cloud sessions use the personal `mowmatter` environment, which allows mowmatter-property.onrender.com for health checks.
- **Google key saved, not working yet (December 18, 2026):** the owner supplied a Google Maps Platform key, now saved as GOOGLE_ROUTES_API_KEY on mowmatter-property with **no deploy** (it takes effect on the next deploy). Direct tests from a cloud session using public landmark addresses: Routes API `computeRouteMatrix` returned 403 PERMISSION_DENIED for routes.googleapis.com; Geocoding returned "You must enable Billing on the Google Cloud Project"; legacy Distance Matrix is not enabled. **Owner to do in Google Cloud:** attach billing to the key's project, enable the Routes API, and make sure the key's API restrictions allow Routes API and it has no website (HTTP referrer) restriction. ROUTE_SIGNING_SECRET is still unset (the code falls back to SUPABASE_SECRET_KEY; a dedicated secret via Render's Generate is preferred). Retest the key before any deploy or enabling MOW_ROUTING_ENABLED.
- **Google key working (December 19, 2026):** after the owner linked billing (free-trial account) and enabled the Routes API, the same key returned real drive times from `computeRouteMatrix` for public landmark addresses, and the repository's own `roadMatrix` adapter parsed a 3×3 matrix correctly. Still not deployed. Render can only deploy the latest `main` for this service (no commit choice from the connector); `main` (`bf15c74`) passes the build command `npm ci && npm test` locally, 185/185, and its only `api/` changes since `244e900` are check scripts.
- **NWS contact (December 19, 2026):** `api/weather/nws.mjs` now sends `User-Agent: MowMatter (https://mowmatter.com, support@mowmatter.com)`, using the support address the site already publishes. On branch claude/dazzling-fermat-dn10gw only; it reaches production when this branch merges and the API deploys.
- **Route planner switched on (December 19, 2026):** at the owner's request, MOW_ROUTING_ENABLED=true was saved on mowmatter-property and the API deployed: `dep-dciu4mou01pc73aiimfg`, commit `bf15c74` (latest `main`), live 01:49:23 UTC. Live `/health` now reports `routing: {provider_configured: true, enabled: true}`; property lookup and SMS status are unchanged (SMS still not ready), and foreign origins still get 403. ROUTE_SIGNING_SECRET is still unset (falls back to SUPABASE_SECRET_KEY). Not yet done: one owner test route in Office (calculate → review → publish) with test visits only, and confirming Crew ordering.

## Automatic private pages and owner publication — December 11, 2026

Owner authorized deployment of a self-service Make page live option, superseding the earlier hard-disabled publication gate. Pages still start as private drafts; no existing page is to be published by installation. New workspace setup collects a business ZIP and prepares the private page after creating the company. Existing company branding supplies name/logo/colors; server-resolved ZIP geography selects one of seven first-party regional photo packs. These are shared representative AI-generated images, not uniquely generated client-work photographs. Unknown locations require owner completion rather than guessing. Public paths use /state/city/business; duplicate names receive a deterministic suffix. Kelley’s reserved path is /ohio/galloway/kelleys-lawn-care.

Publication checks current verified owner membership and explicit review confirmation, and snapshots only the saved sanitized draft. Other drafts stay private. Owners may take their page offline and export/delete individual interest requests. Public requests resolve ownership on the server and keep contact permission separate from marketing consent. Publishing sends no messages and creates no bookings. Live database inspection found 10 companies/10 private pages/zero live pages; a rolled-back service-role test verified duplicate path handling and direct anon/authenticated allocation denial. No new paid worker, scheduler, or runtime image-generation service is required: image selection uses a fixed reviewed regional catalog.

Regional imagery update: confirmed ZIP 43119 uses two Galloway-inspired photorealistic spring scenes generated as representative imagery. Visible captions distinguish these from real client work. Generic/unconfirmed regions retain the illustration. The original MowMatter logo remains unchanged, forms stay disabled, and pages stay unpublished. Office tests (22 cases plus legacy scripts), API checks (185 cases), asset checks, and desktop/mobile review passed locally.

Logo correction: landing pages use the existing original `web/dist/brand-icon.png` in the platform bar, endorsement badge, and footer. The same bytes are mirrored into Office and the legacy root. Self-contained review copies embed this original asset. No generated substitute or recoloring; company colors never alter the MowMatter logo. Publication and email holds remain in effect.

## Company landing-page themes — December 11, 2026

Shared landing-page branding now includes a MowMatter platform bar, header endorsement, and prominent footer. Validated company primary/accent colors drive page surfaces, buttons, borders and illustration colors. Existing company-scoped branding settings gain three palette presets and retain custom colors/logo upload; selecting a preset does not save or send anything. No schema, access policy, or publication control changes. Office tests (21 cases plus legacy scripts), API checks (185 cases), palette behavior, safe theme fallbacks, shared assets and desktop/mobile previews passed locally. Customer pages remain unpublished and capture stays hard-disabled.

## Business launch-page review — December 11, 2026

Production installation authorized December 11: reusable business-scoped spring pages, owner-only Office editing and standalone authenticated previews, automatic draft provisioning for future businesses. Supabase schema/backfill and launch function installed through the existing 50jcarlson-36 admin browser; connector access was denied. Live database checks found nine businesses/nine private drafts, no published snapshots, RLS on both new tables, and no anon/authenticated direct access. A service-role company-insert provisioning test passed and was rolled back. Radius/month are unset for every business. The function hard-locks public rendering/capture off and sends no messages. The full Office test command, 12 focused launch tests, Deno type check, generated build and shared-asset checks passed. Office source deployment and authenticated live owner-preview verification are tracked separately from database installation. See docs/SPRING-LAUNCH-PAGES.md for remaining pre-publication privacy gates.

Office commit bcd4eea033026b99f86ccd8c912954153b1235e0 deployed live as Render dep-dce68iflot8c7396guk0. On office.mowmatter.com, the existing signed-in Txalawn owner loaded the editor, saved an unchanged private draft, read its empty inquiry list, and opened its standalone branded preview with Powered by MowMatter. The same authenticated browser was denied all eight other business previews, including Kelley’s. This verifies one live principal against all nine businesses, not every possible user/role combination. Public page and interest requests returned 404 for all nine slugs; unsigned get/save/leads returned 401 and unrelated origins 403. No emails were sent and no business pages published. Initial CI stopped on formatting in the changed drift script; corrected formatting and explicit Deno dependency mode are included in the follow-up.

## Lead inbox update — October 28, 2026

Owner selected hello@mowmatter.com in Zoho and retained existing sending providers. Zoho's existing Hello group has one active recipient, jcarlson@mowmatter.com; the labeled receiving-address test was reported delivered by Resend. No extra paid mailbox was created.

The capture change adds Resend internal alerts after persisted platform leads, homeowner requests, and support/privacy requests. It uses the existing RESEND_API_KEY secret, fixed branded sender/recipient, minimal reference/contact content, and bounded retries with stable provider idempotency. Saved requests remain authoritative when mail fails; this is not a durable alert outbox. Eleven focused capture security/alert tests passed.

Live October 29 after owner approval. The Supabase connector's account lacked access, but the existing Chrome session for 50jcarlson-36 had legitimate project administration. Reviewed deployed source matched the repository base exactly before modification. Updated index.ts and added lead-alert.mjs through the function editor; verified exact contents and deployed without changing authentication or existing secrets. PR 18 merged as 46c01da6e3ade95a40c4287ca1b7430e6c20320e. The actual contact form saved a labeled internal test at hello@mowmatter.com. Resend receipt 01a18798-fd86-7cdf-b952-08481debbc3a reported delivered; New MowMatter inquiry was verified in the Zoho Inbox. This is a test record, not customer activity.

Last updated: 2026-10-13, America/New_York.
Purpose: durable technical handoff and source of truth for project identity, deployment, access, decisions and evidence. This is an engineering operating agreement, not a legal services contract.

## Start here
Read this document before asking Joshua Carlson for connection details or making deployment changes. Reuse recorded identifiers. Recheck changing state through available connectors; do not assume a prior browser login persists. Update this document when an observation changes. Facts below have explicit evidence or status, not implied completion.

## Owner and scope
- Owner: Joshua Carlson (Josh).
- Product: MowMatter, a lawn-care operating platform for owners, field crews and homeowners.
- Primary site: https://mowmatter.com
- Office: https://office.mowmatter.com
- Crew: https://crew.mowmatter.com
- Crew is a responsive mobile website, not a released native iOS/Android app.
- Brand: MOW MATTER; “The chemistry of curb appeal.”
- Goal: organized operations, recurring revenue, nearby growth, owner-controlled pricing, estimated business value, weather-assisted planning and reviewed photo insights.
- Business address supplied by owner: 30 N Gould St Ste R, Sheridan, WY 82801. Do not infer a verified legal entity name or jurisdiction from this address.

## Repository and source paths
- GitHub: https://github.com/50jcarlson-36/mowmatter
- Production branch: main.
- Use the GitHub connection belonging to 50jcarlson-36 / 50jcarlson@gmail.com, not the unrelated ghostUX connection.
- This session's connector link ID: link_6a70e13e107c81918e45eed2eef101db. Rediscover if the tool no longer lists it.
- Public marketing source: web/dist.
- Legacy marketing copies also exist at repository root. Keep corresponding edited files identical while this layout remains in use.
- Office static assets: office/dist.
- Crew static assets: crew/dist.
- Backend: api.
- Database changes: supabase.
- Do not put server code, private customer photos, environment files or credentials in the public assets directory.

## Cloudflare — confirmed identities and routing finding
- Account ID: 59ec48a67d3ebcbf997d47c9e520b0f9.
- Worker name: mowmatter.
- Worker URL, confirmed by owner screenshot: https://mowmatter.50jcarlson.workers.dev
- Owner describes prior manual deployment via Wrangler.
- Cloudflare's existing GitHub-integrated Workers Builds also runs successfully. This is separate from the GitHub Actions workflow added below.
- Critical evidence: owner screenshot received 2026-10-11 12:46 ET shows Production → Domains and routes: workers.dev = mowmatter.50jcarlson.workers.dev; Custom domains = —; Routes = —.
- Superseded by the 13:33 ET screenshot: the Worker now displays route mowmatter.com/*. The earlier missing-route diagnosis is no longer current. Do not repeatedly diagnose a missing GitHub token as the reason the existing Cloudflare builds cannot run.
- Public apex and www previously served old homepage; advantage.css returned 404 after a successful build. The actual apex origin has not yet been identified.
- Next deployment repair: inspect existing zone DNS/Worker routes and the current apex origin, then attach the intended public domain to the correct Worker with a deliberate migration. Preserve Office, Crew, email/MX and API records. Do not blindly replace unrelated DNS.
- Browser dashboard URL: https://dash.cloudflare.com/59ec48a67d3ebcbf997d47c9e520b0f9/workers/services/view/mowmatter/production
- Public-site readiness requires both a successful release AND public domain verification.

## Deployment paths — do not confuse them
1. Existing Cloudflare Workers Builds: observed successful. Uses its existing Cloudflare-side credentials.
2. GitHub Actions: .github/workflows/deploy.yml added on main at abb8a2e7a978a5c6f1c3fbcf5c32caf7a5ec4145. On push to main or manual workflow_dispatch; cloudflare/wrangler-action@v3; Wrangler 4; command deploy --config wrangler.toml.
3. wrangler.toml: name mowmatter; assets.directory ./web/dist; html_handling none; compatibility_date 2026-10-11. Exact apex Worker route added subsequently; see routing repair evidence below.
4. New Actions workflow expects repository secrets CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID. Account value must be the ID above.
5. Verified run https://github.com/50jcarlson-36/mowmatter/actions/runs/38150632301 failed at Check deployment secrets: Missing repository secret CLOUDFLARE_API_TOKEN. Account secret was not independently verified because the first check exited.
6. Missing Actions secrets do not invalidate the existing Cloudflare deployment connection. GitHub connector cannot read/create repository secrets; do not claim otherwise.
7. Choose one automatic production publisher once the intended path is verified; avoid competing builds. Do not disable the working publisher before its replacement succeeds.

## Render
Workspace: MowMatter, team tea-db1qtlks728c73dpaplg.
- API service mowmatter-property: srv-db1ruvmgekts73f6sud0; https://mowmatter-property.onrender.com
- Office static service mowmatter-office: srv-db1rsc7avr4c73da38jg
- Crew static service mowmatter-crew: srv-db1rtiad0e5s73944hpg
- These services were configured for manual deploys when inspected October 10. Reverify if changed; saving an environment setting is not proof that current source is deployed.
- API was observed on a free instance with cold-start delays; no upgrade was performed here.
- API release cc0e1f2bc809ed0ef1ca4e8c7755a7ae5949810e succeeded October 10; Office and Crew release 6d75be79880034954e3a2190aa4085601d607329 succeeded. These are last verified releases, not assertions of current versions.
- API health /health returned 200; unauthenticated POST /api/operations/settings returned 401.
- /operations.html and /services-preview.html on Office returned 200.

## Supabase and service credentials
- Project ref: pzymmsfjgspvzbivzvkx.
- Project URL: https://pzymmsfjgspvzbivzvkx.supabase.co.
- Backend service credentials stay server-side; preserve tenant isolation and RLS.
- Never request credentials in chat or store them in this document, code or public assets.
- Render environment group observed: mowmatter, evg-db1rg3nlk1mc739vnv20.
- OpenAI key name observed in Render: OpenAI_api_key. Backend supports both canonical OPENAI_API_KEY and this alias, canonical first.
- Other photo configuration names: PHOTO_INSIGHTS_ENABLED, PHOTO_INSIGHTS_MODEL, PHOTO_INSIGHTS_DAILY_LIMIT. Presence was verified; values and a successful live analysis were not.
- Stripe names observed: STRIPE_CONNECT_ENABLED, STRIPE_CONNECT_WEBHOOK_SECRET, STRIPE_WEBHOOK_SECRET. Environment group included stripe_live_key, stripe_live_secret_key, supabase_api_key, supabase_api_secret_key, realestate_api. Names alone are not payment-readiness evidence.
- User reports Resend configured. User reports Vonage keys added in Render in another workstream; current delivery and carrier registration need independent verification.
- Google/Facebook login have prior setup work; do not call them end-to-end verified based only on button presence.
- No need to repeat project URLs or ask for already-recorded account IDs.

## Commercial decisions
- Starter subscription $0, up to 10 customers; platform fee 3.5%.
- Growth $49/month, up to 50 customers; platform fee 2.5%.
- Scale $129/month, unlimited customers; platform fee 1.5%.
- Stripe processing is additional. Homeowners pay the lawn company; the operator handles service refunds/disputes.
- Instant Quotes is a separate add-on with a trial. Existing marketing describes proposed $39/month, 25 quotes; 14 days/up to 10 trial quotes; $1 overage only if enabled. Verify billing implementation before treating these as activated products.
- Photo insights optional and chargeable; owner reviews suggestions/prices, homeowner explicitly approves additional work.
- Business valuations are estimates, not verified appraisals, sale-price guarantees or loan approvals.
- Never fabricate customer activity, achieved savings, testimonials or business values as verified social proof.

## Feature limits and release checks
- Photo analysis: private crew job photos, company-scoped access, image normalization, owner review, explicit homeowner choices. Allowance/credit activation and a real provider test remained outstanding in this workstream.
- Weather adapter uses NWS; guidance does not automatically reschedule confirmed customer appointments.
- Earlier automatic job scheduling, native apps, paid add-on activation and loan qualification must not be inferred from mockups.
- Additive migration 20261010144631_yard_weather_operations.sql was applied in prior work; migration history reconciliation remained documented as outstanding before CLI push.
- 90 tests and formatting/drift checks passed for the October 10 release. Newer changes require their own CI result.
- Drift check: api/scripts/check-drift.mjs; canonical shared auth/pricing/insight assets are synchronized. Preserve this gate.
- Do not claim global production readiness from a 200 response or a passing build alone.

## Latest marketing change
- Commit cff256963d59051d5338732c9bc6d1259e38dbe4 adds the MowMatter Advantage and first-customer photo presentation.
- Files: web/dist/index.html, web/dist/advantage.css, web/dist/assets/customer-before.jpg, customer-after.jpg, customer-presentation.jpg; matching root copies.
- Six benefits: estimated business value, nearby growth, cost visibility, route/weather planning, reviewed AI upsells, visible crew work.
- Real photos provided by owner from a testing customer; do not describe them as a proven AI-generated business outcome.
- Original before/after photos remain primary; AI-cleaned presentation is separately labeled and expandable.
- Original files: 20261010_132752.JPG (before), 20261010_151503.JPG (after). Different camera angles.
- Quality check and Cloudflare build succeeded, but the public apex still returned the old page at last check.

## Working agreement for future agents
- Read this contract and current source before asking for repeated setup information.
- Continue authorized development, reversible fixes, repository changes and requested deployment work without repeatedly asking permission.
- Authorization does not grant unavailable tools or bypass mandatory credential/security confirmations.
- Discover installed connectors first. Distinguish GitHub access, Cloudflare's Git integration, API deployment credentials and a browser session.
- Do not promise access to the user's phone/local Chrome. Shared cloud browser is separate; logins may expire.
- If blocked, report the exact failing action, error and minimum missing capability. Do not say “everything is disconnected” when only one path fails.
- Scope changes to MowMatter. Do not alter Outvision or 36seas merely because they share an account.
- Check current main, preserve unrelated changes and use expected-SHA ref updates.
- Record deployed commit, test result, actual public URL and remaining blockers after each release.
- Keep this contract current; it is a durable reference, not a guarantee of perpetual authentication or automatic availability in every unrelated chat.

## Routing repair evidence — 2026-10-11
- Commit 0373657625eb46aeea6a01626c468cdfc78fb827 added only the exact route mowmatter.com/* with zone_name mowmatter.com to root wrangler.toml. No DNS records were changed.
- Cloudflare Workers Build 20df687a-bab1-4639-a502-63cf21c60c80 completed successfully; reported Worker version 748c47bc-9132-4ea4-a60c-d9a864b0d84a. Quality CI passed.
- After the successful build, a cache-busted apex request still returned the old 5,202-byte homepage; cache-busted advantage.css returned 404. Office and Crew returned 200.
- This is NOT a verified live routing repair. A successful build did not establish public route activation. The reason remains unverified: inspect Cloudflare build root/config selection, deploy command versus version upload, active deployment and zone routes.
- No direct Cloudflare MCP tool was available in this session. GitHub write access works. The parallel GitHub Actions deploy still fails at its deployment credential check.
- Next dashboard action: review Worker Settings → Domains and routes and Build configuration. If connecting a Custom Domain instead of the configured route, align wrangler.toml after inspecting any existing apex DNS conflict; preserve Office/Crew/mail. Never blindly remove a conflicting record.

## Updated routing evidence — 2026-10-11 13:38 ET
- Owner screenshot confirms route mowmatter.com/* exists on mowmatter.
- Build settings screenshot confirms main branch, root /, no build command and npx wrangler deploy. Root config is the only Wrangler config in main; no competing wrangler.jsonc was found.
- Current main eee4d08a036a1f9a81e3321c631a1c3d7f356e05 passed Cloudflare Workers Builds; version 4907bcd3-2535-4f28-9b39-e29110e790ea.
- Cache-busted public /index.html still serves old content. Response includes rndr-id and last-modified October 11 01:04:37 UTC, evidence traffic still reaches a Render origin. Exact reason for Worker bypass remains unverified.
- Next targeted check: Cloudflare zone DNS for apex record proxy status (Workers routes require proxied DNS), then route conflicts/active deployment if already proxied. Do not change Office/Crew/mail.
- Direct dashboard attempt reached Cloudflare sign-in. No authenticated Cloudflare API connector is exposed in this session. Existing Git-connected builds remain functional; that connection does not provide dashboard/DNS edit access to the agent.

## Apex activation and homepage repair — 2026-10-11 14:09 ET
- Owner screenshot confirms apex CNAME @ -> mowmatter.onrender.com is Proxied. Office/Crew remain DNS only.
- Public advantage.css and original before/after assets now return 200 with expected lengths (2771, 344497, 270802). /index.html serves updated 11165-byte homepage. DNS proxy activation resolved Worker bypass.
- Public / returns 404 because html_handling none disables directory index resolution. Changed root wrangler.toml to auto-trailing-slash to serve index.html at /. Existing .html links redirect to canonical extensionless paths; query strings remain handled by Cloudflare. Verify public root after successful build before calling it complete.

## Public AI Intelligence release — 2026-10-11
- Homepage root repair 451deaa6e1f7fbec58f4f16a5eb1c8bbe4e0bcde passed quality and Workers Builds, version c4a7c5b8-a2ea-444f-8346-68265e5e109e. Public root returned 200 with new advantage content; stylesheet and original yard photographs returned 200.
- Added homepage teaser, AI Intelligence navigation, dedicated ai-intelligence.html and responsive ai-intelligence.css; mirrored root and web/dist copies. Platform page links to the new page.
- Page explains local NWS weather, permission-based job location, original before/after photos, uncertain plant/grass/tree/shrub suggestions, owner-reviewed scheduling and treatment needs, and explicitly approved optional customer upgrades. Does not claim all capabilities are validated live or that mobile browsers track continuously in the background.
- Owner clarified patent filing is planned, not filed. Do not publish Patent pending until filing is confirmed.

## Visual AI Intelligence update — 2026-10-11
- Added native SVG weather/location/camera/plant/calendar/approval icons, illustrative route diagram, original photo montage, and existing Crew/Office previews to the homepage and dedicated AI Intelligence page.
- Added owner/homeowner proposal walkthrough: verify observation, configure scope/labor/pricing, present photo-backed explanation and get explicit approval. Revenue and satisfaction described as intended benefits, not measured outcomes. All diagrams and proposal/interface examples identified as illustrative.
- Responsive layouts stack on mobile. No new provider or operational automation was enabled by this marketing update.

## Annotated before/after presentation — 2026-10-11
- Owner supplied clearer after photo 630602BC-CD2E-49C0-8C6F-6580B600BD8A.jpeg; published unaltered as assets/customer-after-clear.jpg with root/web mirror. Original pixels preserved.
- Added code-native SVG leader lines and numbered hedge/lawn/bed-edge flags over the after image, with an explicit illustrative insights badge and explanatory legend. No live AI analysis or confirmed species/diagnosis claimed.
- Both homepage and intelligence page now show labeled before/after images; mobile stacks the comparison for readable flags. Updated the workflow to show approved care returning to routing, scheduling and management.

## Care profile and example upsells — 2026-10-11
- Added illustrative hedge-shrub profile with species awaiting verification, sample warm/rain weather, owner-configured 6-week review interval, labor/schedule context and +$50/visit hedge-trimming example.
- Added owner/homeowner guidance panels and sample extra bed edging +$20/visit and small-bed mulch refresh +$85/service. All rates/scopes/intervals labeled illustrative, not platform charges or universal care guidance; nothing booked or billed by these static examples.

## Consistent AI-enhanced true after — 2026-10-11
- Owner confirmed D097DE39-8A8B-4155-9C94-9816D012A2D9.jpeg is the true after photograph; byte-identical to prior 630602BC-CD2E-49C0-8C6F-6580B600BD8A.jpeg. Keep genuine before source, no simulated lawn-service result.
- Built-in imagegen produced a presentation enhancement from the confirmed after source. Prompt requested light/color/clarity only and unchanged viewpoint/yard/hedges/grass; generative details can differ, so enhanced images are labeled and unenhanced source remains available.
- Published assets/customer-after-enhanced.jpg and mirrored root copy; used consistently in homepage and AI page comparisons/profiles. SVG insight flags remain separate code overlays. Unenhanced after can be viewed from both pages.

## Connected intelligence graphic — 2026-10-11
- Replaced plain hero context list with branded hub graphic: Mow Matter mark, matching weather/location/photo/calendar SVGs, connecting lines, compact context tiles and route/schedule/customer-history output strip. Responsive two-column tiles retain readable text on mobile. No live telemetry or automation status implied.


## Photo-linked Mow Matter Care Tags — 2026-10-11
- Added branded care-label cards directly beneath the real before/after comparison, matching numbered hedge, lawn and bed-edge annotations.
- Tags include category, unconfirmed species status, code-native care/weather/calendar symbols, expandable instructions and optional service examples (+$50 hedge trimming, +$20 extra bed edging; mowing priced per approved plan).
- Sample intervals and prices clearly labeled; no confirmed botanical identification, live diagnosis, charge or booking implied. Owner verifies care and scope; homeowner approves additional work.
- Cards stack on narrow screens and use semantic headings/details without new JavaScript dependencies.


## AI messaging consolidation — 2026-10-11
- Homepage has one AI teaser/photo comparison; removed duplicate first-customer photo story. Three benefit bullets lead to inline account creation and the dedicated AI page.
- AI page consolidated into hero, three capabilities, one real-photo/Care Tag proof, owner/homeowner guidance, one connected work flow with Office/Crew previews, compact FAQ and final signup CTA.
- Removed repeated photo/profile/service-price sections and redundant capture/review/approve explanations. Retained sample pricing, original-photo access, species uncertainty, pending photo analysis validation and mobile-web location limits.
- Signup CTAs link to existing early-access inline Business Login/account creation; quote and homeowner links provide secondary exploration. No fabricated urgency, live results or new automated operations implied.


## Graphical homepage advantage cards — 2026-10-11
- Replaced six numbered text-only cards with graphic-led benefit cards: conceptual business-value trend, neighboring route, actual $0 Starter subscription details, illustrative weather/week plan, example +$50 care offer and crew photo-record preview.
- Shortened benefit copy, added high-contrast destination CTAs and an account-creation banner. Removed the redundant manual-workflow comparison beneath the cards.
- No illustrative trend/route/weather graphic represents actual customer performance or telemetry. Retained fee disclosures, estimate limits, AI validation status and labeled example/photo enhancement. No new scripts or external image dependencies.


## Marketing messaging audit — 2026-10-11
- Reviewed all 22 top-level marketing/support/legal HTML pages and primary CTA destinations. Internal referenced HTML files exist; no missing relative page destinations found.
- Corrected Platform's stale flat 1.5% fee to Starter 3.5%, Growth 2.5%, Scale 1.5%, plus Stripe processing.
- Aligned homepage business-value hook with the actual revenue-snapshot output; snapshot is not a sale valuation. Added a direct account CTA to the snapshot page.
- Business pages share AI Intelligence navigation and account CTA wording. Crew primary CTA opens the real Crew subdomain; native app roadmap remains separate.
- Removed trial/featured-list enrollment implication from generic account CTAs: current early-access/account page has no specialized interest-list capture. Interest parameters do not constitute signup for these lists. Dedicated enrollment remains future work.
- Clarified separate Yard Insights customer sign-in and provider record linking; no payment or scheduling functionality was tested in this messaging review.
- Pricing pages still contain provisional availability statements; reconcile these with a verified functional launch audit before claiming live billing/automation. Audit covered copy, CTA paths and source consistency, not end-to-end payment, provider or authentication outcomes.


## Production billing readiness verification — 2026-10-11 15:25 ET
- Production GET https://mowmatter-property.onrender.com/api/billing/config with Office Origin returned HTTP 200: checkout_enabled=true, stripe_account_verified=true, database_verified=true, stripe_key_configured=true, webhook_configured=true, database_key_configured=true, connect_onboarding_enabled=true, homeowner_payments_enabled=true, quoting_addon_enabled=false.
- Server plan response: Growth 4900 cents/month, fee 2.5%; Scale 12900 cents/month, fee 1.5%. Source maps Starter fee to 3.5%. Ready checks expected account acct_1UNcR11fvEozmSlD charges_enabled and billing-table access.
- Unauthenticated billing status POST returns HTTP 401 (Sign in to Office). No real charge or subscription was created.
- Updated stale marketing statements claiming checkout/payment collection was inactive. Individual connected operators still need active card-payment and bank-payout capabilities.
- Stripe connector account-list request was rejected in this session; account-specific product/portal/webhook registration and delivery-history reads were not performed. API readiness proves server configuration gates, not a successful charge, subscription change or bank payout; full transaction verification remains pending.
- README contains old statements about recurring payments; current homeowner.mjs implements authorized recurring checkout. Do not treat README as complete evidence of deployed recurring behavior without authenticated validation.


## Homeowner care-option access — 2026-10-11

- Invoice account links lead to the authenticated Office customer-account portal. Its top card and invoice rows now link to care options and the existing extra-service request form.
- Care quotes are prioritized above visit photos. “Add this service” requires explicit approval of scope, price and terms, with provider scheduling and payment confirmed separately.
- Hedge trimming, edging/bed cleanup and seasonal-care shortcuts draft a request; the homeowner must submit it. They do not create a charge, booking or approved quote.
- Published AI offers expose a customer consultation link in Office where a customer ID is available. Authentication and existing customer/company access checks remain required; URL identifiers are not access grants.
- Invoice email delivery template and Supabase deployment are unchanged: its existing Manage your account link reaches these options. No new consultation email or SMS is sent automatically.
- A live authenticated homeowner acceptance, provider response and payment remains an end-to-end verification requirement.


## Published dispatch and homeowner approach notices — 2026-10-11

- Implemented route publishing/order, crew/day and seven-day boards, confirmed single-visit moves with timestamp conflict and basic work-time overlap protection, published-order refresh in Crew, and authenticated customer service status/care navigation.
- Added Vonage approaching (two stops/next), reschedule and cancellation notice worker with atomic claims, restricted invoker functions, signed callback status, separate route SMS opt-in and 8 AM–8 PM business-time-zone window. No automatic retry of uncertain sends.
- Activation is gated by MOW_ROUTE_NOTICES_ENABLED=true on the API after migration/provider validation. Existing arrival/completion flow remains separate and unchanged.
- Supabase read access works. apply_migration twice and execute_sql write returned Invalid or expired requestState; read-back confirmed route tables/functions are absent. Migration is committed in api/commerce/route-notices.sql, but NOT applied to production.
- Existing Office visit list remains available when dispatch schema is unavailable. Marketing includes a graphical communication preview and states that approach/schedule-change SMS are being activated.
- Local Postgres and DOM checks passed for ownership, publication, progress, consent/opt-outs, duplicates, stale/overlap checks, reordering, secure service links and care navigation. No carrier delivery or real customer SMS was sent.
- See docs/customer-progress-dispatch.md for exact activation order and verification limits. Restore Supabase write access; deploy API/Office/Crew together on Render; then enable the flag and verify an opted-in test route.


## Go-live code audit — 2026-10-13

- Full report: docs/GO-LIVE-AUDIT-2026-10-13.md (audited commit 3f5edbe). Verdict: code security model sound; not ready for full commercial go-live until blockers B1–B4 are closed.
- Passed: `npm run check` 131/131 tests; `npm audit --omit=dev` 0 vulnerabilities; no committed secrets; every SQL function revoked from anon/authenticated.
- Live Supabase (read-only): no anon/authenticated privileges on mow* tables/functions; advisors show only INFO RLS-no-policy (intended deny-all); mow-crew-proof private, mow-business-logos public; mow_dispatch_routes/mow_route_notices absent.
- Migration drift confirmed: live history has 17 versions (20261004222330…20261011025922); repo has 3 files and 20261010144631 is not in live history. Several production tables/functions (mowmatter_leads, mowmatter_homeowner_requests, mowmatter_directory_listings, mowmatter_rate_limit, etc.) are not defined in the repo.
- Live edge functions: capture v10, crew v8, activity v1, growth v2, business v3, invoice-delivery v1; all verify_jwt=false with in-function auth.
- Public sites, Render, Stripe, Resend and Vonage were not reachable from the audit environment (network policy 403); their state is unverified by this audit.

## Audit remediation prepared — 2026-10-13

- The audited source lives on claude/mowmatter-code-audit-yzacsy; the earlier local payment-recovery checkout is older and has separate unfinished Bird edits. Remediation is prepared in an isolated workspace.
- See docs/GO-LIVE-AUDIT-FIXES-2026-10-13.md for C1–C11 status and release order. Removed duplicate deploy.yml; existing Cloudflare Workers Builds remains the intended automatic marketing publisher.
- Supabase read access succeeded: recovered all 17 original migration SQL records and captured a data-free public application schema (44 tables, 42 functions, four triggers). This does not reconcile migration history, validate a PostGIS restore, confirm backups or deploy any pending SQL.
- B1–B4 remain commercial launch gates. C5 needs verified gateway IP provenance/CAPTCHA. Route notices remain disabled. No production writes, deployment, live payment or customer communication occurred in this remediation.

## Launch verification — 2026-10-13

- Live API health reports Bird configured but disabled; missing activation flags are MOW_SMS_ENABLED, BIRD_REGISTRATION_APPROVED and BIRD_WEBHOOKS_VERIFIED. No credentials were exposed.
- Bird workspace ws_01m4p5vnn3ecjr6x465fw83r1d matches Mowmatter. Sender +12019088951 (snd_01m4rg70njfg6vxbdt2vz7bdez) is pending_registrations; US requirements report registration_required. Brand brd_01m4rfy4kzfmqvqxwtj623p8ga is approved, but has_campaigns=false and campaign list is empty. Account funding alone does not establish SMS readiness.
- Existing Bird webhook whk_01m4tjc56nfn5t9ppk0qfjh94a at /api/commerce/sms/bird/webhook accepted a signed synthetic sms.delivered test with HTTP 200 (138 ms). This confirms signed reachability, not carrier delivery, real payload persistence or STOP/HELP behavior.
- Marketing works in a real browser. A Python root request received 403, but browser navigation and curl /early-access succeeded; do not report the entire public site down.
- Browser verified embedded Business Login refusal. Live Office header responses differed across cache nodes: one allowed apex/www framing, another returned frame-ancestors none. Added an always-visible direct login fallback to early-access source; live header correction is still required.
- Office and Crew HTTP checks return 200 with CSP/HSTS. Render dashboard requires sign-in, so deployed commit IDs and instance plan remain unverified.
- Live payment config reports checkout/homeowner payments enabled, but no real charge/refund/payout was run. Payment attempts, dispatch routes, route notices and guarded settlement objects are absent in Supabase. PRs #4/#5/#6 remain open; do not equate a deployed Bird adapter with a complete go-live release.

## Campaign execution and live header outcome

- Bird campaign cmp_01m4tqyt9ffe49zsjgwwxjrxyd / TCR CYDJCUX was submitted October 13 at 9:41:44 AM Eastern. Sender +12019088951 is assigned; campaign and carrier linkage remain pending. Read-back reports numbers_linked=true. SMS is not activated and no test/customer text was sent.
- Office CSP correction is live and fresh HTTP responses allow only apex/www framing. Existing authenticated signup navigation reaches the Office dashboard.
- Verified service versions: API 32c10f09368f62346b280722715f8397a7b67b41, Office 7b3e125d78ad5d9757d203ef47b3399fb8b93629, Crew fdb6e70e9f972832f95c346ea51df2f6a76e5037. A combined release is not yet deployed.
- The owner approved the $7/month API upgrade. Render started a compute-change deployment of older main 3f5edbe09b7620c68961c1935147725551206a6e, which lacks Bird; it was canceled (dep-db73b2ss728c73da1d30) before becoming live. The existing Bird commit remains live.
- A specific-commit redeployment of the existing Bird API is prepared but automatic approval review rejected execution because the plan approval did not explicitly authorize production redeployment. Explicit approval has been requested. The always-on upgrade is not yet verified active.

## Approved Bird redeployment and source pin

- Explicit owner authorization received for deployment of 32c10f09368f62346b280722715f8397a7b67b41. Deployment dep-db73d14s728c73da7bh0 succeeded in 46.5 seconds, with Bird retained.
- The canceled compute-change deployment rolled the plan back to Free. Created release/bird-api-32c10f0 at exactly the approved live commit and configured the API source to that branch with auto-deploy still Off; this avoids future compute/environment changes selecting older main without Bird. This is a temporary source pin pending the combined release of PRs #4/#5/#6, not a change to the repository production branch.
- Reapplied the owner-approved $7/month compute selection against the pinned source. Final paid-plan/deployment verification remains in progress.

## Verified upgrade complete — October 13, 9:51 AM Eastern

- API is active on the owner-approved $7/month 0.5 CPU / 512 MB plan. Compute-change deployment dep-db73ece7bikc73a24da0 succeeded in 35.9 seconds at source 32c10f09368f62346b280722715f8397a7b67b41. Render's current compute page confirms the paid option checked. Source is pinned to release/bird-api-32c10f0; auto-deploy remains Off.
- Carrier campaign CYDJCUX remains pending with the sender attached. The human confirmed Bird's registration/payment page; no customer SMS was sent.
- Office CSP repair is live. Full commercial go-live is not claimed: carrier delivery/STOP/HELP checks, payment-recovery/schema release, combined service versions and restore validation remain outstanding.

## Commercial release verification — 2026-10-13 12:15 EDT

- User authorized combining PRs #4/#5/#6, applying validated migrations and deploying, with SMS disabled until Bird approval and real delivery tests. All three PRs are merged through release PR #7. Application release: `66b4fc177fe9c448b4a1c86f5443df55491df95d`.
- API: Render `dep-db75dg3l550s73ar0j6g`, live, 1m09s, $7/month 0.5 CPU/512 MB. Source is main; auto-deploy off. Office: `dep-db75dovf3r2c73d8trrg`, live, 18.6s. Crew: `dep-db75e3rl550s73ar26kg`, live, 12.9s. All three use the application release SHA. Cloudflare production version `4b2538cd`, build `02511d2f-7680-4735-8ac1-9263ce70ae25`, 100% traffic, same SHA. Workers Builds is the sole marketing publisher; competing Actions deployment removed. A missing `[previews]` block caused historical branch build failures and is corrected in this release.
- Public Office/Crew JavaScript and marketing contact/pricing HTML match release bytes. Authenticated Office overview, billing and dispatch load Lawnzai's actual empty workspace without console warnings/errors. Office and Crew response headers now match the generated release policies, including referrer/permissions policies; Crew denies framing, Office permits only apex/www framing.
- Validation: 162/162 API tests; Office/Crew/marketing tests and builds; four Deno checks; GitHub Actions quality run 38427187103 passed; production dependency audit zero vulnerabilities. Marketing development build tools retain 7 advisory findings (2 moderate/5 high); they are not shipped dependencies. Do not use an unreviewed forced Tailwind major upgrade as a release fix.
- Four migrations applied successfully: 20261013155735 payment recovery, 20261013155746 entitlements/crew scope, 20261013155755 hardening, 20261013155801 dispatch. Repository deployable migration versions now match all 21 remote history entries. Original historical SQL recovered verbatim; obsolete unrecorded yard/weather SQL moved outside migrations because replay would overwrite newer entitlement functions.
- Recovery: data-free catalog snapshot restored in official Supabase PostgreSQL 17.6 with PostGIS, then all four release migrations succeeded. All 69 restored application/private function definitions exactly match production (MD5 `ad3e7efd10922bc9650454df6f6e9ceb`). Independent PostgreSQL sessions passed both payment/settlement race orders and owner/city/browser-role boundaries. All 51 application tables retain RLS and deny anon/authenticated table access; backend functions deny browser-role execution. Authenticated launch-preference wrapper retains its intended grant. Security advisors only show intended INFO deny-all RLS/no-policy findings.
- Supabase authenticated dashboard confirms daily physical database backups October 6–13, latest October 13 08:16:46 UTC. PITR is not enabled. No production-data restore drill was run; database backups exclude Storage object bytes. Recover new environments from the reviewed snapshot plus pending migrations, not a blind replay of the historically incomplete original chain.
- Edge functions deployed: capture v11, crew v9, business v4, growth v3. Existing custom in-function authentication retained (`verify_jwt=false`); unauthenticated Crew/Business requests return 401.
- SMS: Bird campaign `cmp_01m4tqyt9ffe49zsjgwwxjrxyd` / TCR `CYDJCUX` remains pending, sender number linked. Production health confirms provider Bird, ready false, route notices false; `MOW_SMS_ENABLED`, `BIRD_REGISTRATION_APPROVED`, `BIRD_WEBHOOKS_VERIFIED` remain false. No actual customer SMS was sent. Unsigned callbacks return 403. Carrier approval, actual delivery callbacks, STOP suppression and HELP behavior must pass before activation; approaching/schedule notices additionally require the documented opted-in route verification.
- Commercial gates still open: a real operator payment -> paid invoice -> refund/dispute record -> payout visibility; a paid-plan subscription lifecycle; controlled real transactional email/invoice delivery; real provider photo-analysis validation if that paid feature is advertised. Quoting add-on/automated usage billing remains disabled. Core non-SMS onboarding can be used; full money-taking launch is not yet certified by this release verification.

## Payment rehearsal findings — 2026-10-13 13:15 EDT

- Stripe prohibits testing real payment details in live mode (https://docs.stripe.com/testing). All payment/refund/subscription exercises used MowMatter's separate sandbox `acct_1UNcRL1pWvl8HGEF`; no real funds moved. Released billing handlers ran locally against restored PostgreSQL/PostgREST with a controlled authentication fixture. This verifies provider behavior and application reconciliation, not new production Auth signup or bank settlement.
- $1 hosted Connect Checkout completed in the sandbox with a 4-cent Starter application fee. Signed Stripe CLI Connect events reached the real handler, returned 200, and persisted paid state. Full $1 refund including the application fee succeeded; signed refund event persisted company-scoped activity. Repeated refund calls returned the same refund ID. The first listener was started before sandbox Connect activation and missed events; restarting resolved forwarding. Authentic missed events were retrieved and locally signed/replayed twice, explicitly a replay test, not original webhook delivery.
- Hosted Growth subscription billed $49 simulated funds; genuine signed checkout/invoice/subscription events granted active paid Growth. Period-end cancellation preserved paid access. Refund succeeded, immediate cancellation persisted canceled/unpaid and feePlan falls back to Starter. This is sandbox lifecycle evidence, not a live customer purchase.
- Production Managed Payments default is enabled; Growth/Scale products lack tax codes. Sandbox reproduced rejected subscription Checkout with that default. New Checkout builders explicitly disable Managed Payments to match the approved standard Stripe model. A fresh patched API Growth checkout succeeded with sandbox default ON and returned managed_payments.enabled=false; it was expired without payment. Existing immutable pending attempts are intentionally not rewritten. Production API deployment of this correction is pending.
- Recovery snapshot omitted the invoice number identity. Restored `GENERATED ALWAYS AS IDENTITY` in the data-free baseline. Independent rollback-only PostgreSQL schema restored that table definition, inserted an invoice without a number, received number 1, and confirmed YES/ALWAYS identity metadata. Production already has the correct identity; no production DDL needed.
- Real production TEST ONLY invoice MM-3 ($1) generated for the owner's own email jcarlson30@gmail.com. Send failed safely with missing RESEND_API_KEY; no delivery row or email was created. Owner reported adding a key, but the next read still showed no custom secrets in this Supabase project. Exact secret field is prepared for human credential entry; email completion and final void remain pending.
- Production has no connected operator account; Lawnzai must finish genuine Stripe onboarding before homeowner payment acceptance. No bank payout or paid photo-provider validation was performed. SMS and route notices remain disabled pending Bird approval and real delivery/STOP/HELP tests.

## Payment and email verification completed — 2026-10-13 13:30 EDT

- Checkout correction PR #9 merged at `1fc8d7660f1a0097da3580002c812e5f7f1d3921`. GitHub quality run 38436729200 passed API (162/162), Office/Crew/marketing tests/builds and four Deno checks. Render API deployment `dep-db76dogn74is739sdqj0` is live at that SHA, completed 13:15:20 EDT. Production health/config remain ready with Bird/SMS and route notices disabled. Frontend assets did not change in this API correction.
- Live Connect endpoint `we_1UNtbd1fvEozmSlDOj45HS68` lacked homeowner recurring subscription/invoice events. Added customer.subscription.created/updated/deleted, invoice.paid and invoice.payment_failed while retaining existing payment/refund/dispute/payout events, URL and signing secret. Stripe API read-back confirms enabled 14-event list. No real payment was created by this configuration repair.
- Additional $1/month homeowner sandbox subscription `sub_1UQ9VG1pWvxCpLh5mf6lbwKc` passed signed Connect invoice/subscription reconciliation (active/paid), period-end cancellation retaining active state, full simulated $1 refund `re_3UQ9VG1pWvxCpLh50kouHKlm`, and final canceled state. This extra lifecycle used Stripe's direct sandbox token API after abandoning the optional wallet UI; the hosted session was expired. Do not label it a completed hosted homeowner subscription Checkout. API checkout preparation itself succeeded with explicit recurring consent and standard billing.
- Read-only sandbox cleanup verification: zero active platform subscriptions, zero active connected subscriptions. Dedicated extra test product archived; test payments refunded. The first missed event replay remains explicitly a locally signed replay, separate from verified genuine forwarding of the fresh payment and recurring lifecycle.
- Owner saved RESEND_API_KEY in Supabase Edge Function secrets after first adding it in Render. Real TEST ONLY invoice MM-3 reached jcarlson30@gmail.com's Gmail Inbox at 17:18:56 UTC (message 1a136464ed423a1b), subject “Invoice MM-3 — Lawnzai”, from noreply@mowmatter.com. Office showed Email accepted; database confirms email_status=sent, settlement_status=void after owner-authorized test cleanup. Manual send stores invoice send status, not a mow_invoice_deliveries provider ID; inbox receipt independently proves delivery. No test balance/reminder is due. Synthetic customer/visit remains explicitly labeled TEST ONLY for audit evidence; no real customer rows changed.
- Remaining launch boundaries: Lawnzai still has no verified connected operator account. The operator must complete real legal/identity/bank onboarding before taking homeowner payments; live payout/settlement is not certified by sandbox tests. Paid photo analysis needs a real provider validation if offered; quoting add-on remains disabled. Bird approval and actual SMS delivery/callback/STOP/HELP tests remain required before enabling SMS; no SMS was sent.


## Approved shared-link artwork — 2026-10-13

- Owner approved the generated “More lawns. Less busywork.” campaign image for the homepage shared-link preview. Added versioned `assets/mowmatter-social-more-lawns-v1.jpg` in canonical `web/dist` and mirrored root assets; JPEG 1200 × 628. Original artwork is conceptual, including the notification illustration, not evidence of SMS activation.
- Homepage now declares canonical URL, Open Graph title/description/image/dimensions/alt text and a Twitter large-image card in initial HTML. Previously the homepage declared neither image, allowing messaging clients to select a yard photo.
- Release uses the existing Cloudflare Workers Builds publisher via main. Verify apex HTML metadata and public JPEG bytes after publication; existing message threads may retain cached previews. No API, Office, Crew, DNS, messaging flags or billing changes.


## Mobile layout corrections — 2026-10-13

- Audited 47 HTML pages plus invoice dialogs at 320, 390, 768 and 1440 CSS pixels (192 local Chromium checks). Final tested states have no page-level horizontal overflow. Synthetic local data; external transactional flows and physical Safari/email clients are not certified. Detailed scope and limits: docs/MOBILE-LAYOUT-AUDIT-2026-10-13.md.
- Corrected invoice/dialog typography and reflow, legacy invoice labels, Accounting summary overflow, customer-account padding, wrapping Office actions and Crew safe-area/touch controls. Email invoices now use the same single-column model plus viewport wrapper. No payment, SMS, customer-record or auth-policy changes.
- Office/Crew tests and builds, branding/model/access tests, source and mirror checks passed. Render browser is signed out; frontend source publication alone is not an Office/Crew production release. Supabase Business and invoice-delivery require matching model deployments with existing custom auth preserved.
- Shared-link artwork from 9f33079 was independently verified live on the apex; both initial HTML and JPEG matched repository bytes, and Cloudflare build/quality checks succeeded.


## Mobile release verified — 2026-10-13 22:10 UTC

- Application release `b0fda19cec3fc03bea3e3ed71f3048b6a51a54cd` passed GitHub quality and Cloudflare Workers Builds.
- Render connection resolved the earlier signed-out-browser blocker. Office deployment `dep-db7ao92vcj2c73ctr1fg` and Crew deployment `dep-db7ao9l9fdbs73dgn6n0` are live at that application SHA; auto-deploy remains off. Public Office business-branding.css, business-branding.js and office-live.css, plus Crew crew.css, matched release bytes using a release query after deployment.
- Supabase `mowmatter-business` version 6 and `mowmatter-invoice-delivery` version 3 are ACTIVE. Read-back entrypoints and invoice models matched release source; existing custom authentication and verify_jwt=false were preserved.
- No API deployment, payment, SMS, auth-policy or customer-record change, and no customer communications sent during this layout release. The 192 local viewport checks remain layout evidence, not physical-device, email-client or complete authenticated transaction certification.


## Customer mobile authentication correction — 2026-10-13

- Customer-account entry now exposes Google sign-in; public Auth settings confirmed Google enabled and Facebook disabled. Facebook is omitted on this screen until configured. No provider configuration changed.
- Dedicated email-only recovery, separate signup consent, visible password recovery beside the password label, and resend-confirmation action. Social continuation retains explicit customer-audience terms acknowledgement.
- Customer OAuth callback now preserves business/customer query parameters, matching password recovery and signup return links. Provider authentication itself still requires a real user sign-in; no real messages sent in testing.
- Optional SMS explanation remains available in a disclosure; footer uses flowing, two-column mobile links and safe-area spacing.
- Office tests/build and shared-asset drift checks passed. Four authentication states tested at 320, 390, 768 and 1440 pixels with no horizontal overflow; intercepted Google handoff verified complete customer return URL.

- Production release: `15c8455f9307cdd704d4c70916706cbb0cc8b230`; Office Render deployment `dep-db7b5vtg1s2s739rk9d0` live at 22:39:13 UTC. Public customer-account.html/.js/.css and mm-client.js matched release bytes. No Crew or API deployment was required.


## Global sign-in audit — 2026-10-13

- Public Auth settings report Google enabled, email enabled, Facebook disabled. Five live Google authorization requests from Office home/login, Crew, customer account and Yard Insights returned 302 to accounts.google.com, without a hosted-domain parameter. No company-email restriction found in application authentication; personal Gmail is supported. Google Console audience/publishing status and an ordinary user's completed consent flow were not accessible/verified in this audit.
- Added missing Yard Insights Google entry, explicit customer consent, password recovery/reset UI, and correct email return destination for both extensionless and .html Yard Insights paths.
- Shared Office/marketing and Crew sign-in controls explain that personal email is accepted; Facebook buttons remain hidden unless provider settings report enabled. Customer-account Facebook remains omitted until configured.
- Facebook requires enabling its Supabase provider with valid Meta App ID/secret, the project auth callback configured in Meta, email permission, and public/live app eligibility. Only the disabled Supabase flag is confirmed; absence/validity of Meta credentials and publishing state was not observable. No provider secrets or configuration changed.
- Local browser checks passed Google handoff and exact return URL for all five entry paths. Office suites/build, Crew suites/build and shared-asset drift gate verified before release. No emails sent, accounts created, or tenant/role permissions changed. Full human Google consent still requires an end-user account.

- Office deployment `dep-db7bf4ad0e5s7380927g` and Crew deployment `dep-db7bf4qd0e5s73809490` are live at application release `3d4bcc39057b335bb10f6f5b77fc31143b7892a4`. Cloudflare Workers Build succeeded. Follow-up applies repository formatting to Yard Insights; Office/Crew behavior is unchanged.


## Final launch audit — October 14 launch

- See docs/LAUNCH-READINESS-2026-10-14.md for evidence and limits. Real personal-Gmail consent/onboarding remains a launch gate; SMS disabled; no connected operators yet.
- Corrected Crew completion email wrapper/stale invoice dependency with regression; synced root stylesheet and drift gate; archived unused public Office script.
- 59 public assets matched with security headers. No warning/error security advisors; direct browser table access denied. API production dependency audit zero vulnerabilities; marketing tooling seven existing findings. Auth/webhook negative checks passed. No real transactions or communications performed.

- Release `1446613c2b1f569af825935522b4c5d7325533f0`: all 164 API tests and GitHub quality passed; Cloudflare Workers Builds succeeded. Crew Edge version 11 ACTIVE with all six files matching read-back and anonymous request still 401.
- Office initial deployment `dep-db7bq02vcj2c73d1p310` was live but retired asset persisted. Cleared-build-cache deployment `dep-db7bqulg1s2s739tvt40` live at 23:23:58 UTC; public retired script now 404 and login HTML matches source. No API or Crew static deployment needed.

## SEO repair — October 14, 2026

- Live sitemap was 404; 21/22 public pages lacked canonicals and all lacked JSON-LD. Release da39ab114eb0f4090fb098d528a5d211b8629991 adds sitemap (11 indexable URLs), robots sitemap directive, metadata/schema across 22 pages and informational llms.txt. Existing noindex legal/utility pages preserved; login and brand reference excluded. Root marketing mirrors updated.
- GitHub quality and Workers Builds passed. Final live crawl confirms 22/22 HTTP 200 with canonical, description and JSON-LD; no broken relative HTML links. Three discovery files return 200. No search-ranking or rich-result guarantee.
- Search Console/Bing ownership/submission/coverage and field Core Web Vitals remain unverified. HTTPS www redirects to apex; HTTP returned 200 in this audit environment, requiring separate Cloudflare Always Use HTTPS review. No dashboard setting changed.
- DMARC independently checked earlier today after owner's DNS repair: Google and Cloudflare resolvers both return one policy preserving Cloudflare/Bird report recipients. Provider clearance not independently verified.

## Navigation, route comparison and sidebar release — October 14

- Application efd699ce369d17219b4fcf5b9cbd1b0f2dc5e749 adds Login in public main nav and Create Account labels, illustrative animated before/after route comparisons across homepage/product pages and Office sample maps, plus tablet/nav wrapping and Office sidebar overlap fixes. New route CSS/root mirrors checked by drift gate.
- 240 local viewport checks at five widths completed without page-level horizontal overflow; all Office suites and 12 targeted scheduling/dispatch/route-notice tests passed. Replay and reduced-motion verified. No actual route/customer/message changes.
- Live routing remains owner-reviewed dispatch; full AI drive-time optimization is in development. Sample ordering is a fictional-coordinate proximity heuristic. Do not sell the new illustration as activated live optimization or measured savings.
- Office Render dep-db7mmgeq1p3s73d1k93g live at 11:45:29 UTC. Public Office CSS/JS/route CSS and marketing homepage/style/route JS match release bytes. See docs/NAVIGATION-ROUTING-2026-10-14.md for scope and limitations.

## Operational routing build — October 14

- Added Google Routes road-matrix adapter, bounded constrained route planner, owner preview/approval and signed 15-minute proposals. Full scheduled route (2–12 stops), explicit per-visit flexibility, fixed appointments, service time, buffers and return-to-base deadline are checked. Typical travel only; no live traffic/weather/trailer constraints or multi-crew balancing.
- New service-role-only quota/atomic publishing migration `20261014115944_operational_route_planning.sql` was locally tested; it was applied to production on December 18, 2026 via the SQL Editor (see the top section).
- Activation requires server-side GOOGLE_ROUTES_API_KEY and MOW_ROUTING_ENABLED=true after migration and real provider validation; default off. Key presence/Google billing entitlement remains unverified. Google sign-in credentials are unrelated.
- Crew published order is independent of disabled SMS; owner-reviewed schedule changes still follow existing consent/transport gates. No customer visits or communications were modified during testing.
- See docs/OPERATIONAL-ROUTING-2026-10-14.md for test evidence, limits and activation checklist. Do not call routing launch-ready before live owner-to-crew rehearsal.

## Office quick actions — 2026-10-15

- Owner requested Quote, New customer and One-time visit at the top level for quick access. All five main owner views now share those actions in the page heading. Removed the nested dispatch/legacy-list visit button; the same existing creation handlers remain in use. Mobile uses two compact rows, with One-time visit full-width below Quote/New customer.
- Verified Office suite/build and all three action handlers across Overview, Customers, Visits, Accounting and Team using the existing synthetic DOM fixture. Desktop and 390px browser preview checked. No customer record was created and no SMS configuration changed. Deployment verification follows the reviewable release.

## Bird campaign rejection correction — October 16, 2026

- CYDJCUX rejected at 16:05:52 UTC (861, CALL_TO_ACTION / MANDATORY_MESSAGE_TERMINOLOGY). Brand remains approved; +1 201-908-8951 campaign linkage remains pending. No SMS sent; activation gates remain off.
- Corrected actual optional consent disclosures, added public `/sms` opt-in guide and SMS-specific privacy/terms, and implemented atomic, idempotent opt-in confirmation with no disabled-provider backlog. Bird HELP/STOP/START replies updated and read back. Details: docs/SMS-CAMPAIGN-CORRECTION-2026-10-16.md.
- 175 API checks and Office tests/build passed. Migration 20261016192355 applied through authenticated SQL editor, with migration history in the same transaction; connector itself denies queries. Production permission verification and release follow separately.
- Corrected retry reuses CYDJCUX with deployed-form evidence. Owner approved the additional $15 review fee; the completed resubmission is recorded below.

- SMS correction PR #13 merged at `7170410279ff425bc17e53015c3be05a3356d024`. PR quality run 38955031099 and merged release run 38955213968 passed. Render API `dep-db97lu7btjjs73bd26m0` and Office `dep-db97lulg1s2s73c9tin0` are live at that SHA. All five public SMS guide/privacy/terms/Office commerce/account assets exactly match repository bytes. Cloudflare published the marketing changes through the existing main publisher.
- Production read-back: confirmation table count 0, RLS true, anon SELECT false, authenticated INSERT false, authenticated function EXECUTE false, backend EXECUTE true; migration version recorded. No customer consent rows were edited in this correction. Health still reports SMS false, route notices false, and all three activation gates missing; routing also remains disabled/provider unconfigured.
- Authenticated operator-owned TEST ONLY account shows the deployed program name, separate unchecked boxes, frequency/rates/STOP/HELP, support and SMS policy links. Screenshot cropped to the actual form only (blank phone; placeholder is not a saved number). Uploaded as supporting evidence to the staged retry of the same CYDJCUX. Updated samples match actual arrival/completion/offer templates, using business/customer placeholders instead of exposing a real personal link.
- Owner approved the additional $15 fee. Bird confirmation opc_01m533hwxfffbvfwynydc9aq6e completed at 19:38:59 UTC; $15 paid from existing wallet balance. CYDJCUX attempt 2 is submitted/pending (cms_01m533k3r3ebsbz7fcmv2hcfpv), no new rejection reasons, existing number linked, proof attachment tca_01m533abb4fp8v88ena4hvyyw1 retained. API read-back confirms the corrected fields and carrier-review wait state. No second campaign, SMS sent, or carrier delivery tests. Activation still requires carrier approval plus delivery/callback/STOP/HELP tests.

## Optional Google Analytics — 2026-10-28
Owner requested tracking under 50jcarlson@gmail.com. Mowmatter’s separate GA4 web stream uses G-1T8EP3GRVX. The marketing integration reuses mmPrivacy, renews consent at version 2026-10-28, and keeps optional Google requests off until Allow analytics. Google receives normalized route categories only; advertising features stay disabled. Root and web/dist copies remain synchronized. Render was inspected in the owner-confirmed MowMatter workspace; its marketing copy is historical. Cloudflare remains the documented marketing publisher. Installation, build success, and actual public-domain measurement are distinct verification steps.

## Partner program page — October 30, 2026

Owner requested a public partners page supporting lawn care startup and equipment upgrades. Added `/partners` with planned equipment discounts, trailer connections, insurance referrals and business services, plus owner early-access and brand contact links to jcarlson@mowmatter.com with owner-supplied public contact Joshua Carlson, Founder, 386-785-5873. Outreach is in progress; no partners, exclusive offers or commissions are announced as confirmed. No unapproved brand logos or invented savings appear. Added Partners to marketing navigation, the sitemap, and root/canonical drift checks. Local link, mirror and security-header checks pass; mobile hero and navigation inspected. Publication must be independently verified on mowmatter.com through the existing Cloudflare Workers Builds publisher.

## Privacy test loader correction — October 30, 2026

Partners page release 01600c1 is live: public `/partners` HTML and `partners.css` matched repository bytes, including Joshua Carlson's supplied contact details. Cloudflare Workers Builds succeeded. Repository quality failed because two privacy tests evaluated the capture Edge Function as a plain VM script after the lead-alert ESM import was introduced. Reproduced both syntax errors. Updated only the test loader to import the real lead-alert dependency, remove its exact known import from the isolated script and inject the dependency into that VM context. New unexpected imports still fail visibly; no production capture, consent, opt-out or alert logic changes. All seven focused privacy tests pass locally. Full checks and publication are verified separately.

The complete 176-test API check passed locally and in GitHub run 41075562293; Office, Crew and marketing tests/builds also passed there. The previously unreachable Deno step exposed a related JavaScript inference error: the lead-alert options type did not include `key`. Added JSDoc for existing payload/options without changing executable behavior. All four Edge Function entrypoints now pass the exact local Deno check; all 15 focused security/privacy tests pass. No production Edge Function deployment is needed for this comment-only type annotation.


## November 3, 2026 — 49-customer free allowance and pilot audit

- Owner clarified: each lawn company may add its first 49 homeowner customers on a free Starter account. Prepared additive migration 20261103150000_starter_49_customers.sql and matching marketing/Office wording. This entry records a proposed release, not a deployed change. Existing Growth remains $49/month/50 customers; owner should assess its value now Starter supports 49. Fees remain Starter 3.5%, Growth 2.5%, Scale 1.5%, plus Stripe processing.
- Live public pricing still showed Starter 10 at audit time. Live billing config with Office Origin passed checkout/account/database/Connect/homeowner-payment gates. Health returned ok, SMS not ready and route notices off; routing disabled/provider unconfigured. This does not certify signup, customer capacity, payment delivery or bank settlement.
- Current main audited: 67c2dbe6a82c570ae000801340461fdd2c0be5a7. Connected-account code uses Accounts v2 merchant/customer, full dashboard, Stripe fee/loss collection and direct charges scoped to the company account. Connector currently exposes only Outvision acct_1UNaI71oXJjtmY1s, so MowMatter live account acct_1UNcR11fvEozmSlD and operator tax settings were not inspected.
- Office accounting is a recent-activity view capped at 50 charges and 20 payouts. It is not a complete income/tax statement. Full-period company-scoped reconciliation including refunds, fees, disputes, balances and bank payouts remains required, or operators must use complete Stripe reports. Cash/manual receipts require separate records. A payout is not additional revenue.
- Daily pilot monitor creation was rejected by automatic approval review for missing explicit recurring-monitor authorization. Owner subsequently explicitly approved daily pilot monitoring; ACTIVE heartbeat monitor-mowmatter-pilot-blockers created for daily 9 a.m. checks with change/action-only notifications.


## November 3 — owner verification and homeowner checkout flow

- Prepared workspace-creation handoff to Billing payment setup, plus dashboard checklist link and prominent Billing setup status. /api/billing/status now retrieves company-scoped current Stripe capabilities; a return URL is never treated as approval. Existing checkout guards require both payments and payouts active. No sensitive owner data is collected in new MowMatter fields; Stripe-hosted onboarding owns collection.
- Homeowner invoice Pay securely already creates a company-scoped hosted Checkout Session, with server-owned amount and signed webhook reconciliation. Dynamic payment methods are not restricted by this flow. Apple Pay availability requires actual merchant settings and compatible wallet/device testing; not certified here.
- Care quote acceptance is explicit work authorization, not a payment. Current extra-work flow requires provider application/booking and issued completed-visit invoice before payment. Immediate approve-and-pay for an upgrade, and guest invoice links without customer-account login, remain product work; do not claim either exists.
- Legal/tax/identity field requirements are determined by Stripe per operator and can change. Hosted onboarding reduces handling of sensitive data but does not certify MowMatter’s entire legal compliance or replace its own service/privacy terms. Stripe account access remains a blocker for checking actual live onboarding bank collection, merchant wallets and tax/report settings.

## Standalone Business Login layout — November 11, 2026

- Site Login links open office.mowmatter.com/login.html directly; it rendered edge to edge without branding because it was built for the early-access iframe. PR #24 (`3c565533ab399b358063a7d9c15d3d3e32f1d982`) adds head script login-frame.js (CSP self-only) that marks top-level loads `.standalone`, a branded centered card for that case only, and scrolls the status message into view when it changes off-screen.
- Office Render deployment `dep-dbqggpp42hec73d2i3jg` live 00:29:46 UTC Nov 12 at that SHA; auto-deploy remains off. Public page verified standalone with header; Google-without-terms error scrolls into view; early-access iframe still loads and resizes. No API, Crew, marketing, auth or data changes.

## Go-live audit — November 11, 2026

- Full audit recorded in docs/GO-LIVE-AUDIT-2026-11-11.md. PR #26 (`244e9008dabbcf99404262c4aeed6d62b645749f`) fixed Google sign-in from early access (framed terms acceptance carried to top-level start, referrer-restricted), patched undici/zod in API, fixed Crew test date. Office `dep-dbqgvpei0phs73cl7olg` and API `dep-dbqgvp8n74is73c5pqu0` live at that SHA; marketing via Workers Builds verified serving the fix.
- Supabase connector can only see the Outvision org; MowMatter advisors/backups/redirect allow-list remain unverified. Google consent-screen publishing status unverified.
- Follow-up same night: owner reported Google created his account but the button later only jumped to the terms box. PR #28 (`e2fadc1989c9eaad7ecfb1f9338c4e0b8797c6c7`): direct business-login Google/Facebook start without the terms box (acceptance recorded only if ticked); accounts with no `terms_version` must Agree and continue once before Office opens. Office `dep-dbqh4dk9v7es73cj38q0` live 01:11:41 UTC Nov 12; live click with the box unticked reached Google's account chooser. Office home `#auth` screen still requires the box before Google (follow-up).
- PR #30 (`7adf4c3191b757200403ea74764cc8a29bd52dd2`), Office `dep-dbqh9bjbc2fs73dcqva0` live 01:22:13 UTC Nov 12: Office home sign-in also starts Google without the terms box. Owner decision: existing members never see an extra step; the one-time Agree and continue applies only to accounts created on/after 2026-11-12T01:00Z with no `terms_version` (`MM.needsTerms`), enforced on login.html and in Office `load()`. Live one-click Google from Office home reached the account chooser.
- PR #32 (`37806c7132aa9d5bed53657c5f3b00473ff8987b`), Office `dep-dbqil7rrjlhs738dov2g` live 02:55:52 UTC Nov 12: Office layout fix. Sidebar full-bleed (removed 1480px centered .app-shell cap that left a ~220px gap at 1920px); app nav and mobile menu hidden while signed out (body.signed-out); SVG nav icons; onboarding checklist numbered 1–5. Public check: index.html serves office-live.css?v=layout-20261111, signed-out nav display none, 8 SVG icons. Signed-in dashboard verified only in local headless Chrome with stubbed data (1920/1100/390px), not in an authenticated production session.


## November 15, 2026 — public discovery and social identity
Owner requested current SEO and official social/cross-brand linkbacks. Marketing HTML now names the verified MowMatter Facebook and LinkedIn in Organization sameAs and visible footer links. Related public Outvision-It, 36seas and First Mate resources appear in the footer and llms guide. No unverified MowMatter YouTube URL is invented. Existing canonical routes, sitemap and robots policies remain unchanged; Office/Crew/API/auth/payment behavior is untouched. Root and web/dist mirrors remain synchronized. Source syntax and deployment drift checks pass. Release via existing Workers Builds on main; public-domain HTML must be verified after deployment. Rollback is the preceding main SHA 57c08b48de04ee31c574271c3a468747eeabe546.

Follow-up full sitemap crawl found missing explicit Twitter title/description/image on 11 public pages. Reused each page’s existing Open Graph values and added the consistent MowMatter site name. No artwork or content changes.


## November 17, 2026 — additional services and insurance referral preparation

Owner requested Simply Business lawn-care insurance affiliate setup and an Additional Services page. Added `/additional-services`, linked from public marketing footers and the existing Partners insurance card. Added sitemap/llms entries and mirrored root/canonical files. Insurance CTA uses `/go/simply-business`, a 302 to the exact owner-supplied US landing page. This is currently an unpaid resource link, not an approved affiliate or partnership. No tracking ID, exclusive discount, commission rate, insurer logo permissions or traffic figures have been invented. No customer/account data is attached to the link.

The verified US engagement route is https://www.simplybusiness.com/strategic-partnerships/ → us-partnerships@simplybusiness.com. The publicly indexed CJ 5808860 signup is the UK program and was not used for MowMatter’s US traffic. No existing CJ/Simply Business enrollment was found in the connected Gmail search. Owner approved sending from the MowMatter mailbox. Follow-up inquiry sent from jcarlson@mowmatter.com to us-partnerships@simplybusiness.com on November 17; Zoho Sent reported Delivered. No affiliate approval or tracking URL has been received. Enrollment/terms and an approved US tracking URL are still required before commissions can be enabled. After approval, update both `/go/simply-business` redirect rules, change the visible link disclosure to the actual paid arrangement, set insurance CTA `rel="sponsored noopener"`, and verify the actual destination and program deep-link permissions. Do not mistake ordinary UTM tags for affiliate attribution.

Validation: root/canonical drift, security-header consistency and API/Office source checks pass. Desktop and 390px mobile page inspected with no horizontal overflow. PR #34 passed MowMatter quality run 44108446500 and merged as eaaf5bc3c434bab4b0a2ccad2e50c5f332631af3. Public `/additional-services`, its CSS, `/partners`, homepage, sitemap and llms.txt matched repository bytes after the Cloudflare release. GET `/go/simply-business` returned 302 to the supplied Simply Business URL; HEAD initially returned 404, so use actual GET behavior to verify this outbound route.
