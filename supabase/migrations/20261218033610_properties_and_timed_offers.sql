-- Phase 0 of docs/APP-PLATFORM-PLAN.md: several properties per customer, and timed add-on offers.
-- Follows the existing schema rules: RLS on, no browser-role access, and every function runs only as
-- service_role with the acting user passed in by the API. Applied to pzymmsfjgspvzbivzvkx on December 18, 2026 (version 20261218033610).

-- ---------------------------------------------------------------------------------------------
-- 1. Properties
-- ---------------------------------------------------------------------------------------------
create table public.mow_properties (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.mow_crew_companies(id),
 customer_id uuid not null,
 label text not null default 'Home' check (length(label) between 1 and 60),
 line1 text not null check (length(line1) between 3 and 200),
 line2 text not null default '' check (length(line2) <= 100),
 city text not null default '' check (length(city) <= 100),
 state text not null default '' check (length(state) <= 40),
 zip text not null default '' check (length(zip) <= 12),
 latitude double precision check (latitude between -90 and 90),
 longitude double precision check (longitude between -180 and 180),
 timezone text check (timezone is null or length(timezone) <= 64),
 lot_sqft integer check (lot_sqft between 0 and 100000000),
 is_primary boolean not null default false,
 active boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique (company_id, id),
 foreign key (company_id, customer_id) references public.mow_customers(company_id, id)
);
create unique index mow_properties_one_primary on public.mow_properties(customer_id) where is_primary;
create index mow_properties_customer on public.mow_properties(company_id, customer_id);

-- Gate codes, pets and hazards: only owners and that day's assigned crew read these (mow_property_access_for_job).
create table public.mow_property_access (
 property_id uuid primary key,
 company_id uuid not null,
 gate_code text not null default '' check (length(gate_code) <= 60),
 pets text not null default '' check (length(pets) <= 300),
 access_notes text not null default '' check (length(access_notes) <= 1000),
 hazards text not null default '' check (length(hazards) <= 500),
 updated_by uuid,
 updated_at timestamptz not null default now(),
 foreign key (company_id, property_id) references public.mow_properties(company_id, id) on delete cascade
);

-- Extra people per property. Users linked through mow_customer_access already act as owners of all
-- of that customer's properties; contacts add approvers (spouse, landlord) and viewers (tenant).
create table public.mow_property_contacts (
 company_id uuid not null,
 property_id uuid not null,
 user_id uuid not null references auth.users(id),
 role text not null check (role in ('owner', 'approver', 'viewer')),
 added_by uuid,
 created_at timestamptz not null default now(),
 primary key (property_id, user_id),
 foreign key (company_id, property_id) references public.mow_properties(company_id, id) on delete cascade
);

alter table public.mow_properties enable row level security;
alter table public.mow_property_access enable row level security;
alter table public.mow_property_contacts enable row level security;
revoke all on public.mow_properties, public.mow_property_access, public.mow_property_contacts from public, anon, authenticated;
grant select, insert, update, delete on public.mow_properties, public.mow_property_access, public.mow_property_contacts to service_role;

-- property_id on everything that belongs to one address. Nullable until the backfill is verified.
alter table public.mow_crew_jobs add column property_id uuid;
alter table public.mow_service_plans add column property_id uuid;
alter table public.mow_homeowner_subscriptions add column property_id uuid;
alter table public.mow_customer_quotes add column property_id uuid;
alter table public.mow_visit_proposals add column property_id uuid;
alter table public.mow_yard_assessments add column property_id uuid;
alter table public.mow_yard_offers add column property_id uuid;
alter table public.mow_customer_invoices add column property_id uuid;
alter table public.mow_crew_jobs add constraint mow_job_property_scope foreign key (company_id, property_id) references public.mow_properties(company_id, id);
alter table public.mow_service_plans add constraint mow_plan_property_scope foreign key (company_id, property_id) references public.mow_properties(company_id, id);
alter table public.mow_homeowner_subscriptions add constraint mow_subscription_property_scope foreign key (company_id, property_id) references public.mow_properties(company_id, id);
alter table public.mow_customer_quotes add constraint mow_quote_property_scope foreign key (company_id, property_id) references public.mow_properties(company_id, id);
alter table public.mow_visit_proposals add constraint mow_proposal_property_scope foreign key (company_id, property_id) references public.mow_properties(company_id, id);
alter table public.mow_yard_assessments add constraint mow_assessment_property_scope foreign key (company_id, property_id) references public.mow_properties(company_id, id);
alter table public.mow_yard_offers add constraint mow_yard_offer_property_scope foreign key (company_id, property_id) references public.mow_properties(company_id, id);
alter table public.mow_customer_invoices add constraint mow_invoice_property_scope foreign key (company_id, property_id) references public.mow_properties(company_id, id);
create index mow_crew_jobs_property on public.mow_crew_jobs(property_id, service_date);

-- Backfill: one primary property per existing customer, copied from the customer's current address.
-- mow_customers.city holds "City, ST" today; it is copied as-is rather than guessed apart.
insert into public.mow_properties (company_id, customer_id, label, line1, city, latitude, longitude, is_primary)
select c.company_id, c.id, 'Home', c.address, c.city, c.latitude, c.longitude, true
from public.mow_customers c
where not exists (select 1 from public.mow_properties p where p.customer_id = c.id and p.is_primary);

update public.mow_service_plans t set property_id = p.id from public.mow_properties p
 where t.property_id is null and p.customer_id = t.customer_id and p.is_primary;
update public.mow_crew_jobs t set property_id = coalesce(
  (select sp.property_id from public.mow_service_plans sp where sp.id = t.plan_id),
  (select p.id from public.mow_properties p where p.customer_id = t.customer_id and p.is_primary))
 where t.property_id is null and t.customer_id is not null;
update public.mow_homeowner_subscriptions t set property_id = sp.property_id from public.mow_service_plans sp
 where t.property_id is null and sp.id = t.plan_id;
update public.mow_customer_quotes t set property_id = coalesce(
  (select j.property_id from public.mow_crew_jobs j where j.id = t.job_id),
  (select p.id from public.mow_properties p where p.customer_id = t.customer_id and p.is_primary))
 where t.property_id is null;
update public.mow_visit_proposals t set property_id = j.property_id from public.mow_crew_jobs j
 where t.property_id is null and j.id = t.job_id;
update public.mow_yard_assessments t set property_id = j.property_id from public.mow_crew_jobs j
 where t.property_id is null and j.id = t.job_id;
update public.mow_yard_offers t set property_id = a.property_id from public.mow_yard_assessments a
 where t.property_id is null and a.id = t.assessment_id;
update public.mow_customer_invoices t set property_id = j.property_id from public.mow_crew_jobs j
 where t.property_id is null and j.id = t.job_id;

-- Legacy Office still creates and edits customers with one address: keep a primary property in step.
create or replace function public.mow_customer_primary_property() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
 if tg_op = 'INSERT' then
  insert into public.mow_properties (company_id, customer_id, label, line1, city, latitude, longitude, is_primary)
  values (new.company_id, new.id, 'Home', new.address, new.city, new.latitude, new.longitude, true);
 elsif (old.address, old.city, old.latitude, old.longitude) is distinct from (new.address, new.city, new.latitude, new.longitude) then
  update public.mow_properties set line1 = new.address, city = new.city, latitude = new.latitude, longitude = new.longitude, updated_at = now()
   where customer_id = new.id and is_primary;
 end if;
 return null;
end $$;
create trigger mow_customer_primary_property after insert or update of address, city, latitude, longitude on public.mow_customers
 for each row execute function public.mow_customer_primary_property();

-- New rows written by legacy code get the right property; a supplied property must belong to the same customer.
create or replace function public.mow_fill_property() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare pid uuid; owner_customer uuid; row_customer uuid; row_job uuid; row_plan uuid;
begin
 row_customer := case when tg_table_name in ('mow_yard_assessments') then null else (to_jsonb(new) ->> 'customer_id')::uuid end;
 row_job := case when tg_table_name in ('mow_crew_jobs', 'mow_service_plans', 'mow_homeowner_subscriptions', 'mow_yard_offers') then null else (to_jsonb(new) ->> 'job_id')::uuid end;
 row_plan := case when tg_table_name in ('mow_crew_jobs', 'mow_homeowner_subscriptions') then (to_jsonb(new) ->> 'plan_id')::uuid end;
 pid := new.property_id;
 if pid is null and row_plan is not null then select property_id into pid from public.mow_service_plans where id = row_plan; end if;
 if pid is null and row_job is not null then select property_id into pid from public.mow_crew_jobs where id = row_job; end if;
 if pid is null and tg_table_name = 'mow_yard_offers' then
  select property_id into pid from public.mow_yard_assessments where id = (to_jsonb(new) ->> 'assessment_id')::uuid;
 end if;
 if pid is null and row_customer is not null then select id into pid from public.mow_properties where customer_id = row_customer and is_primary; end if;
 if pid is not null and row_customer is not null then
  select customer_id into owner_customer from public.mow_properties where id = pid;
  if owner_customer is distinct from row_customer then raise exception 'Property belongs to another customer'; end if;
 end if;
 new.property_id := pid;
 return new;
end $$;
create trigger mow_fill_property before insert or update of property_id on public.mow_crew_jobs for each row execute function public.mow_fill_property();
create trigger mow_fill_property before insert or update of property_id on public.mow_service_plans for each row execute function public.mow_fill_property();
create trigger mow_fill_property before insert or update of property_id on public.mow_homeowner_subscriptions for each row execute function public.mow_fill_property();
create trigger mow_fill_property before insert or update of property_id on public.mow_customer_quotes for each row execute function public.mow_fill_property();
create trigger mow_fill_property before insert or update of property_id on public.mow_visit_proposals for each row execute function public.mow_fill_property();
create trigger mow_fill_property before insert or update of property_id on public.mow_yard_assessments for each row execute function public.mow_fill_property();
create trigger mow_fill_property before insert or update of property_id on public.mow_yard_offers for each row execute function public.mow_fill_property();
create trigger mow_fill_property before insert or update of property_id on public.mow_customer_invoices for each row execute function public.mow_fill_property();

-- Access notes for one job: the owner, the assigned crew member, or a lead of the assigned crew, on the visit day only.
create or replace function public.mow_property_access_for_job(actor uuid, jid uuid) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare j public.mow_crew_jobs; m public.mow_crew_members; tz text; a public.mow_property_access;
begin
 select * into j from public.mow_crew_jobs where id = jid;
 if not found then raise exception 'Visit not found'; end if;
 select * into m from public.mow_crew_members where company_id = j.company_id and user_id = actor;
 if not found or not (m.role = 'owner' or j.assigned_to = actor or (m.role = 'lead' and m.crew_id is not distinct from j.crew_id and j.crew_id is not null)) then
  raise exception 'Not assigned to this visit';
 end if;
 select coalesce(p.timezone, co.communication_timezone, 'America/New_York') into tz
  from public.mow_crew_companies co left join public.mow_properties p on p.id = j.property_id where co.id = j.company_id;
 if m.role <> 'owner' and (j.cancelled_at is not null or j.service_date <> (now() at time zone tz)::date) then
  raise exception 'Access notes are available on the visit day';
 end if;
 select * into a from public.mow_property_access where property_id = j.property_id;
 return jsonb_build_object('gate_code', coalesce(a.gate_code, ''), 'pets', coalesce(a.pets, ''),
  'access_notes', coalesce(a.access_notes, ''), 'hazards', coalesce(a.hazards, ''));
end $$;

-- ---------------------------------------------------------------------------------------------
-- 2. Offer settings (separate from the revisioned price-list row in mow_owner_settings)
-- ---------------------------------------------------------------------------------------------
create table public.mow_offer_settings (
 company_id uuid primary key references public.mow_crew_companies(id),
 revision integer not null default 1,
 addon_owner_review text not null default 'every_addon' check (addon_owner_review in ('every_addon', 'automatic')),
 property_invoicing text not null default 'per_property' check (property_invoicing in ('per_property', 'consolidated')),
 offer_window_fraction numeric(3, 2) not null default 0.50 check (offer_window_fraction between 0.10 and 0.90),
 offer_min_window_minutes integer not null default 10 check (offer_min_window_minutes between 5 and 120),
 approach_offer_fallback_minutes integer not null default 15 check (approach_offer_fallback_minutes between 5 and 60),
 onsite_response_minutes integer not null default 20 check (onsite_response_minutes between 5 and 60),
 updated_by uuid,
 updated_at timestamptz not null default now()
);
create table public.mow_offer_settings_log (
 id bigint generated always as identity primary key,
 company_id uuid not null references public.mow_crew_companies(id),
 changed_by uuid not null,
 changed_at timestamptz not null default now(),
 previous jsonb not null,
 next jsonb not null
);
alter table public.mow_offer_settings enable row level security;
alter table public.mow_offer_settings_log enable row level security;
revoke all on public.mow_offer_settings, public.mow_offer_settings_log from public, anon, authenticated;
grant select, insert, update, delete on public.mow_offer_settings, public.mow_offer_settings_log to service_role;

create or replace function public.mow_offer_settings_effective(cid uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
 select jsonb_build_object(
  'revision', coalesce(s.revision, 0),
  'addon_owner_review', coalesce(s.addon_owner_review, 'every_addon'),
  'property_invoicing', coalesce(s.property_invoicing, 'per_property'),
  'offer_window_fraction', coalesce(s.offer_window_fraction, 0.50),
  'offer_min_window_minutes', coalesce(s.offer_min_window_minutes, 10),
  'approach_offer_fallback_minutes', coalesce(s.approach_offer_fallback_minutes, 15),
  'onsite_response_minutes', coalesce(s.onsite_response_minutes, 20))
 from (select 1) one left join public.mow_offer_settings s on s.company_id = cid
$$;

create or replace function public.mow_offer_settings_save(actor uuid, cid uuid, expected_revision integer, payload jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare before_json jsonb; after_json jsonb;
begin
 perform 1 from public.mow_crew_companies where id = cid for update;
 if not exists (select 1 from public.mow_crew_members where company_id = cid and user_id = actor and role = 'owner') then
  raise exception 'Owner access required';
 end if;
 before_json := public.mow_offer_settings_effective(cid);
 if (before_json ->> 'revision')::integer <> expected_revision then raise exception 'Settings changed. Reload before saving'; end if;
 if jsonb_typeof(payload) is distinct from 'object' then raise exception 'Invalid settings'; end if;
 insert into public.mow_offer_settings (company_id, revision, addon_owner_review, property_invoicing, offer_window_fraction,
  offer_min_window_minutes, approach_offer_fallback_minutes, onsite_response_minutes, updated_by)
 values (cid, expected_revision + 1,
  coalesce(payload ->> 'addon_owner_review', before_json ->> 'addon_owner_review'),
  coalesce(payload ->> 'property_invoicing', before_json ->> 'property_invoicing'),
  coalesce((payload ->> 'offer_window_fraction')::numeric, (before_json ->> 'offer_window_fraction')::numeric),
  coalesce((payload ->> 'offer_min_window_minutes')::integer, (before_json ->> 'offer_min_window_minutes')::integer),
  coalesce((payload ->> 'approach_offer_fallback_minutes')::integer, (before_json ->> 'approach_offer_fallback_minutes')::integer),
  coalesce((payload ->> 'onsite_response_minutes')::integer, (before_json ->> 'onsite_response_minutes')::integer),
  actor)
 on conflict (company_id) do update set revision = excluded.revision, addon_owner_review = excluded.addon_owner_review,
  property_invoicing = excluded.property_invoicing, offer_window_fraction = excluded.offer_window_fraction,
  offer_min_window_minutes = excluded.offer_min_window_minutes, approach_offer_fallback_minutes = excluded.approach_offer_fallback_minutes,
  onsite_response_minutes = excluded.onsite_response_minutes, updated_by = actor, updated_at = now();
 after_json := public.mow_offer_settings_effective(cid);
 insert into public.mow_offer_settings_log (company_id, changed_by, previous, next) values (cid, actor, before_json, after_json);
 return after_json;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 3. Arrival estimates from the route planner
-- ---------------------------------------------------------------------------------------------
-- 'scheduled': only the booked date and time. 'route_plan': arrival from a published route (road travel).
-- 'live_route': recalculated during the day from stops ahead and planner travel legs.
alter table public.mow_crew_jobs add column estimated_arrival_at timestamptz;
alter table public.mow_crew_jobs add column estimate_source text not null default 'scheduled'
 check (estimate_source in ('scheduled', 'route_plan', 'live_route'));
alter table public.mow_crew_jobs add column estimate_updated_at timestamptz;

create or replace function public.mow_job_set_estimate(cid uuid, jid uuid, arrival timestamptz, source text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare j public.mow_crew_jobs;
begin
 if source not in ('route_plan', 'live_route') then raise exception 'Invalid estimate source'; end if;
 if arrival is null or arrival < now() - interval '12 hours' or arrival > now() + interval '35 days' then raise exception 'Invalid arrival estimate'; end if;
 update public.mow_crew_jobs set estimated_arrival_at = arrival, estimate_source = source, estimate_updated_at = now()
  where id = jid and company_id = cid and cancelled_at is null and status = 'scheduled' returning * into j;
 if not found then raise exception 'Visit not found or already started'; end if;
 return jsonb_build_object('id', j.id, 'estimated_arrival_at', j.estimated_arrival_at, 'estimate_source', j.estimate_source);
end $$;

-- A new date or time makes any previous estimate stale.
create or replace function public.mow_job_estimate_reset() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
 if (old.service_date, old.scheduled_time) is distinct from (new.service_date, new.scheduled_time)
    and (new.estimated_arrival_at is not distinct from old.estimated_arrival_at) then
  new.estimated_arrival_at := null; new.estimate_source := 'scheduled'; new.estimate_updated_at := now();
 end if;
 return new;
end $$;
create trigger mow_job_estimate_reset before update of service_date, scheduled_time on public.mow_crew_jobs
 for each row execute function public.mow_job_estimate_reset();

-- ---------------------------------------------------------------------------------------------
-- 4. Timed offers
-- ---------------------------------------------------------------------------------------------
create table public.mow_approval_requests (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null,
 customer_id uuid not null,
 property_id uuid not null,
 job_id uuid not null references public.mow_crew_jobs(id),
 kind text not null check (kind in ('ai_recommendation', 'approaching_offer', 'onsite_proposal')),
 source_id uuid,
 created_by uuid,
 offered_at timestamptz not null default now(),
 estimated_arrival_at timestamptz,
 window_rule text not null check (window_rule in ('halfway', 'fallback', 'onsite')),
 deadline_at timestamptz not null,
 weather_status text not null default 'unknown' check (weather_status in ('clear', 'review', 'blocked', 'unknown')),
 state text not null default 'open' check (state in ('open', 'approved', 'declined', 'expired', 'withdrawn')),
 close_reason text,
 responded_by uuid,
 responded_at timestamptz,
 response_device text check (length(response_device) <= 200),
 notice_version text,
 reminder_sent_at timestamptz,
 unique (company_id, id),
 check (deadline_at > offered_at),
 foreign key (company_id, property_id) references public.mow_properties(company_id, id),
 foreign key (company_id, customer_id) references public.mow_customers(company_id, id)
);
-- At most one approaching-stops offer per visit, and one offer per AI recommendation or crew proposal.
create unique index mow_one_approach_offer on public.mow_approval_requests(job_id) where kind = 'approaching_offer';
create unique index mow_one_offer_per_source on public.mow_approval_requests(kind, source_id) where source_id is not null;
create index mow_open_offers_due on public.mow_approval_requests(deadline_at) where state = 'open';

create table public.mow_offer_items (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null,
 request_id uuid not null,
 job_id uuid not null references public.mow_crew_jobs(id),
 property_id uuid not null,
 service_id text not null check (length(service_id) between 1 and 80),
 catalog_revision integer not null,
 title text not null check (length(title) between 1 and 80),
 price_cents integer not null check (price_cents between 0 and 1000000),
 planned_minutes integer not null check (planned_minutes between 5 and 240),
 custom_price boolean not null default false,
 requires_owner_review boolean not null,
 state text not null default 'offered' check (state in ('offered', 'customer_accepted', 'customer_declined', 'owner_confirmed',
  'owner_declined', 'moved_to_next_visit', 'expired')),
 applied_job_id uuid references public.mow_crew_jobs(id),
 auto_confirmed boolean not null default false,
 customer_responded_by uuid,
 customer_responded_at timestamptz,
 owner_reviewed_by uuid,
 owner_reviewed_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key (company_id, request_id) references public.mow_approval_requests(company_id, id),
 foreign key (company_id, property_id) references public.mow_properties(company_id, id)
);
create index mow_offer_items_review on public.mow_offer_items(company_id, state) where state = 'customer_accepted';

alter table public.mow_approval_requests enable row level security;
alter table public.mow_offer_items enable row level security;
revoke all on public.mow_approval_requests, public.mow_offer_items from public, anon, authenticated;
grant select, insert, update, delete on public.mow_approval_requests, public.mow_offer_items to service_role;

-- The one window rule, mirrored by packages/core/offer-window.mjs (tests compare both).
-- halfway:  deadline = offered + (arrival - offered) * fraction, rejected if shorter than the minimum.
-- fallback: approaching-stops offer without a fresh live estimate gets a fixed window.
-- onsite:   crew proposal gets the company's on-site response minutes.
create or replace function public.mow_offer_window(kind text, offered timestamptz, arrival timestamptz, live_estimate boolean, settings jsonb,
 out deadline_at timestamptz, out window_rule text)
language plpgsql immutable security invoker set search_path = '' as $$
declare min_window interval := ((settings ->> 'offer_min_window_minutes')::integer) * interval '1 minute';
begin
 if kind = 'onsite_proposal' then
  deadline_at := offered + ((settings ->> 'onsite_response_minutes')::integer) * interval '1 minute'; window_rule := 'onsite'; return;
 end if;
 if kind = 'approaching_offer' and not coalesce(live_estimate, false) then
  deadline_at := offered + ((settings ->> 'approach_offer_fallback_minutes')::integer) * interval '1 minute'; window_rule := 'fallback'; return;
 end if;
 if kind not in ('ai_recommendation', 'approaching_offer') then raise exception 'Unknown offer kind'; end if;
 if arrival is null then raise exception 'Arrival estimate required'; end if;
 deadline_at := offered + (arrival - offered) * (settings ->> 'offer_window_fraction')::double precision;
 window_rule := 'halfway';
 if deadline_at - offered < min_window then raise exception 'Offer window too short'; end if;
end $$;

-- Adds confirmed work to a visit, so the crew sees it and the visit invoice includes it.
create or replace function public.mow_offer_apply(i public.mow_offer_items, target uuid) returns void
language plpgsql security invoker set search_path = '' as $$
begin
 update public.mow_crew_jobs set price_cents = price_cents + i.price_cents,
  planned_minutes = least(480, planned_minutes + i.planned_minutes),
  services = case when i.title = any (services) then services else services || i.title end,
  updated_at = clock_timestamp()
 where id = target and company_id = i.company_id;
end $$;

create or replace function public.mow_offer_create(actor uuid, cid uuid, payload jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
 k text := payload ->> 'kind'; j public.mow_crew_jobs; m public.mow_crew_members; s jsonb; cat jsonb; rev integer; svc jsonb; item jsonb;
 tz text; scheduled_start timestamptz; arrival timestamptz; live boolean := false; w record; rid uuid := gen_random_uuid();
 weather text := coalesce(payload ->> 'weather_status', 'unknown'); review boolean; job_labels text[]; custom boolean;
begin
 if k not in ('ai_recommendation', 'approaching_offer', 'onsite_proposal') then raise exception 'Unknown offer kind'; end if;
 select * into j from public.mow_crew_jobs where id = (payload ->> 'job_id')::uuid and company_id = cid for update;
 if not found or j.cancelled_at is not null then raise exception 'Visit not found'; end if;
 if j.customer_id is null or j.property_id is null then raise exception 'Visit has no customer property'; end if;
 if k = 'onsite_proposal' then
  if j.status not in ('arrived', 'in_progress') then raise exception 'Crew must be on site'; end if;
 elsif j.status <> 'scheduled' then raise exception 'Visit already started';
 end if;

 -- Who may send: the owner reviews AI suggestions; crew on the visit propose on site; the route-notice worker sends approaching offers.
 if k = 'approaching_offer' then
  if actor is not null then raise exception 'Approaching offers are sent by the route notice worker'; end if;
 else
  select * into m from public.mow_crew_members where company_id = cid and user_id = actor;
  if not found then raise exception 'Company access required'; end if;
  if k = 'ai_recommendation' and m.role <> 'owner' then raise exception 'Owner access required'; end if;
  if k = 'onsite_proposal' and not (m.role = 'owner' or j.assigned_to = actor or (m.role = 'lead' and j.crew_id is not null and m.crew_id = j.crew_id)) then
   raise exception 'Not assigned to this visit';
  end if;
 end if;

 -- Weather: the API passes the visit day's forecast status. A weather hold blocks new offers for a visit likely to move.
 if weather not in ('clear', 'review', 'blocked', 'unknown') then raise exception 'Invalid weather status'; end if;
 if weather = 'blocked' and k <> 'onsite_proposal' then raise exception 'Weather hold: no offers for this visit'; end if;

 s := public.mow_offer_settings_effective(cid);
 select coalesce(p.timezone, co.communication_timezone, 'America/New_York') into tz
  from public.mow_crew_companies co join public.mow_properties p on p.id = j.property_id where co.id = cid;
 scheduled_start := (j.service_date + j.scheduled_time) at time zone tz;
 if k = 'ai_recommendation' then
  arrival := case when j.estimate_source in ('route_plan', 'live_route') and j.estimated_arrival_at is not null then j.estimated_arrival_at else scheduled_start end;
 elsif k = 'approaching_offer' then
  live := j.estimate_source = 'live_route' and j.estimated_arrival_at > now() and j.estimate_updated_at > now() - interval '30 minutes';
  arrival := case when live then j.estimated_arrival_at end;
 end if;
 select * into w from public.mow_offer_window(k, now(), arrival, live, s);

 -- Service types: every item must be an active price-list service that may be offered as an add-on to this visit.
 select catalog, revision into cat, rev from public.mow_owner_settings where company_id = cid;
 if cat is null then raise exception 'Set up your price list first'; end if;
 if jsonb_typeof(payload -> 'items') is distinct from 'array' or jsonb_array_length(payload -> 'items') not between 1 and 10 then
  raise exception 'Offer 1–10 services';
 end if;
 select array_agg(lower(x)) into job_labels from unnest(j.services) x;
 insert into public.mow_approval_requests (id, company_id, customer_id, property_id, job_id, kind, source_id, created_by,
  estimated_arrival_at, window_rule, deadline_at, weather_status, notice_version)
 values (rid, cid, j.customer_id, j.property_id, j.id, k, (payload ->> 'source_id')::uuid, actor, arrival, w.window_rule, w.deadline_at,
  weather, payload ->> 'notice_version');
 for item in select v from jsonb_array_elements(payload -> 'items') v loop
  select e into svc from jsonb_array_elements(coalesce(cat -> 'services', '[]')) e where e ->> 'id' = item ->> 'service_id';
  if svc is null then raise exception 'Service is not in your price list'; end if;
  if (svc -> 'addOn' ->> 'offerable') = 'false' then raise exception 'Service is not offered as an add-on'; end if;
  if lower(svc ->> 'id') = any (job_labels) or lower(svc ->> 'name') = any (job_labels) then raise exception 'Service is already part of this visit'; end if;
  if jsonb_typeof(svc -> 'addOn' -> 'offerWith') = 'array' and jsonb_array_length(svc -> 'addOn' -> 'offerWith') > 0
     and not exists (
      -- offerWith lists base service ids; a visit's services are stored as labels, so match the id or that service's name.
      select 1 from jsonb_array_elements_text(svc -> 'addOn' -> 'offerWith') ow
      where lower(ow) = any (job_labels)
         or exists (select 1 from jsonb_array_elements(cat -> 'services') b where b ->> 'id' = ow and lower(b ->> 'name') = any (job_labels))) then
   raise exception 'Service cannot be added to this type of visit';
  end if;
  if (svc -> 'addOn' ->> 'plannedMinutes') is not null and (item ->> 'planned_minutes')::integer <> (svc -> 'addOn' ->> 'plannedMinutes')::integer then
   raise exception 'Planned minutes must match the service type';
  end if;
  custom := coalesce((item ->> 'custom_price')::boolean, false);
  if custom and k <> 'onsite_proposal' then raise exception 'Custom prices are only for on-site proposals'; end if;
  review := (s ->> 'addon_owner_review') = 'every_addon' or custom or coalesce((svc -> 'addOn' ->> 'requiresOwnerReview')::boolean, false);
  insert into public.mow_offer_items (company_id, request_id, job_id, property_id, service_id, catalog_revision, title, price_cents,
   planned_minutes, custom_price, requires_owner_review)
  values (cid, rid, j.id, j.property_id, item ->> 'service_id', rev, coalesce(nullif(item ->> 'title', ''), svc ->> 'name'),
   (item ->> 'price_cents')::integer, (item ->> 'planned_minutes')::integer, custom, review);
 end loop;
 return jsonb_build_object('id', rid, 'deadline_at', w.deadline_at, 'window_rule', w.window_rule, 'estimated_arrival_at', arrival);
end $$;

create or replace function public.mow_offer_respond(actor uuid, request uuid, payload jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare r public.mow_approval_requests; j public.mow_crew_jobs; i public.mow_offer_items; accepted uuid[]; n_accepted integer := 0; n_auto integer := 0;
begin
 select * into r from public.mow_approval_requests where id = request for update;
 if not found then raise exception 'Offer not found'; end if;
 if not exists (select 1 from public.mow_customer_access a where a.company_id = r.company_id and a.customer_id = r.customer_id and a.user_id = actor)
    and not exists (select 1 from public.mow_property_contacts c where c.property_id = r.property_id and c.user_id = actor and c.role in ('owner', 'approver')) then
  raise exception 'Approver access required';
 end if;
 if r.state <> 'open' then raise exception 'Offer closed'; end if;
 select * into j from public.mow_crew_jobs where id = r.job_id for update;
 -- The server clock decides. A started, cancelled or moved visit also closes the window.
 if now() >= r.deadline_at or j.cancelled_at is not null
    or (r.kind <> 'onsite_proposal' and j.status <> 'scheduled')
    or (r.kind = 'onsite_proposal' and j.status not in ('arrived', 'in_progress')) then
  raise exception 'window_closed';
 end if;
 select coalesce(array_agg(x::uuid), '{}') into accepted from jsonb_array_elements_text(coalesce(payload -> 'accept', '[]')) x;
 if exists (select 1 from unnest(accepted) a where not exists (select 1 from public.mow_offer_items it where it.id = a and it.request_id = r.id)) then
  raise exception 'Unknown offer item';
 end if;
 for i in select * from public.mow_offer_items where request_id = r.id and state = 'offered' order by created_at, id for update loop
  if i.id = any (accepted) then
   n_accepted := n_accepted + 1;
   if i.requires_owner_review then
    update public.mow_offer_items set state = 'customer_accepted', customer_responded_by = actor, customer_responded_at = now(), updated_at = now() where id = i.id;
   else
    perform public.mow_offer_apply(i, j.id);
    n_auto := n_auto + 1;
    update public.mow_offer_items set state = 'owner_confirmed', auto_confirmed = true, applied_job_id = j.id,
     customer_responded_by = actor, customer_responded_at = now(), updated_at = now() where id = i.id;
   end if;
  else
   update public.mow_offer_items set state = 'customer_declined', customer_responded_by = actor, customer_responded_at = now(), updated_at = now() where id = i.id;
  end if;
 end loop;
 update public.mow_approval_requests set state = case when n_accepted > 0 then 'approved' else 'declined' end,
  responded_by = actor, responded_at = now(), response_device = left(payload ->> 'device', 200) where id = r.id;
 return jsonb_build_object('accepted', n_accepted, 'auto_confirmed', n_auto, 'awaiting_owner', n_accepted - n_auto);
end $$;

create or replace function public.mow_offer_review(actor uuid, cid uuid, item uuid, decision text, target_job uuid) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare i public.mow_offer_items; j public.mow_crew_jobs; t public.mow_crew_jobs; tz text;
begin
 if not exists (select 1 from public.mow_crew_members where company_id = cid and user_id = actor and role = 'owner') then
  raise exception 'Owner access required';
 end if;
 select * into i from public.mow_offer_items where id = item and company_id = cid for update;
 if not found then raise exception 'Add-on not found'; end if;
 select * into j from public.mow_crew_jobs where id = i.job_id for update;
 if decision = 'confirm' then
  if i.state <> 'customer_accepted' then raise exception 'Add-on is not waiting for review'; end if;
  if j.cancelled_at is not null or j.status in ('completed', 'blocked') then raise exception 'Visit is finished. Move it to the next visit instead'; end if;
  perform public.mow_offer_apply(i, j.id);
  update public.mow_offer_items set state = 'owner_confirmed', applied_job_id = j.id, owner_reviewed_by = actor, owner_reviewed_at = now(), updated_at = now() where id = i.id;
 elsif decision = 'decline' then
  if i.state <> 'customer_accepted' then raise exception 'Add-on is not waiting for review'; end if;
  update public.mow_offer_items set state = 'owner_declined', owner_reviewed_by = actor, owner_reviewed_at = now(), updated_at = now() where id = i.id;
 elsif decision = 'next_visit' then
  if not (i.state = 'customer_accepted' or (i.state = 'owner_confirmed' and j.cancelled_at is not null)) then
   raise exception 'Add-on cannot move';
  end if;
  select coalesce(p.timezone, co.communication_timezone, 'America/New_York') into tz
   from public.mow_crew_companies co join public.mow_properties p on p.id = i.property_id where co.id = cid;
  select * into t from public.mow_crew_jobs where id = target_job and company_id = cid for update;
  if not found or t.id = i.job_id or t.property_id is distinct from i.property_id or t.cancelled_at is not null or t.status <> 'scheduled'
     or t.service_date < (now() at time zone tz)::date then
   raise exception 'Choose an upcoming visit at the same property';
  end if;
  perform public.mow_offer_apply(i, t.id);
  update public.mow_offer_items set state = 'moved_to_next_visit', applied_job_id = t.id, owner_reviewed_by = actor, owner_reviewed_at = now(), updated_at = now() where id = i.id;
 else
  raise exception 'Unknown decision';
 end if;
 return jsonb_build_object('id', i.id, 'state', (select state from public.mow_offer_items where id = i.id),
  'applied_job_id', (select applied_job_id from public.mow_offer_items where id = i.id));
end $$;

-- Weather moves and cancellations: a visit moved to another day, or cancelled, withdraws its open offers.
-- Accepted or confirmed add-ons stay on the visit and move with it. Time-only changes (route publish) keep offers;
-- their stored deadlines do not move, and a crew start still closes them.
create or replace function public.mow_offer_job_change() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare reason text;
begin
 if old.cancelled_at is null and new.cancelled_at is not null then reason := 'visit_cancelled';
 elsif old.service_date is distinct from new.service_date then reason := 'visit_rescheduled';
 else return null;
 end if;
 update public.mow_offer_items set state = 'expired', updated_at = now()
  where state = 'offered' and request_id in (select id from public.mow_approval_requests where job_id = new.id and state = 'open');
 update public.mow_approval_requests set state = 'withdrawn', close_reason = reason where job_id = new.id and state = 'open';
 return null;
end $$;
create trigger mow_offer_job_change after update of service_date, cancelled_at on public.mow_crew_jobs
 for each row execute function public.mow_offer_job_change();

-- Run every minute by pg_cron (see supabase/scheduled/timed-offers.sql). Expiry is also enforced on every response.
create or replace function public.mow_offer_close_due() returns integer
language plpgsql security invoker set search_path = '' as $$
declare n integer;
begin
 with due as (
  select r.id, case when now() >= r.deadline_at then 'deadline'
                    when j.cancelled_at is not null then 'visit_cancelled'
                    else 'crew_started' end as reason
  from public.mow_approval_requests r join public.mow_crew_jobs j on j.id = r.job_id
  where r.state = 'open' and (now() >= r.deadline_at or j.cancelled_at is not null
   or (r.kind <> 'onsite_proposal' and j.status <> 'scheduled')
   or (r.kind = 'onsite_proposal' and j.status not in ('arrived', 'in_progress')))
  for update of r
 ), closed as (
  update public.mow_approval_requests r set state = 'expired', close_reason = due.reason from due where r.id = due.id returning r.id
 ), items as (
  update public.mow_offer_items i set state = 'expired', updated_at = now() from closed where i.request_id = closed.id and i.state = 'offered' returning i.id
 )
 select count(*) into n from closed;
 return n;
end $$;

revoke all on function
 public.mow_customer_primary_property(), public.mow_fill_property(), public.mow_property_access_for_job(uuid, uuid),
 public.mow_offer_settings_effective(uuid), public.mow_offer_settings_save(uuid, uuid, integer, jsonb),
 public.mow_job_set_estimate(uuid, uuid, timestamptz, text), public.mow_job_estimate_reset(),
 public.mow_offer_window(text, timestamptz, timestamptz, boolean, jsonb), public.mow_offer_apply(public.mow_offer_items, uuid),
 public.mow_offer_create(uuid, uuid, jsonb), public.mow_offer_respond(uuid, uuid, jsonb),
 public.mow_offer_review(uuid, uuid, uuid, text, uuid), public.mow_offer_job_change(), public.mow_offer_close_due()
from public, anon, authenticated;
grant execute on function
 public.mow_offer_apply(public.mow_offer_items, uuid), public.mow_property_access_for_job(uuid, uuid), public.mow_offer_settings_effective(uuid),
 public.mow_offer_settings_save(uuid, uuid, integer, jsonb), public.mow_job_set_estimate(uuid, uuid, timestamptz, text),
 public.mow_offer_window(text, timestamptz, timestamptz, boolean, jsonb), public.mow_offer_create(uuid, uuid, jsonb),
 public.mow_offer_respond(uuid, uuid, jsonb), public.mow_offer_review(uuid, uuid, uuid, text, uuid), public.mow_offer_close_due()
to service_role;
