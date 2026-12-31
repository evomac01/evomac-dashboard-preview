-- EVOMAC athlete profile details and guardian contact
alter table public.athletes
  add column if not exists guardian_name text,
  add column if not exists guardian_phone text,
  add column if not exists joined_at date not null default current_date,
  add column if not exists training_group text;

comment on column public.athletes.guardian_name is 'Parent or guardian contact name; account linking is handled separately.';
comment on column public.athletes.guardian_phone is 'Parent or guardian WhatsApp number.';
comment on column public.athletes.joined_at is 'First date the athlete joined EVOMAC; do not reset on reactivation.';
comment on column public.athletes.training_group is 'Training group or class name.';
