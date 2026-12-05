# AOL Wiki

Wiki oficial e independente de **Adventure of Liberty**, vinculada ao portal principal do jogo, mas mantida em repositório e projeto Supabase próprios.

## Primeira versão

A primeira versão entrega somente a estrutura, sem artigos preenchidos:

- Homepage AOL Wiki;
- **New Releases**;
- **Encyclopedia**;
- navegação lateral inspirada na organização de wikis de MMORPG, com identidade visual AOL;
- tema claro como padrão;
- busca pronta para artigos publicados;
- rotas dinâmicas para categorias e artigos;
- páginas vazias com chamada para o painel administrativo;
- painel `/admin` para criar/excluir categorias e criar/publicar/excluir registros;
- autenticação Supabase para o painel quando o backend estiver configurado;
- layout responsivo para desktop e mobile.

A organização editorial foi inspirada na referência pública [AQWorlds Wiki](https://aqwwiki.wikidot.com/), sem copiar conteúdo, identidade visual ou textos proprietários. O conteúdo futuro será exclusivamente do universo Adventure of Liberty.

## Taxonomia inicial

- **World:** Book of Lore, Chaos, Cutscene Scripts, Events, Factions, Game Menu, Locations, Map of Lore, Mini-Games, Monsters, NPCs, Quests, The Story, Shops, Hair Shops, Merge Shops e Wars.
- **Items:** Armors, Capes & Back Items, Classes, Enhancements, Helmets & Hoods, Housing, Houses, Floor Items, Wall Items, Misc. Items, Use Items, Necklaces, Grounds, Pets, Battle Pets e Weapons, com subcategorias de armas.
- **Other Info:** Abbreviations/Acronyms, AQW FAQ, AQW Staff Colors, Bonus Packages, Character Page Backgrounds, Character Page Badges, Character Page Titles, Chronicle of Releases, Commands & Canned Chat, Excluded Items, Exp/Class Points/Rep, Friendships, Glossary, Key, PTR e PvP.

## Supabase exclusivo da wiki

Projeto: `aolwiki` (`qwvrpqcdwshxokknyicp`). O schema está em [`supabase/schema.sql`](./supabase/schema.sql) e cria:

- `wiki_categories`;
- `wiki_entries`;
- `wiki_media`;
- `wiki_settings`;
- `wiki_admins`.

A base já foi criada com 62 categorias e nenhum artigo publicado. As tabelas usam RLS. O frontend usa apenas a publishable key; chaves secretas, senha do projeto e segredos JWT nunca devem ir para este repositório.

Para liberar um administrador, crie o usuário em **Authentication → Users** e insira seu UUID:

```sql
insert into public.wiki_admins (user_id, role)
values ('UUID_DO_USUARIO_AUTH', 'admin');
```

## Desenvolvimento

```bash
npm install
cp .env.example .env.local
npm run dev
npm run build
```

Variáveis:

```env
VITE_SUPABASE_URL=https://qwvrpqcdwshxokknyicp.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=
VITE_MAIN_SITE_URL=https://adventureofliberty.netlify.app
```

## GitHub e Vercel

Repositório: <https://github.com/donaemacontrol-prog/aolwiki>

O projeto Vercel `aolwiki` foi criado e vinculado à branch principal. Depois do primeiro push com código, os próximos pushes deverão acionar os deploys automáticos. O arquivo [`vercel.json`](./vercel.json) mantém as rotas SPA funcionando.

## Próximas evoluções planejadas

- editor rico para artigos;
- upload e biblioteca de mídia;
- campos específicos por tipo de registro, como item, NPC, monstro, quest, mapa e loja;
- relações entre itens, quests, NPCs, locais e eventos;
- histórico de revisões;
- preview antes de publicar;
- permissões separadas para administrador e editor;
- botão de retorno para o portal principal AOL.
