import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ENTRY_TYPES, type EntryMetadata, type EntryType, type WikiCategory, type WikiEntry } from './types'

export function slugify(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
}

export const taxonomy = [
  { title: 'Mundo', slug: 'world', items: ['Eventos', 'Facções', 'Menu do Jogo', 'Localizações', 'Monstros', 'NPCs', 'Missões', 'A História', 'Lojas', 'Lojas de Cabelo', 'Lojas de Fusão'] },
  { title: 'Itens', slug: 'items', items: ['Armaduras', 'Capas e Costas', 'Classes', 'Elmos e Capuzes', 'Drops', 'Itens Diversos', 'Itens de Consumo', 'Colares', 'Armas', 'Machados', 'Arcos', 'Adagas', 'Manoplas', 'Armas de Fogo', 'Pistolas', 'Maças', 'Rifles', 'Cajados', 'Espadas'] },
  { title: 'Outras informações', slug: 'other-info', items: ['Abreviações e Siglas', 'FAQ da AOL', 'Cores da Equipe AOL', 'Pacotes Bônus', 'Fundos da Página do Personagem', 'Insígnias da Página do Personagem', 'Títulos da Página do Personagem', 'Crônica de Lançamentos', 'Comandos e Chat Pronto', 'Itens Excluídos', 'Pontos de EXP, Classe e Reputação', 'Amizades', 'Glossário', 'Chave', 'PTR', 'PvP'] },
]
const legacySlugs = [
  ['events', 'factions', 'game-menu', 'locations', 'monsters', 'npcs', 'quests', 'the-story', 'shops', 'hair-shops', 'merge-shops'],
  ['armors', 'capes-back-items', 'classes', 'helmets-hoods', 'floor-items', 'misc-items', 'use-items', 'necklaces', 'weapons', 'axes', 'bows', 'daggers', 'gauntlets', 'guns', 'handguns', 'maces', 'rifles', 'staffs', 'swords'],
  ['abbreviations-acronyms', 'aqw-faq', 'aqw-staff-colors', 'bonus-packages', 'character-page-backgrounds', 'character-page-badges', 'character-page-titles', 'chronicle-of-releases', 'commands-canned-chat', 'excluded-item-of-digital-awesomeness-items', 'exp-class-points-rep', 'friendships', 'glossary', 'key', 'ptr', 'pvp'],
]
export const flatCategories: WikiCategory[] = taxonomy.flatMap((group, groupIndex) =>
  group.items.map((title, itemIndex) => ({ title, slug: legacySlugs[groupIndex][itemIndex], group: group.title, description: '', sort_order: groupIndex * 100 + itemIndex })),
)

export function groupLabel(group: string) {
  return group === 'World' ? 'Mundo' : group === 'Items' ? 'Itens' : group === 'Other Info' ? 'Outras informações' : group
}
const localizedCategoryTitles: Record<string, string> = {
  events: 'Eventos', factions: 'Facções', 'game-menu': 'Menu do Jogo', locations: 'Localizações', monsters: 'Monstros', npcs: 'NPCs', quests: 'Missões', 'the-story': 'A História', shops: 'Lojas', 'hair-shops': 'Lojas de Cabelo', 'merge-shops': 'Lojas de Fusão',
  armors: 'Armaduras', 'capes-back-items': 'Capas e Costas', classes: 'Classes', 'helmets-hoods': 'Elmos e Capuzes', 'floor-items': 'Drops', 'misc-items': 'Itens Diversos', 'use-items': 'Itens de Consumo', necklaces: 'Colares', weapons: 'Armas', axes: 'Machados', bows: 'Arcos', daggers: 'Adagas', gauntlets: 'Manoplas', guns: 'Armas de Fogo', handguns: 'Pistolas', maces: 'Maças', rifles: 'Rifles', staffs: 'Cajados', swords: 'Espadas',
}
export function categoryTitle(category: WikiCategory) {
  return localizedCategoryTitles[category.slug] ?? category.title
}
export function categoryPath(category: WikiCategory) {
  return `/category/${category.slug}`
}
export function getCategory(categories: WikiCategory[], slug: string): WikiCategory {
  return categories.find((c) => c.slug === slug) ?? flatCategories.find((c) => c.slug === slug) ?? { title: slug.replace(/-/g, ' '), slug, group: 'Wiki', description: '', sort_order: 999 }
}

export type CategoryGroup = { title: string; slug: string; categories: WikiCategory[] }
export function groupCategories(categories: WikiCategory[]): CategoryGroup[] {
  const map = new Map<string, WikiCategory[]>()
  for (const category of [...categories].sort((a, b) => a.sort_order - b.sort_order || categoryTitle(a).localeCompare(categoryTitle(b)))) {
    const title = groupLabel(category.group || 'Wiki')
    if (!map.has(title)) map.set(title, [])
    map.get(title)!.push(category)
  }
  const order = ['Mundo', 'Itens', 'Outras informações']
  return [...map.entries()]
    .map(([title, cats]) => ({ title, slug: slugify(title), categories: cats }))
    .sort((a, b) => {
      const ai = order.indexOf(a.title); const bi = order.indexOf(b.title)
      if (ai !== -1 || bi !== -1) return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi)
      return Math.min(...a.categories.map((c) => c.sort_order)) - Math.min(...b.categories.map((c) => c.sort_order))
    })
}

export function typeLabel(type?: EntryType) {
  return ENTRY_TYPES.find((t) => t.value === type)?.label ?? 'Página genérica'
}
export function inferType(entry: WikiEntry): EntryType {
  if (entry.metadata?.type) return entry.metadata.type
  const slug = entry.category_slug
  if (slug === 'npcs') return 'npc'
  if (slug === 'monsters') return 'mob'
  if (slug === 'locations') return 'localizacao'
  if (slug === 'quests') return 'quest'
  if (slug === 'classes') return 'classe'
  if (slug.includes('shop') || slug === 'lojas') return 'loja'
  if (['weapons', 'axes', 'bows', 'daggers', 'gauntlets', 'guns', 'handguns', 'maces', 'rifles', 'staffs', 'swords'].includes(slug)) return 'arma'
  if (['armors', 'capes-back-items', 'helmets-hoods'].includes(slug)) return 'armadura'
  if (slug === 'events') return 'evento'
  if (slug === 'pets' || slug === 'battle-pets') return 'pet'
  return 'pagina'
}

export function parseImages(metadata?: EntryMetadata, cover?: string | null): string[] {
  const images = (metadata?.images ?? []).filter(Boolean)
  if (images.length) return images
  return cover ? [cover] : []
}
export function tagList(metadata?: EntryMetadata): string[] {
  return (metadata?.tags ?? '').split(',').map((t) => t.trim()).filter(Boolean)
}
export function entryCover(entry: WikiEntry): string | null {
  return entry.cover_image_url || entry.metadata?.variations?.find((v) => v.image)?.image || parseImages(entry.metadata)[0] || null
}
export function formatDate(value?: string) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
}

export function Stars({ value }: { value?: number }) {
  if (!value) return null
  const filled = Math.max(0, Math.min(5, Math.round(value)))
  return <span className="stars" aria-label={`Dificuldade ${filled} de 5`}>{'★'.repeat(filled)}<span className="stars-empty">{'★'.repeat(5 - filled)}</span></span>
}

export function EntryRef({ name, slug }: { name: string; slug?: string }) {
  if (slug) return <Link className="inline-entry-link" to={`/entry/${slug}`}>{name}</Link>
  return <span>{name}</span>
}

// Renderizador simples e seguro: ## título, ### subtítulo, - lista, **negrito**,
// [[slug]] / [[slug|texto]] e [texto](/entry/slug) ou [texto](https://...)
function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*|\[\[[^\]]+\]\]|\[[^\]]+\]\([^)]+\))/g
  let last = 0
  let match: RegExpExecArray | null
  let index = 0
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index))
    const token = match[0]
    const key = `${keyPrefix}-${index++}`
    if (token.startsWith('**')) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>)
    } else if (token.startsWith('[[')) {
      const inner = token.slice(2, -2)
      const [slug, label] = inner.split('|').map((s) => s.trim())
      nodes.push(<Link key={key} className="inline-entry-link" to={`/entry/${slugify(slug)}`}>{label || slug}</Link>)
    } else {
      const parsed = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token)
      if (parsed) {
        const [, label, href] = parsed
        if (href.startsWith('/')) nodes.push(<Link key={key} className="inline-entry-link" to={href}>{label}</Link>)
        else if (/^https?:\/\//.test(href)) nodes.push(<a key={key} className="inline-entry-link" href={href} target="_blank" rel="noreferrer">{label}</a>)
        else nodes.push(label)
      }
    }
    last = match.index + token.length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

export function RichText({ text }: { text?: string }) {
  if (!text?.trim()) return null
  const blocks: ReactNode[] = []
  const lines = text.split('\n')
  let list: string[] = []
  let paragraph: string[] = []
  const flushList = () => {
    if (!list.length) return
    const items = list
    blocks.push(<ul key={`ul-${blocks.length}`}>{items.map((item, i) => <li key={i}>{renderInline(item, `li-${blocks.length}-${i}`)}</li>)}</ul>)
    list = []
  }
  const flushParagraph = () => {
    if (!paragraph.length) return
    const joined = paragraph.join(' ')
    blocks.push(<p key={`p-${blocks.length}`}>{renderInline(joined, `p-${blocks.length}`)}</p>)
    paragraph = []
  }
  for (const raw of lines) {
    const line = raw.trim()
    if (!line) { flushList(); flushParagraph(); continue }
    if (line.startsWith('### ')) { flushList(); flushParagraph(); blocks.push(<h4 key={`h-${blocks.length}`}>{renderInline(line.slice(4), `h-${blocks.length}`)}</h4>); continue }
    if (line.startsWith('## ')) { flushList(); flushParagraph(); blocks.push(<h3 key={`h-${blocks.length}`}>{renderInline(line.slice(3), `h-${blocks.length}`)}</h3>); continue }
    if (line.startsWith('- ') || line.startsWith('• ')) { flushParagraph(); list.push(line.slice(2)); continue }
    flushList()
    paragraph.push(line)
  }
  flushList(); flushParagraph()
  return <div className="rich-text">{blocks}</div>
}
