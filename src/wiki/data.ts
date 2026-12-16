import { supabase } from '../lib/supabase'
import { slugify } from './utils'

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'object' && error !== null && 'message' in error) return String((error as { message: unknown }).message)
  return 'Erro inesperado.'
}

export function requireSupabase() {
  if (!supabase) throw new Error('O Supabase ainda não está configurado neste ambiente.')
  return supabase
}

/* Compressor automático (2026-12-14, pedido do Kaue): imagem raster
   pesada (>300 KB) vira WebP qualidade 0.82, máx. 2560px no maior lado,
   preservando transparência, antes de subir — economiza a franquia
   gratuita do Blob e acelera a Wiki. GIF (animado), SVG e arquivo com
   "qr" no nome (QR precisa de PNG nítido) nunca são comprimidos.
   Qualquer falha na compressão devolve o arquivo original: o upload
   nunca é bloqueado por causa do compressor. */
async function compressImage(file: File): Promise<File> {
  try {
    if (file.size <= 300 * 1024) return file
    if (!/^image\/(png|jpe?g|webp|bmp|avif)$/.test(file.type)) return file
    if (/qr/i.test(file.name)) return file
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 2560 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.82))
    if (!blob || blob.size >= file.size) return file
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.webp', { type: 'image/webp' })
  } catch {
    return file
  }
}

/** Faz upload da imagem (Vercel Blob; fallback bucket wiki-media) e registra em wiki_media. Retorna a URL pública. */
export async function uploadWikiImage(file: File, folder = 'wiki'): Promise<string> {
  const client = requireSupabase()
  file = await compressImage(file)
  if (!file.type.startsWith('image/')) throw new Error(`"${file.name}" não é uma imagem.`)
  if (file.size > 50 * 1024 * 1024) throw new Error(`"${file.name}" passa de 50 MB.`)
  const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : 'png'
  const base = slugify(file.name.replace(/\.[^.]+$/, '')) || 'imagem'
  const path = `${folder}/${Date.now()}-${base}.${ext}`
  let url = ''
  /* Plano B (2026-12-14): upload novo vai para o Vercel Blob quando
     configurado (GET /api/upload diz), via presigned (OIDC); com Blob
     ligado, falha vira erro visível, sem cair escondido no Supabase;
     só sem Blob configurado usa o caminho antigo no
     Supabase Storage. Mesma UX nos dois casos. */
  /* Sonda com retry (2026-12-16): falha transitória da sonda NÃO pode
     mandar o upload escondido pro Supabase (foi assim que 2 uploads de
     2026-12-15 caíram no Storage). 3 tentativas com espera curta; se
     nenhuma confirmar, erro visível pedindo tentar de novo. Fallback
     Supabase só quando a API responde explicitamente blob:false. */
  let blobConfigured: boolean | null = null
  for (let attempt = 0; attempt < 3 && blobConfigured === null; attempt++) {
    if (attempt > 0) await new Promise(resolve => setTimeout(resolve, attempt * 800))
    try {
      const probe = await fetch('/api/upload', { cache: 'no-store' })
      const probeJson = probe.ok ? await probe.json().catch(() => null) : null
      if (probeJson && typeof probeJson.blob === 'boolean') blobConfigured = probeJson.blob
    } catch { /* tenta de novo */ }
  }
  if (blobConfigured === null) {
    throw new Error(`Não consegui confirmar o armazenamento de imagens (Blob) para "${file.name}". Nada foi enviado — confira a conexão e tente de novo em instantes.`)
  }
  try {
    if (blobConfigured) {
      const { uploadPresigned } = await import('@vercel/blob/client')
      const { data: sessionData } = await client.auth.getSession()
      const blob = await uploadPresigned(`uploads/${path}`, file, {
        access: 'public',
        handleUploadUrl: '/api/upload',
        clientPayload: sessionData.session?.access_token || '',
      })
      url = blob.url
    }
  } catch (err) {
    throw new Error(`Falha no upload de "${file.name}": ${errorMessage(err)}`)
  }
  if (!url) {
    const { error: uploadError } = await client.storage.from('wiki-media').upload(path, file, { cacheControl: '3600', upsert: false })
    if (uploadError) {
      throw new Error(`Falha no upload de "${file.name}": ${uploadError.message}. Se for erro de permissão (RLS/policy), as políticas do bucket wiki-media ainda precisam ser aplicadas no Supabase.`)
    }
    const { data } = client.storage.from('wiki-media').getPublicUrl(path)
    url = data.publicUrl
  }
  const { error: mediaError } = await client.from('wiki_media').insert({ name: file.name, url, alt_text: '', folder })
  if (mediaError) {
    // A imagem já subiu; avisa sem perder a URL.
    throw new Error(`Imagem enviada (${url}), mas não foi registrada na galeria: ${mediaError.message}`)
  }
  return url
}

export function storagePathFromUrl(url: string): string | null {
  const marker = '/wiki-media/'
  const index = url.indexOf(marker)
  if (index === -1) return null
  return decodeURIComponent(url.slice(index + marker.length).split('?')[0])
}
