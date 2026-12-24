-- Run before publishing the reminder-enabled app.
alter table public.appointments add column if not exists reminder_days integer not null default -1 check (reminder_days in (-1,0,1,2,3,5,7,14));
alter table public.appointments add column if not exists repeat_reminder boolean not null default true;
create table if not exists public.appointment_push_subscriptions (
 user_id uuid not null references auth.users(id) on delete cascade,
 endpoint text not null,
 subscription jsonb not null,
 primary key(user_id,endpoint)
);
alter table public.appointment_push_subscriptions enable row level security;
create policy "Users manage their appointment subscriptions" on public.appointment_push_subscriptions for all to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);
create table if not exists public.appointment_reminder_deliveries (
 appointment_id text not null,
 endpoint text not null,
 reminder_date date not null,
 primary key(appointment_id,endpoint,reminder_date)
);
alter table public.appointment_reminder_deliveries enable row level security;
