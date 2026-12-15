/* AOL Wiki — upload de mídia do painel para o Vercel Blob (Plano B, 2026-12-14).
   Igual ao site principal: mídia pública nova sai do Supabase Storage
   (egress da cota gratuita) e vai para o Blob; o Supabase da Wiki continua
   com banco/login. Sem Blob configurado, responde 503 e o painel usa o
   caminho antigo (bucket wiki-media), sem quebrar nada.
   Segurança: token de upload só após validar a sessão Supabase da Wiki e
   permissão de artigos/mídia (wiki_team_profiles) ou linha em wiki_admins. */
import { handleUploadPresigned } from '@vercel/blob/client'
import { del, issueSignedToken } from '@vercel/blob'

const MAX_BYTES = 50 * 1024 * 1024
const env = (n) => String(process.env[n] || '').trim()
/* Store da Wiki criado com prefixo customizado AOLWIKI (aolwiki-blob):
   envs AOLWIKI_STORE_ID/AOLWIKI_READ_WRITE_TOKEN. A lib só lê os nomes
   padrão, então mapeamos antes de qualquer chamada ao Blob. */
if (!env('BLOB_STORE_ID') && env('AOLWIKI_STORE_ID')) process.env.BLOB_STORE_ID = env('AOLWIKI_STORE_ID')
if (!env('BLOB_READ_WRITE_TOKEN') && env('AOLWIKI_READ_WRITE_TOKEN')) process.env.BLOB_READ_WRITE_TOKEN = env('AOLWIKI_READ_WRITE_TOKEN')
const blobConfigured = () => Boolean(env('BLOB_READ_WRITE_TOKEN') || env('BLOB_STORE_ID') || env('AOLWIKI_READ_WRITE_TOKEN') || env('AOLWIKI_STORE_ID'))
const blobOptions = () => ({
  ...(env('AOLWIKI_STORE_ID') || env('BLOB_STORE_ID') ? { storeId: env('AOLWIKI_STORE_ID') || env('BLOB_STORE_ID') } : {}),
  ...(env('AOLWIKI_READ_WRITE_TOKEN') || env('BLOB_READ_WRITE_TOKEN') ? { token: env('AOLWIKI_READ_WRITE_TOKEN') || env('BLOB_READ_WRITE_TOKEN') } : {}),
})
const supabaseUrl = () => env('VITE_SUPABASE_URL') || env('SUPABASE_URL')
const anonKey = () => env('VITE_SUPABASE_PUBLISHABLE_KEY') || env('SUPABASE_ANON_KEY')

async function authorize(accessToken) {
  const token = String(accessToken || '').trim()
  if (!token || !supabaseUrl() || !anonKey()) return false
  try {
    const headers = { apikey: anonKey(), Authorization: 'Bearer ' + token }
    const userRes = await fetch(supabaseUrl() + '/auth/v1/user', { headers })
    if (!userRes.ok) return false
    const user = await userRes.json().catch(() => null)
    if (!user?.id) return false
    const adminRes = await fetch(
      supabaseUrl() + '/rest/v1/wiki_admins?select=role&user_id=eq.' + encodeURIComponent(user.id),
      { headers },
    )
    if (adminRes.ok) {
      const rows = await adminRes.json().catch(() => [])
      if (Array.isArray(rows) && rows[0]) return true
    }
    const profRes = await fetch(
      supabaseUrl() + '/rest/v1/wiki_team_profiles?select=permissions,active&user_id=eq.' + encodeURIComponent(user.id),
      { headers },
    )
    if (!profRes.ok) return false
    const profs = await profRes.json().catch(() => [])
    const p = Array.isArray(profs) ? profs[0] : null
    if (!p || p.active === false) return false
    const perms = p.permissions || {}
    return Boolean(perms.articles || perms.media || perms.artigos || perms.midia)
  } catch {
    return false
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method === 'GET') return res.status(200).json({ blob: blobConfigured() })
  if (req.method === 'DELETE') {
    if (!blobConfigured()) return res.status(503).json({ error: 'not_configured' })
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
    if (!(await authorize(body.token))) return res.status(403).json({ error: 'não autorizado' })
    if (!/^https:\/\/[^/]+\.public\.blob\.vercel-storage\.com\//.test(String(body.url || ''))) {
      return res.status(400).json({ error: 'url inválida' })
    }
    try {
      await del(body.url, blobOptions())
      return res.status(200).json({ ok: true })
    } catch (e) {
      return res.status(400).json({ error: String(e?.message || e || 'delete_failed') })
    }
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' })
  if (!blobConfigured()) return res.status(503).json({ error: 'not_configured' })
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
    const proto = String(req.headers['x-forwarded-proto'] || 'https')
    const host = String(req.headers.host || '')
    const request = new Request(proto + '://' + host + '/api/upload', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    /* Presigned (não handleUpload clássico): a conexão OIDC
       (AOLWIKI_STORE_ID) não tem BLOB_READ_WRITE_TOKEN e o handshake
       clássico falha com "No read-write token found" — mesma causa do
       fallback silencioso no site principal em 2026-12-14.
       handleUploadPresigned + issueSignedToken funciona com OIDC e
       com token clássico. */
    const json = await handleUploadPresigned({
      body,
      request,
      getSignedToken: async (pathname, clientPayload) => {
        if (!String(pathname || '').startsWith('uploads/')) throw new Error('pathname inválido')
        if (!(await authorize(clientPayload))) throw new Error('não autorizado')
        return {
          token: await issueSignedToken({ pathname, operations: ['put'], ...blobOptions() }),
          urlOptions: {
            allowedContentTypes: ['image/*'],
            maximumSizeInBytes: MAX_BYTES,
            addRandomSuffix: false,
          },
        }
      },
      onUploadCompleted: async () => { /* registro em wiki_media é do painel */ },
    })
    return res.status(200).json(json)
  } catch (e) {
    return res.status(400).json({ error: String(e?.message || e || 'upload_failed') })
  }
}
