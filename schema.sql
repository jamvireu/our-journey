-- Jalankan seluruh script ini di Supabase > SQL Editor > New query
create extension if not exists pgcrypto;

create table if not exists public.workspaces (
 id uuid primary key default gen_random_uuid(),
 name text not null,
 invite_code text unique not null,
 owner_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz default now()
);
create table if not exists public.workspace_members (
 workspace_id uuid references public.workspaces(id) on delete cascade,
 user_id uuid references auth.users(id) on delete cascade,
 created_at timestamptz default now(),
 primary key(workspace_id,user_id)
);

create or replace function public.is_workspace_member(wid uuid)
returns boolean language sql security definer set search_path=public
as $$ select exists(select 1 from workspace_members where workspace_id=wid and user_id=auth.uid()); $$;
grant execute on function public.is_workspace_member(uuid) to authenticated;

create or replace function public.join_workspace_by_code(invite_code_input text)
returns void language plpgsql security definer set search_path=public
as $$
declare target_id uuid;
begin
 select id into target_id from workspaces where invite_code=upper(invite_code_input);
 if target_id is null then raise exception 'Kode undangan tidak ditemukan'; end if;
 insert into workspace_members(workspace_id,user_id) values(target_id,auth.uid()) on conflict do nothing;
end; $$;
grant execute on function public.join_workspace_by_code(text) to authenticated;

create table if not exists public.budget (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
 name text not null, category text, planned numeric default 0, actual numeric default 0, due_date date, notes text,
 created_at timestamptz default now()
);
create table if not exists public.savings (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
 date date, contributor text, amount numeric default 0, notes text, created_at timestamptz default now()
);
create table if not exists public.vendors (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
 name text not null, category text, contact text, price numeric default 0, dp numeric default 0, paid numeric default 0, status text, notes text,
 created_at timestamptz default now()
);
create table if not exists public.tasks (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
 name text not null, category text, due_date date, pic text, status text default 'Belum mulai', notes text,
 created_at timestamptz default now()
);
create table if not exists public.guests (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
 name text not null, side text, count integer default 1, rsvp text, notes text,
 created_at timestamptz default now()
);
create table if not exists public.timeline (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
 date date, time text, name text not null, location text, pic text, notes text,
 created_at timestamptz default now()
);
create table if not exists public.notes (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
 name text not null, category text, url text, notes text,
 created_at timestamptz default now()
);

alter table workspaces enable row level security;
alter table workspace_members enable row level security;
do $$ declare t text; begin
 foreach t in array array['budget','savings','vendors','tasks','guests','timeline','notes'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('create policy "members can manage own workspace data" on public.%I for all to authenticated using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id))',t);
 end loop;
end $$;

create policy "members can view workspace" on public.workspaces for select to authenticated using (public.is_workspace_member(id) or owner_id=auth.uid());
create policy "authenticated users can create workspace" on public.workspaces for insert to authenticated with check (owner_id=auth.uid());
create policy "owner can update workspace" on public.workspaces for update to authenticated using (owner_id=auth.uid()) with check (owner_id=auth.uid());
create policy "members can view memberships" on public.workspace_members for select to authenticated using (public.is_workspace_member(workspace_id) or user_id=auth.uid());
create policy "users can join as themselves" on public.workspace_members for insert to authenticated with check (user_id=auth.uid());


-- Tanggal tunangan dan pernikahan bersama untuk setiap workspace
create table if not exists public.event_dates (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null unique references public.workspaces(id) on delete cascade,
 engagement_date date,
 wedding_date date,
 created_at timestamptz default now(),
 updated_at timestamptz default now()
);
alter table public.event_dates enable row level security;
drop policy if exists "members can manage event dates" on public.event_dates;
create policy "members can manage event dates" on public.event_dates
 for all to authenticated
 using (public.is_workspace_member(workspace_id))
 with check (public.is_workspace_member(workspace_id));
