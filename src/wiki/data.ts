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

/** Faz upload para o bucket público wiki-media e registra em wiki_media. Retorna a URL pública. */
export async function uploadWikiImage(file: File, folder = 'wiki'): Promise<string> {
  const client = requireSupabase()
  if (!file.type.startsWith('image/')) throw new Error(`"${file.name}" não é uma imagem.`)
  if (file.size > 50 * 1024 * 1024) throw new Error(`"${file.name}" passa de 50 MB.`)
  const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : 'png'
  const base = slugify(file.name.replace(/\.[^.]+$/, '')) || 'imagem'
  const path = `${folder}/${Date.now()}-${base}.${ext}`
  const { error: uploadError } = await client.storage.from('wiki-media').upload(path, file, { cacheControl: '3600', upsert: false })
  if (uploadError) {
    throw new Error(`Falha no upload de "${file.name}": ${uploadError.message}. Se for erro de permissão (RLS/policy), as políticas do bucket wiki-media ainda precisam ser aplicadas no Supabase.`)
  }
  const { data } = client.storage.from('wiki-media').getPublicUrl(path)
  const url = data.publicUrl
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
