/* AOL Wiki — metas de compartilhamento por artigo.
   Serve o index.html do SPA com título/descrição/capa do próprio artigo
   (og/twitter), para o link colado mostrar a descrição certa. */

const BASE = "https://aolwiki.vercel.app";
const SUPABASE_URL = "https://qwvrpqcdwshxokknyicp.supabase.co";
const SUPABASE_KEY = "sb_publishable_DXq3-lEJp5tMiu1dBT8oSQ_3KEBAZAa";
const DESCRICAO = "Cada mob, item, dungeon e segredo de Liberty registrado nas crônicas da Wiki: consulte a enciclopédia do reino antes da próxima aventura!";
const IMG_PADRAO = "/assets/aol-wiki-wallpaper.jpg";

function esc(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;")
    .replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function limpo(s, max) {
  const t = String(s || "").replace(/<[^>]+>/g, " ").replace(/[#*_>`[\]()]/g, "")
    .replace(/\s+/g, " ").trim();
  return t.length > max ? t.slice(0, max - 1).trim() + "…" : t;
}
function absoluta(u) {
  if (!u) return BASE + IMG_PADRAO;
  if (/^https?:\/\//.test(u)) return u;
  return BASE + (u.startsWith("/") ? u : "/" + u);
}

async function artigo(slug) {
  try {
    const r = await fetch(
      SUPABASE_URL + "/rest/v1/wiki_entries?select=title,summary,content,cover_image_url" +
      "&slug=eq." + encodeURIComponent(slug) + "&status=eq.published",
      { headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY } });
    if (!r.ok) return null;
    const j = await r.json();
    return (Array.isArray(j) && j[0]) || null;
  } catch (e) { return null; }
}

export default async function handler(req, res) {
  const slug = String((req.query && req.query.slug) || "");
  const host = req.headers["x-forwarded-host"] || req.headers.host || "aolwiki.vercel.app";
  let html = "";
  try {
    const r = await fetch("https://" + host + "/index.html", { headers: { "x-aol-meta": "1" } });
    html = await r.text();
  } catch (e) { /* segue com fallback abaixo */ }
  if (!html || html.indexOf("<div id=\"root\">") === -1) {
    res.status(302).setHeader("Location", "/entry/" + encodeURIComponent(slug));
    res.end();
    return;
  }
  const a = slug ? await artigo(slug) : null;
  const titulo = a ? a.title + " | AOL Wiki — Adventure of Liberty"
                   : "AOL Wiki — Adventure of Liberty";
  const descricao = (a && limpo(a.summary || a.content, 200)) || DESCRICAO;
  const img = absoluta(a && a.cover_image_url);
  const url = BASE + "/entry/" + encodeURIComponent(slug);
  const metas = [
    `<meta name="description" content="${esc(descricao)}">`,
    `<link rel="canonical" href="${url}">`,
    `<meta property="og:type" content="article">`,
    `<meta property="og:site_name" content="AOL Wiki — Adventure of Liberty">`,
    `<meta property="og:title" content="${esc(titulo)}">`,
    `<meta property="og:description" content="${esc(descricao)}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${esc(img)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(titulo)}">`,
    `<meta name="twitter:description" content="${esc(descricao)}">`,
    `<meta name="twitter:image" content="${esc(img)}">`,
  ].join("\n    ");
  html = html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(titulo)}</title>`)
    .replace(/\s*<meta (?:name="description"|property="og:[^"]*"|name="twitter:[^"]*")[^>]*>/g, "")
    .replace(/\s*<link rel="canonical"[^>]*>/g, "")
    .replace("</title>", "</title>\n    " + metas);
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=300, stale-while-revalidate=86400");
  res.status(200).send(html);
};
