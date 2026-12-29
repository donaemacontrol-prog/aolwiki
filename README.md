# AOL Wiki

Wiki oficial e independente de **Adventure of Liberty**, vinculada ao portal principal do jogo, mas mantida em repositório, deploy e projeto Supabase próprios.

## O que está disponível

- Homepage AOL Wiki com tema claro por padrão;
- navegação em português brasileiro;
- Novidades, Enciclopédia e categorias dinâmicas;
- estrutura para Mundo, Itens e Outras informações;
- busca de artigos publicados;
- painel administrativo protegido por Supabase Auth em `/admin`;
- Central administrativa com páginas separadas `/admin/studio` e `/admin/team`;
- Wiki Studio focado em inserir conteúdo, com pré-visualização e publicação direta;
- área Equipe para conceder a função de moderador a usuários Auth autorizados;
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

## Wiki Studio e modelo de conteúdo

O Studio usa o conceito de conteúdo da Wiki, em vez de limitar o editor a “artigos”. Ele oferece nome do registro, seção, resumo, localização, preço, valor de venda, raridade, descrição, tags, galeria e variações. Para categorias diferentes de `Localizações`, o campo de localização seleciona registros já cadastrados nessa categoria; ao inserir uma localização nova, a própria categoria permite digitação manual.

Cada variação recebe um nome e uma imagem. No conteúdo público, elas aparecem como botões — por exemplo, Masculino e Feminino — e somente a variação selecionada fica aberta, evitando poluição visual.

## Taxonomia inicial

- **Mundo:** Eventos, Facções, Menu do Jogo, Localizações, Monstros, NPCs, Missões, A História, Lojas, Lojas de Cabelo e Lojas de Fusão.
- **Itens:** Armaduras, Capas e Costas, Classes, Elmos e Capuzes, Drops, Itens Diversos, Itens de Consumo, Colares e categorias de armas selecionadas.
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
VITE_MAIN_SITE_URL=https://adventureofliberty.vercel.app/
```

## GitHub e Vercel

Repositório: <https://github.com/donaemacontrol-prog/aolwiki>

Deploy: <https://wiki.adventureofliberty.com>

O projeto Vercel `aolwiki` está vinculado à branch `main`. Cada push aciona um deploy automático. O arquivo [`vercel.json`](./vercel.json) mantém as rotas SPA funcionando.

## Atualização visual e de navegação

A interface usa o logotipo AOL transparente em `public/assets/aol-logo.png`, wallpaper próprio da homepage e banners visuais para Mundo, Itens e Outras informações. O menu administrativo não aparece na navegação; o painel continua acessível diretamente em `/admin`.

A navegação lateral inicia com todos os grupos fechados e abre somente após clique. A taxonomia visível foi reduzida conforme a organização atual da AOL, com `Drops` no lugar de Itens de Chão e `Itens de Consumo` no lugar de Itens de Uso. Seções sem conteúdo exibem apenas **Em desenvolvimento.**.

## Gestão de credenciais

O administrador principal e os acessos criados pela equipe usam Supabase Auth. O painel possui o botão **Alterar minha senha**, que chama `supabase.auth.updateUser` na sessão autenticada e salva a nova senha no backend sem gravá-la no frontend, no README ou no GitHub. Usuários criados pela Equipe também têm login e senha persistidos no Auth e perfil de permissões em `wiki_team_profiles`.
