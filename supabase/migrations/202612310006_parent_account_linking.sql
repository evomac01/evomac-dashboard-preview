-- EVOMAC: email sync for admin-managed parent/coach account linking.
alter table public.profiles add column if not exists email text;
update public.profiles p
set email = u.email
from auth.users u
where u.id = p.id and p.email is distinct from u.email;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name',''),
    'parent',
    new.email
  )
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

create index if not exists athlete_parents_parent_user_id_idx
on public.athlete_parents(parent_user_id);
create index if not exists athlete_parents_athlete_id_idx
on public.athlete_parents(athlete_id);
