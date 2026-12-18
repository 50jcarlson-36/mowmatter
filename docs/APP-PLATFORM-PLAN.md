# MowMatter apps plan — PWA, iOS and Android (Expo + Expo UI)

Status: **plan only, December 17, 2026.** Nothing here is built or released. Native apps must not be described as available until a store release is verified (see the operations contract).

## 1. Goals

- One codebase serves the **PWA, iOS and Android** for three audiences:
  1. **Businesses** (owner and office staff): daily operations on mobile; heavy admin stays on web.
  2. **Crews**: sign in, see today's route, run jobs, take photos, propose add-ons.
  3. **End customers** (homeowners, landlords, property managers): manage **one or more properties**, approve work, pay.
- **Timed approvals**, like a grocery app's "you have this long to add items to your order". AI-recommended add-ons and the "your yard is N stops away" notice open a window that closes **halfway to the estimated visit time**. Crew proposals made on site get a short response window.
- Reuse what exists. That includes Supabase auth and RLS, the Render API (`api/`), the quote, add-on and recurring-authorization RPCs, customer progress dispatch, SMS consent and quiet hours, and Stripe Connect.

## 2. Recommended app split

One Expo monorepo produces **two store apps** and **two web builds** that cover all **three experiences**:

| Build | Who | Store name (working) | Web (PWA) |
|---|---|---|---|
| `pro` variant | Owners, office staff, crew. The experience is chosen by role after sign-in. | MowMatter Pro | `crew.mowmatter.com` first, later replaces `office.mowmatter.com` |
| `home` variant | Homeowners and property managers | MowMatter | `my.mowmatter.com` (new subdomain; needs a careful DNS change, see contract) |

Why two apps rather than one or three:
- Homeowners should never see a business or crew sign-in, and store listings and screenshots differ by audience.
- Owners often mow too, so owner and crew share one app and switch by role. This matches the existing `mow_crew_members.role` model.
- Both variants come from the same code (`APP_VARIANT` in `app.config.ts`), so the extra cost is listing and review overhead, not code.

**Owner decision, December 17, 2026: two store apps (Pro and Home).**

## 3. Technology

- **Expo SDK 58** (current stable; `expo` 58.1.x, `expo-router` 58.1.x on npm as of today). Pin versions; upgrade one SDK at a time.
- **Expo Router** for file-based routes on all three platforms, using `web.output: "static"` for the PWA, a service worker and a manifest. The existing crew site already ships `manifest.webmanifest` and `sw.js`, so reuse its icons.
- **Expo UI (`@expo/ui` 58.2.0)**:
  - `@expo/ui` **universal** components: `Host`, `Column`, `Row`, `List`, `ListItem`, `Button`, `TextInput`, `Picker`, `Switch`, `Checkbox`, `BottomSheet`, `Collapsible`, `FieldGroup`, `Icon`. I checked the package contents: each has `.ios` (SwiftUI), `.android` (Compose) and a default React Native Web implementation, so the same screens run in the PWA.
  - Platform-only extras through `@expo/ui/swift-ui` and `@expo/ui/jetpack-compose` (native date pickers, context menus), always behind a `.web.tsx` fallback.
  - Keep a thin `packages/ui` wrapper (MOW MATTER tokens, `CountdownBadge`, `PropertySwitcher`, `ApprovalCard`) so Expo UI API changes stay in one place.
- Device modules: `expo-camera` / `expo-image-picker` (job photos), `expo-location` (on-the-way notices; foreground by default), `expo-notifications` (push), `expo-secure-store` (sessions), `expo-local-authentication` (Face ID/fingerprint unlock), `expo-sqlite` (offline route cache for crew). Maps use `expo-maps` on native and a web map component in the PWA.
- **Data**: `supabase-js` with sessions in SecureStore (localStorage on web), generated types (`supabase gen types`). Writes that involve money, approval or time go through existing or new **RPCs or API endpoints**, never direct table writes.
- **Delivery**: EAS Build, EAS Submit, and EAS Update for over-the-air JS fixes. Web exports deploy to the existing Render static services.

### Repository layout (proposed)

```
apps/expo/                 Expo app (both variants)
  app/(auth)/              sign-in, invite accept, OTP
  app/(business)/          owner/office screens        [pro]
  app/(crew)/              crew screens                [pro]
  app/(customer)/          homeowner screens           [home]
  app.config.ts            APP_VARIANT = pro | home
packages/core/             API client, generated DB types, approval-window logic (pure, unit-tested)
packages/ui/               Expo UI wrappers + design tokens
api/, supabase/            unchanged locations; new endpoints and migrations land here
office/, crew/             legacy web stays live until parity, then redirect
```

## 4. Sign-in and roles

| Role | How they get in | Can see |
|---|---|---|
| Owner | Email, Google, **Sign in with Apple** (required on iOS when Google is offered) | Their company |
| Office | Invited by owner | Company, without billing or ownership settings |
| Crew | Owner invites by SMS or email. The crew member opens the link or enters a 6-digit code, confirms by phone or email one-time code, and can then unlock with Face ID or fingerprint on that device. Owner can revoke any device or person. | **Only assigned jobs** (existing crew-scope rules) and the access notes for those properties |
| Customer | Magic link from an invoice, quote or visit notice, or Google or Apple sign-in | Properties linked to them through `mow_customer_access` / `mow_property_contacts`, across every company that serves them |

Notes:
- The app stores require **in-app account deletion** when accounts can be created in the app. Wire it to the existing compliance request flow.
- A crew member's session never exposes other customers' gate codes. Property access notes are returned only for jobs assigned to that crew member on that day.

## 5. Multiple addresses per customer

Today `mow_customers.address/city/lat/lng` holds one address, and jobs copy the address text. The plan adds **properties** as a first-class record.

### New tables

- **`mow_properties`**: `id`, `company_id`, `customer_id` (billing owner), `label` ("Home", "Oak St rental"), `line1`, `line2`, `city`, `state`, `zip`, `latitude`, `longitude`, `timezone`, `lot_sqft`, `active`, `created_at`, `updated_at`.
- **`mow_property_access`**: `property_id`, `gate_code`, `pets`, `access_notes`, `hazards`. Kept separate because only owners, office staff and that day's assigned crew can read it.
- **`mow_property_contacts`**: `property_id`, `user_id`, `role` (`owner` | `approver` | `viewer`). This covers a landlord who approves spending while a tenant only sees the schedule, or a spouse added as approver.

### Changes to existing tables (additive, nullable first)

Add `property_id` to `mow_crew_jobs`, `mow_service_plans`, `mow_homeowner_subscriptions`, `mow_customer_quotes`, `mow_visit_proposals`, `mow_yard_assessments`, `mow_yard_offers`, `mow_customer_invoices` and `mow_dispatch_routes` stops.

### Migration

1. Create one property per existing customer from the customer's current address, then backfill `property_id` on related rows by `customer_id`.
2. Keep writing the legacy address columns as mirrors until the legacy office and crew sites are retired.
3. Make `property_id` `NOT NULL` on new jobs and plans after the backfill is verified.

### Behaviour

- Each property has its **own plan, schedule, price and add-on window**. A customer with three properties sees three schedules.
- Invoicing is a company setting, `property_invoicing`. The default is **one invoice per property** (owner decision, December 18, 2026). Each property's invoice shows its own address, visits and add-ons. The other option is `consolidated`: one monthly invoice with a line per property. A customer's card on file can pay any of their properties' invoices.
- Customer app: the **property switcher** sits at the top, with an "All properties" overview. "Add a property" sends a service request to the company, which the owner quotes or accepts. Nothing is scheduled automatically.
- Across companies: one homeowner may use different companies at different addresses. The home app groups by property and shows the company on each card. Merging the same physical address across companies is a later phase.

## 6. Timed approvals

Three kinds of approval, one set of rules.

### 6.1 Timed add-on offers before a visit (owner decision, December 17, 2026)

A countdown starts only when an **offer is triggered**. There is no fixed nightly cutoff. The two triggers are:

1. **AI-recommended add-ons.** An owner-reviewed yard insight offer (`mow_yard_offers`) is sent for an upcoming visit.
2. **"Your yard is N stops away."** The approaching notice from customer progress dispatch includes add-on services the customer can still add to today's visit.

**Cutoff = the halfway point between the moment the offer is sent and the estimated start of the visit.**

```
deadline_at = offered_at + (estimated_arrival_at − offered_at) / 2
```

| Example | Offer sent | Estimated arrival | Customer has until |
|---|---|---|---|
| AI recommendation for Thursday's mow | Mon 10:00 AM | Thu 10:00 AM | Tue 10:00 PM (36 h) |
| "3 stops away" notice | 9:00 AM | 10:00 AM | 9:30 AM (30 min) |

Rules for this window:
- The deadline is **calculated once, when the offer is sent, and stored**. It does not move if the route runs late.
- The window also **closes early if the crew arrives or starts the job** before the halfway point, whichever comes first.
- The fraction is a company setting with a default of 0.5. A **minimum window** (default 10 minutes) prevents an offer that would expire almost immediately. If halfway is shorter than that, the offer is not sent, or it waits for the next visit.
- The home app shows a banner such as **"28 min left to add edging to today's visit"** with a live countdown, plus the offered services at catalog prices.
- **The owner reviews every customer acceptance by default** (owner decision, December 17, 2026). A company setting, **`addon_owner_review`**, controls this: `every_addon` (default) or `automatic`. In `automatic` mode, an acceptance at catalog price is confirmed immediately. The owner changes it in Office (web) and in the Pro app's Catalog and windows screen. The server reads it inside the confirm RPC, so no client can skip review. Each change is logged with who made it and when. The rest of this list describes the default mode. Accepting inside the window only moves the add-on to `customer_accepted`. Nothing is charged or added to the crew's work until the owner confirms it.
  - The owner gets an urgent push in the Pro app with **Confirm** and **Decline**, and the Today screen shows a queue of pending acceptances, the soonest visit first.
  - After the owner confirms, the add-on shows up in the crew app as **"Added by customer"**, with its planned minutes, and later stops on the route are pushed back by those minutes. Until then the crew sees **"Customer accepted, waiting for owner"** and does not do the work.
  - If the owner hasn't confirmed by the time the crew completes the job, the add-on is **not done that visit** and nothing is charged. The owner can still confirm it for the **next visit**, and the customer is told which visit it moved to.
  - The customer sees each step: "Accepted, waiting for confirmation", then "Confirmed for today", "Moved to your next visit" or "Declined by the company".
- After the deadline, the offer expires with no charge. The customer can still ask for the service on the next visit.
- Messages: push first. SMS only with the existing route-notice consent, inside the 8 AM–8 PM business-time-zone quiet hours. Each trigger sends at most once per visit, using the existing atomic claim.

**What the estimate depends on.** The approaching-notice trigger needs a real `estimated_arrival_at`. Today the dispatch release deliberately has **no ETA**: its service-minute totals exclude driving, and the documentation says no ETA should be invented. Before this trigger can launch, the plan needs an arrival estimate. The estimate would add the remaining `planned_minutes` of stops ahead to a drive-time estimate between stops (from the existing route-planning distances, or a routing provider). It must be labelled as an estimate. Until that exists, **"N stops away" offers get a fixed 15-minute window** (owner decision, December 17, 2026), and AI-recommendation offers use the scheduled visit time. The 15 minutes still closes early if the crew starts the job. Once a labelled arrival estimate exists, these offers switch to the halfway rule.

### 6.2 On-site proposals from a crew

- A crew member spots extra work, takes a photo and sends a proposal from the catalog (or a custom price if the owner allows crew pricing).
- The customer gets a **time-sensitive push** with a short window: the default is **20 minutes** (owner decision, December 17, 2026). Each company can change it to anything from 5 to 60 minutes in Office or the Pro app. The server stores the window on each proposal when it's sent, so a later settings change doesn't shorten or extend proposals already open.
- **Approve** sends the proposal to the owner for review, the same as in 6.1, and the owner's confirmation adds the work through the existing `confirm_addon` path. **No answer or Decline** means the crew moves on and the proposal turns into a normal quote for the next visit.
- The crew app shows the same countdown and the result live.

### 6.3 Owner quotes and plan changes

The existing `mow_customer_quotes.expires_at` (days) gets the same countdown UI, reminders and expiry handling.

### Rules for all three

1. **Timeouts never approve spending.** An unanswered request becomes `expired`; nothing is charged.
2. **The server owns the clock.** Clients only display countdowns, corrected by a server-time offset taken from each API response. RPCs reject late actions with `window_closed`, with no grace period.
3. **Prices are snapshotted** at offer time, as quotes already do. Every response records who responded, when, the notice or terms version and the device.
4. Charges go through the customer's existing recurring authorization or card on file, with the consent text shown at approval.
5. Approvals check `mow_property_contacts.role`: a `viewer` cannot approve.

### Schema additions (built in Phase 0: `supabase/migrations/20261218033610_properties_and_timed_offers.sql`)

- **`mow_offer_settings`** (one row per company, created on first save, otherwise defaults apply): `addon_owner_review` (`every_addon` default | `automatic`), `property_invoicing` (`per_property` default | `consolidated`), `offer_window_fraction` (0.5), `offer_min_window_minutes` (10), `approach_offer_fallback_minutes` (15), `onsite_response_minutes` (20, allowed 5–60). Every save is owner-only, uses a version check and is written to **`mow_offer_settings_log`** with who changed what. It is a separate table because `mow_owner_settings` holds the versioned price list, and its save function replaces the whole row.
- **Service types come from the existing price list** (`mow_owner_settings.catalog.services`), not a new catalog table. Each service can carry an optional `addOn` object:
  - `offerable: false` means the service is never offered as an add-on;
  - `offerWith: ["mow"]` lists the visit types it can be added to;
  - `plannedMinutes` sets how many minutes it adds, and the offer must use exactly that number;
  - `requiresOwnerReview: true` means it always needs the owner's review, even in automatic mode.
  The database also rejects an add-on that is already part of the visit. Prices are calculated by the API's pricing engine from the same price list, and stored with the price-list version on each offered item.
- **`mow_crew_jobs`**: `property_id`, `estimated_arrival_at`, `estimate_source` (`scheduled` | `route_plan` | `live_route`), `estimate_updated_at`. A new date or time resets the estimate.
- **`mow_approval_requests`**: kinds `ai_recommendation`, `approaching_offer` and `onsite_proposal`. Each request stores its window rule (`halfway` | `fallback` | `onsite`), `deadline_at`, a snapshot of the arrival estimate, `weather_status`, `state` and `close_reason`. There is at most one approaching offer per visit, and one request per yard offer or crew proposal (`source_id`). Existing quotes keep their own `expires_at` for now and join this inbox in a later phase.
- **`mow_offer_items`**: one row per offered service: price and minutes snapshot, `custom_price`, `requires_owner_review`, `state` (`offered` → `customer_accepted` / `customer_declined` → `owner_confirmed` / `owner_declined` / `moved_to_next_visit`, or `expired`), and `applied_job_id`.
- **Functions** (backend role only; the API passes in the acting user):
  - `mow_offer_create`: who may send each kind, weather hold, service-type rules, and the deadline.
  - `mow_offer_respond`: approver role, server-clock deadline, visit not started or moved; in automatic mode it confirms immediately.
  - `mow_offer_review`: owner Confirm, Decline or Move to next visit.
  - `mow_offer_close_due`: the scheduler's closing job.
  - `mow_job_set_estimate`: the route planner records an arrival estimate.
  - `mow_offer_settings_save` / `mow_offer_settings_effective`: read and save the offer settings.
  - `mow_property_access_for_job`: gate codes and access notes, for the owner, or for the assigned crew on the visit day.
  - `mow_offer_window`: the window rule, mirrored in `packages/core/offer-window.mjs`; the tests check that both give the same answers.
- **Weather**: the API passes the visit day's forecast status (`clear` | `review` | `blocked`, from the existing NWS daily-risk check) into each offer. A `blocked` day gets no new AI or stops-away offers. Moving a visit to another day (for example a weather delay) or cancelling it withdraws its open offers; accepted and confirmed add-ons stay on the visit and move with it. A time-only change, such as a route publish, keeps open offers. Weather still never reschedules a visit by itself.
- **Route planner**: after a route is published, the API records each stop's planned arrival (`route_plan`). During the day it recalculates arrivals from the stops ahead and the planner's road-travel legs (`live_route`). "Stops away" offers use the halfway rule only with a live estimate under 30 minutes old; otherwise they use the 15-minute window.
- **Expiry and scheduling**: expiry is lazy. A row past its deadline reads as expired and cannot be acted on, even if the scheduler is late. Offers are created at the trigger, by the yard-offer send and the route-notice worker. **Scheduler: Supabase `pg_cron`** (owner decision, December 18, 2026; no new paid service). Every minute, a job does two things. It runs a SQL function that marks past-deadline offers expired and closes offers whose job has started. It also calls a protected API endpoint through `pg_net` to send reminders at about 75% of each window, using the existing consent, quiet-hours and atomic-claim rules. The API on Render's free instance has cold starts, so reminder sends must be safe to retry and must never send twice. Expiry does not depend on the API being awake. Before building, check that the `pg_cron` and `pg_net` extensions are enabled on the project. The Supabase connector in this session was refused permission to list extensions on December 18, 2026, so this has not been checked.

## 7. Screens

### Business (Pro app, owner and office)
- **Today**: routes by crew, jobs locking soon, **approvals waiting** with countdowns, and today's add-on revenue.
- **Customers → Properties**: profile, properties, plan per property, history, photos, and access notes (private).
- **Schedule and routes**: week view, move or skip visits, re-plan.
- **Approvals**: customer acceptances waiting for owner confirmation (soonest visit first, with urgent push), crew proposals, open quotes and expired items to follow up.
- **Catalog and windows**: the owner-review switch (review every add-on, or confirm automatically), add-on prices and minutes, the offer window fraction (default halfway), the minimum window, and on-site window minutes.
- **Team**: invite crew, set roles, revoke devices.
- **Money**: invoices, payments and payouts. Plan upgrades stay on the web (see section 9).
- Launch page, growth and branding stay on the web office for now.

### Crew (Pro app)
- **Sign in** with an invite link or code plus a one-time code, then biometric unlock.
- **Today's route**, with add-ons the customer accepted from an offer highlighted, their minutes included, and navigation per stop.
- **Job**: property label, access notes, pets and hazards, services checklist, Start and Complete, required photos (queued offline).
- **Propose add-on** with photo, catalog item and live response timer.
- **Messages**, the on-the-way trigger (existing customer progress notices) and simple time on route.
- **Offline**: today's route cached in SQLite, with photo and status updates queued and retried.

### Customer (Home app)
- **Sign in** with a magic link, Google or Apple.
- **Property switcher** plus "All properties".
- **Upcoming visits**: per-property countdown banner, **Add services** sheet (BottomSheet with the catalog), remove add-ons, skip, notes.
- **Approvals inbox**: on-site proposals (urgent, timer at top), quotes and plan changes.
- **Plans and billing**: plan per property, invoices filtered by property (one per property by default), payment method, and an all-properties balance summary.
- **History**: visit photos, before and after, Care Tags.
- **Household and access**: invite approvers or viewers per property, edit gate and pet notes.
- **Notifications**: push preferences, and SMS consent kept separate (existing rules).

## 8. Notifications

- Native: Expo Push through `expo-notifications`. On-site proposals use iOS **time-sensitive** interruption level and an Android high-priority channel, with Approve and Decline actions on the notification. Approving requires unlocking the device and an authenticated session.
- PWA: Web Push. iOS supports it only for PWAs installed to the home screen, so the app prompts installation, and SMS (with consent) is the fallback.
- Later phase: iOS Live Activity or Android ongoing notification showing "Crew on site, 12 min to respond" and "Crew on the way".

## 9. Store and policy notes (verify again at submission)

- Lawn services are physical services, so homeowner payments can use Stripe in the app. No in-app purchase is required for those.
- **MowMatter SaaS plans** (Growth and Scale) are digital subscriptions. Do not sell them inside the native apps. Owners manage plans on the web, and the app shows plan status only.
- The crew app's location use needs clear purpose strings. Ask for foreground location only unless background tracking is deliberately added later.
- Store account costs, EAS plan limits and current review guidelines must be checked at the time of submission. They are not asserted here.

## 10. Phases

| Phase | Scope | Exit check |
|---|---|---|
| 0. Foundations | **Database applied to production on December 18, 2026 (version 20261218033610), with the per-minute closing job scheduled.** Files: `supabase/migrations/20261218033610_properties_and_timed_offers.sql`, `packages/core/offer-window.mjs`, `api/commerce/timed-offers-database.test.mjs`, `supabase/scheduled/timed-offers.sql`. Still to do: API endpoints, generated types, and reminder calls (pg_net is not installed). | Full API check passes (199 tests); live backfill and grants verified |
| 1. Crew (Pro) | Expo app scaffold, sign-in, today route, job, photos, on-site proposal with timer, offline cache. Ship as PWA on a preview URL, then TestFlight and Play internal testing. | Real crew run-through on iOS and Android devices; legacy crew site still live |
| 2. Customer (Home) | Property switcher, upcoming visits with timed add-on offers, approvals inbox, plans and invoices, household. PWA at `my.mowmatter.com`. | Both offer triggers, halfway deadline, early close at crew start and expiry verified end to end with a test company |
| 3. Business (Pro) | Today dashboard, approvals queue, catalog and window settings, team invites, customers and properties. | Owner can run a day from the phone |
| 4. Release | Store listings, privacy labels, account deletion, push for production, switch `crew.mowmatter.com` to the new build, redirects. | Public domain and asset versions verified, as the contract requires |
| 5. Later | Live Activities and widgets, merging addresses across companies, crew pricing rules, office web retirement. | — |

## 11. Decisions needed from the owner

1. ~~App split~~ **Decided December 17, 2026: two store apps.** MowMatter Pro serves owners, office staff and crew (role chosen after sign-in). MowMatter Home serves customers.
2. ~~Default cutoff~~ **Decided December 17, 2026:** halfway between the offer and the estimated visit time, triggered by AI-recommended add-ons or the "N stops away" notice. Until drive-time arrival estimates exist, "stops away" offers use a fixed 15-minute window (decided the same day). Still open: the drive-time source for arrival estimates.
3. ~~On-site response window~~ **Decided December 17, 2026:** 20 minutes by default, and each company can change it from 5 to 60 minutes in Office or the Pro app.
4. ~~Customer-added catalog add-ons~~ **Decided December 17, 2026: the owner reviews each one by default**, with a company setting in Office and the Pro app to switch to automatic confirmation. No charge or crew work happens until the owner confirms. If the owner doesn't confirm before the visit is done, the add-on can be confirmed for the next visit instead.
5. ~~Multi-property billing default~~ **Decided December 18, 2026:** one invoice per property by default. Companies can switch to one combined invoice in settings.
6. ~~Scheduler~~ **Decided December 18, 2026:** Supabase `pg_cron`, with `pg_net` calling the API for reminders. Whether the extensions are enabled has not been checked yet.
7. **Still open:** the drive-time source for arrival estimates. Until it is chosen, "stops away" offers use the 15-minute window.

## 12. Connected services: status and activation (checked December 18, 2026)

Timed offers depend on five outside services. None needs to be live for the Phase 0 database work, but each one has to be connected before the matching offers can go out. "Not set on the API service" means the name is missing from the service's own Render settings. The linked `mowmatter` environment group could not be listed with the tools available here, so a setting there may still exist.

| Service | What it feeds | Status on December 18 | Needed to switch on |
|---|---|---|---|
| **Route planner** (Google Routes road travel, `api/routing`) | Planned and live arrival estimates, which drive the halfway rule for "stops away" offers and the arrival time used for AI offers | Code is built and off by default. `GOOGLE_ROUTES_API_KEY`, `ROUTE_SIGNING_SECRET` and `MOW_ROUTING_ENABLED` are **not set on the API service**. Google project, billing and Routes API access have never been verified. | **Owner:** in Google Cloud, enable the Routes API with billing, create a key restricted to that API, and add it to Render as `GOOGLE_ROUTES_API_KEY`. Have Render generate a random `ROUTE_SIGNING_SECRET`. **Then:** run one real test route, set `MOW_ROUTING_ENABLED=true`, and build the API calls to `mow_job_set_estimate` (at publish, and as each stop completes). |
| **Weather** (National Weather Service, `api/weather`) | `weather_status` on each offer: a weather hold blocks new offers, and moving a visit withdraws them | Wired into the Office weekly review. **No key needed.** It sends `User-Agent: MowMatter (https://mowmatter.com)`; NWS asks for contact details, and a support email is recommended. | Add a support email to the User-Agent. Pass the visit day's `dailyRisk` status when creating offers (API phase). |
| **Route notices and SMS** (route-notice worker; Bird settings on the API service) | Triggers "your yard is N stops away" offers (created by the worker, not by a person) | `BIRD_*` and `MOW_SMS_ENABLED` are set on the API service; their values were not checked. **`MOW_ROUTE_NOTICES_ENABLED` is not set.** The route-notice database script `api/commerce/route-notices.sql` was recorded as **not applied** (Supabase write failure in that release). | Apply `route-notices.sql`; confirm carrier registration and signed webhooks; send one authorized test text; then set `MOW_ROUTE_NOTICES_ENABLED=true`. Offers go by push first; SMS only with route-notice consent and inside quiet hours. |
| **AI photo yard review** (`api/operations/photo-insights.mjs`, OpenAI) | Owner-reviewed suggestions become `ai_recommendation` offers (`source_id` = the yard offer). Each assessment now belongs to a property, so location, grass type, plants and problem spots build up per property. | `OpenAI_api_key` and `PHOTO_INSIGHTS_ENABLED/MODEL/DAILY_LIMIT` were seen in the environment group in October. **A real analysis and the usage-allowance switch-on have never been confirmed.** | Run one real analysis on a test property's photos; confirm the allowance and charging. **Next migration:** owner-confirmed property profile fields (grass type, irrigation, shade, plant notes, last assessment) filled from reviewed assessments, never straight from AI output. |
| **Property lookup** (RealEstateAPI) | Lot size for new properties (`lot_sqft`); parcel size is not the mowable area | `realestate_api` key name recorded in the environment group. | Use it in the app's Add a property flow, with the owner confirming the mowable area. |
| **Supabase** (database) | Everything above | **Connected December 18.** Phase 0 is applied and the closing job is running every minute. `pg_cron` is installed and `pg_net` is not. The route-planning migration (20261014115944) was **applied on December 18** by the owner in the SQL Editor; it is verified live, and its migration-history entry was added afterwards. The live API runs commit `244e900` (deployed November 12). | Enable `pg_net` when the reminder endpoint exists. |
| **Push notifications** (Expo Push; Web Push for the PWA) | Urgent offer, review and countdown alerts | Not started (Phase 1). | Apple and Google developer accounts; push certificates and keys through EAS. |

**Order to switch things on:**
1. Supabase access, then the Phase 0 migration.
2. Weather contact detail.
3. Google Routes key and a real test route.
4. Route-notice script and SMS verification.
5. A real AI photo test.
6. Push notifications with the apps.

Each step is verified on the live service before the next one starts, as the operations contract requires.

