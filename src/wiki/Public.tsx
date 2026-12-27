import { resolveIcon } from './icons'
import { FormEvent, type ReactNode, useEffect, useMemo, useState } from 'react'
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom'
import type { CoreOption, QuestData, SiteTexts, WikiCategory, WikiEntry, WikiSettings } from './types'
import { LANGS, setLang, t, useLang } from './i18n'
import { useTranslatedEntry } from './translate'
import {
  CoreBadge, EntryRef, LinkedText, RichText, Stars, categoryPath, categoryTitle, entryCover, formatDate, getCategory,
  groupCategories, groupLabel, inferType, isItemsGroup, itemSubgroups, normalizeText, sortPtBr, parseImages, tagList, typeLabel,
} from './utils'

export type PublicData = {
  categories: WikiCategory[]
  entries: WikiEntry[]
  settings: WikiSettings | null
  texts: SiteTexts
  coreOptions?: CoreOption[]
  loading: boolean
  error: string
}

const KNOWN_LABELS: Record<string, Record<string, string>> = {
  'Início': { en: 'Home', es: 'Inicio', ph: 'Home' }, 'Enciclopédia': { en: 'Encyclopedia', es: 'Enciclopedia', ph: 'Ensiklopedya' },
  'Novidades': { en: 'News', es: 'Novedades', ph: 'Balita' }, 'Site Oficial': { en: 'Official Site', es: 'Sitio Oficial', ph: 'Opisyal na Site' },
  'Armaduras': { en: 'Armor', es: 'Armaduras', ph: 'Armadura' }, 'Armas': { en: 'Weapons', es: 'Armas', ph: 'Sandata' },
  'Classes': { en: 'Classes', es: 'Clases', ph: 'Mga Klase' }, 'Drops': { en: 'Drops', es: 'Drops', ph: 'Drops' },
  'Itens Diversos': { en: 'Misc Items', es: 'Objetos Varios', ph: 'Iba pang Item' }, 'Pets': { en: 'Pets', es: 'Mascotas', ph: 'Mga Pet' },
  'Montarias': { en: 'Mounts', es: 'Monturas', ph: 'Mga Mount' }, 'Outros': { en: 'Others', es: 'Otros', ph: 'Iba pa' },
}
export function knownLabel(label: string, lang: string) { return lang === 'pt' ? label : (KNOWN_LABELS[label]?.[lang] ?? label) }
export function Header({ entries, settings, texts, categories }: { entries: WikiEntry[]; settings: WikiSettings | null; texts: SiteTexts; categories: WikiCategory[] }) {
  const lang = useLang()
  const [searchOpen, setSearchOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const q = normalizeText(query.trim())
  const results = q
    ? entries.filter((entry) => {
        const m = entry.metadata ?? {}
        const haystack = normalizeText([entry.title, entry.summary, entry.content ?? '', m.tags ?? '', m.npcName ?? '', m.location ?? '', m.mapName ?? '', typeLabel(inferType(entry)), entry.category_slug].join(' '))
        return haystack.includes(q)
      }).slice(0, 12)
    : []
  const go = (event: FormEvent) => {
    event.preventDefault()
    if (results[0]) navigate(`/entry/${results[0].slug}`)
    setSearchOpen(false)
  }
  const closeMenu = () => setMenuOpen(false)
  const groups = groupCategories(categories, lang)
  const menuItems = (texts.menuItems?.length ? texts.menuItems : [
    { label: t(lang, 'home'), url: '/' },
    { label: t(lang, 'encyclopedia'), url: '/encyclopedia' },
    { label: t(lang, 'news'), url: '/new-releases' },
    { label: texts.mainSiteLabel || t(lang, 'officialSite'), url: texts.mainSiteUrl || 'https://adventureofliberty.com/' },
    ...(texts.discordVisible !== false ? [{ label: texts.discordLabel || 'AOL Oficial', url: texts.discordUrl || 'https://discord.gg/CAfmBDkgA', discord: true }] : []),
  ]).filter((item) => item.visible !== false && item.label && item.url)
  const menuStyle = {
    ...(texts.menuBg ? { background: texts.menuBg } : {}),
    ...(texts.menuFont ? { fontFamily: texts.menuFont } : {}),
    ...(texts.menuColor ? { ['--menu-color' as string]: texts.menuColor } : {}),
    ...(texts.menuHoverColor ? { ['--menu-hover' as string]: texts.menuHoverColor } : {}),
  } as React.CSSProperties
  const renderItem = (item: { label: string; url: string; font?: string; color?: string; hoverColor?: string; bg?: string; discord?: boolean }, onClick?: () => void) => {
    const style = {
      ...(item.font ? { fontFamily: item.font } : {}),
      ...(item.color ? { color: item.color } : {}),
      ...(item.bg ? { background: item.bg } : {}),
      ...(item.hoverColor ? { ['--item-hover' as string]: item.hoverColor } : {}),
    } as React.CSSProperties
    if (item.discord) {
      return (
        <a key={item.label + item.url} className="discord-button" style={style} href={item.url} target="_blank" rel="noreferrer" onClick={onClick} title={`Discord — ${item.label}`}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M20.32 4.37a19.8 19.8 0 0 0-4.93-1.51 13.78 13.78 0 0 0-.64 1.28 18.27 18.27 0 0 0-5.5 0 13.78 13.78 0 0 0-.64-1.28h-.05A19.74 19.74 0 0 0 3.64 4.37C.53 9.05-.32 13.58.1 18.06a19.93 19.93 0 0 0 6.04 3.03c.24-.33.48-.68.69-1.04a12.9 12.9 0 0 1-1.08-.52c.09-.06.18-.13.27-.2a14.2 14.2 0 0 0 12.04 0c.09.07.18.14.27.2-.35.2-.71.37-1.08.52.21.36.45.71.69 1.04a19.84 19.84 0 0 0 6.03-3.03c.5-5.18-.84-9.68-3.65-13.69ZM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42s.95-2.42 2.16-2.42c1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Zm7.97 0c-1.18 0-2.15-1.08-2.15-2.42s.95-2.42 2.15-2.42c1.22 0 2.18 1.1 2.16 2.42 0 1.34-.94 2.42-2.16 2.42Z"/></svg>
          <span>{item.label}</span>
        </a>
      )
    }
    return item.url.startsWith('/')
      ? <NavLink key={item.label + item.url} to={item.url} style={style} className="menu-item-link" onClick={onClick}>{knownLabel(item.label, lang)}</NavLink>
      : <a key={item.label + item.url} href={item.url} target="_blank" rel="noreferrer" style={style} className="menu-item-link" onClick={onClick}>{knownLabel(item.label, lang)} ↗</a>
  }
  return (
    <header className="wiki-header" style={menuStyle}>
      <div className="header-inner">
        <Link to="/" className="wiki-brand" onClick={closeMenu}><img src={settings?.logo_url || 'https://www.adventureofliberty.com/assets/logo-aol-2026.webp'} alt={settings?.site_title || 'Adventure of Liberty'} /></Link>
        <nav className="top-nav">
          {menuItems.map((item) => renderItem(item))}
        </nav>
        <div className="header-tools">
          {texts.langVisible !== false && (
          <label className="lang-select" title={t(lang, 'language')}>
            <span aria-hidden="true">🌐</span>
            <select value={lang} onChange={(e) => setLang(e.target.value as typeof lang)} aria-label={t(lang, 'language')}>
              {LANGS.map((l) => <option key={l.value} value={l.value}>{l.flag} {l.label}</option>)}
            </select>
          </label>
          )}
          <button className="search-trigger" onClick={() => setSearchOpen((open) => !open)} aria-expanded={searchOpen}>{t(lang, 'search')} <span>⌄</span></button>
          <button className={`hamburger ${menuOpen ? 'open' : ''}`} onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} aria-label={t(lang, 'menu')}>
            <span /><span /><span />
          </button>
        </div>
      </div>
      {menuOpen && (
        <div className="mobile-menu">
          <nav className="mobile-nav">
            {menuItems.map((item) => renderItem(item, closeMenu))}
          </nav>
          {texts.langVisible !== false && (
          <div className="mobile-lang">
            <span>{t(lang, 'language')}</span>
            <div>
              {LANGS.map((l) => (
                <button key={l.value} type="button" className={lang === l.value ? 'active' : ''} onClick={() => setLang(l.value)}>{l.flag} {l.label}</button>
              ))}
            </div>
          </div>
          )}
          <div className="mobile-groups">
            {groups.map((group) => (
              <details key={group.slug}>
                <summary><span>{texts.groupIcons?.[group.slug] && <img className="category-icon" src={resolveIcon(texts.groupIcons[group.slug])} alt="" />}{group.title}</span><span>⌄</span></summary>
                {isItemsGroup(group) ? (
                  <div className="sidebar-subgroups">
                    {itemSubgroups(group.categories, texts.itemSubgroups).map((sub) => (
                      <details key={sub.title} className="sidebar-subgroup">
                        <summary><span>{sub.icon && <img className="category-icon" src={resolveIcon(sub.icon)} alt="" />}{knownLabel(sub.title, lang)}</span><span>⌄</span></summary>
                        <div>{[...sub.categories].sort((a, b) => a.sort_order - b.sort_order).map((category) => <Link key={category.slug} to={categoryPath(category)} onClick={closeMenu}>{<CategoryIcon category={category} />}{categoryTitle(category, lang)}</Link>)}</div>
                      </details>
                    ))}
                  </div>
                ) : (
                  <div>{[...group.categories].sort((a, b) => a.sort_order - b.sort_order).map((category) => <Link key={category.slug} to={categoryPath(category)} onClick={closeMenu}>{<CategoryIcon category={category} />}{categoryTitle(category, lang)}</Link>)}</div>
                )}
              </details>
            ))}
          </div>
        </div>
      )}
      {searchOpen && (
        <div className="search-panel">
          <form onSubmit={go}>
            <input autoFocus value={query} onChange={(event) => { setQuery(event.target.value); const u = new URL(window.location.href); if (event.target.value) u.searchParams.set('q', event.target.value); else u.searchParams.delete('q'); window.history.replaceState(null, '', u) }} placeholder={t(lang, 'searchPlaceholder')} />
            <button>{t(lang, 'search')}</button>
          </form>
          {q && (
            <div className="search-results">
              {results.length ? results.map((entry) => (
                <button key={entry.slug} onClick={() => { navigate(`/entry/${entry.slug}`); setSearchOpen(false) }}>
                  <span>{entry.title}</span><small>{typeLabel(inferType(entry), lang)}</small>
                </button>
              )) : <span>{t(lang, 'noneFound')}</span>}
            </div>
          )}
        </div>
      )}
    </header>
  )
}

const COOKIE_CONSENT_KEY = 'aolwiki-cookie-consent'
export function CookieBanner() {
  const lang = useLang()
  const [visible, setVisible] = useState(false)
  useEffect(() => { setVisible(window.localStorage.getItem(COOKIE_CONSENT_KEY) === null) }, [])
  const choose = (choice: string) => { window.localStorage.setItem(COOKIE_CONSENT_KEY, choice); setVisible(false) }
  if (!visible) return null
  return (
    <aside className="cookie-banner" role="dialog" aria-label="Preferências de cookies">
      <div>
        <span className="eyebrow">{t(lang, 'cookiePrivacy')}</span>
        <h2>{t(lang, 'cookieTitle')}</h2>
        <p>{t(lang, 'cookieText')}</p>
      </div>
      <div className="cookie-actions">
        <button type="button" className="cookie-secondary" onClick={() => choose('rejected')}>{t(lang, 'rejectOptional')}</button>
        <button type="button" className="cookie-secondary" onClick={() => choose('necessary')}>{t(lang, 'onlyNecessary')}</button>
        <button type="button" className="gold-button" onClick={() => choose('all')}>{t(lang, 'acceptAll')}</button>
      </div>
    </aside>
  )
}

export function CategoryIcon({ category }: { category: WikiCategory }) {
  return category.icon_url ? <img className="category-icon" src={resolveIcon(category.icon_url)} alt="" loading="lazy" /> : null
}

function WikiSidebar({ categories, texts }: { categories: WikiCategory[]; texts: SiteTexts }) {
  const lang = useLang()
  const groups = groupCategories(categories, lang)
  return (
    <aside className="wiki-sidebar">
      <Link className="sidebar-home" to="/"><span className="home-glyph">⌂</span><span>{t(lang, 'wikiHome')}</span></Link>
      <div className="sidebar-menu">
        {groups.map((group) => (
          <details key={group.slug}>
            <summary><span>{texts.groupIcons?.[group.slug] && <img className="category-icon" src={resolveIcon(texts.groupIcons[group.slug])} alt="" />}{group.title}</span><span>⌄</span></summary>
            {isItemsGroup(group) ? (
              <div className="sidebar-subgroups">
                {itemSubgroups(group.categories, texts.itemSubgroups).map((sub) => (
                  <details key={sub.title} className="sidebar-subgroup">
                    <summary><span>{sub.icon && <img className="category-icon" src={resolveIcon(sub.icon)} alt="" />}{knownLabel(sub.title, lang)}</span><span>⌄</span></summary>
                    <div>{[...sub.categories].sort((a, b) => a.sort_order - b.sort_order).map((category) => <Link key={category.slug} to={categoryPath(category)}>{<CategoryIcon category={category} />}{categoryTitle(category, lang)}</Link>)}</div>
                  </details>
                ))}
              </div>
            ) : (
              <div>{[...group.categories].sort((a, b) => a.sort_order - b.sort_order).map((category) => <Link key={category.slug} to={categoryPath(category)}>{<CategoryIcon category={category} />}{categoryTitle(category, lang)}</Link>)}</div>
            )}
          </details>
        ))}
      </div>
      <div className="sidebar-note">
        <span>{texts.sidebarNoteTitle || t(lang, 'sidebarNoteTitle')}</span>
        <p>{texts.sidebarNote || t(lang, 'sidebarNote')}</p>
      </div>
    </aside>
  )
}

export function Layout({ children, data }: { children: ReactNode; data: PublicData }) {
  const lang = useLang()
  return (
    <>
      <Header entries={data.entries} settings={data.settings} texts={data.texts} categories={data.categories} />
      <div className="wiki-layout">
        <WikiSidebar categories={data.categories} texts={data.texts} />
        <main className="wiki-main">{children}</main>
      </div>
      <footer className="wiki-footer">
        <img className="footer-logo" src="https://www.adventureofliberty.com/assets/logo-aol-2026.webp" alt="Adventure of Liberty" />
        <span>{data.texts.footerLeft || `© ${data.settings?.site_title || 'Adventure of Liberty Wiki'}`}</span>
        <span>{data.texts.footerRight || t(lang, 'footerRight')}</span>
      </footer>
    </>
  )
}

function EmptyState({ category }: { category?: WikiCategory }) {
  const lang = useLang()
  return (
    <div className="empty-wiki">
      <div className="empty-glyph">✦</div>
      <h2>{category ? `${categoryTitle(category, lang)} ${t(lang, 'emptyTitle')}` : t(lang, 'storyStarts')}</h2>
      <p>{t(lang, 'emptyText')}</p>
      <span className="development-note">{t(lang, 'inDevelopment')}</span>
    </div>
  )
}

export function Home({ data }: { data: PublicData }) {
  const lang = useLang()
  const groups = groupCategories(data.categories, lang)
  const texts = data.texts
  const recent = data.entries.filter((e) => (e.summary || e.content || e.cover_image_url)).slice(0, 6)
  const hasReleases = data.entries.some((e) => e.category_slug === 'new-releases' || inferType(e) === 'evento')
  return (
    <div className="home-page">
      <section className="wiki-hero">
        <div className="hero-copy">
          <h1>{texts.heroTitle || 'Adventure of Liberty Wiki.'}</h1>
          <p>{texts.heroSubtitle || t(lang, 'heroSubtitle')}</p>
          <div className="hero-actions">
            <Link to="/encyclopedia" className="gold-button">{texts.heroButton1 || t(lang, 'exploreEncyclopedia')}</Link>
          </div>
        </div>
        <img className="hero-logo-small" src="https://www.adventureofliberty.com/assets/logo-aol-2026.webp" alt="Adventure of Liberty" />
      </section>
      <section className="home-content">
        <div className="section-heading">
          <div><span className="eyebrow">{t(lang, 'universeStructure')}</span><h2>{t(lang, 'encyclopedia')}</h2></div>
          <span className="muted-label">{data.categories.length} {t(lang, 'sections')} · {data.entries.length} {t(lang, 'articles')}</span>
        </div>
        <div className="group-grid">
          {groups.map((group, index) => (
            <Link to={`/encyclopedia#${group.slug}`} className="group-card" key={group.slug}>
              <span className="group-number">0{index + 1}</span>
              <h3>{group.title}</h3>
              <p>{group.categories.length} {t(lang, 'categoriesReady')}</p>
              <span className="group-arrow">↗</span>
            </Link>
          ))}
        </div>
        {recent.length > 0 && (
          <>
            <div className="section-heading home-recent-heading">
              <div><span className="eyebrow">{t(lang, 'recentlyUpdated')}</span><h2>{t(lang, 'latestRecords')}</h2></div>
            </div>
            <div className="entry-card-grid">
              {recent.map((entry) => <EntryCard key={entry.slug} entry={entry} />)}
            </div>
          </>
        )}
        <div className="home-columns">
          <div>
            <span className="eyebrow">{t(lang, 'news')}</span>
            <h2>{texts.homeNewsTitle || t(lang, 'nextChapter')}</h2>
            <p>{texts.homeNewsText || t(lang, 'newsText')}</p>
            {hasReleases ? <Link to="/new-releases" className="text-link">{t(lang, 'seeNews')} <span>→</span></Link> : <Link to="/encyclopedia" className="text-link">{t(lang, 'exploreEncyclopedia')} <span>→</span></Link>}
          </div>
          <div className="blueprint-card">
            <span>{t(lang, 'archive')}</span>
            <strong>{t(lang, 'worldBuilding')}</strong>
            <small>{data.categories.length} {t(lang, 'sections')} · {data.entries.length} {t(lang, 'articles')}</small>
          </div>
        </div>
      </section>
    </div>
  )
}

const GROUP_BANNERS = ['/assets/aol-encyclopedia-world.jpg', '/assets/aol-encyclopedia-items.jpg', '/assets/aol-encyclopedia-info.jpg']
export function Encyclopedia({ data }: { data: PublicData }) {
  const lang = useLang()
  const [order, setOrder] = useState<'padrao' | 'az' | 'za'>('padrao')
  const groups = groupCategories(data.categories, lang)
  const countFor = (slug: string) => data.entries.filter((e) => e.category_slug === slug || (e.metadata?.extraCategories ?? []).includes(slug)).length
  return (
    <div className="page-content">
      <div className="page-intro">
        <span className="eyebrow">{t(lang, 'referenceIndex')}</span>
        <h1>{t(lang, 'encyclopedia')}</h1>
        <p>{t(lang, 'encyclopediaIntro')}</p>
        <div className="sort-filter">
          <label>Ordenar seções
            <select value={order} onChange={(e) => setOrder(e.target.value as typeof order)}>
              <option value="az">Ordem alfabética (A–Z)</option>
              <option value="za">Ordem alfabética (Z–A)</option>
              <option value="padrao">Ordem da Wiki</option>
            </select>
          </label>
        </div>
      </div>
      <div className="encyclopedia-groups">
        {groups.map((group, index) => (
          <section id={group.slug} className="encyclopedia-group" key={group.slug}>
            <div className="encyclopedia-banner" style={{ backgroundImage: `url(${GROUP_BANNERS[index % GROUP_BANNERS.length]})` }}>
              <span>0{index + 1}</span>{data.texts.groupIcons?.[group.slug] && <img className="category-icon encyclopedia-group-icon" src={resolveIcon(data.texts.groupIcons[group.slug])} alt="" />}<h2>{group.title}</h2>
            </div>
            {isItemsGroup(group) ? (
              itemSubgroups(group.categories, data.texts.itemSubgroups).map((sub) => (
                <div key={sub.title} className="encyclopedia-subgroup">
                  <h3>{sub.icon && <img className="category-icon" src={resolveIcon(sub.icon)} alt="" />}{sub.title}</h3>
                  <div className="category-grid">
                    {(order === 'padrao' ? sub.categories : order === 'az'
                      ? sortPtBr(sub.categories, (c) => categoryTitle(c, lang))
                      : sortPtBr(sub.categories, (c) => categoryTitle(c, lang)).reverse()).map((category) => (
                      <Link className="category-link" key={category.slug} to={categoryPath(category)}>
                        <span>{categoryTitle(category, lang)}<small className="category-count">{countFor(category.slug)}</small></span><b>→</b>
                      </Link>
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <div className="category-grid">
                {(order === 'padrao' ? group.categories : order === 'az'
                  ? sortPtBr(group.categories, (c) => categoryTitle(c, lang))
                  : sortPtBr(group.categories, (c) => categoryTitle(c, lang)).reverse()).map((category) => (
                  <Link className="category-link" key={category.slug} to={categoryPath(category)}>
                    <span>{categoryTitle(category, lang)}<small className="category-count">{countFor(category.slug)}</small></span><b>→</b>
                  </Link>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  )
}

export function EntryCard({ entry: sourceEntry }: { entry: WikiEntry }) {
  const lang = useLang()
  const { entry } = useTranslatedEntry(sourceEntry, lang)
  const cover = entryCover(entry)
  return (
    <Link className="entry-card" to={`/entry/${entry.slug}`}>
      {cover ? <img src={cover} alt={entry.title} loading="lazy" /> : <span className="entry-card-placeholder">✦</span>}
      <span className="entry-card-body">
        <small>{typeLabel(inferType(entry), lang)}{entry.metadata?.level ? ` · ${t(lang, 'levelShort')} ${entry.metadata.level}` : ''}</small>
        <strong>{entry.title}</strong>
        <span>{entry.summary || t(lang, 'noSummary')}</span>
      </span>
    </Link>
  )
}

export function CategoryPage({ data }: { data: PublicData }) {
  const lang = useLang()
  const { slug = '' } = useParams()
  const category = getCategory(data.categories, slug)
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [classFilter, setClassFilter] = useState('')
  const [order, setOrder] = useState<'az' | 'za' | 'recentes'>('az')
  const known = data.categories.some((c) => c.slug === slug)
  const all = data.entries.filter((entry) => entry.category_slug === slug || (entry.metadata?.extraCategories ?? []).includes(slug))
  const types = useMemo(() => [...new Set(all.map((e) => inferType(e)))], [all])
  const filteredBase = all.filter((entry) => {
    if (classFilter && !tagList(entry.metadata ?? {}).some((tg) => tg.toLowerCase() === classFilter.toLowerCase())) return false
    if (typeFilter && inferType(entry) !== typeFilter) return false
    if (!query.trim()) return true
    const q = normalizeText(query)
    return normalizeText([entry.title, entry.summary, entry.content ?? '', entry.metadata?.tags ?? ''].join(' ')).includes(q)
  })
  const filtered = order === 'recentes' ? filteredBase
    : order === 'az' ? sortPtBr(filteredBase, (e) => e.title)
    : sortPtBr(filteredBase, (e) => e.title).reverse()
  if (!data.loading && data.categories.length && !known) return (<div className="page-content"><div className="empty-wiki"><h1>{t(lang, 'noneFound')}</h1><p><Link className="gold-button" to="/encyclopedia">{t(lang, 'encyclopedia')}</Link></p></div></div>)
  return (
    <div className="page-content">
      <div className="breadcrumb"><Link to="/encyclopedia">{t(lang, 'encyclopedia')}</Link><span>/</span>{groupLabel(category.group, lang)}<span>/</span>{categoryTitle(category, lang)}</div>
      <div className="page-intro compact">
        <span className="eyebrow">{groupLabel(category.group, lang)}</span>
        <h1 className="category-page-title"><CategoryIcon category={category} />{categoryTitle(category, lang)}</h1>
        <p>{category.description || `${t(lang, 'theSection')} ${categoryTitle(category, lang)} ${t(lang, 'sectionOf')}`}</p>
      </div>

      {slug === 'equipamentos-de-classes' && (
        <div className="class-filter-chips">
          <button type="button" className={!classFilter ? 'active' : ''} onClick={() => setClassFilter('')}>Ver todos</button>
          {data.entries.filter((e) => e.category_slug === 'classes').map((cls) => (
            <button key={cls.slug} type="button" className={classFilter === cls.title ? 'active' : ''} onClick={() => setClassFilter(cls.title)}>{cls.title}</button>
          ))}
        </div>
      )}
      {all.length > 0 && (
        <div className="category-tools">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`${t(lang, 'searchIn')} ${categoryTitle(category, lang)}...`} />
          {types.length > 1 && (
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="">{t(lang, 'allTypes')}</option>
              {types.map((tp) => <option key={tp} value={tp}>{typeLabel(tp, lang)}</option>)}
            </select>
          )}
          <select value={order} onChange={(e) => setOrder(e.target.value as typeof order)} aria-label="Ordenar">
            <option value="az">A–Z (alfabética)</option>
            <option value="za">Z–A</option>
            <option value="recentes">Mais recentes</option>
          </select>
          <span className="muted-label">{filtered.length} {t(lang, 'of')} {all.length}</span>
        </div>
      )}
      {data.loading ? <div className="empty-wiki"><p>{t(lang, 'loadingSection')}</p></div>
        : filtered.length ? <div className="entry-card-grid">{filtered.map((entry) => <EntryCard key={entry.slug} entry={entry} />)}</div>
        : all.length ? <div className="empty-wiki"><p>{t(lang, 'noneFound')}</p></div>
        : <EmptyState category={category} />}
    </div>
  )
}

export function TagPage({ data }: { data: PublicData }) {
  const lang = useLang()
  const { tag = '' } = useParams()
  const decoded = decodeURIComponent(tag)
  const entries = data.entries.filter((e) => tagList(e.metadata ?? {}).some((tg) => tg.toLowerCase() === decoded.toLowerCase()))
  return (
    <div className="page-content">
      <div className="breadcrumb"><Link to="/encyclopedia">{t(lang, 'encyclopedia')}</Link><span>/</span>Tag: {decoded}</div>
      <div className="page-intro compact"><span className="eyebrow">TAG</span><h1>{decoded}</h1><p>{entries.length} registro(s) com esta tag.</p></div>
      {entries.length ? <div className="entry-card-grid">{entries.map((entry) => <EntryCard key={entry.slug} entry={entry} />)}</div>
        : <div className="empty-wiki"><p>Nenhum registro com esta tag ainda.</p></div>}
      <p><Link className="gold-button" to="/category/equipamentos-de-classes">Ver todos os equipamentos de todas as classes</Link></p>
    </div>
  )
}

export function FilterPage({ data, kind }: { data: PublicData; kind: 'raridade' | 'rank' | 'tipo-arma' }) {
  const lang = useLang()
  const params = useParams()
  const value = decodeURIComponent(params.value ?? '')
  const entries = data.entries.filter((e) => kind === 'raridade'
    ? (e.metadata?.rarity ?? '').toLowerCase() === value.toLowerCase()
    : kind === 'rank'
      ? (e.metadata?.rankRequirement ?? '').toLowerCase() === value.toLowerCase()
      : (e.metadata?.weaponType ?? '').toLowerCase() === value.toLowerCase())
  const title = kind === 'raridade' ? `Raridade: ${value}` : kind === 'rank' ? `Itens de ${value}` : `Armas: ${value}`
  return (
    <div className="page-content">
      <div className="breadcrumb"><Link to="/encyclopedia">{t(lang, 'encyclopedia')}</Link><span>/</span>{title}</div>
      <div className="page-intro compact"><span className="eyebrow">{kind === 'raridade' ? 'RARIDADE' : kind === 'rank' ? 'RANK' : 'TIPO DE ARMA'}</span><h1>{value}</h1><p>{entries.length} item(ns) {kind === 'raridade' ? `com a raridade ${value}` : kind === 'rank' ? `que exigem ${value}` : `do tipo ${value}`}.</p></div>
      {entries.length ? <div className="entry-card-grid">{entries.map((entry) => <EntryCard key={entry.slug} entry={entry} />)}</div>
        : <div className="empty-wiki"><p>Nenhum item encontrado ainda.</p></div>}
    </div>
  )
}

export function Releases({ data }: { data: PublicData }) {
  const lang = useLang()
  const releases = data.entries.filter((entry) => entry.category_slug === 'new-releases' || inferType(entry) === 'evento')
  return (
    <div className="page-content">
      <div className="page-intro">
        <span className="eyebrow">{t(lang, 'updatesArchive')}</span>
        <h1>{t(lang, 'news')}</h1>
        <p>{t(lang, 'updatesIntro')}</p>
      </div>
      {releases.length ? <div className="entry-card-grid">{releases.map((entry) => <EntryCard key={entry.slug} entry={entry} />)}</div> : <EmptyState />}
    </div>
  )
}

function QuestDetails({ quest, entries }: { quest: QuestData; entries?: WikiEntry[] }) {
  const lang = useLang()
  const rewards: string[] = []
  if (quest.rewardsGold) rewards.push(`${quest.rewardsGold} ${t(lang, 'gold')}`)
  if (quest.rewardsXp) rewards.push(`${quest.rewardsXp} de XP`)
  if (quest.rewardsReputation) rewards.push(`${quest.rewardsReputation} ${t(lang, 'reputation')}${quest.rewardsFaction ? ` (${quest.rewardsFaction})` : ''}`)
  return (
    <div className="quest-details">
      {quest.requirements && <p><strong>{t(lang, 'requirements')}</strong> {quest.requirements}</p>}
      {quest.description && <RichText text={quest.description} entries={entries} />}
      {quest.howTo && <><h5>{t(lang, 'howToComplete')}</h5><RichText text={quest.howTo} entries={entries} /></>}
      {!!quest.items?.length && (
        <>
          <h5>{t(lang, 'requiredItems')}</h5>
          <ul className="quest-items">
            {quest.items.map((item, i) => (
              <li key={i}><EntryRef name={item.name} slug={item.slug} />{item.quantity ? ` x${item.quantity}` : ''}{item.source ? <span className="muted-note"> — {item.source}</span> : null}</li>
            ))}
          </ul>
        </>
      )}
      {(rewards.length > 0 || !!quest.rewardsItems?.length) && (
        <>
          <h5>{t(lang, 'rewards')}</h5>
          <ul className="quest-items">
            {rewards.map((r) => <li key={r}>{r}</li>)}
            {quest.rewardsItems?.map((item, i) => <li key={i}><EntryRef name={item.name} slug={item.slug} />{item.quantity ? ` x${item.quantity}` : ''}</li>)}
          </ul>
        </>
      )}
      {quest.repeatable && <p className="muted-note">{quest.repeatable}</p>}
      {!!quest.steps?.length && (
        <details className="skill-item quest-steps">
          <summary><b>+</b><span>Etapas da Quest</span><small>{quest.steps.length} {quest.steps.length === 1 ? 'etapa' : 'etapas'}</small></summary>
          <div className="skill-body">
            {quest.steps.map((step, index) => (
              <details key={`${step.title}-${index}`} className="skill-item quest-step">
                <summary><b>+</b><span>{step.title || `Etapa ${index + 1}`}</span></summary>
                <div className="skill-body">
                  {step.image && <figure className="article-photo"><img src={step.image} alt={step.title} loading="lazy" /></figure>}
                  {step.description && <RichText text={step.description} entries={entries} />}
                  <div className="aqw-info tutorial-info">
                    {step.map && <div><span>{t(lang, 'map')}</span><strong><LinkedText text={step.map} entries={entries} /></strong></div>}
                    {step.npc && <div><span>NPC</span><strong><LinkedText text={step.npc} entries={entries} /></strong></div>}
                    {step.rewards && <div><span>{t(lang, 'rewards')}</span><strong><LinkedText text={step.rewards} entries={entries} /></strong></div>}
                  </div>
                  {!!step.expandables?.length && step.expandables.map((exp, i) => (
                    <details key={`${exp.title}-${i}`} className="skill-item">
                      <summary><b>+</b><span>{exp.title}</span></summary>
                      <div className="skill-body">{exp.description && <RichText text={exp.description} entries={entries} />}</div>
                    </details>
                  ))}
                </div>
              </details>
            ))}
          </div>
        </details>
      )}
            {quest.slug && <Link className="text-link" to={`/entry/${quest.slug}`}>{t(lang, 'openQuest')} <span>→</span></Link>}
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="article-section"><h2>{title}</h2>{children}</section>
}

export function ArticleView({ entry: sourceEntry, categories, allEntries, coreOptions }: { entry: WikiEntry; categories: WikiCategory[]; allEntries?: WikiEntry[]; coreOptions?: CoreOption[] }) {
  const lang = useLang()
  const { entry, translating } = useTranslatedEntry(sourceEntry, lang)
  const meta = entry.metadata ?? {}
  const type = inferType(entry)
  const category = getCategory(categories, entry.category_slug)
  const variations = (meta.variations ?? []).filter((v) => v.image)
  const [activeVariation, setActiveVariation] = useState(0)
  const images = parseImages(meta, entry.cover_image_url)
  const mainImage = variations.length ? variations[Math.min(activeVariation, variations.length - 1)].image : entry.cover_image_url || images[0]
  const gallery = variations.length ? images : images.filter((img) => img !== mainImage)
  const tags = tagList(meta)
  const drops = meta.drops ?? []
  const normalDrops = drops.filter((d) => !d.temporaryQuest)
  const tempDrops = drops.filter((d) => d.temporaryQuest)

  const infoRows: { label: string; value: ReactNode }[] = []
  const row = (label: string, value: ReactNode) => { if (value !== undefined && value !== null && value !== '') infoRows.push({ label, value }) }
  row(t(lang, 'type'), <Link className="inline-entry-link" to={categoryPath(category)}>{typeLabel(type)}</Link>)
  row(t(lang, 'section'), <Link className="inline-entry-link" to={categoryPath(category)}>{<CategoryIcon category={category} />}{categoryTitle(category, lang)}</Link>)
  if (meta.npcTitle) row(t(lang, 'titleRole'), <LinkedText text={meta.npcTitle} entries={allEntries} />)
  if (meta.faction) row(t(lang, 'faction'), <CoreBadge name={meta.faction} kind="faction" coreOptions={coreOptions} />)
  if (meta.npcName) row('NPC', meta.npcSlug ? <EntryRef name={meta.npcName} slug={meta.npcSlug} /> : <LinkedText text={meta.npcName} entries={allEntries} />)
  if (meta.location) row(t(lang, 'location'), meta.locationSlug ? <EntryRef name={meta.location} slug={meta.locationSlug} /> : <LinkedText text={meta.location} entries={allEntries} />)
  if (meta.mapName) row(t(lang, 'map'), <LinkedText text={meta.mapName} entries={allEntries} />)
  row(t(lang, 'level'), meta.level)
  row(t(lang, 'levelRange'), meta.levelRange)
  if (meta.difficulty) row(t(lang, 'difficulty'), <Stars value={meta.difficulty} />)
  row(t(lang, 'hp'), meta.hp)
  row(t(lang, 'attack'), meta.attack)
  row(t(lang, 'defense'), meta.defense)
  row(t(lang, 'damage'), meta.damage)
  if (meta.attributes) row(t(lang, 'attributes'), <LinkedText text={meta.attributes} entries={allEntries} />)
  row('XP', meta.xp)
  row('Ouro', meta.gold)
  if (meta.element) row(t(lang, 'element'), <CoreBadge name={meta.element} kind="element" coreOptions={coreOptions} />)
  if (meta.weaknesses) row(t(lang, 'weaknesses'), <LinkedText text={meta.weaknesses} entries={allEntries} />)
  if (meta.resistances) row(t(lang, 'resistances'), <LinkedText text={meta.resistances} entries={allEntries} />)
  row('Respawn', meta.respawn)
  row(t(lang, 'levelRequired'), meta.levelRequired)
  if (meta.rankRequirement) row('Rank necessário', <Link className="inline-entry-link" to={`/rank/${encodeURIComponent(meta.rankRequirement)}`}>{meta.rankRequirement}</Link>)
  if (meta.rarity) row(t(lang, 'rarity'), <Link to={`/raridade/${encodeURIComponent(meta.rarity)}`} title={`Ver todos os itens ${meta.rarity}`}><CoreBadge name={meta.rarity} kind="rarity" coreOptions={coreOptions} /></Link>)
  row(t(lang, 'price'), meta.price)
  row(t(lang, 'sellback'), meta.sellback)
  if (meta.weapon) row(t(lang, 'weapon'), <LinkedText text={meta.weapon} entries={allEntries} />)
  if (meta.weaponType) row('Tipo de arma', <Link className="inline-entry-link" to={`/tipo-arma/${encodeURIComponent(meta.weaponType)}`}>{meta.weaponType}</Link>)
  row(t(lang, 'weaponDamage'), meta.weaponDamage)
  row(t(lang, 'statModel'), meta.statModel)
  row(t(lang, 'locationType'), meta.locationType)
  row(t(lang, 'access'), meta.accessCommand)
  row(t(lang, 'owner'), meta.owner)
  row(t(lang, 'eventDate'), meta.eventDate)
  row(t(lang, 'gender'), meta.gender)
  row(t(lang, 'speed'), meta.speed)
  if (meta.bonus) row(t(lang, 'bonus'), <LinkedText text={meta.bonus} entries={allEntries} />)
  for (const field of meta.customFields ?? []) if (field.name && field.value) row(field.name, <LinkedText text={field.value} entries={allEntries} />)

  return (
    <article className="wiki-article">
      <span className="eyebrow">{groupLabel(category.group, lang)} · {typeLabel(type, lang)}{translating ? ' · …' : ''}</span>
      <h1>{entry.title}</h1>
      {meta.npcTitle && <p className="article-subtitle">{meta.npcTitle}</p>}
      {entry.summary && <p className="article-summary">{entry.summary}</p>}

      <div className="article-main">
        {entry.content?.trim() ? (
          <details className="skill-item description-item" open>
            <summary><b>+</b><span>{t(lang, 'description')}</span></summary>
            <div className="skill-details article-content"><RichText text={entry.content} entries={allEntries} /></div>
          </details>
        ) : null}
        {infoRows.length > 0 && (
          <dl className="aqw-info">
            {infoRows.map((info) => (
              <div key={info.label}><dt>{info.label}:</dt><dd>{info.value}</dd></div>
            ))}
          </dl>
        )}
        {mainImage && (
          <details className="skill-item image-item">
            <summary><b>+</b><span>{t(lang, 'image')} — {entry.title}</span><small>{t(lang, 'clickToSee')}</small></summary>
            <figure className="article-photo">
              <img src={mainImage} alt={variations[activeVariation]?.alt || entry.title} />
              {variations.length > 1 && (
                <div className="variation-switcher">
                  <small>{t(lang, 'version')}</small>
                  <div>
                    {variations.map((variation, i) => (
                      <button key={`${variation.label}-${i}`} type="button" className={i === activeVariation ? 'active' : ''} onClick={() => setActiveVariation(i)}>
                        {variation.image && <img src={variation.image} alt="" />}<span>{variation.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {variations.length === 1 && variations[0].label && <figcaption>{variations[0].label}</figcaption>}
            </figure>
          </details>
        )}
      </div>
      <div className="article-sections">

          {!!meta.dialogue?.length && (
            <Section title={t(lang, 'dialogue')}>
              {meta.dialogue.map((block, i) => (
                <div className="dialogue-block" key={i}>
                  {block.condition && <small>{block.condition}</small>}
                  <RichText text={block.text} entries={allEntries} />
                </div>
              ))}
            </Section>
          )}

          {!!meta.npcButtons?.length && (
            <Section title={t(lang, 'options')}>
              <div className="npc-buttons">
                {meta.npcButtons.map((button, i) => button.slug
                  ? <Link key={i} className="gold-button" to={`/entry/${button.slug}`}>{button.label}</Link>
                  : <span key={i} className="gold-button npc-button-static" title={button.action || ''}>{button.label}</span>)}
              </div>
            </Section>
          )}

          {(() => {
            const linkedQuestEntries = (allEntries ?? []).filter((e) => inferType(e) === 'quest' && e.metadata?.questNpcSlug === entry.slug)
            const npcQuests = [
              ...(meta.quests ?? []).map((quest) => {
                const linked = quest.slug ? (allEntries ?? []).find((e) => e.slug === quest.slug) : undefined
                return linked?.metadata?.quest ? { ...linked.metadata.quest, ...quest, steps: quest.steps?.length ? quest.steps : linked.metadata.quest.steps } : quest
              }),
              ...linkedQuestEntries.filter((e) => !(meta.quests ?? []).some((q) => q.slug === e.slug)).map((e) => ({ ...(e.metadata?.quest ?? { name: e.title }), name: e.title, slug: e.slug })),
            ]
            return npcQuests.length ? (
            <Section title={t(lang, 'quests')}>
              <div className="quest-accordion">
                {npcQuests.map((quest, i) => (
                  <details key={i} className="quest-item">
                    <summary>
                      <span>{quest.name || `Quest ${i + 1}`}</span>
                      {quest.repeatable && <small>{quest.repeatable}</small>}
                      <b>⌄</b>
                    </summary>
                    <QuestDetails quest={quest} entries={allEntries} />
                    {quest.slug && <p><Link className="inline-entry-link" to={`/entry/${quest.slug}`}>Abrir página completa da quest →</Link></p>}
                  </details>
                ))}
              </div>
            </Section>
            ) : null
          })()}

          {type === 'quest' && meta.quest && (
            <Section title={t(lang, 'questDetails')}>
              {(meta.questNpc || meta.quest.location) && (
                <p>
                  {meta.questNpc && <>{t(lang, 'startsWith')} <EntryRef name={meta.questNpc} slug={meta.questNpcSlug} />. </>}
                  {meta.quest.location && <>{t(lang, 'location')}: {meta.quest.location}.</>}
                </p>
              )}
              <QuestDetails quest={{ ...meta.quest, slug: undefined }} entries={allEntries} />
              {(meta.previousQuest || meta.nextQuest) && (
                <p className="quest-chain">
                  {meta.previousQuest && <>← {t(lang, 'previous')} <EntryRef name={meta.previousQuest} slug={meta.previousQuestSlug} /> </>}
                  {meta.nextQuest && <>{t(lang, 'next')} <EntryRef name={meta.nextQuest} slug={meta.nextQuestSlug} /> →</>}
                </p>
              )}
            </Section>
          )}

          {!!meta.attacks?.length && (
            <Section title={t(lang, 'attacks')}>
              <div className="skill-accordion">
                {meta.attacks.map((attack, i) => (
                  <details key={i} className="skill-item">
                    <summary><b>+</b><span>{attack.name}</span>{(attack.damageMin || attack.damageMax) && <small>{t(lang, 'damage')} {attack.damageMin || '?'} – {attack.damageMax || '?'}</small>}</summary>
                    <div className="skill-details">
                      {(attack.damageMin || attack.damageMax) && <p><strong>{t(lang, 'damage')}:</strong> {attack.damageMin || '?'} – {attack.damageMax || '?'}</p>}
                      {attack.description && <RichText text={attack.description} entries={allEntries} />}
                    </div>
                  </details>
                ))}
              </div>
            </Section>
          )}

          {!!meta.skills?.length && (
            <Section title={t(lang, 'skills')}>
              <div className="skill-accordion">
                {meta.skills.map((skill, i) => (
                  <details key={i} className="skill-item">
                    <summary><b>+</b><span>{skill.name}</span>{skill.cost && <small>{skill.cost}</small>}</summary>
                    <div className="skill-details">
                      {skill.cost && <p><strong>{t(lang, 'cost')}:</strong> {skill.cost}</p>}
                      {skill.description && <RichText text={skill.description} entries={allEntries} />}
                    </div>
                  </details>
                ))}
              </div>
            </Section>
          )}

          {meta.behavior && <Section title={t(lang, 'behavior')}><RichText text={meta.behavior} entries={allEntries} /></Section>}
          {meta.howToObtain && <Section title={t(lang, 'howToObtain')}><RichText text={meta.howToObtain} entries={allEntries} /></Section>}
          {meta.howToReach && <Section title={t(lang, 'howToReach')}><RichText text={meta.howToReach} entries={allEntries} /></Section>}

          {normalDrops.length > 0 && (
            <Section title={t(lang, 'drops')}>
              <table className="wiki-table">
                <thead><tr><th>{t(lang, 'item')}</th><th>{t(lang, 'quantity')}</th><th>{t(lang, 'chance')}</th></tr></thead>
                <tbody>
                  {normalDrops.map((drop, i) => (
                    <tr key={i}><td><EntryRef name={drop.name} slug={drop.slug} />{drop.rare ? <span className="rare-badge">{t(lang, 'rare')}</span> : null}</td><td>{drop.quantity || '1'}</td><td>{drop.chance || '—'}</td></tr>
                  ))}
                </tbody>
              </table>
            </Section>
          )}
          {tempDrops.length > 0 && (
            <Section title={t(lang, 'tempDrops')}>
              <table className="wiki-table">
                <thead><tr><th>{t(lang, 'item')}</th><th>{t(lang, 'quantity')}</th><th>{t(lang, 'duringQuest')}</th></tr></thead>
                <tbody>
                  {tempDrops.map((drop, i) => (
                    <tr key={i}><td><EntryRef name={drop.name} slug={drop.slug} /></td><td>{drop.quantity || '1'}</td><td>{drop.temporaryQuest}</td></tr>
                  ))}
                </tbody>
              </table>
            </Section>
          )}

          {!!meta.shopItems?.length && (
            <Section title={meta.shopName ? `Loja — ${meta.shopName}` : 'Itens da loja'}>
              <ul className="linked-list">
                {meta.shopItems.map((item, i) => <li key={i}><EntryRef name={item.name} slug={item.slug} />{item.quantity ? ` — ${item.quantity}` : ''}{item.note ? <span className="muted-note"> · {item.note}</span> : null}</li>)}
              </ul>
              {meta.shopSlug && <Link className="text-link" to={`/entry/${meta.shopSlug}`}>{t(lang, 'openShop')} <span>→</span></Link>}
            </Section>
          )}

          {([
            [t(lang, 'monstersHere'), meta.linkedMonsters],
            [t(lang, 'npcsHere'), meta.linkedNpcs],
            [t(lang, 'questsHere'), meta.linkedQuests],
            [t(lang, 'shopsHere'), meta.linkedShops],
          ] as const).map(([title, list]) => list?.length ? (
            <Section key={title} title={title}>
              <ul className="linked-list">
                {list.map((item, i) => <li key={i}><EntryRef name={item.name} slug={item.slug} />{item.quantity ? ` x${item.quantity}` : ''}{item.note ? <span className="muted-note"> · {item.note}</span> : null}</li>)}
              </ul>
            </Section>
          ) : null)}

          {!!meta.locations?.length && (
            <Section title={t(lang, 'locations')}>
              <table className="wiki-table">
                <thead><tr><th>{t(lang, 'place')}</th><th>{t(lang, 'screen')}</th><th>{t(lang, 'quantity')}</th><th>{t(lang, 'observation')}</th></tr></thead>
                <tbody>
                  {meta.locations.map((loc, i) => (
                    <tr key={i}><td><EntryRef name={loc.name} slug={loc.slug} /></td><td>{loc.screen || '—'}</td><td>{loc.quantity || '—'}</td><td>{loc.note || ''}</td></tr>
                  ))}
                </tbody>
              </table>
            </Section>
          )}

          {gallery.length > 0 && (
            <Section title={t(lang, 'gallery')}>
              <div className="skill-accordion">
                {gallery.map((image, i) => (
                  <details key={`${image}-${i}`} className="skill-item image-item">
                    <summary><b>+</b><span>{meta.imageAlts?.[i] || `${t(lang, 'image')} ${i + 1} — ${entry.title}`}</span><small>{t(lang, 'clickToSee')}</small></summary>
                    <figure className="article-photo">
                      <img src={image} alt={meta.imageAlts?.[i] || `${entry.title} ${i + 1}`} loading="lazy" />
                    </figure>
                  </details>
                ))}
              </div>
            </Section>
          )}

          {meta.specialEffects && <Section title={t(lang, 'specialEffects')}><RichText text={meta.specialEffects} entries={allEntries} /></Section>}
          {(meta.notes || !!meta.notesList?.length) && (
            <Section title={t(lang, 'notes')}>
              {meta.notes && <RichText text={meta.notes} entries={allEntries} />}
              {!!meta.notesList?.length && (
                <ul className="linked-list">
                  {meta.notesList.map((item, i) => <li key={i}><EntryRef name={item.name} slug={item.slug} />{item.note ? <span className="muted-note"> · {item.note}</span> : null}</li>)}
                </ul>
              )}
            </Section>
          )}
          {meta.curiosities && <Section title={t(lang, 'curiosities')}><RichText text={meta.curiosities} entries={allEntries} /></Section>}

          {!!meta.seeAlso?.length && (
            <Section title={t(lang, 'seeAlso')}>
              <ul className="linked-list">
                {meta.seeAlso.map((item, i) => <li key={i}><EntryRef name={item.name} slug={item.slug} />{item.note ? <span className="muted-note"> · {item.note}</span> : null}</li>)}
              </ul>
            </Section>
          )}



          {(meta.requirements || meta.rankRequirement) && (
            <Section title="Requisitos">
              <RichText text={meta.requirements || meta.rankRequirement || ''} entries={allEntries} />
            </Section>
          )}
          {type === 'classe' && (() => {
            const setPieces = (allEntries ?? []).filter((e) => e.category_slug === 'equipamentos-de-classes' && tagList(e.metadata ?? {}).some((tg) => tg.toLowerCase() === entry.title.toLowerCase()))
            return (
              <Section title={`Equipamentos de Classes — conjunto do ${entry.title}`}>
                {setPieces.length
                  ? <div className="entry-card-grid">{setPieces.map((piece) => <EntryCard key={piece.slug} entry={piece} />)}</div>
                  : <p className="muted-note">Nenhuma parte do conjunto cadastrada ainda.</p>}
                <p><Link className="gold-button" to="/category/equipamentos-de-classes">Ver todos os equipamentos de todas as classes</Link></p>
              </Section>
            )
          })()}
          {tags.length > 0 && <p className="article-tags">{tags.map((tag) => <Link key={tag} to={`/tag/${encodeURIComponent(tag)}`} title={`Ver tudo com a tag ${tag}`}><CoreBadge name={tag} kind="tag" coreOptions={coreOptions} /></Link>)}</p>}
          {entry.updated_at && <p className="article-updated">{t(lang, 'lastUpdate')} {formatDate(entry.updated_at)}</p>}
      </div>
    </article>
  )
}

export function EntryPage({ data }: { data: PublicData }) {
  const lang = useLang()
  const { slug = '' } = useParams()
  const entry = data.entries.find((item) => item.slug === slug)
  if (data.loading) return <div className="page-content"><div className="empty-wiki"><p>{t(lang, 'loading')}</p></div></div>
  if (!entry) {
    return (
      <div className="page-content">
        <div className="breadcrumb"><Link to="/encyclopedia">{t(lang, 'encyclopedia')}</Link><span>/</span>{t(lang, 'record')}</div>
        <EmptyState />
      </div>
    )
  }
  const category = getCategory(data.categories, entry.category_slug)
  return (
    <div className="page-content article-page">
      <div className="breadcrumb">
        <Link to="/">AOL Wiki</Link><span>»</span>
        <Link to="/encyclopedia">{groupLabel(category.group, lang)}</Link><span>»</span>
        <Link to={categoryPath(category)}>{<CategoryIcon category={category} />}{categoryTitle(category, lang)}</Link><span>»</span>{entry.title}
      </div>
      <ArticleView entry={entry} categories={data.categories} allEntries={data.entries} coreOptions={data.coreOptions} />
    </div>
  )
}
