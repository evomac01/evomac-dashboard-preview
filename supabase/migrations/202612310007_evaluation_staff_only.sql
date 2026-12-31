-- Keep draft coach evaluations private to staff.
-- Parents will receive reviewed information through published athlete_reports.
drop policy if exists "evaluations_read_linked" on public.evaluations;
drop policy if exists "evaluations_staff_read" on public.evaluations;
create policy "evaluations_staff_read"
on public.evaluations
for select
to authenticated
using (
  public.is_admin()
  or (
    public.current_user_role() = 'coach'
    and exists (
      select 1
      from public.coach_athletes ca
      where ca.athlete_id = evaluations.athlete_id
        and ca.coach_user_id = auth.uid()
    )
  )
);
