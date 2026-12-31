-- EVOMAC membership lifecycle: keep athlete identity, track membership status changes.
alter table public.athletes
  add column if not exists membership_status text not null default 'active'
  check (membership_status in ('active','leave','inactive','alumni'));

update public.athletes
set membership_status = case when is_active then 'active' else 'inactive' end
where membership_status is null or membership_status = 'active';

create table if not exists public.athlete_membership_history (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  old_status text check (old_status in ('active','leave','inactive','alumni')),
  new_status text not null check (new_status in ('active','leave','inactive','alumni')),
  changed_by uuid references public.profiles(id) on delete set null,
  changed_at timestamptz not null default now(),
  note text
);

alter table public.athlete_membership_history enable row level security;

drop policy if exists "Admins manage athlete membership history" on public.athlete_membership_history;
create policy "Admins manage athlete membership history"
on public.athlete_membership_history for all
using (public.is_admin())
with check (public.is_admin());

create or replace function public.log_athlete_membership_change()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if old.membership_status is distinct from new.membership_status then
    insert into public.athlete_membership_history
      (athlete_id, old_status, new_status, changed_by)
    values
      (new.id, old.membership_status, new.membership_status, auth.uid());
  end if;
  return new;
end;
$$;

drop trigger if exists athlete_membership_status_log on public.athletes;
create trigger athlete_membership_status_log
after update of membership_status on public.athletes
for each row execute function public.log_athlete_membership_change();

-- Backfill one initial history row for existing athletes if no history exists.
insert into public.athlete_membership_history (athlete_id, old_status, new_status)
select a.id, null, a.membership_status
from public.athletes a
where not exists (
  select 1 from public.athlete_membership_history h where h.athlete_id = a.id
);
