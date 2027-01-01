-- CompassCEU learner schema
-- Run once in Supabase → SQL Editor → New query → paste → Run.
-- Safe to re-run: it drops and recreates the policies/functions/trigger it owns.

-- ---------------------------------------------------------------------------
-- Profiles (one per auth user, created automatically on sign-up)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  full_name      text not null default '',
  profession     text check (profession in ('RN', 'LVN', 'CNA', 'HHA')),
  license_number text,
  role           text not null default 'learner' check (role in ('learner', 'admin')),
  created_at     timestamptz not null default now()
);

-- Added after the first release, so existing databases need it too.
alter table public.profiles add column if not exists role text not null default 'learner';
alter table public.profiles add column if not exists terms_accepted_at timestamptz;
alter table public.profiles add column if not exists welcomed_at timestamptz;
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('learner', 'admin'));

-- Make yourself an admin (replace the email):
--   update public.profiles set role = 'admin'
--   where id = (select id from auth.users where email = 'you@example.com');

-- ---------------------------------------------------------------------------
-- Enrollments (written by the server after checkout — never by the browser)
-- ---------------------------------------------------------------------------
create table if not exists public.enrollments (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  course_slug  text not null,
  amount_cents integer not null default 0,
  currency     text not null default 'USD',
  payment_ref  text,
  status       text not null default 'paid' check (status in ('paid', 'refunded')),
  created_at   timestamptz not null default now(),
  unique (user_id, course_slug)
);

-- ---------------------------------------------------------------------------
-- Lesson progress
-- ---------------------------------------------------------------------------
create table if not exists public.lesson_progress (
  user_id      uuid not null references auth.users (id) on delete cascade,
  course_slug  text not null,
  lesson_id    text not null,
  completed_at timestamptz not null default now(),
  primary key (user_id, course_slug, lesson_id)
);

-- ---------------------------------------------------------------------------
-- Quiz attempts
-- ---------------------------------------------------------------------------
create table if not exists public.quiz_attempts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  course_slug text not null,
  score       integer not null,
  total       integer not null,
  passed      boolean not null,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Certificates (issued by the server when the final quiz is passed)
-- ---------------------------------------------------------------------------
create table if not exists public.certificates (
  id             text primary key,            -- e.g. CCEU-2026-7K4QPZ
  user_id        uuid not null references auth.users (id) on delete cascade,
  course_slug    text not null,
  holder_name    text not null,
  license_number text,
  ceus           numeric(5, 2) not null,
  issued_at      timestamptz not null default now(),
  unique (user_id, course_slug)
);

-- ---------------------------------------------------------------------------
-- Row Level Security: learners can read their own rows. Writes to
-- enrollments / progress / attempts / certificates happen server-side with
-- the secret key, so there are deliberately no insert/update policies there.
-- ---------------------------------------------------------------------------
alter table public.profiles        enable row level security;
alter table public.enrollments     enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.quiz_attempts   enable row level security;
alter table public.certificates    enable row level security;

drop policy if exists "profiles: read own"   on public.profiles;
drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: read own"   on public.profiles for select using (auth.uid() = id);
create policy "profiles: update own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- RLS can't restrict *which* columns an update touches, so "update own" alone
-- would let a learner set their own role to 'admin' straight from the browser.
-- Column privileges close that: learners may only edit these three fields.
-- The secret key bypasses this, so the server can still change roles.
revoke update on public.profiles from authenticated;
grant update (full_name, profession, license_number) on public.profiles to authenticated;

drop policy if exists "enrollments: read own" on public.enrollments;
create policy "enrollments: read own" on public.enrollments for select using (auth.uid() = user_id);

drop policy if exists "progress: read own" on public.lesson_progress;
create policy "progress: read own" on public.lesson_progress for select using (auth.uid() = user_id);

drop policy if exists "attempts: read own" on public.quiz_attempts;
create policy "attempts: read own" on public.quiz_attempts for select using (auth.uid() = user_id);

drop policy if exists "certificates: read own" on public.certificates;
create policy "certificates: read own" on public.certificates for select using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Create a profile row whenever someone signs up
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, profession, license_number, terms_accepted_at)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case when new.raw_user_meta_data ->> 'profession' in ('RN', 'LVN', 'CNA', 'HHA')
         then new.raw_user_meta_data ->> 'profession' end,
    nullif(new.raw_user_meta_data ->> 'license_number', ''),
    case when new.raw_user_meta_data ->> 'terms_accepted' = 'true' then now() end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Admin: list learners (profiles joined with the email in auth.users)
--
-- security definer so it can read auth.users, which isn't exposed over the API.
-- EXECUTE is granted only to service_role, so this is reachable only from server
-- code holding SUPABASE_SECRET_KEY — never from a browser session.
-- `total` is the full row count, so the page can paginate without a 2nd query.
-- ---------------------------------------------------------------------------
create or replace function public.admin_list_learners(p_limit int, p_offset int)
returns table (
  id              uuid,
  email           text,
  full_name       text,
  profession      text,
  license_number  text,
  role            text,
  created_at      timestamptz,
  email_confirmed boolean,
  total           bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    u.email::text,
    p.full_name,
    p.profession,
    p.license_number,
    p.role,
    p.created_at,
    (u.email_confirmed_at is not null),
    count(*) over ()
  from public.profiles p
  join auth.users u on u.id = p.id
  order by p.created_at desc
  limit least(greatest(p_limit, 1), 200)
  offset greatest(p_offset, 0);
$$;

revoke all on function public.admin_list_learners(int, int) from public, anon, authenticated;
grant execute on function public.admin_list_learners(int, int) to service_role;

-- ===========================================================================
-- Course content, orders, records (added for launch). Everything below is also
-- safe to re-run and upgrades a database created with the earlier version.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- Instructors (snapshotted into each published course version)
-- ---------------------------------------------------------------------------
create table if not exists public.instructors (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  credentials     text not null default '',
  license_type    text not null default '',
  license_number  text not null default '',
  license_expires date,
  bio             text not null default '',
  qualifications  text not null default '',  -- education / clinical / teaching experience, for board audits
  created_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Courses: `draft` is what the admin edits; publishing copies it into an
-- immutable row of course_versions. Learners stay on the version they enrolled in.
-- ---------------------------------------------------------------------------
create table if not exists public.courses (
  slug            text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  code            text not null unique,
  status          text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  current_version integer,
  draft           jsonb not null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.course_versions (
  course_slug  text not null references public.courses (slug) on delete restrict,
  version      integer not null,
  data         jsonb not null,
  published_at timestamptz not null default now(),
  primary key (course_slug, version)
);

create or replace function public.forbid_change()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'Published course versions are permanent records and cannot be changed.';
end;
$$;
drop trigger if exists course_versions_immutable on public.course_versions;
create trigger course_versions_immutable before update or delete on public.course_versions
  for each row execute function public.forbid_change();

-- Catalog without lesson text or quiz answers.
create or replace view public.course_catalog with (security_invoker = true) as
  select c.slug, c.status, v.version, v.published_at,
         v.data - 'lessons' - 'quiz' as info,
         jsonb_path_query_array(v.data, '$.lessons[*].title') as modules
  from public.courses c
  join public.course_versions v on v.course_slug = c.slug and v.version = c.current_version;

create or replace function public.publish_course(p_slug text, p_data jsonb, p_expected timestamptz)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_updated timestamptz;
  v_version integer;
begin
  select updated_at into v_updated from public.courses where slug = p_slug for update;
  if not found then raise exception 'Course not found.'; end if;
  if v_updated <> p_expected then raise exception 'This course was changed by someone else. Reload and try again.'; end if;
  select coalesce(max(version), 0) + 1 into v_version from public.course_versions where course_slug = p_slug;
  insert into public.course_versions (course_slug, version, data) values (p_slug, v_version, p_data);
  update public.courses set status = 'published', current_version = v_version, updated_at = now() where slug = p_slug;
  return v_version;
end;
$$;

-- ---------------------------------------------------------------------------
-- Offers, site settings, contact inbox, error log
-- ---------------------------------------------------------------------------
create table if not exists public.bundles (
  slug         text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title        text not null,
  kind         text not null default 'state' check (kind in ('state', 'specialty')),
  professions  text[] not null default '{}',
  ends_on      date not null,
  course_slugs text[] not null default '{}',
  price        numeric(8, 2) not null check (price >= 0),
  blurb        text not null default '',
  active       boolean not null default false
);

create table if not exists public.site_settings (
  id         boolean primary key default true check (id),
  data       jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

create table if not exists public.contact_messages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  email      text not null,
  message    text not null,
  ip_hash    text,
  status     text not null default 'new' check (status in ('new', 'done')),
  created_at timestamptz not null default now()
);
create index if not exists contact_messages_recent on public.contact_messages (ip_hash, created_at);

create table if not exists public.app_errors (
  id         bigint generated always as identity primary key,
  message    text not null,
  path       text,
  digest     text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Orders (one per checkout). Keeps payment history even if a course is
-- refunded and bought again.
-- ---------------------------------------------------------------------------
create table if not exists public.orders (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete restrict,
  items            jsonb not null default '[]',   -- what the buyer saw: [{title, cents}]
  courses          jsonb not null default '[]',   -- what it grants: [{slug, version, cents}]
  amount_cents     integer not null check (amount_cents >= 0),
  refunded_cents   integer not null default 0,
  currency         text not null default 'USD',
  provider         text not null check (provider in ('stripe', 'test', 'free')),
  provider_session text unique,
  provider_payment text unique,
  status           text not null default 'pending' check (status in ('pending', 'paid', 'refunded', 'expired')),
  needs_review     text,
  created_at       timestamptz not null default now(),
  paid_at          timestamptz
);
create index if not exists orders_user on public.orders (user_id, created_at desc);

alter table public.enrollments     add column if not exists course_version integer;
alter table public.enrollments     add column if not exists order_id uuid references public.orders (id);
alter table public.quiz_attempts   add column if not exists course_version integer;

-- Time on each lesson. completed_at is now empty until the lesson is finished.
alter table public.lesson_progress add column if not exists started_at    timestamptz not null default now();
alter table public.lesson_progress add column if not exists last_seen_at  timestamptz not null default now();
alter table public.lesson_progress add column if not exists seconds_spent integer not null default 0;
alter table public.lesson_progress alter column completed_at drop not null;
alter table public.lesson_progress alter column completed_at drop default;

-- ---------------------------------------------------------------------------
-- Course evaluations (required before the certificate)
-- ---------------------------------------------------------------------------
create table if not exists public.evaluations (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete restrict,
  course_slug    text not null,
  course_version integer,
  ratings        jsonb not null,
  minutes_spent  integer,
  comments       text not null default '',
  created_at     timestamptz not null default now(),
  unique (user_id, course_slug)
);

-- ---------------------------------------------------------------------------
-- Certificates: store everything printed on them, and allow revoking
-- ---------------------------------------------------------------------------
alter table public.certificates add column if not exists course_title    text;
alter table public.certificates add column if not exists course_version  integer;
alter table public.certificates add column if not exists profession      text;
alter table public.certificates add column if not exists instructor_name text;
alter table public.certificates add column if not exists provider_name   text;
alter table public.certificates add column if not exists provider_line   text;
alter table public.certificates add column if not exists revoked_at      timestamptz;
alter table public.certificates add column if not exists revoke_kind     text check (revoke_kind in ('refund', 'admin'));
alter table public.certificates add column if not exists revoke_reason   text;
comment on column public.certificates.ceus is 'Contact hours (the column keeps its original name).';

-- Only one *active* certificate per learner + course.
alter table public.certificates drop constraint if exists certificates_user_id_course_slug_key;
create unique index if not exists certificates_one_active
  on public.certificates (user_id, course_slug) where revoked_at is null;

-- ---------------------------------------------------------------------------
-- Record retention: an account that has purchases or certificates can't be
-- deleted, because CE providers must keep attendance records for 4 years.
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['enrollments', 'quiz_attempts', 'certificates', 'lesson_progress'] loop
    execute format('alter table public.%I drop constraint if exists %I', t, t || '_user_id_fkey');
    execute format('alter table public.%I add constraint %I foreign key (user_id) references auth.users (id) on delete restrict',
                   t, t || '_user_id_fkey');
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Money and access: each of these runs as one transaction
-- ---------------------------------------------------------------------------

-- Marks an order paid and gives access. Safe to call twice (webhook + success page).
-- Returns true only the first time.
create or replace function public.fulfill_order(p_order uuid, p_payment text)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  c jsonb;
  n integer;
  dup text := '';
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Order not found.'; end if;
  if o.status in ('paid', 'refunded') then return false; end if;

  for c in select * from jsonb_array_elements(o.courses) loop
    insert into public.enrollments as e
      (user_id, course_slug, course_version, amount_cents, currency, payment_ref, status, order_id)
    values
      (o.user_id, c ->> 'slug', (c ->> 'version')::int, (c ->> 'cents')::int, o.currency,
       coalesce(p_payment, o.id::text), 'paid', o.id)
    on conflict (user_id, course_slug) do update
      set status = 'paid', course_version = excluded.course_version, amount_cents = excluded.amount_cents,
          currency = excluded.currency, payment_ref = excluded.payment_ref, order_id = excluded.order_id,
          created_at = now()
      where e.status = 'refunded';
    get diagnostics n = row_count;
    if n = 0 then dup := dup || ' ' || (c ->> 'slug'); end if;
  end loop;

  update public.orders
    set status = 'paid', paid_at = now(), provider_payment = coalesce(p_payment, provider_payment),
        needs_review = case when dup <> '' then 'Already owned when paid:' || dup else needs_review end
    where id = p_order;
  return true;
end;
$$;

-- Removes access and revokes the certificate for one course.
create or replace function public.refund_enrollment(p_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare e public.enrollments;
begin
  update public.enrollments set status = 'refunded' where id = p_id and status = 'paid' returning * into e;
  if not found then return; end if;
  update public.certificates
    set revoked_at = now(), revoke_kind = 'refund', revoke_reason = 'Course refunded'
    where user_id = e.user_id and course_slug = e.course_slug and revoked_at is null;
end;
$$;

create or replace function public.restore_enrollment(p_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare e public.enrollments;
begin
  update public.enrollments set status = 'paid' where id = p_id and status = 'refunded' returning * into e;
  if not found then return; end if;
  if not exists (select 1 from public.certificates
                 where user_id = e.user_id and course_slug = e.course_slug and revoked_at is null) then
    update public.certificates set revoked_at = null, revoke_kind = null, revoke_reason = null
      where id = (select id from public.certificates
                  where user_id = e.user_id and course_slug = e.course_slug and revoke_kind = 'refund'
                  order by revoked_at desc limit 1);
  end if;
end;
$$;

-- Records the total refunded at the payment provider. A full refund removes
-- access to every course still tied to this order.
create or replace function public.record_refund(p_payment text, p_refunded_cents integer)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  r record;
begin
  select * into o from public.orders where provider_payment = p_payment for update;
  if not found then raise exception 'No order for payment %', p_payment; end if;
  update public.orders
    set refunded_cents = greatest(refunded_cents, p_refunded_cents),
        status = case when greatest(refunded_cents, p_refunded_cents) >= amount_cents then 'refunded' else status end
    where id = o.id;
  if p_refunded_cents >= o.amount_cents then
    for r in select id from public.enrollments where order_id = o.id and status = 'paid' loop
      perform public.refund_enrollment(r.id);
    end loop;
  end if;
end;
$$;

-- Adds reading time. Each call counts at most 40 seconds, so leaving a tab
-- closed or replaying the request can't add time faster than the clock.
create or replace function public.touch_lesson(p_user uuid, p_slug text, p_lesson text, p_open boolean)
returns integer
language sql security definer set search_path = '' as $$
  insert into public.lesson_progress as l (user_id, course_slug, lesson_id)
  values (p_user, p_slug, p_lesson)
  on conflict (user_id, course_slug, lesson_id) do update
    set seconds_spent = l.seconds_spent + case when p_open then 0
          else least(greatest(floor(extract(epoch from now() - l.last_seen_at)), 0), 40)::int end,
        last_seen_at = now()
  returning seconds_spent;
$$;

-- ---------------------------------------------------------------------------
-- Public certificate verification (anyone with the ID can check it,
-- but only these fields are exposed: no emails, no user ids)
-- ---------------------------------------------------------------------------
drop function if exists public.verify_certificate(text);
create function public.verify_certificate(cert_id text)
returns table (id text, holder_name text, course_slug text, course_title text, ceus numeric,
               provider_line text, issued_at timestamptz, revoked boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, c.holder_name, c.course_slug, c.course_title, c.ceus, c.provider_line, c.issued_at,
         c.revoked_at is not null
  from public.certificates c
  where c.id = upper(trim(cert_id));
$$;
revoke all on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Lock down: these tables and functions are for server code only
-- ---------------------------------------------------------------------------
do $$
declare t text; f text;
begin
  foreach t in array array['instructors', 'courses', 'course_versions', 'bundles', 'site_settings',
                           'contact_messages', 'app_errors', 'orders', 'evaluations'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  foreach f in array array['publish_course(text, jsonb, timestamptz)', 'fulfill_order(uuid, text)',
                           'refund_enrollment(uuid)', 'restore_enrollment(uuid)', 'record_refund(text, integer)',
                           'touch_lesson(uuid, text, text, boolean)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
    execute 'grant execute on function public.' || f || ' to service_role';
  end loop;
end $$;
revoke all on public.course_catalog from public, anon, authenticated;
grant select on public.course_catalog to service_role;

drop policy if exists "orders: read own" on public.orders;
create policy "orders: read own" on public.orders for select using (auth.uid() = user_id);
drop policy if exists "evaluations: read own" on public.evaluations;
create policy "evaluations: read own" on public.evaluations for select using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Storage for lesson images, video and PDFs. File names are random; uploads go
-- through signed URLs that only the admin editor can create.
-- ---------------------------------------------------------------------------
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('course-media', 'course-media', true, 52428800,
            array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf', 'video/mp4'])
    on conflict (id) do update
      set public = excluded.public, file_size_limit = excluded.file_size_limit,
          allowed_mime_types = excluded.allowed_mime_types;
  end if;
end $$;

-- Make the API pick up the new tables right away.
notify pgrst, 'reload schema';
