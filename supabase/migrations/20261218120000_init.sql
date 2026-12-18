-- AgriPulse NG: outbreak reports and label checks.
-- Privacy design: the public columns live in farm_reports (readable by anon,
-- broadcast by Realtime). The private columns (farmer_note, diagnosis) and the
-- non-public detail columns live in farm_report_private, which anon cannot
-- read at all. Realtime may send whole rows, so private data is kept off the
-- broadcast table entirely. No names or phone numbers are collected.
-- All inserts and updates go through Edge Functions using the service role.

create extension if not exists pgcrypto;

create table public.farm_reports (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  crop        text not null check (char_length(crop) <= 40),
  lga         text not null check (char_length(lga) <= 40),
  state       text not null check (char_length(state) <= 40),
  lat         double precision not null check (lat between 4 and 14),
  lon         double precision not null check (lon between 2.5 and 15),
  disease     text not null check (char_length(disease) <= 80),
  severity    text not null check (severity in ('Low', 'Moderate', 'Critical')),
  confidence  int  not null check (confidence between 0 and 100),
  status      text not null default 'received' check (status in ('received', 'visited')),
  sample      boolean not null default false
);

create table public.farm_report_private (
  report_id     uuid primary key references public.farm_reports (id) on delete cascade,
  pathogen      text check (char_length(pathogen) <= 120),
  leaf_area_pct int check (leaf_area_pct between 0 and 100),
  source        text not null check (source in ('gemini', 'preset', 'fallback')),
  farmer_note   text check (char_length(farmer_note) <= 500),
  diagnosis     jsonb
);

create table public.label_checks (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  verdict           text not null check (verdict in ('match', 'wrong_ingredient', 'expired_or_unregistered', 'unreadable')),
  active_ingredient text check (char_length(active_ingredient) <= 120),
  expired           boolean not null default false
);

create index farm_reports_created_at_idx on public.farm_reports (created_at desc);
create index farm_reports_lga_idx on public.farm_reports (lga);

-- Row Level Security on every table.
alter table public.farm_reports        enable row level security;
alter table public.farm_report_private enable row level security;
alter table public.label_checks        enable row level security;

-- Anon and signed-in users may only read the public report columns.
revoke all on public.farm_reports, public.farm_report_private, public.label_checks from anon, authenticated;
grant select (id, created_at, crop, lga, state, lat, lon, disease, severity, confidence, status, sample)
  on public.farm_reports to anon, authenticated;

create policy "public can read reports" on public.farm_reports
  for select to anon, authenticated using (true);

-- No policies on farm_report_private or label_checks: only the service role
-- (Edge Functions) can read or write them. No insert/update/delete policies
-- anywhere, so writes from the browser are refused.

-- Realtime: broadcast new and updated reports (public columns only).
alter publication supabase_realtime add table public.farm_reports;
