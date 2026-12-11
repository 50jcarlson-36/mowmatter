# Business launch pages — unpublished implementation

## Scope and status

One shared renderer, owner editor, and capture service serves every lawn-care business. On December 11, production received nine separate private drafts and the authenticated launch service. No business page is published and no messages or automation events are sent by this flow.

Office adds a Launch page navigation item, an onboarding card, and an authenticated standalone preview for every owner. A company-insert trigger automatically provisions new signup drafts; a production service-role insert test passed and was rolled back. Crew members cannot edit pages or view interest records. Each page has business branding and a Powered by MowMatter footer.

## Draft and publication boundary

`mow_launch_pages` has one draft per company and a separate published snapshot. Owner saves update only the draft. Public rendering and capture are hard-disabled in this release (`publicEnabled: false`); changing an environment variable cannot publish anything. There is intentionally no publish action. A later reviewed release must enable the public handler and explicitly approve a published snapshot per business. A query string never grants preview access to production drafts.

Owner previews require a verified account and current owner membership checked on the server for every request. The local `spring.html?review=kelley` fixture works only on loopback and cannot submit; it includes no private address, phone, or email. `?review=example` demonstrates the same template for another business. The generic live URL shape, after a separately approved publication, is `/spring?business=business-<company UUID>`. That link is not active now.

Business branding supplies name and validated colors. Only whitelisted logo-storage URLs are eligible. Radius, public area label, and launch month are explicit draft fields; they are never inferred from another business. Public wording describes interest, not an approved directory listing, appointment, quote, or guaranteed service availability. Captured ZIPs are not rejected against an approximate radius: the owner confirms actual coverage before booking.

## Company themes and MowMatter branding

The shared renderer derives background, panel, border, button, accent, and illustration colors from each company's validated primary/accent colors. Button contrast is calculated automatically. MowMatter has a fixed platform bar, visible Powered by MowMatter header badge, and prominent branded footer; the lawn-care business remains clearly identified as the service provider. Business settings offers Meadow green, Coastal blue, and Warm cedar starting palettes, alongside custom colors and logo upload. Choosing a preset only updates the unsaved form; Save branding applies the existing company-scoped settings. No new data permissions or backend fields are required. The Launch page links directly to these company-theme controls. Both review copies and live previews use the same renderer.

## Capture and separation

The server resolves the published slug to its company; a submitted company ID is ignored. Leads are stored in `mow_launch_interests`, separate from the shared homeowner marketplace and from booked customers. Both new tables have RLS enabled and no direct anon/authenticated grants. The edge service checks current owner membership before company-scoped reads or saves. Provider credentials remain server-side. Public responses never return lead records or private draft fields.

The form collects name, email, property ZIP, and a short service-interest description, rather than a street address or payment information. Required request-contact permission is distinct from optional, unchecked marketing permission. The notice version is recorded. GPC disables optional marketing consent. No mailing list, email, SMS, account, invoice, or booking is created by capture. Any future marketing integration must also honor the existing suppression/unsubscribe system before sending.

Capture has size limits, validation, honeypot/minimum elapsed-time checks, a server-owned hourly budget, an additional hashed-address budget, and company-scoped idempotency. The global budget remains authoritative because forwarded client addresses are not assumed trustworthy. Duplicate submission IDs cannot overwrite consent or contact details. Database failures fail closed without exposing schema details. Owner lead lists are paginated.

## Kelley review evidence

The confirmed ZIP 43119 selects a Galloway-inspired spring image pack: a photorealistic front-lawn hero and supporting lawn-edge scene, both generated with the built-in image tool. These are fictional representative scenes, not verified photographs of Galloway properties or Kelley’s completed work; visible captions and alt text say so. Assets are first-party, mirrored across deployments, and embedded into the offline review copy. No image is selected from private addresses. Unmapped ZIPs retain the generic illustration rather than inheriting Galloway imagery. New region packs can follow the same confirmed-location mapping. Company logos remain unchanged.

Verified December 11, 2026: business ID `dcf57860-ee40-4311-a61f-dd49e4fb5a90`, account confirmed and company created, zero customers/service plans/visits, no growth registration, business ZIP unset. Customer reply states Galloway, Ohio 43119 and preparation for spring. Radius and launch month are unknown. The local preview uses the confirmed name/general area and existing green brand colors, with radius/month left blank. The private street address is deliberately excluded.

Production private draft now also records the confirmed public area Galloway, Ohio and ZIP 43119; the company’s underlying business settings were not changed. Radius and launch month remain unset.

## Live verification

Office deployed successfully on Render and the custom domain. In the existing Txalawn owner session, draft read/save, empty inquiry read, and standalone preview succeeded. The same signed-in principal was denied all eight other company previews. This is not a claim that all possible users/roles were impersonated or tested live. Handler tests separately cover crew and cross-company get/save/leads. Live public page and interest requests returned 404 for all nine company slugs; anonymous owner operations returned 401; unrelated origins returned 403. The database confirmed all nine owner memberships match the corresponding businesses, zero published snapshots, and zero inquiries. API checks (185 tests), Office tests, Deno type checks, and asset consistency checks passed locally. API production dependency audit reported zero vulnerabilities; development dependencies were not changed as part of this feature.

## Release work still required

The Supabase CLI generated migration `20261211205504_business_launch_drafts.sql`. Under explicit production-install authorization, the schema/backfill was applied through the existing project-admin browser because the Supabase connector lacked access. Live checks confirmed nine businesses/nine drafts, zero published snapshots, RLS enabled on both tables, and no direct anon/authenticated table access. The launch function was deployed through that browser with its own verified-user authentication; legacy-secret gateway verification is off. Existing `mowmatter_rate_limit` is a prerequisite for future public collection. Before enabling collection, set a data-retention policy and include interest records in existing privacy access/export/deletion operations. Production installation is not approval to publish.

Publication must snapshot only the reviewed `draftFor` fields, verify branding/service claims/coverage and launch timing, and set the explicit page status. It must not implicitly approve a directory listing. Do not activate the generic drip while a business-specific spring replacement is awaiting review. MowMatter support correspondence uses hello@mowmatter.com; these interest records remain scoped to the lawn-care business and no automated messages are sent here.
