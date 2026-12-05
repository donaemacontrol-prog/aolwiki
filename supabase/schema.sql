create extension if not exists pgcrypto;

create table if not exists public.wiki_categories (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  "group" text not null check ("group" in ('World', 'Items', 'Other Info')),
  description text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.wiki_entries (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  category_slug text not null references public.wiki_categories(slug) on update cascade on delete restrict,
  summary text not null default '',
  content text not null default '',
  cover_image_url text,
  metadata jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.wiki_media (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  url text not null,
  alt_text text not null default '',
  folder text not null default 'wiki',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.wiki_settings (
  id text primary key default 'main',
  site_title text not null default 'AOL Wiki',
  site_description text not null default 'A enciclopédia comunitária de Adventure of Liberty.',
  logo_url text,
  accent_color text not null default '#9a6a24',
  updated_at timestamptz not null default now()
);

create table if not exists public.wiki_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'admin' check (role in ('admin', 'editor')),
  created_at timestamptz not null default now()
);

alter table public.wiki_categories enable row level security;
alter table public.wiki_entries enable row level security;
alter table public.wiki_media enable row level security;
alter table public.wiki_settings enable row level security;
alter table public.wiki_admins enable row level security;

create or replace function public.is_aol_wiki_admin()
returns boolean language sql stable security invoker set search_path = public
as $$
  select exists (
    select 1 from public.wiki_admins
    where user_id = auth.uid() and role in ('admin', 'editor')
  );
$$;

create policy "wiki admins can read own membership" on public.wiki_admins for select to authenticated using ((select auth.uid()) = user_id);

create policy "wiki categories are publicly readable" on public.wiki_categories for select using (true);
create policy "wiki entries published are publicly readable" on public.wiki_entries for select using (status = 'published' or public.is_aol_wiki_admin());
create policy "wiki settings are publicly readable" on public.wiki_settings for select using (true);
create policy "wiki media is publicly readable" on public.wiki_media for select using (true);

create policy "wiki admins manage categories" on public.wiki_categories for all to authenticated using (public.is_aol_wiki_admin()) with check (public.is_aol_wiki_admin());
create policy "wiki admins manage entries" on public.wiki_entries for all to authenticated using (public.is_aol_wiki_admin()) with check (public.is_aol_wiki_admin());
create policy "wiki admins manage media" on public.wiki_media for all to authenticated using (public.is_aol_wiki_admin()) with check (public.is_aol_wiki_admin());
create policy "wiki admins manage settings" on public.wiki_settings for all to authenticated using (public.is_aol_wiki_admin()) with check (public.is_aol_wiki_admin());

create or replace function public.add_aol_wiki_moderator(target_user_id uuid)
returns public.wiki_admins
language plpgsql
security definer
set search_path = public
as $$
declare
  result public.wiki_admins;
begin
  if not exists (select 1 from public.wiki_admins where user_id = auth.uid() and role = 'admin') then
    raise exception 'Apenas administradores podem gerenciar a equipe';
  end if;
  insert into public.wiki_admins (user_id, role) values (target_user_id, 'editor')
  on conflict (user_id) do update set role = 'editor' returning * into result;
  return result;
end;
$$;
revoke execute on function public.add_aol_wiki_moderator(uuid) from public;
grant execute on function public.add_aol_wiki_moderator(uuid) to authenticated;

insert into public.wiki_settings (id) values ('main') on conflict (id) do nothing;

insert into public.wiki_categories (title, slug, "group", sort_order)
values
  ('Book of Lore', 'book-of-lore', 'World', 0), ('Chaos', 'chaos', 'World', 1), ('Cutscene Scripts', 'cutscene-scripts', 'World', 2), ('Events', 'events', 'World', 3), ('Factions', 'factions', 'World', 4), ('Game Menu', 'game-menu', 'World', 5), ('Locations', 'locations', 'World', 6), ('Map of Lore', 'map-of-lore', 'World', 7), ('Mini-Games', 'mini-games', 'World', 8), ('Monsters', 'monsters', 'World', 9), ('NPCs', 'npcs', 'World', 10), ('Quests', 'quests', 'World', 11), ('The Story', 'the-story', 'World', 12), ('Shops', 'shops', 'World', 13), ('Hair Shops', 'hair-shops', 'World', 14), ('Merge Shops', 'merge-shops', 'World', 15), ('Wars', 'wars', 'World', 16),
  ('Armors', 'armors', 'Items', 100), ('Capes & Back Items', 'capes-back-items', 'Items', 101), ('Classes', 'classes', 'Items', 102), ('Enhancements', 'enhancements', 'Items', 103), ('Helmets & Hoods', 'helmets-hoods', 'Items', 104), ('Housing', 'housing', 'Items', 105), ('Houses', 'houses', 'Items', 106), ('Floor Items', 'floor-items', 'Items', 107), ('Wall Items', 'wall-items', 'Items', 108), ('Misc. Items', 'misc-items', 'Items', 109), ('Use Items', 'use-items', 'Items', 110), ('Necklaces', 'necklaces', 'Items', 111), ('Grounds', 'grounds', 'Items', 112), ('Pets', 'pets', 'Items', 113), ('Battle Pets', 'battle-pets', 'Items', 114), ('Weapons', 'weapons', 'Items', 115), ('Axes', 'axes', 'Items', 116), ('Bows', 'bows', 'Items', 117), ('Daggers', 'daggers', 'Items', 118), ('Gauntlets', 'gauntlets', 'Items', 119), ('Guns', 'guns', 'Items', 120), ('HandGuns', 'handguns', 'Items', 121), ('Maces', 'maces', 'Items', 122), ('Polearms', 'polearms', 'Items', 123), ('Rifles', 'rifles', 'Items', 124), ('Staffs', 'staffs', 'Items', 125), ('Swords', 'swords', 'Items', 126), ('Wands', 'wands', 'Items', 127), ('Whips', 'whips', 'Items', 128),
  ('Abbreviations/Acronyms', 'abbreviations-acronyms', 'Other Info', 200), ('AQW FAQ', 'aqw-faq', 'Other Info', 201), ('AQW Staff Colors', 'aqw-staff-colors', 'Other Info', 202), ('Bonus Packages', 'bonus-packages', 'Other Info', 203), ('Character Page Backgrounds', 'character-page-backgrounds', 'Other Info', 204), ('Character Page Badges', 'character-page-badges', 'Other Info', 205), ('Character Page Titles', 'character-page-titles', 'Other Info', 206), ('Chronicle of Releases', 'chronicle-of-releases', 'Other Info', 207), ('Commands & Canned Chat', 'commands-canned-chat', 'Other Info', 208), ('Excluded "Item of Digital Awesomeness" Items', 'excluded-item-of-digital-awesomeness-items', 'Other Info', 209), ('Exp/Class Points/Rep', 'exp-class-points-rep', 'Other Info', 210), ('Friendships', 'friendships', 'Other Info', 211), ('Glossary', 'glossary', 'Other Info', 212), ('Key', 'key', 'Other Info', 213), ('PTR', 'ptr', 'Other Info', 214), ('PvP', 'pvp', 'Other Info', 215)
on conflict (slug) do nothing;

create index if not exists wiki_entries_category_idx on public.wiki_entries(category_slug);
create index if not exists wiki_entries_status_idx on public.wiki_entries(status);
create index if not exists wiki_categories_group_idx on public.wiki_categories("group", sort_order);


create table if not exists public.wiki_core_options (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('location','rarity','tag','custom')),
  name text not null,
  slug text not null,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(kind, slug)
);
create table if not exists public.wiki_roles (id uuid primary key default gen_random_uuid(), name text not null unique, permissions jsonb not null default '{}'::jsonb, created_at timestamptz not null default now());
create table if not exists public.wiki_team_profiles (user_id uuid primary key references auth.users(id) on delete cascade, username text not null unique, role_name text not null default 'moderador', permissions jsonb not null default '{}'::jsonb, active boolean not null default true, created_at timestamptz not null default now());
alter table public.wiki_core_options enable row level security; alter table public.wiki_roles enable row level security; alter table public.wiki_team_profiles enable row level security;
create policy "wiki core options are publicly readable" on public.wiki_core_options for select using (active = true);
create policy "wiki admins manage core options" on public.wiki_core_options for all to authenticated using (public.is_aol_wiki_admin()) with check (public.is_aol_wiki_admin());
create policy "users read own wiki profile" on public.wiki_team_profiles for select to authenticated using ((select auth.uid()) = user_id);
insert into public.wiki_roles (name, permissions) values ('administrador', '{"categories":true,"wiki":true,"core":true,"team":true}'::jsonb), ('moderador', '{"categories":false,"wiki":true,"core":false,"team":false}'::jsonb) on conflict (name) do nothing;
insert into public.wiki_core_options (kind,name,slug,sort_order) values ('rarity','Comum','comum',1),('rarity','Incomum','incomum',2),('rarity','Raro','raro',3),('rarity','Épico','epico',4),('rarity','Lendário','lendario',5) on conflict (kind,slug) do nothing;
