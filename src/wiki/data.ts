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

/** Faz upload da imagem (Vercel Blob; fallback bucket wiki-media) e registra em wiki_media. Retorna a URL pública. */
export async function uploadWikiImage(file: File, folder = 'wiki'): Promise<string> {
  const client = requireSupabase()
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
  try {
    const probe = await fetch('/api/upload', { cache: 'no-store' })
    const probeJson = probe.ok ? await probe.json().catch(() => null) : null
    if (probeJson?.blob) {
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
