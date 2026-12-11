begin;
alter table public.mow_launch_pages add column if not exists public_path text;
create unique index if not exists mow_launch_public_path on public.mow_launch_pages(public_path) where public_path is not null;
create or replace function public.mow_launch_allocate_path(p_company uuid,p_base text) returns text
language plpgsql security invoker set search_path='' as $$
declare current_path text; page_state text; candidate text;
begin
 if p_base is null or p_base !~ '^/[a-z][a-z-]{1,40}/[a-z0-9][a-z0-9-]{0,89}/[a-z0-9][a-z0-9-]{0,99}$' then raise exception 'Invalid page path'; end if;
 select public_path,status into current_path,page_state from public.mow_launch_pages where company_id=p_company for update;
 if not found then raise exception 'Page not found'; end if;
 if current_path is not null and (page_state='published' or current_path=p_base or current_path=p_base||'-'||left(p_company::text,8)) then return current_path; end if;
 candidate:=p_base;
 begin
  update public.mow_launch_pages set public_path=candidate where company_id=p_company;
 exception when unique_violation then
  candidate:=p_base||'-'||left(p_company::text,8);
  update public.mow_launch_pages set public_path=candidate where company_id=p_company;
 end;
 return candidate;
end $$;
revoke all on function public.mow_launch_allocate_path(uuid,text) from public,anon,authenticated;
grant execute on function public.mow_launch_allocate_path(uuid,text) to service_role;
commit;
