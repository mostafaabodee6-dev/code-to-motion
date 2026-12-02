-- Skilo Hub review, v2 (2026-12): reject / back-to-review, tags, compatibility and license review, decision log.
-- Safe to run more than once. Writes stay limited to admins (public.is_admin()) by the existing policies.

alter table public.ctm_hub_decisions drop constraint if exists ctm_hub_decisions_action_check;
alter table public.ctm_hub_decisions add constraint ctm_hub_decisions_action_check
  check (action = any (array['approve','reject','hide','category','pending']));
alter table public.ctm_hub_decisions
  add column if not exists tags text[],
  add column if not exists compat jsonb,
  add column if not exists license_checked boolean not null default false,
  add column if not exists decided_by uuid default auth.uid();
alter table public.ctm_hub_decisions drop constraint if exists ctm_hub_decisions_tags_check;
alter table public.ctm_hub_decisions add constraint ctm_hub_decisions_tags_check
  check (tags is null or coalesce(array_length(tags, 1), 0) <= 12);
alter table public.ctm_hub_decisions drop constraint if exists ctm_hub_decisions_compat_check;
alter table public.ctm_hub_decisions add constraint ctm_hub_decisions_compat_check
  check (compat is null or (jsonb_typeof(compat) = 'object' and pg_column_size(compat) < 4000));

-- Every insert / update / delete on decisions is written here by a trigger. Only admins can read it; nobody can write it directly.
create table if not exists public.ctm_hub_decision_log (
  id bigserial primary key,
  item_id text not null,
  op text not null,
  action text,
  data jsonb,
  actor uuid,
  at timestamptz not null default now()
);
alter table public.ctm_hub_decision_log enable row level security;
drop policy if exists "admins read decision log" on public.ctm_hub_decision_log;
create policy "admins read decision log" on public.ctm_hub_decision_log for select to authenticated using (public.is_admin());
revoke insert, update, delete on public.ctm_hub_decision_log from anon, authenticated;

create or replace function public.ctm_hub_log_decision() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    insert into public.ctm_hub_decision_log(item_id, op, action, data, actor) values (old.item_id, 'delete', old.action, to_jsonb(old), auth.uid());
    return old;
  end if;
  insert into public.ctm_hub_decision_log(item_id, op, action, data, actor) values (new.item_id, lower(tg_op), new.action, to_jsonb(new), auth.uid());
  return new;
end $$;
revoke execute on function public.ctm_hub_log_decision() from public, anon, authenticated;
drop trigger if exists ctm_hub_decisions_log on public.ctm_hub_decisions;
create trigger ctm_hub_decisions_log after insert or update or delete on public.ctm_hub_decisions
  for each row execute function public.ctm_hub_log_decision();
