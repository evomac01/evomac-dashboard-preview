-- Allow authenticated EVOMAC admins to read membership history in the profile view.
grant select on table public.athlete_membership_history to authenticated;

drop policy if exists "Admins can read athlete membership history" on public.athlete_membership_history;
create policy "Admins can read athlete membership history"
on public.athlete_membership_history
for select
to authenticated
using (public.is_admin());
