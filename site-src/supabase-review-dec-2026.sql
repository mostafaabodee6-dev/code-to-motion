-- Skilo site review (Dec 2026). Applied to the live database on 12 Dec 2026, after the site-review-fixes branch was merged.
-- 1) Page views: stop counting automated browsers that open each page with a fresh profile.
--    In the data, those show up as one address with dozens of visitor ids in a day (one id per page),
--    while a person keeps the same id. A fourth new visitor id from the same address in a day is skipped.
-- 2) ctm_view_stats: adds week_clean (last 7 days without such addresses) and the assistant counts.
-- 3) Assistant counter: questions, answers, failures and free-limit hits per day (counts only, no text, no IP).

create or replace function private.ctm_track_view(p_path text, p_visitor text)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare c text := public.ctm_client_key();
        v text := nullif(left(regexp_replace(coalesce(p_visitor, ''), '[^a-zA-Z0-9]', '', 'g'), 64), '');
begin
  if p_path is null or char_length(p_path) > 300 or p_path !~ '^/' then return; end if;
  if exists (select 1 from ctm_page_views where client = c and path = p_path and created_at >= now() - interval '1 day') then return; end if;
  if (select count(*) from ctm_page_views where client = c and created_at >= now() - interval '1 day') >= 150 then return; end if;
  -- a new visitor id from an address that already sent 3 different ids today: an automated browser, not a person
  if v is not null
     and not exists (select 1 from ctm_page_views where client = c and visitor = v and created_at >= now() - interval '1 day')
     and (select count(distinct visitor) from ctm_page_views where client = c and created_at >= now() - interval '1 day') >= 3 then return; end if;
  insert into ctm_page_views (path, visitor, client) values (p_path, v, c);
end $function$;

create table if not exists public.ctm_assistant_daily (
  day date not null default current_date,
  kind text not null check (kind in ('question', 'answered', 'no_answer', 'limit', 'rate', 'error')),
  n integer not null default 1,
  primary key (day, kind)
);
alter table public.ctm_assistant_daily enable row level security;
revoke all on public.ctm_assistant_daily from anon, authenticated;

create or replace function private.ctm_log_assistant(p_kind text)
returns void language plpgsql security definer set search_path to '' as $function$
begin
  if p_kind not in ('question', 'answered', 'no_answer', 'limit', 'rate', 'error') then return; end if;
  insert into public.ctm_assistant_daily (kind) values (p_kind)
  on conflict (day, kind) do update set n = public.ctm_assistant_daily.n + 1
  where public.ctm_assistant_daily.n < 50000;            -- a cap, so nobody can blow the numbers up
end $function$;
create or replace function public.ctm_log_assistant(p_kind text)
returns void language sql set search_path to '' as $function$ select private.ctm_log_assistant(p_kind) $function$;
revoke all on function private.ctm_log_assistant(text) from public;
grant execute on function private.ctm_log_assistant(text) to anon, authenticated;   -- the public wrapper runs as the caller, like ctm_track_view
grant execute on function public.ctm_log_assistant(text) to anon, authenticated;

create or replace function private.ctm_view_stats()
returns json language plpgsql stable security definer set search_path to 'public' as $function$
declare r json;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  select json_build_object(
    'total', (select count(*) from ctm_page_views),
    'visitors', (select count(distinct visitor) from ctm_page_views),
    'today', (select count(*) from ctm_page_views where created_at >= date_trunc('day', now())),
    'week', (select count(*) from ctm_page_views where created_at >= now() - interval '7 days'),
    'week_clean', (select count(*) from ctm_page_views pv where created_at >= now() - interval '7 days'
        and not exists (select 1 from ctm_page_views x where x.client = pv.client and date_trunc('day', x.created_at) = date_trunc('day', pv.created_at)
                        group by x.client having count(distinct x.visitor) > 3)),
    'week_visitors', (select count(distinct visitor) from ctm_page_views where created_at >= now() - interval '7 days'),
    'downloads', (select count(*) from ctm_downloads),
    'top_pages', (select coalesce(json_agg(t), '[]'::json) from (
        select path, count(*) as views from ctm_page_views
        where created_at >= now() - interval '30 days' group by path order by views desc limit 15) t),
    'top_downloads', (select coalesce(json_agg(t), '[]'::json) from (
        select component_key as key, count(*) as n from ctm_downloads group by component_key order by n desc limit 15) t),
    'daily', (select coalesce(json_agg(t order by t.day), '[]'::json) from (
        select to_char(date_trunc('day', created_at), 'YYYY-MM-DD') as day, count(*) as views
        from ctm_page_views where created_at >= now() - interval '14 days' group by 1) t),
    'assistant', (select coalesce(json_agg(t order by t.day desc), '[]'::json) from (
        select to_char(day, 'YYYY-MM-DD') as day,
               coalesce(sum(n) filter (where kind = 'question'), 0) as questions,
               coalesce(sum(n) filter (where kind = 'answered'), 0) as answered,
               coalesce(sum(n) filter (where kind in ('no_answer', 'error')), 0) as failed,
               coalesce(sum(n) filter (where kind = 'limit'), 0) as limit_hits,
               coalesce(sum(n) filter (where kind = 'rate'), 0) as rate_hits
        from public.ctm_assistant_daily where day >= current_date - 13 group by day) t)
  ) into r;
  return r;
end $function$;
