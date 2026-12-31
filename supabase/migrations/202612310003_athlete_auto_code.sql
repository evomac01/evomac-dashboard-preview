-- EVOMAC automatic athlete identity codes
create sequence if not exists public.athlete_code_seq;

create or replace function public.assign_athlete_code()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.athlete_code is null or btrim(new.athlete_code) = '' then
    new.athlete_code := 'EVO-' || lpad(nextval('public.athlete_code_seq')::text, 4, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists athletes_assign_code on public.athletes;
create trigger athletes_assign_code
before insert on public.athletes
for each row execute function public.assign_athlete_code();

-- Assign codes to existing records that do not yet have one.
update public.athletes
set athlete_code = 'EVO-' || lpad(nextval('public.athlete_code_seq')::text, 4, '0')
where athlete_code is null or btrim(athlete_code) = '';
