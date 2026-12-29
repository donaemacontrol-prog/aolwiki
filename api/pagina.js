/* AOL Wiki — meta/SEO por rota + 404 real.
   Serve o index.html do SPA com title/description/canonical/OG/Twitter/JSON-LD
   da rota; artigo/categoria inexistente (e __site-texts) responde 404 + noindex. */
const BASE = "https://wiki.adventureofliberty.com";
const SUPABASE_URL = "https://qwvrpqcdwshxokknyicp.supabase.co";
const SUPABASE_KEY = "sb_publishable_DXq3-lEJp5tMiu1dBT8oSQ_3KEBAZAa";
const DESCRICAO = "Cada mob, item, dungeon e segredo de Liberty registrado nas crônicas da Wiki: consulte a enciclopédia do reino antes da próxima aventura!";
const IMG_PADRAO = "/assets/aol-wiki-wallpaper.jpg";
const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const limpo = (s, max) => { const t = String(s || "").replace(/<[^>]+>/g, " ").replace(/[#*_>`[\]()]/g, "").replace(/\s+/g, " ").trim(); return t.length > max ? t.slice(0, max - 1).trim() + "…" : t; };
const absoluta = (u) => !u ? BASE + IMG_PADRAO : (/^https?:\/\//.test(u) ? u : BASE + (u.startsWith("/") ? u : "/" + u));
async function consulta(q) {
  try {
    const r = await fetch(SUPABASE_URL + "/rest/v1/" + q, { headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY } });
    if (!r.ok) return null;
    const j = await r.json();
    return (Array.isArray(j) && j[0]) || null;
  } catch (e) { return null; }
}
export default async function handler(req, res) {
  const tipo = String((req.query && req.query.tipo) || "entry");
  const slug = String((req.query && req.query.slug) || "");
  const host = req.headers["x-forwarded-host"] || req.headers.host || "wiki.adventureofliberty.com";
  let html = "";
  try { const r = await fetch("https://" + host + "/index.html", { headers: { "x-aol-meta": "1" } }); html = await r.text(); } catch (e) {}
  if (!html || html.indexOf('<div id="root">') === -1) { res.status(302).setHeader("Location", "/"); res.end(); return; }

  let status = 200, titulo = "AOL Wiki — Adventure of Liberty", descricao = DESCRICAO,
      img = absoluta(null), url = BASE + "/", ogType = "website", robots = "index, follow", jsonLd = null;

  if (tipo === "entry") {
    url = BASE + "/entry/" + encodeURIComponent(slug);
    const a = slug && slug !== "__site-texts"
      ? await consulta("wiki_entries?select=title,summary,content,cover_image_url,updated_at,category_slug&slug=eq." + encodeURIComponent(slug) + "&status=eq.published")
      : null;
    if (!a) { status = 404; titulo = "Página não encontrada | AOL Wiki"; descricao = "Esta página não existe nas crônicas da Wiki de Adventure of Liberty."; robots = "noindex, follow"; }
    else {
      titulo = a.title + " | AOL Wiki — Adventure of Liberty";
      descricao = limpo(a.summary || a.content, 200) || DESCRICAO;
      img = absoluta(a.cover_image_url); ogType = "article";
      jsonLd = { "@context": "https://schema.org", "@type": "Article", headline: a.title, description: descricao, image: img, url, inLanguage: "pt-BR", dateModified: a.updated_at || undefined, isPartOf: { "@type": "WebSite", name: "AOL Wiki — Adventure of Liberty", url: BASE + "/" } };
    }
  } else if (tipo === "category") {
    url = BASE + "/category/" + encodeURIComponent(slug);
    const c = slug ? await consulta("wiki_categories?select=title,slug,description,group&slug=eq." + encodeURIComponent(slug)) : null;
    if (!c) { status = 404; titulo = "Seção não encontrada | AOL Wiki"; descricao = "Esta seção não existe na Wiki de Adventure of Liberty."; robots = "noindex, follow"; }
    else {
      titulo = c.title + " | AOL Wiki — Adventure of Liberty";
      descricao = limpo(c.description, 200) || ("Registros de " + c.title + " na Wiki de Adventure of Liberty: consulte a enciclopédia do reino.");
      jsonLd = { "@context": "https://schema.org", "@type": "CollectionPage", name: c.title, description: descricao, url, inLanguage: "pt-BR", isPartOf: { "@type": "WebSite", name: "AOL Wiki — Adventure of Liberty", url: BASE + "/" } };
    }
  } else if (tipo === "encyclopedia") {
    url = BASE + "/encyclopedia"; titulo = "Enciclopédia | AOL Wiki — Adventure of Liberty";
    descricao = "Todas as seções da Wiki de Adventure of Liberty: monstros, dungeons, classes, equipamentos, drops e montarias de Liberty.";
  } else if (tipo === "releases") {
    url = BASE + "/new-releases"; titulo = "Novidades | AOL Wiki — Adventure of Liberty";
    descricao = "Novidades e eventos registrados na Wiki de Adventure of Liberty.";
  }
  const metas = [
    `<meta name="description" content="${esc(descricao)}">`,
    `<meta name="robots" content="${robots}">`,
    `<link rel="canonical" href="${esc(url)}">`,
    `<meta property="og:type" content="${ogType}">`,
    `<meta property="og:site_name" content="AOL Wiki — Adventure of Liberty">`,
    `<meta property="og:title" content="${esc(titulo)}">`,
    `<meta property="og:description" content="${esc(descricao)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(img)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(titulo)}">`,
    `<meta name="twitter:description" content="${esc(descricao)}">`,
    `<meta name="twitter:image" content="${esc(img)}">`,
    jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>` : "",
  ].filter(Boolean).join("\n    ");
  html = html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(titulo)}</title>`)
    .replace(/\s*<meta (?:name="description"|name="robots"|property="og:[^"]*"|name="twitter:[^"]*")[^>]*>/g, "")
    .replace(/\s*<link rel="canonical"[^>]*>/g, "")
    .replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/g, "")
    .replace("</title>", "</title>\n    " + metas);
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", status === 200 ? "public, max-age=300, stale-while-revalidate=86400" : "public, max-age=60");
  res.status(status).send(html);
}
