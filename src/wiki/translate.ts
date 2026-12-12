import { useEffect, useState } from 'react'
import type { WikiEntry } from './types'
import type { Lang } from './i18n'

// Traducao automatica do conteudo (registros novos ja nascem traduzidos
// nas 4 linguas, sem precisar cadastrar nada). Cache local por texto.
const CACHE_KEY = 'aolwiki-translations-v1'
const SKIP_KEYS = new Set(['slug', 'locationSlug', 'shopSlug', 'questNpcSlug', 'previousQuestSlug', 'nextQuestSlug',
  'images', 'imageAlts', 'cover_image_url', 'type', 'color', 'rarity', 'element', 'faction', 'tags', 'difficulty'])

function loadCache(): Record<string, string> {
  try { return JSON.parse(window.localStorage.getItem(CACHE_KEY) || '{}') } catch { return {} }
}
function saveCache(cache: Record<string, string>) {
  try { window.localStorage.setItem(CACHE_KEY, JSON.stringify(cache)) } catch { /* cheio */ }
}

async function translateText(text: string, lang: Lang, cache: Record<string, string>): Promise<string> {
  const trimmed = text.trim()
  if (!trimmed || lang === 'pt' || /^https?:\/\//.test(trimmed) || !/[a-zA-ZÀ-ÿ]/.test(trimmed)) return text
  const key = `${lang}:${trimmed}`
  if (cache[key]) return cache[key]
  const target = lang === 'ph' ? 'tl' : lang
  // quebra em pedacos respeitando o limite da API gratuita
  const chunks: string[] = []
  let rest = trimmed
  while (rest.length > 450) {
    const cut = rest.lastIndexOf('. ', 450)
    const at = cut > 100 ? cut + 1 : 450
    chunks.push(rest.slice(0, at)); rest = rest.slice(at).trim()
  }
  if (rest) chunks.push(rest)
  const parts: string[] = []
  for (const chunk of chunks) {
    let translated = ''
    try {
      const res = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=pt&tl=${target}&dt=t&q=${encodeURIComponent(chunk)}`)
      const data = await res.json() as [ [string][] ]
      translated = (data[0] ?? []).map((part) => part[0]).join('')
    } catch { /* tenta a reserva */ }
    if (!translated) {
      try {
        const res = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk)}&langpair=pt|${target}`)
        const data = await res.json() as { responseData?: { translatedText?: string } }
        const candidate = data.responseData?.translatedText || ''
        if (candidate && !candidate.includes('MYMEMORY WARNING')) translated = candidate
      } catch { /* mantem original */ }
    }
    parts.push(translated || chunk)
  }
  const translated = parts.join(' ')
  cache[key] = translated
  return translated
}

async function translateValue(value: unknown, lang: Lang, cache: Record<string, string>, key = ''): Promise<unknown> {
  if (typeof value === 'string') return SKIP_KEYS.has(key) ? value : translateText(value, lang, cache)
  if (Array.isArray(value)) {
    const out: unknown[] = []
    for (const item of value) out.push(await translateValue(item, lang, cache, key))
    return out
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SKIP_KEYS.has(k) ? v : await translateValue(v, lang, cache, k)
    }
    return out
  }
  return value
}

export function useTranslatedEntry(entry: WikiEntry, lang: Lang): { entry: WikiEntry; translating: boolean } {
  const [translated, setTranslated] = useState<WikiEntry>(entry)
  const [translating, setTranslating] = useState(false)
  useEffect(() => {
    setTranslated(entry)
    if (lang === 'pt') { setTranslating(false); return }
    let cancelled = false
    setTranslating(true)
    const cache = loadCache()
    void (async () => {
      try {
        const next = {
          ...entry,
          title: await translateText(entry.title, lang, cache),
          summary: await translateText(entry.summary || '', lang, cache),
          content: await translateText(entry.content || '', lang, cache),
          metadata: await translateValue(entry.metadata ?? {}, lang, cache) as WikiEntry['metadata'],
        }
        saveCache(cache)
        if (!cancelled) setTranslated(next)
      } catch { /* mantem o original */ }
      if (!cancelled) setTranslating(false)
    })()
    return () => { cancelled = true }
  }, [entry, lang])
  return { entry: translated, translating }
}
