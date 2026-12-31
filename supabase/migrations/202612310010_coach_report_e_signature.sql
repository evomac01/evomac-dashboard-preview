-- Coach-only electronic signature for athlete reports.
create table if not exists public.athlete_report_signatures (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null unique references public.athlete_reports(id) on delete cascade,
  coach_user_id uuid not null references public.profiles(id),
  coach_name text not null,
  signature_data text not null,
  signed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.athlete_report_signatures enable row level security;

drop policy if exists "report_signatures_read" on public.athlete_report_signatures;
create policy "report_signatures_read"
on public.athlete_report_signatures for select to authenticated
using (
  public.is_admin()
  or (
    public.current_user_role() = 'coach'
    and coach_user_id = auth.uid()
  )
  or (
    public.current_user_role() = 'parent'
    and exists (
      select 1 from public.athlete_reports r
      where r.id = athlete_report_signatures.report_id
        and r.published = true
        and public.can_access_athlete(r.athlete_id)
    )
  )
);

drop policy if exists "report_signatures_coach_insert" on public.athlete_report_signatures;
create policy "report_signatures_coach_insert"
on public.athlete_report_signatures for insert to authenticated
with check (
  public.current_user_role() = 'coach'
  and coach_user_id = auth.uid()
  and exists (
    select 1 from public.athlete_reports r
    join public.coach_athletes ca on ca.athlete_id = r.athlete_id
    where r.id = athlete_report_signatures.report_id
      and ca.coach_user_id = auth.uid()
  )
);

-- Signed records are immutable; no UPDATE or DELETE policy is provided.
