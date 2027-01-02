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
 name text not null, category text, planned numeric default 0, actual numeric default 0, paid boolean default false, due_date date, notes text,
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
create table if not exists public.task_category_order (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references workspaces(id) on delete cascade,
 name text not null,
 sort_order integer not null default 0,
 created_at timestamptz default now(),
 unique(workspace_id,name)
);
create table if not exists public.guests (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
 name text not null, side text, category text, event_type text default 'Pernikahan', short_code text, whatsapp text, count integer default 1, rsvp text, notes text,
 created_at timestamptz default now()
);
alter table public.guests add column if not exists side text;
alter table public.guests add column if not exists category text;
alter table public.guests add column if not exists whatsapp text;
alter table public.guests add column if not exists event_type text default 'Pernikahan';
alter table public.guests add column if not exists short_code text;
alter table public.guests add column if not exists wish_name text;
create unique index if not exists guests_short_code_uidx on public.guests(short_code) where short_code is not null;
create table if not exists public.timeline (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
 date date, time text, name text not null, location text, pic text, notes text,
 created_at timestamptz default now()
);
create table if not exists public.notes (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces(id) on delete cascade,
 name text not null, category text, url text, image_url text, notes text,
 created_at timestamptz default now()
);
alter table public.notes add column if not exists sort_order integer default 0;
create table if not exists public.gallery (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 date date,
 name text not null,
 image_url text,
 created_at timestamptz default now()
);
create table if not exists public.seserahan (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references workspaces(id) on delete cascade,
 name text not null,
 occasion text not null default 'Tunangan',
 category text,
 quantity integer default 1,
 store_url text,
 status text default 'Belum dibeli',
 notes text,
 created_at timestamptz default now()
);
create table if not exists public.marriage_documents (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 name text not null,
 owner text not null default 'Bersama',
 description text,
 done boolean default false,
 created_at timestamptz default now()
);
alter table public.marriage_documents add column if not exists owner text;
alter table public.marriage_documents add column if not exists description text;
alter table public.marriage_documents add column if not exists done boolean default false;
create table if not exists public.activity_logs (
id uuid primary key default gen_random_uuid(),
workspace_id uuid not null references public.workspaces(id) on delete cascade,
role_name text,
action text not null,
label text,
created_at timestamptz default now()
);
create table if not exists public.wedding_settings (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null unique references public.workspaces(id) on delete cascade,
 bride_name text,
 groom_name text,
 wedding_date date,
 engagement_time text,
 wedding_time text,
 engagement_music_url text,
 wedding_music_url text,
 countdown_background_url text,
 countdown_background_position text default 'center',
 countdown_background_size text default 'cover',
 countdown_background_overlay integer default 58,
 countdown_background_position_x integer default 50,
 countdown_background_position_y integer default 50,
 countdown_background_height integer default 220,
 web_theme text default 'ivory',
 location text,
 map_url text,
 hashtag text,
 time_zone text default 'WIB',
 guest_estimate integer,
 language text default 'id',
 created_at timestamptz default now(),
 updated_at timestamptz default now()
);

alter table public.budget add column if not exists paid boolean default false;
alter table public.notes add column if not exists image_url text;
alter table public.wedding_settings add column if not exists engagement_time text;
alter table public.wedding_settings add column if not exists wedding_time text;
alter table public.wedding_settings add column if not exists engagement_music_url text;
alter table public.wedding_settings add column if not exists wedding_music_url text;
alter table public.wedding_settings add column if not exists countdown_background_url text;
alter table public.wedding_settings add column if not exists countdown_background_position text default 'center';
alter table public.wedding_settings add column if not exists countdown_background_size text default 'cover';
alter table public.wedding_settings add column if not exists countdown_background_overlay integer default 58;
alter table public.wedding_settings add column if not exists countdown_background_position_x integer default 50;
alter table public.wedding_settings add column if not exists countdown_background_position_y integer default 50;
alter table public.wedding_settings add column if not exists web_theme text default 'ivory';
alter table public.wedding_settings add column if not exists countdown_background_height integer default 220;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('wedding-assets','wedding-assets',true,104857600,array['image/jpeg','image/png','image/webp','image/gif','audio/mpeg','audio/mp4','audio/mp3','audio/ogg','audio/wav','audio/x-m4a','video/mp4','application/octet-stream'])
on conflict (id) do update set
 public=excluded.public,
 file_size_limit=excluded.file_size_limit,
 allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "wedding assets public read" on storage.objects;
create policy "wedding assets public read" on storage.objects
 for select using (bucket_id='wedding-assets');

drop policy if exists "members can upload wedding assets" on storage.objects;
create policy "members can upload wedding assets" on storage.objects
 for insert to authenticated
 with check (bucket_id='wedding-assets');

drop policy if exists "members can update wedding assets" on storage.objects;
create policy "members can update wedding assets" on storage.objects
 for update to authenticated
 using (bucket_id='wedding-assets')
 with check (bucket_id='wedding-assets');

drop policy if exists "members can delete wedding assets" on storage.objects;
create policy "members can delete wedding assets" on storage.objects
 for delete to authenticated
 using (bucket_id='wedding-assets');

alter table workspaces enable row level security;
alter table workspace_members enable row level security;
do $$ declare t text; begin
 foreach t in array array['budget','savings','vendors','tasks','task_category_order','guests','timeline','notes','gallery','seserahan','marriage_documents','activity_logs','wedding_settings'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('drop policy if exists "members can manage own workspace data" on public.%I',t);
  execute format('create policy "members can manage own workspace data" on public.%I for all to authenticated using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id))',t);
 end loop;
end $$;

drop policy if exists "members can view workspace" on public.workspaces;
create policy "members can view workspace" on public.workspaces for select to authenticated using (public.is_workspace_member(id) or owner_id=auth.uid());
drop policy if exists "authenticated users can create workspace" on public.workspaces;
create policy "authenticated users can create workspace" on public.workspaces for insert to authenticated with check (owner_id=auth.uid());
drop policy if exists "owner can update workspace" on public.workspaces;
create policy "owner can update workspace" on public.workspaces for update to authenticated using (owner_id=auth.uid()) with check (owner_id=auth.uid());
drop policy if exists "members can view memberships" on public.workspace_members;
create policy "members can view memberships" on public.workspace_members for select to authenticated using (public.is_workspace_member(workspace_id) or user_id=auth.uid());
drop policy if exists "users can join as themselves" on public.workspace_members;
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

create or replace function public.get_guest_invitation(wid uuid, gid uuid)
returns jsonb language sql security definer set search_path=public
as $$
 select jsonb_build_object(
  'guest', to_jsonb(g),
  'settings', to_jsonb(s),
  'event', to_jsonb(e)
 )
 from public.guests g
 left join public.wedding_settings s on s.workspace_id=g.workspace_id
 left join public.event_dates e on e.workspace_id=g.workspace_id
 where g.workspace_id=wid and g.id=gid;
$$;
grant execute on function public.get_guest_invitation(uuid,uuid) to anon, authenticated;

create or replace function public.get_guest_invitation_v2(wid uuid, gid uuid)
returns jsonb language sql security definer set search_path=public
as $$
 select jsonb_build_object(
  'guest', to_jsonb(g),
  'settings', coalesce(to_jsonb(s), '{}'::jsonb),
  'event', coalesce(to_jsonb(e), '{}'::jsonb)
 )
 from public.guests g
 left join public.wedding_settings s on s.workspace_id=g.workspace_id
 left join public.event_dates e on e.workspace_id=g.workspace_id
 where g.workspace_id=wid and g.id=gid
 limit 1;
$$;
grant execute on function public.get_guest_invitation_v2(uuid,uuid) to anon, authenticated;

create or replace function public.is_rsvp_allowed(wid uuid, gid uuid)
returns boolean language sql security definer set search_path=public
as $$
 select coalesce(bool_or(
  coalesce(
   current_date <=
   coalesce(
    case when upper(btrim(coalesce(g.event_type,'Pernikahan')))= 'TUNANGAN'
         then e.engagement_date
         else coalesce(e.wedding_date,s.wedding_date)
    end
   ) + 3,
   true
  )
 ),true)
  from public.guests g
  left join public.event_dates e on e.workspace_id=g.workspace_id
  left join public.wedding_settings s on s.workspace_id=g.workspace_id
  where g.workspace_id=wid
    and g.id=gid
 ;
$$;
grant execute on function public.is_rsvp_allowed(uuid,uuid) to anon, authenticated;

create or replace function public.submit_guest_rsvp(wid uuid, gid uuid, answer text, guest_count integer)
returns boolean language plpgsql security definer set search_path=public
as $$
begin
 if not public.is_rsvp_allowed(wid,gid) then return false; end if;
 update public.guests
 set rsvp=answer, count=guest_count
 where workspace_id=wid and id=gid;
 return found;
end;
$$;
grant execute on function public.submit_guest_rsvp(uuid,uuid,text,integer) to anon, authenticated;

create or replace function public.submit_guest_rsvp_with_note(wid uuid, gid uuid, answer text, guest_count integer, guest_note text)
returns boolean language plpgsql security definer set search_path=public
as $$
begin
 if not public.is_rsvp_allowed(wid,gid) then return false; end if;
 update public.guests
 set rsvp=answer, count=guest_count, notes=guest_note
 where workspace_id=wid and id=gid;
 return found;
end;
$$;
grant execute on function public.submit_guest_rsvp_with_note(uuid,uuid,text,integer,text) to anon, authenticated;

create or replace function public.submit_guest_rsvp_with_wish(wid uuid, gid uuid, answer text, guest_count integer, guest_name text, guest_note text)
returns boolean language plpgsql security definer set search_path=public
as $$
begin
 if not public.is_rsvp_allowed(wid,gid) then return false; end if;
 update public.guests
 set rsvp=answer,
     count=guest_count,
     wish_name=btrim(guest_name),
     notes=guest_note
 where workspace_id=wid and id=gid;
 return found;
end;
$$;
grant execute on function public.submit_guest_rsvp_with_wish(uuid,uuid,text,integer,text,text) to anon, authenticated;

update public.guests
set short_code=upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))
where short_code is null or btrim(short_code)='';

create or replace function public.get_guest_invitation_by_code(invitation_code text)
returns jsonb language sql security definer set search_path=public
as $$
 select jsonb_build_object(
  'guest', to_jsonb(g),
  'settings', coalesce(to_jsonb(s),'{}'::jsonb),
  'event', coalesce(to_jsonb(e),'{}'::jsonb)
 )
 from public.guests g
 left join public.wedding_settings s on s.workspace_id=g.workspace_id
 left join public.event_dates e on e.workspace_id=g.workspace_id
 where g.short_code=upper(btrim(invitation_code))
 limit 1;
$$;
grant execute on function public.get_guest_invitation_by_code(text) to anon, authenticated;

create or replace function public.get_guest_wishes(wid uuid)
returns jsonb language sql security definer set search_path=public
as $$
 select coalesce(
  jsonb_agg(
  jsonb_build_object('name',coalesce(nullif(btrim(g.wish_name),''),g.name),'notes',g.notes,'created_at',g.created_at)
   order by g.created_at desc nulls last
  ),
  '[]'::jsonb
 )
 from public.guests g
 where g.workspace_id=wid
   and g.notes is not null
   and btrim(g.notes)<>'';
$$;
grant execute on function public.get_guest_wishes(uuid) to anon, authenticated;

notify pgrst, 'reload schema';
