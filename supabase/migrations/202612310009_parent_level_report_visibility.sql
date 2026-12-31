-- Allow parents to read structured level assessments only inside a published report period.
drop policy if exists "level_assessments_staff_read" on public.athlete_level_assessments;
create policy "level_assessments_visible_in_published_report"
on public.athlete_level_assessments for select to authenticated
using (
 public.is_admin()
 or (
  public.current_user_role() = 'coach'
  and exists (
   select 1 from public.coach_athletes ca
   where ca.athlete_id = athlete_level_assessments.athlete_id
     and ca.coach_user_id = auth.uid()
  )
 )
 or (
  public.current_user_role() = 'parent'
  and public.can_access_athlete(athlete_level_assessments.athlete_id)
  and exists (
   select 1 from public.athlete_reports r
   where r.athlete_id = athlete_level_assessments.athlete_id
     and r.published = true
     and athlete_level_assessments.assessed_at between r.period_start and r.period_end
  )
 )
);
