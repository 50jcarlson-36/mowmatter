begin;
create table if not exists public.mow_launch_pages (
  company_id uuid primary key references public.mow_crew_companies(id),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,79}$'),
  draft jsonb not null,
  published jsonb,
  status text not null default 'draft' check (status in ('draft', 'published')),
  updated_at timestamptz not null default now(),
  check (status <> 'published' or published is not null)
);
create table if not exists public.mow_launch_interests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.mow_launch_pages(company_id),
  submission_id uuid not null,
  name text not null check (length(name) between 1 and 80),
  email text not null check (length(email) <= 254),
  zip text not null check (zip ~ '^[0-9]{5}$'),
  service_interest text not null check (length(service_interest) between 1 and 500),
  contact_consent boolean not null check (contact_consent),
  marketing_consent boolean not null default false,
  notice_version text not null,
  created_at timestamptz not null default now(),
  unique (company_id, submission_id)
);
create index if not exists mow_launch_interest_company_date on public.mow_launch_interests(company_id, created_at desc, id);
alter table public.mow_launch_pages enable row level security;
alter table public.mow_launch_interests enable row level security;
revoke all on public.mow_launch_pages, public.mow_launch_interests from public, anon, authenticated;
grant all on public.mow_launch_pages, public.mow_launch_interests to service_role;
-- Provision only safe defaults; never copy private contact details or guess a radius.
create or replace function public.mow_launch_provision() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.mow_launch_pages(company_id, slug, draft)
  values (new.id, 'business-' || new.id::text, jsonb_build_object(
    'business_name', new.name,
    'headline', 'A fresh start for your yard this spring.',
    'introduction', 'Tell us what your yard needs. We’re gathering interest for the season ahead and will follow up personally about availability.',
    'area_label', '', 'business_zip', coalesce(new.business_zip, ''),
    'radius_miles', null, 'launch_month', '',
    'primary', case when new.branding->>'primary' ~ '^#[0-9A-Fa-f]{6}$' then new.branding->>'primary' else '#174d36' end,
    'accent', case when new.branding->>'accent' ~ '^#[0-9A-Fa-f]{6}$' then new.branding->>'accent' else '#c4f500' end,
    'logo_url', ''
  )) on conflict(company_id) do nothing;
  return new;
end $$;
revoke all on function public.mow_launch_provision() from public, anon, authenticated;
drop trigger if exists mow_launch_provision_company on public.mow_crew_companies;
create trigger mow_launch_provision_company after insert on public.mow_crew_companies
for each row execute function public.mow_launch_provision();
insert into public.mow_launch_pages(company_id,slug,draft)
select id, 'business-' || id::text, jsonb_build_object(
  'business_name', name, 'headline', 'A fresh start for your yard this spring.',
  'introduction', 'Tell us what your yard needs. We’re gathering interest for the season ahead and will follow up personally about availability.',
  'area_label', '', 'business_zip', coalesce(business_zip,''),
  'radius_miles', null, 'launch_month', '',
  'primary', case when branding->>'primary' ~ '^#[0-9A-Fa-f]{6}$' then branding->>'primary' else '#174d36' end,
  'accent', case when branding->>'accent' ~ '^#[0-9A-Fa-f]{6}$' then branding->>'accent' else '#c4f500' end,
  'logo_url', '') from public.mow_crew_companies
on conflict(company_id) do nothing;
commit;
