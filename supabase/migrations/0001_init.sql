-- 일정 스케쥴러 초기 스키마
-- Supabase 대시보드 > SQL Editor 에 붙여넣고 실행하세요.
--
-- 이 앱에는 서버가 없습니다. 브라우저가 anon 키로 Postgres에 직접 접근하므로
-- 아래 RLS 정책이 유일한 보안 경계입니다. RLS 없는 테이블은 전 세계에 공개됩니다.

-- ── 프로필 ────────────────────────────────────────────────────────────────
create table public.profiles (
  id           uuid primary key references auth.users on delete cascade,
  display_name text,
  timezone     text        not null default 'Asia/Seoul',
  created_at   timestamptz not null default now()
);

-- ── 일정 ──────────────────────────────────────────────────────────────────
create table public.events (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid        not null references auth.users on delete cascade,
  title       text        not null check (length(trim(title)) > 0),
  description text,
  location    text,
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  all_day     boolean     not null default false,
  color       text        not null default 'blue',
  -- RFC 5545 반복 규칙. null 이면 단발 일정.
  -- 회차를 DB에 펼치지 않고 규칙만 저장한 뒤 클라이언트에서 전개한다.
  rrule       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint events_ends_after_starts check (ends_at >= starts_at)
);
create index events_user_range_idx on public.events (user_id, starts_at);

-- ── 반복 일정의 개별 회차 예외 ("이 회차만 수정/삭제") ─────────────────────
create table public.event_exceptions (
  id               uuid primary key default gen_random_uuid(),
  event_id         uuid        not null references public.events on delete cascade,
  user_id          uuid        not null references auth.users on delete cascade,
  -- 원래 회차의 시작 시각이 그 회차의 식별자 역할을 한다 (RFC 5545 RECURRENCE-ID).
  occurrence_start timestamptz not null,
  is_cancelled     boolean     not null default false,
  -- 아래 override 값들이 null 이면 원본 일정 값을 그대로 상속한다.
  title            text,
  starts_at        timestamptz,
  ends_at          timestamptz,
  created_at       timestamptz not null default now(),
  unique (event_id, occurrence_start)
);
create index event_exceptions_event_idx on public.event_exceptions (event_id);

-- ── 할 일 ─────────────────────────────────────────────────────────────────
create table public.todos (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid        not null references auth.users on delete cascade,
  title      text        not null check (length(trim(title)) > 0),
  done       boolean     not null default false,
  due_date   date,
  event_id   uuid        references public.events on delete set null,
  priority   smallint    not null default 0,
  sort_order double precision not null default 0,
  created_at timestamptz not null default now()
);
create index todos_user_idx on public.todos (user_id, done, due_date);

-- ── RLS: 자기 행만 읽고 쓴다 ──────────────────────────────────────────────
alter table public.profiles         enable row level security;
alter table public.events           enable row level security;
alter table public.event_exceptions enable row level security;
alter table public.todos            enable row level security;

create policy "own profile" on public.profiles
  for all using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "own events" on public.events
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "own exceptions" on public.event_exceptions
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "own todos" on public.todos
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ── Data API 접근 권한 ────────────────────────────────────────────────────
-- 프로젝트 생성 시 'Automatically expose new tables'를 꺼도 동작하도록 명시적으로 준다.
-- 로그인해야만 쓰는 앱이므로 anon에는 아무 권한도 주지 않는다(기본값보다 좁다).
grant usage on schema public to authenticated;

grant select, insert, update, delete on
  public.profiles,
  public.events,
  public.event_exceptions,
  public.todos
to authenticated;

-- ── 가입 시 프로필 자동 생성 ──────────────────────────────────────────────
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── updated_at 자동 갱신 ──────────────────────────────────────────────────
create function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger events_touch_updated_at
  before update on public.events
  for each row execute function public.touch_updated_at();
