-- AOL Wiki — SQL complementar do painel admin completo (2026-12-12)
-- Rode no SQL Editor do projeto Supabase da Wiki (aolwiki). Idempotente.
-- Não altera tabelas existentes; só adiciona políticas que faltavam.

-- 1) Upload/gestão de imagens no bucket público wiki-media para usuários logados.
drop policy if exists "wiki media public read" on storage.objects;
create policy "wiki media public read" on storage.objects
  for select using (bucket_id = 'wiki-media');

drop policy if exists "wiki media authenticated insert" on storage.objects;
create policy "wiki media authenticated insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'wiki-media' and public.is_aol_wiki_admin());

drop policy if exists "wiki media authenticated update" on storage.objects;
create policy "wiki media authenticated update" on storage.objects
  for update to authenticated using (bucket_id = 'wiki-media' and public.is_aol_wiki_admin()) with check (bucket_id = 'wiki-media' and public.is_aol_wiki_admin());

drop policy if exists "wiki media authenticated delete" on storage.objects;
create policy "wiki media authenticated delete" on storage.objects
  for delete to authenticated using (bucket_id = 'wiki-media' and public.is_aol_wiki_admin());

-- 2) Admins da Wiki enxergam e gerenciam todos os perfis de equipe
--    (sem isso, a aba Equipe lista só o próprio perfil por causa da RLS).
drop policy if exists "wiki admins manage team profiles" on public.wiki_team_profiles;
create policy "wiki admins manage team profiles" on public.wiki_team_profiles
  for all to authenticated
  using (public.is_aol_wiki_admin())
  with check (public.is_aol_wiki_admin());

-- 3) Permissoes do service_role (acesso direto do Oz ao banco da Wiki)
grant select, insert, update, delete on public.wiki_admins, public.wiki_categories, public.wiki_core_options, public.wiki_entries, public.wiki_media, public.wiki_roles, public.wiki_settings, public.wiki_team_profiles to service_role;

-- 4) Permissoes de tabela (sem isso, anon/authenticated recebem
--    "permission denied for table" mesmo com as politicas RLS certas).
grant select on public.wiki_categories, public.wiki_entries, public.wiki_settings, public.wiki_media, public.wiki_core_options to anon;
grant select, insert, update, delete on public.wiki_categories, public.wiki_entries, public.wiki_settings, public.wiki_media, public.wiki_core_options, public.wiki_team_profiles to authenticated;
grant select on public.wiki_admins, public.wiki_roles to authenticated;

-- 5) Secoes removidas a pedido do Kaue (2026-12-12), incluindo o grupo
--    "Outras informacoes" inteiro.
delete from public.wiki_categories
where slug in ('book-of-lore','wars','merge-shops','mini-games','enhancements','housing','houses','grounds','wall-items','battle-pets','map-of-lore','chaos','cutscene-scripts')
   or "group" = 'Other Info';

-- 6) Dados Core editaveis com cor e descricao (raridade etc. em Cinzel colorido).
alter table public.wiki_core_options add column if not exists color text;
alter table public.wiki_core_options add column if not exists description text;

-- 7) Permissoes por area no banco: moderador autorizado cria/edita posts etc.
-- (funcao has_wiki_permission + politicas por permissao; ver historico 2026-12-13)
create or replace function public.has_wiki_permission(perm text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from public.wiki_admins where user_id = auth.uid())
      or exists (
        select 1 from public.wiki_team_profiles
        where user_id = auth.uid() and active = true
          and coalesce((permissions ->> perm)::boolean, false) = true
      );
$$;
grant execute on function public.has_wiki_permission(text) to authenticated, anon;

drop policy if exists "wiki admins manage entries" on public.wiki_entries;
create policy "wiki team with articles manage entries" on public.wiki_entries
  for all to authenticated
  using (public.has_wiki_permission('articles'))
  with check (public.has_wiki_permission('articles'));
drop policy if exists "wiki entries published are publicly readable" on public.wiki_entries;
create policy "wiki entries published are publicly readable" on public.wiki_entries
  for select to public
  using (status = 'published' or public.has_wiki_permission('articles'));

drop policy if exists "wiki admins manage categories" on public.wiki_categories;
create policy "wiki team with categories manage categories" on public.wiki_categories
  for all to authenticated
  using (public.has_wiki_permission('categories'))
  with check (public.has_wiki_permission('categories'));

drop policy if exists "wiki admins manage media" on public.wiki_media;
create policy "wiki team with media manage media" on public.wiki_media
  for all to authenticated
  using (public.has_wiki_permission('media') or public.has_wiki_permission('articles'))
  with check (public.has_wiki_permission('media') or public.has_wiki_permission('articles'));

drop policy if exists "wiki admins manage core options" on public.wiki_core_options;
create policy "wiki team with core manage core options" on public.wiki_core_options
  for all to authenticated
  using (public.has_wiki_permission('core'))
  with check (public.has_wiki_permission('core'));

drop policy if exists "wiki admins manage settings" on public.wiki_settings;
create policy "wiki team with appearance manage settings" on public.wiki_settings
  for all to authenticated
  using (public.has_wiki_permission('appearance'))
  with check (public.has_wiki_permission('appearance'));

drop policy if exists "wiki admins manage team profiles" on public.wiki_team_profiles;
create policy "wiki team with team manage team profiles" on public.wiki_team_profiles
  for all to authenticated
  using (public.has_wiki_permission('team'))
  with check (public.has_wiki_permission('team'));

select tablename, policyname, cmd from pg_policies where schemaname='public' and tablename like 'wiki_%' order by tablename, cmd;
drop policy if exists "wiki media authenticated insert" on storage.objects;
create policy "wiki media authenticated insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'wiki-media' and (public.has_wiki_permission('media') or public.has_wiki_permission('articles') or public.has_wiki_permission('appearance')));
drop policy if exists "wiki media authenticated update" on storage.objects;
create policy "wiki media authenticated update" on storage.objects for update to authenticated
  using (bucket_id = 'wiki-media' and (public.has_wiki_permission('media') or public.has_wiki_permission('articles')))
  with check (bucket_id = 'wiki-media' and (public.has_wiki_permission('media') or public.has_wiki_permission('articles')));
drop policy if exists "wiki media authenticated delete" on storage.objects;
create policy "wiki media authenticated delete" on storage.objects for delete to authenticated
  using (bucket_id = 'wiki-media' and public.has_wiki_permission('media'));

-- 8) Grupo de categoria livre (Mundo/Itens/qualquer grupo novo) - 2026-12-17
alter table public.wiki_categories drop constraint if exists wiki_categories_group_check;
