-- AstraWeave database. Paste this whole file into Supabase > SQL Editor and run it once.
-- Guests never touch tables directly: they use get_invite() and submit_rsvp(), which check the household token.
-- Hosts, co-hosts and helpers sign in with an email code and see only the invites they are members of.
-- Producers/admins are the emails listed in public.admins.

create extension if not exists pgcrypto;

-- ---------- Tables ----------
create table if not exists public.admins (
  email text primary key
);

create table if not exists public.briefs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  names text not null check (length(names) between 2 and 200),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text default '',
  wedding_date date,
  city text default '',
  tier text default 'signature',
  languages text default 'en',
  events text default '',
  notes text default '' check (length(notes) <= 4000),
  status text not null default 'new' check (status in ('new', 'contacted', 'converted', 'closed'))
);

create table if not exists public.invites (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]{3,60}$'),
  status text not null default 'production'
    check (status in ('production', 'review', 'approved', 'live', 'archived')),
  tier text not null default 'signature' check (tier in ('signature', 'signature_plus', 'venue', 'bespoke')),
  content jsonb not null default '{}'::jsonb,
  assets jsonb not null default '{}'::jsonb,
  brief_id uuid references public.briefs(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  invite_id uuid not null references public.invites(id) on delete cascade,
  sort int not null default 0,
  private boolean not null default false,
  name jsonb not null default '{}'::jsonb,
  start_local text not null check (start_local ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$'),
  end_local text not null check (end_local ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$'),
  venue jsonb not null default '{}'::jsonb,
  address text not null default '',
  dress jsonb not null default '{}'::jsonb,
  color text not null default '#b3121f'
);
create index if not exists events_invite on public.events(invite_id);

create table if not exists public.members (
  invite_id uuid not null references public.invites(id) on delete cascade,
  email text not null,
  role text not null check (role in ('host', 'cohost', 'helper')),
  side text,                      -- null = all sides
  created_at timestamptz not null default now(),
  primary key (invite_id, email)
);

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  invite_id uuid not null references public.invites(id) on delete cascade,
  token text unique not null default encode(gen_random_bytes(16), 'hex'),
  name text not null check (length(name) between 1 and 120),
  side text not null default 'bride',
  allowed int not null default 2 check (allowed between 1 and 50),
  lang text not null default 'en' check (lang in ('en', 'te', 'hi')),
  phone text not null default '',
  sent_at timestamptz,
  revoked boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists households_invite on public.households(invite_id);

create table if not exists public.household_events (
  household_id uuid not null references public.households(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  primary key (household_id, event_id)
);

create table if not exists public.rsvps (
  household_id uuid not null references public.households(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  status text not null check (status in ('yes', 'no', 'maybe')),
  attending int not null default 0 check (attending between 0 and 50),
  updated_at timestamptz not null default now(),
  primary key (household_id, event_id)
);

create table if not exists public.rsvp_meta (
  household_id uuid primary key references public.households(id) on delete cascade,
  responder text not null,
  diet text not null default '',
  notes text not null default '',
  wa_opt_in boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.rsvp_changes (
  id bigserial primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  responder text not null,
  snapshot jsonb not null,
  at timestamptz not null default now()
);

-- ---------- Who is asking ----------
create or replace function public.me() returns text
language sql stable as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) $$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select me() <> '' and exists (select 1 from admins where lower(email) = me())
$$;

create or replace function public.member_role(p_invite uuid) returns text
language sql stable security definer set search_path = public as $$
  select role from members where invite_id = p_invite and lower(email) = me() and me() <> ''
$$;

create or replace function public.member_side(p_invite uuid) returns text
language sql stable security definer set search_path = public as $$
  select side from members where invite_id = p_invite and lower(email) = me() and me() <> ''
$$;

create or replace function public.can_view(p_invite uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() or member_role(p_invite) is not null
$$;

create or replace function public.sees_side(p_invite uuid, p_side text) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() or (member_role(p_invite) is not null and (member_side(p_invite) is null or member_side(p_invite) = p_side))
$$;

create or replace function public.hh_visible(p_household uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select sees_side(invite_id, side) from households where id = p_household), false)
$$;

-- ---------- Row-level security ----------
alter table public.admins enable row level security;
alter table public.briefs enable row level security;
alter table public.invites enable row level security;
alter table public.events enable row level security;
alter table public.members enable row level security;
alter table public.households enable row level security;
alter table public.household_events enable row level security;
alter table public.rsvps enable row level security;
alter table public.rsvp_meta enable row level security;
alter table public.rsvp_changes enable row level security;

drop policy if exists admins_read on public.admins;
create policy admins_read on public.admins for select to authenticated using (is_admin());

drop policy if exists briefs_insert on public.briefs;
create policy briefs_insert on public.briefs for insert to anon, authenticated with check (status = 'new');
drop policy if exists briefs_admin on public.briefs;
create policy briefs_admin on public.briefs for select to authenticated using (is_admin());
drop policy if exists briefs_admin_upd on public.briefs;
create policy briefs_admin_upd on public.briefs for update to authenticated using (is_admin()) with check (is_admin());

drop policy if exists invites_read on public.invites;
create policy invites_read on public.invites for select to authenticated using (can_view(id));
drop policy if exists invites_write on public.invites;
create policy invites_write on public.invites for all to authenticated using (is_admin()) with check (is_admin());

drop policy if exists events_read on public.events;
create policy events_read on public.events for select to authenticated using (can_view(invite_id));
drop policy if exists events_write on public.events;
create policy events_write on public.events for all to authenticated using (is_admin()) with check (is_admin());

drop policy if exists members_read on public.members;
create policy members_read on public.members for select to authenticated using (can_view(invite_id));
drop policy if exists members_add on public.members;
create policy members_add on public.members for insert to authenticated
  with check (is_admin() or (member_role(invite_id) = 'host' and role in ('cohost', 'helper')));
drop policy if exists members_remove on public.members;
create policy members_remove on public.members for delete to authenticated
  using (is_admin() or (member_role(invite_id) = 'host' and role <> 'host'));

drop policy if exists hh_read on public.households;
create policy hh_read on public.households for select to authenticated using (sees_side(invite_id, side));
drop policy if exists hh_insert on public.households;
create policy hh_insert on public.households for insert to authenticated with check (sees_side(invite_id, side));
drop policy if exists hh_update on public.households;
create policy hh_update on public.households for update to authenticated
  using (sees_side(invite_id, side)) with check (sees_side(invite_id, side));
drop policy if exists hh_delete on public.households;
create policy hh_delete on public.households for delete to authenticated using (sees_side(invite_id, side));

drop policy if exists he_read on public.household_events;
create policy he_read on public.household_events for select to authenticated using (hh_visible(household_id));
drop policy if exists he_write on public.household_events;
create policy he_write on public.household_events for all to authenticated
  using (hh_visible(household_id)) with check (hh_visible(household_id));

drop policy if exists rsvps_read on public.rsvps;
create policy rsvps_read on public.rsvps for select to authenticated using (hh_visible(household_id));
drop policy if exists meta_read on public.rsvp_meta;
create policy meta_read on public.rsvp_meta for select to authenticated using (hh_visible(household_id));
drop policy if exists changes_read on public.rsvp_changes;
create policy changes_read on public.rsvp_changes for select to authenticated using (hh_visible(household_id));

-- Keep the content row's updated_at honest
create or replace function public.touch() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists invites_touch on public.invites;
create trigger invites_touch before update on public.invites for each row execute function public.touch();

-- ---------- Guest functions (the only way anonymous visitors reach data) ----------
create or replace function public.event_json(e public.events) returns jsonb
language sql immutable as $$
  select jsonb_build_object('id', e.id, 'private', e.private, 'name', e.name, 'start', e.start_local, 'end', e.end_local,
    'venue', e.venue, 'address', e.address, 'dress', e.dress, 'color', e.color)
$$;

create or replace function public.rsvp_json(p_household uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when m.household_id is null then null else jsonb_build_object(
    'name', m.responder, 'diet', m.diet, 'acc', m.notes, 'wa', m.wa_opt_in, 'at', m.updated_at,
    'changes', (select count(*) from rsvp_changes c where c.household_id = p_household),
    'ev', coalesce((select jsonb_object_agg(r.event_id::text, jsonb_build_object('s', r.status, 'n', r.attending))
                    from rsvps r where r.household_id = p_household), '{}'::jsonb)) end
  from (select p_household as x) s left join rsvp_meta m on m.household_id = s.x
$$;

create or replace function public.get_invite(p_slug text, p_token text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare inv invites; hh households; evs jsonb; preview boolean := false;
begin
  select * into inv from invites where slug = p_slug;
  if not found then return jsonb_build_object('error', 'not_found'); end if;
  if inv.status <> 'live' then
    if not can_view(inv.id) then return jsonb_build_object('error', 'not_live'); end if;
    preview := true;
  end if;
  if p_token is not null and p_token <> '' then
    select * into hh from households where token = p_token and invite_id = inv.id and not revoked;
  end if;
  if hh.id is null then
    if preview or can_view(inv.id) then
      preview := true;
      select coalesce(jsonb_agg(event_json(e) order by e.sort, e.start_local), '[]') into evs from events e where e.invite_id = inv.id;
      return jsonb_build_object('invite', jsonb_build_object('slug', inv.slug, 'content', inv.content, 'assets', inv.assets, 'status', inv.status),
        'household', jsonb_build_object('token', '', 'name', 'Preview', 'allowed', 4, 'lang', coalesce(inv.content ->> 'defaultLang', 'en'), 'side', ''),
        'events', evs, 'rsvp', null, 'preview', true);
    end if;
    return jsonb_build_object('error', 'bad_link', 'contact', inv.content -> 'contact', 'hosts', inv.content -> 'hosts');
  end if;
  select coalesce(jsonb_agg(event_json(e) order by e.sort, e.start_local), '[]') into evs
    from events e join household_events he on he.event_id = e.id and he.household_id = hh.id;
  return jsonb_build_object(
    'invite', jsonb_build_object('slug', inv.slug, 'content', inv.content, 'assets', inv.assets, 'status', inv.status),
    'household', jsonb_build_object('token', hh.token, 'name', hh.name, 'allowed', hh.allowed, 'lang', hh.lang, 'side', hh.side),
    'events', evs, 'rsvp', rsvp_json(hh.id), 'preview', preview);
end $$;

create or replace function public.submit_rsvp(p_token text, p_payload jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare hh households; inv invites; ev record; v jsonb; st text; n int; nm text;
begin
  select * into hh from households where token = p_token and not revoked;
  if not found then return jsonb_build_object('error', 'bad_link'); end if;
  select * into inv from invites where id = hh.invite_id;
  if inv.status <> 'live' then return jsonb_build_object('error', 'not_live'); end if;
  nm := btrim(coalesce(p_payload ->> 'name', ''));
  if length(nm) < 1 or length(nm) > 120 then return jsonb_build_object('error', 'name'); end if;
  if (select count(*) from rsvp_changes where household_id = hh.id and at > now() - interval '1 hour') >= 30 then
    return jsonb_build_object('error', 'too_many');
  end if;
  -- every invited event needs an answer
  for ev in select he.event_id from household_events he where he.household_id = hh.id loop
    v := p_payload -> 'ev' -> ev.event_id::text;
    st := v ->> 's';
    if st is null or st not in ('yes', 'no', 'maybe') then return jsonb_build_object('error', 'answers'); end if;
    n := case when st = 'yes' then least(greatest(coalesce((v ->> 'n')::int, 1), 1), hh.allowed) else 0 end;
    insert into rsvps (household_id, event_id, status, attending, updated_at) values (hh.id, ev.event_id, st, n, now())
      on conflict (household_id, event_id) do update set status = excluded.status, attending = excluded.attending, updated_at = now();
  end loop;
  insert into rsvp_meta (household_id, responder, diet, notes, wa_opt_in, updated_at)
    values (hh.id, nm, left(coalesce(p_payload ->> 'diet', ''), 40), left(coalesce(p_payload ->> 'acc', ''), 2000),
            coalesce((p_payload ->> 'wa')::boolean, false), now())
    on conflict (household_id) do update set responder = excluded.responder, diet = excluded.diet, notes = excluded.notes,
      wa_opt_in = excluded.wa_opt_in, updated_at = now();
  insert into rsvp_changes (household_id, responder, snapshot) values (hh.id, nm, rsvp_json(hh.id));
  return rsvp_json(hh.id);
end $$;

revoke all on function public.get_invite(text, text) from public;
revoke all on function public.submit_rsvp(text, jsonb) from public;
grant execute on function public.get_invite(text, text) to anon, authenticated;
grant execute on function public.submit_rsvp(text, jsonb) to anon, authenticated;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant insert on public.briefs to anon;
grant usage, select on all sequences in schema public to authenticated;

-- ---------- File storage for couple cut-outs, hero images and AR scenes ----------
insert into storage.buckets (id, name, public) values ('invite-assets', 'invite-assets', true)
  on conflict (id) do nothing;
drop policy if exists assets_admin_write on storage.objects;
create policy assets_admin_write on storage.objects for insert to authenticated
  with check (bucket_id = 'invite-assets' and public.is_admin());
drop policy if exists assets_admin_update on storage.objects;
create policy assets_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'invite-assets' and public.is_admin());
drop policy if exists assets_admin_delete on storage.objects;
create policy assets_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'invite-assets' and public.is_admin());
drop policy if exists assets_read on storage.objects;
create policy assets_read on storage.objects for select to anon, authenticated using (bucket_id = 'invite-assets');
