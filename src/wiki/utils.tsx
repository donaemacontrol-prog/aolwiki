import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ENTRY_TYPES, type CoreOption, type EntryMetadata, type EntryType, type WikiCategory, type WikiEntry } from './types'
import { CATEGORY_I18N, TYPE_I18N, t, type Lang } from './i18n'

export function slugify(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
}

export const taxonomy = [
  { title: 'Mundo', slug: 'world', items: ['Eventos', 'Facções', 'Menu do Jogo', 'Localizações', 'Monstros', 'NPCs', 'Missões', 'A História', 'Lojas', 'Lojas de Cabelo'] },
  { title: 'Itens', slug: 'items', items: ['Armaduras', 'Capas e Costas', 'Classes', 'Elmos e Capuzes', 'Drops', 'Itens Diversos', 'Itens de Consumo', 'Colares', 'Armas', 'Machados', 'Arcos', 'Adagas', 'Manoplas', 'Armas de Fogo', 'Pistolas', 'Maças', 'Rifles', 'Cajados', 'Espadas', 'Varinhas', 'Chicotes', 'Pets'] },
]
const legacySlugs = [
  ['events', 'factions', 'game-menu', 'locations', 'monsters', 'npcs', 'quests', 'the-story', 'shops', 'hair-shops'],
  ['armors', 'capes', 'back-items', 'classes', 'helmets', 'hoods', 'boots', 'gloves', 'pauldrons', 'floor-items', 'mob-drops', 'quest-drops', 'pvp-drops', 'boss-drops', 'event-drops', 'chest-drops', 'battle-pets', 'common-classes', 'purchased-classes', 'craftable-classes', 'misc-items', 'use-items', 'necklaces', 'weapons', 'axes', 'bows', 'daggers', 'gauntlets', 'guns', 'handguns', 'maces', 'rifles', 'staffs', 'swords', 'wands', 'whips', 'pets'],
]
export const flatCategories: WikiCategory[] = taxonomy.flatMap((group, groupIndex) =>
  group.items.map((title, itemIndex) => ({ title, slug: legacySlugs[groupIndex][itemIndex], group: group.title, description: '', sort_order: groupIndex * 100 + itemIndex })),
)

export function groupLabel(group: string, lang: Lang = 'pt') {
  if (group === 'World' || group === 'Mundo') return t(lang, 'world')
  if (group === 'Items' || group === 'Itens') return t(lang, 'items')
  return group
}
const localizedCategoryTitles: Record<string, string> = {
  events: 'Eventos', factions: 'Facções', 'game-menu': 'Menu do Jogo', locations: 'Localizações', monsters: 'Monstros', npcs: 'NPCs', quests: 'Missões', 'the-story': 'A História', shops: 'Lojas', 'hair-shops': 'Lojas de Cabelo',
  armors: 'Armaduras', capes: 'Capas', 'back-items': 'Costas', classes: 'Classes', helmets: 'Elmos', hoods: 'Capuzes', boots: 'Botas', gloves: 'Luvas', pauldrons: 'Ombreiras', 'floor-items': 'Drops', 'mob-drops': 'Drops de Mobs', 'quest-drops': 'Drops de Quests', 'pvp-drops': 'Drops PvP', 'boss-drops': 'Drops de Boss', 'event-drops': 'Drops de Eventos', 'chest-drops': 'Drops de Baús', 'battle-pets': 'Pets de Batalha', 'common-classes': 'Classes Comuns', 'purchased-classes': 'Classes Compradas', 'craftable-classes': 'Classes Craftáveis', 'misc-items': 'Itens Diversos', 'use-items': 'Itens de Consumo', necklaces: 'Colares', weapons: 'Armas', axes: 'Machados', bows: 'Arcos', daggers: 'Adagas', gauntlets: 'Manoplas', guns: 'Armas de Fogo', handguns: 'Pistolas', maces: 'Maças', rifles: 'Rifles', staffs: 'Cajados', swords: 'Espadas', wands: 'Varinhas', whips: 'Chicotes', pets: 'Pets', montaria: 'Montarias', montarias: 'Montarias',
}
export function categoryTitle(category: WikiCategory, lang: Lang = 'pt') {
  return CATEGORY_I18N[category.slug]?.[lang] ?? localizedCategoryTitles[category.slug] ?? category.title
}
export function categoryPath(category: WikiCategory) {
  return `/category/${category.slug}`
}
export function getCategory(categories: WikiCategory[], slug: string): WikiCategory {
  return categories.find((c) => c.slug === slug) ?? flatCategories.find((c) => c.slug === slug) ?? { title: slug.replace(/-/g, ' '), slug, group: 'Wiki', description: '', sort_order: 999 }
}

export type CategoryGroup = { title: string; slug: string; categories: WikiCategory[] }
export function groupCategories(categories: WikiCategory[], lang: Lang = 'pt'): CategoryGroup[] {
  const map = new Map<string, WikiCategory[]>()
  for (const category of [...categories].sort((a, b) => a.sort_order - b.sort_order || categoryTitle(a).localeCompare(categoryTitle(b)))) {
    const title = groupLabel(category.group || 'Wiki', lang)
    if (!map.has(title)) map.set(title, [])
    map.get(title)!.push(category)
  }
  const order = [t(lang, 'world'), t(lang, 'items')]
  return [...map.entries()]
    .map(([title, cats]) => ({ title, slug: slugify(title), categories: cats }))
    .sort((a, b) => {
      const ai = order.indexOf(a.title); const bi = order.indexOf(b.title)
      if (ai !== -1 || bi !== -1) return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi)
      return Math.min(...a.categories.map((c) => c.sort_order)) - Math.min(...b.categories.map((c) => c.sort_order))
    })
}

export function typeLabel(type?: EntryType, lang: Lang = 'pt') {
  if (type && TYPE_I18N[type]) return TYPE_I18N[type][lang]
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
  if (['weapons', 'axes', 'bows', 'daggers', 'gauntlets', 'guns', 'handguns', 'maces', 'rifles', 'staffs', 'swords', 'wands', 'whips', 'pets'].includes(slug)) return 'arma'
  if (['armors', 'capes', 'back-items', 'helmets', 'hoods', 'boots', 'gloves', 'pauldrons', 'necklaces'].includes(slug)) return 'armadura'
  if (slug === 'events') return 'evento'
  if (slug === 'pets') return 'pet'
  if (slug === 'montaria' || slug === 'montarias') return 'montaria'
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

// Comando de link: $Mogrown ou $[Red Fungo] vira link para a pagina do
// registro com esse nome (mob, NPC, item, localizacao...). Se o registro
// ainda nao existir, mostra so o nome, sem o $.
export function findEntryByName(entries: WikiEntry[] | undefined, name: string): WikiEntry | undefined {
  const wanted = slugify(name)
  return entries?.find((e) => e.slug === wanted || slugify(e.title) === wanted)
}

// Auto-link: qualquer nome de registro mencionado no texto (NPC, localizacao,
// mapa, dungeon, item, mob, classe...) vira link pra pagina dele, sem precisar
// de $ ou [[ ]]. Titulos mais longos primeiro; so palavra inteira.
function autoLinkPlain(text: string, keyPrefix: string, entries?: WikiEntry[]): ReactNode[] {
  const titles = (entries ?? [])
    .filter((e) => e.slug !== '__site-texts' && e.title.trim().length >= 3)
    .sort((a, b) => b.title.length - a.title.length)
  if (!titles.length || !text) return [text]
  const escape = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(${titles.map((e) => escape(e.title.trim())).join('|')})(?![\\p{L}\\p{N}])`, 'giu')
  const nodes: ReactNode[] = []
  let last = 0
  let match: RegExpExecArray | null
  let index = 0
  while ((match = pattern.exec(text)) !== null) {
    const target = titles.find((e) => e.title.trim().toLowerCase() === match![0].toLowerCase())
    if (!target) continue
    if (match.index > last) nodes.push(text.slice(last, match.index))
    nodes.push(<Link key={`${keyPrefix}-auto-${index++}`} className="inline-entry-link" to={`/entry/${target.slug}`}>{match[0]}</Link>)
    last = match.index + match[0].length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes.length ? nodes : [text]
}

export function LinkedText({ text, entries }: { text?: string; entries?: WikiEntry[] }) {
  if (!text) return null
  return <>{renderInline(text, 'lt', entries)}</>
}

// Renderizador simples e seguro: ## título, ### subtítulo, - lista, **negrito**,
// $Nome / $[Nome Composto], [[slug]] e [texto](/entry/slug) ou [texto](https://...)
function renderInline(text: string, keyPrefix: string, entries?: WikiEntry[]): ReactNode[] {
  const nodes: ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*|\$\[[^\]]+\]|\$[\p{L}\p{N}][\p{L}\p{N}'-]*|\[\[[^\]]+\]\]|\[[^\]]+\]\([^)]+\))/gu
  let last = 0
  let match: RegExpExecArray | null
  let index = 0
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) nodes.push(...autoLinkPlain(text.slice(last, match.index), `${keyPrefix}-pre-${index}`, entries))
    const token = match[0]
    const key = `${keyPrefix}-${index++}`
    if (token.startsWith('$')) {
      const name = token.startsWith('$[') ? token.slice(2, -1).trim() : token.slice(1)
      const target = findEntryByName(entries, name)
      if (target) nodes.push(<Link key={key} className="inline-entry-link" to={`/entry/${target.slug}`}>{name}</Link>)
      else nodes.push(<span key={key} className="inline-entry-missing" title="Registro ainda não criado na Wiki">{name}</span>)
    } else if (token.startsWith('**')) {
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
  if (last < text.length) nodes.push(...autoLinkPlain(text.slice(last), `${keyPrefix}-tail`, entries))
  return nodes
}

export function RichText({ text, entries }: { text?: string; entries?: WikiEntry[] }) {
  if (!text?.trim()) return null
  const blocks: ReactNode[] = []
  const lines = text.split('\n')
  let list: string[] = []
  let paragraph: string[] = []
  const flushList = () => {
    if (!list.length) return
    const items = list
    blocks.push(<ul key={`ul-${blocks.length}`}>{items.map((item, i) => <li key={i}>{renderInline(item, `li-${blocks.length}-${i}`, entries)}</li>)}</ul>)
    list = []
  }
  const flushParagraph = () => {
    if (!paragraph.length) return
    const joined = paragraph.join(' ')
    blocks.push(<p key={`p-${blocks.length}`}>{renderInline(joined, `p-${blocks.length}`, entries)}</p>)
    paragraph = []
  }
  for (const raw of lines) {
    const line = raw.trim()
    if (!line) { flushList(); flushParagraph(); continue }
    if (line.startsWith('### ')) { flushList(); flushParagraph(); blocks.push(<h4 key={`h-${blocks.length}`}>{renderInline(line.slice(4), `h-${blocks.length}`, entries)}</h4>); continue }
    if (line.startsWith('## ')) { flushList(); flushParagraph(); blocks.push(<h3 key={`h-${blocks.length}`}>{renderInline(line.slice(3), `h-${blocks.length}`, entries)}</h3>); continue }
    if (line.startsWith('- ') || line.startsWith('• ')) { flushParagraph(); list.push(line.slice(2)); continue }
    flushList()
    paragraph.push(line)
  }
  flushList(); flushParagraph()
  return <div className="rich-text">{blocks}</div>
}

// Nome de dado Core (raridade, elemento, faccao, tag, localizacao) exibido
// na fonte Cinzel dos titulos, com a cor editada no painel.
export function CoreBadge({ name, kind, coreOptions }: { name?: string; kind: string; coreOptions?: CoreOption[] }) {
  if (!name) return null
  const option = coreOptions?.find((o) =>
    (o.kind === kind || o.slug.startsWith(`${kind}-`)) && slugify(o.name) === slugify(name))
  return (
    <span className="core-badge" style={option?.color ? { color: option.color } : undefined} title={option?.description || undefined}>
      {name}
    </span>
  )
}

// Ordem alfabetica brasileira (A-Z, com acentos no lugar certo).
export function sortPtBr<T>(items: T[], getName: (item: T) => string): T[] {
  return [...items].sort((a, b) => getName(a).localeCompare(getName(b), 'pt-BR', { sensitivity: 'base', numeric: true }))
}

// Subgrupos dentro de Itens: corpo sem armas em Armaduras, armas em Armas,
// Drops/Classes/Itens Diversos/Pets separados.
export const ITEM_SUBGROUPS: { title: string; slugs: string[] }[] = [
  { title: 'Armaduras', slugs: ['capacete', 'helmets', 'hoods', 'necklaces', 'armors', 'pauldrons', 'capes', 'back-items', 'gloves', 'calcas', 'boots'] },
  { title: 'Armas', slugs: ['weapons', 'axes', 'bows', 'daggers', 'gauntlets', 'guns', 'handguns', 'maces', 'polearms', 'rifles', 'staffs', 'swords', 'wands', 'whips'] },
  { title: 'Drops', slugs: ['floor-items', 'mob-drops', 'quest-drops', 'pvp-drops', 'boss-drops', 'event-drops', 'chest-drops'] },
  { title: 'Classes', slugs: ['classes', 'equipamentos-de-classes', 'common-classes', 'purchased-classes', 'craftable-classes'] },
  { title: 'Itens Diversos', slugs: ['misc-items', 'use-items'] },
  { title: 'Pets', slugs: ['pets', 'battle-pets'] },
  { title: 'Montarias', slugs: ['montaria', 'montarias'] },
]
export function itemSubgroups(categories: WikiCategory[], custom?: { title: string; slugs: string[]; icon?: string }[]): { title: string; categories: WikiCategory[]; icon?: string }[] {
  const bySlug = new Map(categories.map((c) => [c.slug, c]))
  const used = new Set<string>()
  const groups: { title: string; categories: WikiCategory[]; icon?: string }[] = (custom?.length ? custom : ITEM_SUBGROUPS).map((sub) => {
    const cats = sub.slugs.map((slug) => bySlug.get(slug)).filter((c): c is WikiCategory => Boolean(c))
    cats.forEach((c) => used.add(c.slug))
    return { title: sub.title, categories: [...cats].sort((a, b) => a.sort_order - b.sort_order), icon: (sub as { icon?: string }).icon }
  }).filter((g) => g.categories.length)
  const rest = categories.filter((c) => !used.has(c.slug))
  if (rest.length) groups.push({ title: 'Outros', categories: rest })
  return groups
}
export function isItemsGroup(group: { slug: string; title: string }): boolean {
  return group.slug === 'items' || group.title === 'Itens' || group.title === 'Items'
}
