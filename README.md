# AOL Wiki

Wiki oficial e independente de **Adventure of Liberty**, vinculada ao portal principal do jogo, mas mantida em repositório, deploy e projeto Supabase próprios.

## O que está disponível

- Homepage AOL Wiki com tema claro por padrão;
- navegação em português brasileiro;
- Novidades, Enciclopédia e categorias dinâmicas;
- estrutura para Mundo, Itens e Outras informações;
- busca de artigos publicados;
- painel administrativo protegido por Supabase Auth em `/admin`;
- criação e exclusão de categorias;
- criação e publicação de artigos para itens, NPCs, mapas, missões, lojas e qualquer outra categoria;
- campos editoriais de localização, preço, venda, raridade, variações e tags;
- galeria com múltiplas imagens por artigo;
- pré-visualização ao vivo ao lado do editor;
- layout responsivo para desktop e mobile.

A organização editorial foi inspirada na referência pública [AQWorlds Wiki](https://aqwwiki.wikidot.com/), sem copiar conteúdo, identidade visual ou textos proprietários. O conteúdo futuro será exclusivamente do universo Adventure of Liberty.

## Login administrativo

O formulário aceita o usuário público `cristianofarias`. Por segurança, a senha não é gravada no código, no README nem no GitHub. O usuário precisa existir no Authentication do projeto Supabase da wiki e também estar na tabela `wiki_admins`.

No Supabase, crie o usuário Auth com o endereço técnico associado ao login do painel e a senha definida pelo proprietário da wiki. Depois, copie o UUID retornado e execute:

```sql
insert into public.wiki_admins (user_id, role)
values ('UUID_DO_USUARIO_AUTH', 'admin')
on conflict (user_id) do update set role = 'admin';
```

O projeto possui RLS na tabela `wiki_admins`; cada sessão só pode consultar o próprio vínculo administrativo. O frontend usa apenas a publishable key.

## Modelo de artigo

O editor segue uma estrutura editorial própria para a AOL: título, categoria, resumo, localização, preço, valor de venda, raridade, descrição, variações, tags e galeria. As imagens são adicionadas por URL, aparecem imediatamente na prévia e são persistidas em `metadata.images` no registro do artigo. O conteúdo em texto preserva as quebras de linha.

## Taxonomia inicial

- **Mundo:** Livro do Saber, Caos, Roteiros de Cutscene, Eventos, Facções, Menu do Jogo, Localizações, Mapa do Saber, Minijogos, Monstros, NPCs, Missões, A História, Lojas, Lojas de Cabelo, Lojas de Fusão e Guerras.
- **Itens:** Armaduras, Capas e Costas, Classes, Aprimoramentos, Elmos e Capuzes, Decoração, Casas, Itens de Chão, Itens de Parede, Itens Diversos, Itens de Uso, Colares, Terrenos, Mascotes, Mascotes de Batalha e categorias de armas.
- **Outras informações:** abreviações, FAQ, cores da equipe, pacotes, fundos, insígnias, títulos, crônica de lançamentos, comandos, glossário, PTR e PvP.

## Supabase exclusivo da wiki

Projeto: `aolwiki` (`qwvrpqcdwshxokknyicp`). O schema está em [`supabase/schema.sql`](./supabase/schema.sql) e cria:

- `wiki_categories`;
- `wiki_entries`;
- `wiki_media`;
- `wiki_settings`;
- `wiki_admins`.

A base possui 62 categorias e nenhum artigo inicial. As tabelas usam RLS. Não coloque chaves secretas, senha do projeto ou segredos JWT neste repositório.

## Desenvolvimento

```bash
npm install
cp .env.example .env.local
npm run dev
npm run build
```

Variáveis públicas:

```env
VITE_SUPABASE_URL=https://qwvrpqcdwshxokknyicp.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=
VITE_MAIN_SITE_URL=https://adventureofliberty.netlify.app
```

## GitHub e Vercel

Repositório: <https://github.com/donaemacontrol-prog/aolwiki>

Deploy: <https://aolwiki.vercel.app>

O projeto Vercel `aolwiki` está vinculado à branch `main`. Cada push aciona um deploy automático. O arquivo [`vercel.json`](./vercel.json) mantém as rotas SPA funcionando.

## Atualização visual e de navegação

A interface usa o logotipo AOL transparente em `public/assets/aol-logo.png`, wallpaper próprio da homepage e banners visuais para Mundo, Itens e Outras informações. O menu administrativo não aparece na navegação; o painel continua acessível diretamente em `/admin`.

A navegação lateral inicia com todos os grupos fechados e abre somente após clique. A taxonomia visível foi reduzida conforme a organização atual da AOL, com `Drops` no lugar de Itens de Chão e `Itens de Consumo` no lugar de Itens de Uso. Seções sem conteúdo exibem apenas **Em desenvolvimento.**.
