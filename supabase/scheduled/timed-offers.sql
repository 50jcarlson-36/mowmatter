-- Scheduler for timed add-on offers (owner decision, December 18, 2026: Supabase pg_cron).
-- NOT part of the migration chain. Apply by hand only after:
--   1. migration 20261218150000_properties_and_timed_offers.sql is applied and verified, and
--   2. the pg_cron extension is confirmed enabled on project pzymmsfjgspvzbivzvkx
--      (Dashboard → Database → Extensions). This was not checked: the connector was refused on December 18, 2026.
-- Expiry is also enforced on every response, so a late or missing scheduler can never keep an offer open.
-- Reminder sends (pg_net calling the API) are added once the API reminder endpoint exists; see docs/APP-PLATFORM-PLAN.md.

select cron.schedule('mowmatter-close-due-offers', '* * * * *', $$select public.mow_offer_close_due()$$);

-- To remove:
-- select cron.unschedule('mowmatter-close-due-offers');
