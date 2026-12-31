-- Structured athlete level assessments. Parents cannot read draft assessments.
create table if not exists public.athlete_level_assessments (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  coach_user_id uuid not null references public.profiles(id) on delete restrict,
  technique_score smallint not null check (technique_score between 1 and 4),
  discipline_score smallint not null check (discipline_score between 1 and 4),
  focus_score smallint not null check (focus_score between 1 and 4),
  consistency_score smallint not null check (consistency_score between 1 and 4),
  safety_confirmed boolean not null default false,
  notes text,
  assessed_at date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists athlete_level_assessments_athlete_date_idx
on public.athlete_level_assessments(athlete_id, assessed_at desc);
alter table public.athlete_level_assessments enable row level security;
drop policy if exists "level_assessments_staff_read" on public.athlete_level_assessments;
create policy "level_assessments_staff_read"
on public.athlete_level_assessments for select to authenticated
using (
 public.is_admin()
 or (public.current_user_role() = 'coach' and exists (
   select 1 from public.coach_athletes ca
   where ca.athlete_id = athlete_level_assessments.athlete_id
     and ca.coach_user_id = auth.uid()
 ))
);
drop policy if exists "level_assessments_staff_insert" on public.athlete_level_assessments;
create policy "level_assessments_staff_insert"
on public.athlete_level_assessments for insert to authenticated
with check (
 coach_user_id = auth.uid()
 and (
  public.is_admin()
  or (public.current_user_role() = 'coach' and exists (
    select 1 from public.coach_athletes ca
    where ca.athlete_id = athlete_level_assessments.athlete_id
      and ca.coach_user_id = auth.uid()
  ))
 )
);
drop policy if exists "level_assessments_admin_update" on public.athlete_level_assessments;
create policy "level_assessments_admin_update"
on public.athlete_level_assessments for update to authenticated
using (public.is_admin()) with check (public.is_admin());
drop policy if exists "level_assessments_admin_delete" on public.athlete_level_assessments;
create policy "level_assessments_admin_delete"
on public.athlete_level_assessments for delete to authenticated
using (public.is_admin());
grant select, insert, update, delete on public.athlete_level_assessments to authenticated;
