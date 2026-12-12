import { FormEvent, type ReactNode, useEffect, useMemo, useState } from 'react'
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom'
import type { CoreOption, QuestData, SiteTexts, WikiCategory, WikiEntry, WikiSettings } from './types'
import {
  CoreBadge, EntryRef, LinkedText, RichText, Stars, categoryPath, categoryTitle, entryCover, formatDate, getCategory,
  groupCategories, groupLabel, inferType, parseImages, tagList, typeLabel,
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

export function Header({ entries, settings, texts }: { entries: WikiEntry[]; settings: WikiSettings | null; texts: SiteTexts }) {
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const q = query.trim().toLowerCase()
  const results = q
    ? entries.filter((entry) => {
        const haystack = [entry.title, entry.summary, entry.metadata?.tags ?? '', typeLabel(inferType(entry)), entry.category_slug].join(' ').toLowerCase()
        return haystack.includes(q)
      }).slice(0, 8)
    : []
  const go = (event: FormEvent) => {
    event.preventDefault()
    if (results[0]) navigate(`/entry/${results[0].slug}`)
    setSearchOpen(false)
  }
  return (
    <header className="wiki-header">
      <div className="header-inner">
        <Link to="/" className="wiki-brand"><img src={settings?.logo_url || 'https://qwvrpqcdwshxokknyicp.supabase.co/storage/v1/object/public/wiki-media/branding/logo-aol.webp'} alt={settings?.site_title || 'Adventure of Liberty'} /></Link>
        <nav className="top-nav">
          <NavLink to="/">Início</NavLink>
          <NavLink to="/encyclopedia">Enciclopédia</NavLink>
          <NavLink to="/new-releases">Novidades</NavLink>
          <a href={texts.mainSiteUrl || 'https://adventureofliberty.com/'} target="_blank" rel="noreferrer">{texts.mainSiteLabel || 'Site Oficial'} ↗</a>
        </nav>
        <div className="header-tools">
          <button className="search-trigger" onClick={() => setSearchOpen((open) => !open)} aria-expanded={searchOpen}>Buscar <span>⌄</span></button>
        </div>
      </div>
      {searchOpen && (
        <div className="search-panel">
          <form onSubmit={go}>
            <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar mob, NPC, item, quest, localização..." />
            <button>Buscar</button>
          </form>
          {q && (
            <div className="search-results">
              {results.length ? results.map((entry) => (
                <button key={entry.slug} onClick={() => { navigate(`/entry/${entry.slug}`); setSearchOpen(false) }}>
                  <span>{entry.title}</span><small>{typeLabel(inferType(entry))}</small>
                </button>
              )) : <span>Nenhum artigo encontrado.</span>}
            </div>
          )}
        </div>
      )}
    </header>
  )
}

const COOKIE_CONSENT_KEY = 'aolwiki-cookie-consent'
export function CookieBanner() {
  const [visible, setVisible] = useState(false)
  useEffect(() => { setVisible(window.localStorage.getItem(COOKIE_CONSENT_KEY) === null) }, [])
  const choose = (choice: string) => { window.localStorage.setItem(COOKIE_CONSENT_KEY, choice); setVisible(false) }
  if (!visible) return null
  return (
    <aside className="cookie-banner" role="dialog" aria-label="Preferências de cookies">
      <div>
        <span className="eyebrow">SUA PRIVACIDADE</span>
        <h2>Cookies e tecnologias semelhantes</h2>
        <p>Usamos cookies essenciais para manter a AOL Wiki funcionando e, somente com sua autorização, tecnologias opcionais para entender o uso do site e melhorar sua experiência.</p>
      </div>
      <div className="cookie-actions">
        <button type="button" className="cookie-secondary" onClick={() => choose('rejected')}>Recusar não essenciais</button>
        <button type="button" className="cookie-secondary" onClick={() => choose('necessary')}>Somente necessários</button>
        <button type="button" className="gold-button" onClick={() => choose('all')}>Aceitar todos</button>
      </div>
    </aside>
  )
}

function WikiSidebar({ categories, texts }: { categories: WikiCategory[]; texts: SiteTexts }) {
  const groups = groupCategories(categories)
  return (
    <aside className="wiki-sidebar">
      <Link className="sidebar-home" to="/"><span className="home-glyph">⌂</span><span>Início da Wiki</span></Link>
      <div className="sidebar-menu">
        {groups.map((group) => (
          <details key={group.slug}>
            <summary>{group.title}<span>⌄</span></summary>
            <div>{group.categories.map((category) => <Link key={category.slug} to={categoryPath(category)}>{categoryTitle(category)}</Link>)}</div>
          </details>
        ))}
      </div>
      <div className="sidebar-note">
        <span>{texts.sidebarNoteTitle || 'A AOL WIKI'}</span>
        <p>{texts.sidebarNote || 'O arquivo vivo do universo de Adventure of Liberty.'}</p>
      </div>
    </aside>
  )
}

export function Layout({ children, data }: { children: ReactNode; data: PublicData }) {
  return (
    <>
      <Header entries={data.entries} settings={data.settings} texts={data.texts} />
      <div className="wiki-layout">
        <WikiSidebar categories={data.categories} texts={data.texts} />
        <main className="wiki-main">{children}</main>
      </div>
      <footer className="wiki-footer">
        <img className="footer-logo" src={data.settings?.logo_url || 'https://qwvrpqcdwshxokknyicp.supabase.co/storage/v1/object/public/wiki-media/branding/logo-aol.webp'} alt="Adventure of Liberty" />
        <span>{data.texts.footerLeft || `© ${data.settings?.site_title || 'Adventure of Liberty Wiki'}`}</span>
        <span>{data.texts.footerRight || 'Uma enciclopédia construída pela comunidade.'}</span>
      </footer>
    </>
  )
}

function EmptyState({ category }: { category?: WikiCategory }) {
  return (
    <div className="empty-wiki">
      <div className="empty-glyph">✦</div>
      <h2>{category ? `${categoryTitle(category)} ainda está vazio.` : 'A história começa aqui.'}</h2>
      <p>Esta seção já está criada na AOL Wiki, mas ainda não possui registros. Use o painel administrativo para adicionar o primeiro conteúdo.</p>
      <span className="development-note">Em desenvolvimento.</span>
    </div>
  )
}

export function Home({ data }: { data: PublicData }) {
  const groups = groupCategories(data.categories)
  const texts = data.texts
  const recent = data.entries.slice(0, 6)
  return (
    <div className="home-page">
      <section className="wiki-hero">
        <div className="hero-wallpaper" />
        <div className="hero-copy">
          <span className="eyebrow">{texts.heroEyebrow || 'A ENCICLOPÉDIA OFICIAL'}</span>
          <h1>{texts.heroTitle || 'Adventure of Liberty Wiki.'}</h1>
          <p>{texts.heroSubtitle || data.settings?.site_description || 'O arquivo vivo do mundo, dos itens e das histórias de Adventure of Liberty.'}</p>
          <div className="hero-actions">
            <Link to="/encyclopedia" className="gold-button">{texts.heroButton1 || 'Explorar enciclopédia'}</Link>
            <Link to="/new-releases" className="light-button">{texts.heroButton2 || 'Ver novidades'} <span>→</span></Link>
          </div>
        </div>
        <img className="hero-logo" src="https://qwvrpqcdwshxokknyicp.supabase.co/storage/v1/object/public/wiki-media/branding/logo-aol.webp" alt="Adventure of Liberty" />
      </section>
      <section className="home-content">
        <div className="section-heading">
          <div><span className="eyebrow">A estrutura do universo</span><h2>Enciclopédia</h2></div>
          <span className="muted-label">{data.categories.length} seções · {data.entries.length} artigos</span>
        </div>
        <div className="group-grid">
          {groups.map((group, index) => (
            <Link to={`/encyclopedia#${group.slug}`} className="group-card" key={group.slug}>
              <span className="group-number">0{index + 1}</span>
              <h3>{group.title}</h3>
              <p>{group.categories.length} categorias prontas para receber conteúdo.</p>
              <span className="group-arrow">↗</span>
            </Link>
          ))}
        </div>
        {recent.length > 0 && (
          <>
            <div className="section-heading home-recent-heading">
              <div><span className="eyebrow">Atualizado recentemente</span><h2>Últimos registros</h2></div>
            </div>
            <div className="entry-card-grid">
              {recent.map((entry) => <EntryCard key={entry.slug} entry={entry} />)}
            </div>
          </>
        )}
        <div className="home-columns">
          <div>
            <span className="eyebrow">Novidades</span>
            <h2>{texts.homeNewsTitle || 'O próximo capítulo começa aqui.'}</h2>
            <p>{texts.homeNewsText || 'Quando a equipe publicar atualizações, elas aparecerão nesta área. A base já está pronta para abrigar lançamentos e notas do mundo.'}</p>
            <Link to="/new-releases" className="text-link">Ver novidades <span>→</span></Link>
          </div>
          <div className="blueprint-card">
            <span>ARQUIVO AOL</span>
            <strong>MUNDO<br /><em>EM CONSTRUÇÃO</em></strong>
            <small>{data.categories.length} seções · {data.entries.length} artigos</small>
          </div>
        </div>
      </section>
    </div>
  )
}

const GROUP_BANNERS = ['/assets/aol-encyclopedia-world.jpg', '/assets/aol-encyclopedia-items.jpg', '/assets/aol-encyclopedia-info.jpg']
export function Encyclopedia({ data }: { data: PublicData }) {
  const groups = groupCategories(data.categories)
  const countFor = (slug: string) => data.entries.filter((e) => e.category_slug === slug).length
  return (
    <div className="page-content">
      <div className="page-intro">
        <span className="eyebrow">ÍNDICE DE REFERÊNCIA</span>
        <h1>Enciclopédia</h1>
        <p>Explore a estrutura de referência do universo AOL. Todas as seções podem ser preenchidas pelo painel administrativo.</p>
      </div>
      <div className="encyclopedia-groups">
        {groups.map((group, index) => (
          <section id={group.slug} className="encyclopedia-group" key={group.slug}>
            <div className="encyclopedia-banner" style={{ backgroundImage: `url(${GROUP_BANNERS[index % GROUP_BANNERS.length]})` }}>
              <span>0{index + 1}</span><h2>{group.title}</h2>
            </div>
            <div className="category-grid">
              {group.categories.map((category) => (
                <Link className="category-link" key={category.slug} to={categoryPath(category)}>
                  <span>{categoryTitle(category)}{countFor(category.slug) > 0 && <small className="category-count">{countFor(category.slug)}</small>}</span><b>→</b>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}

export function EntryCard({ entry }: { entry: WikiEntry }) {
  const cover = entryCover(entry)
  return (
    <Link className="entry-card" to={`/entry/${entry.slug}`}>
      {cover ? <img src={cover} alt="" loading="lazy" /> : <span className="entry-card-placeholder">✦</span>}
      <span className="entry-card-body">
        <small>{typeLabel(inferType(entry))}{entry.metadata?.level ? ` · Nv. ${entry.metadata.level}` : ''}</small>
        <strong>{entry.title}</strong>
        <span>{entry.summary || 'Sem resumo.'}</span>
      </span>
    </Link>
  )
}

export function CategoryPage({ data }: { data: PublicData }) {
  const { slug = '' } = useParams()
  const category = getCategory(data.categories, slug)
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const all = data.entries.filter((entry) => entry.category_slug === slug)
  const types = useMemo(() => [...new Set(all.map((e) => inferType(e)))], [all])
  const filtered = all.filter((entry) => {
    if (typeFilter && inferType(entry) !== typeFilter) return false
    if (!query.trim()) return true
    const q = query.toLowerCase()
    return [entry.title, entry.summary, entry.metadata?.tags ?? ''].join(' ').toLowerCase().includes(q)
  })
  return (
    <div className="page-content">
      <div className="breadcrumb"><Link to="/encyclopedia">Enciclopédia</Link><span>/</span>{groupLabel(category.group)}<span>/</span>{categoryTitle(category)}</div>
      <div className="page-intro compact">
        <span className="eyebrow">{groupLabel(category.group)}</span>
        <h1>{categoryTitle(category)}</h1>
        <p>{category.description || `A seção de ${categoryTitle(category)} da AOL Wiki.`}</p>
      </div>
      {all.length > 0 && (
        <div className="category-tools">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Buscar em ${categoryTitle(category)}...`} />
          {types.length > 1 && (
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="">Todos os tipos</option>
              {types.map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}
            </select>
          )}
          <span className="muted-label">{filtered.length} de {all.length}</span>
        </div>
      )}
      {data.loading ? <div className="empty-wiki"><p>Carregando registros desta seção…</p></div>
        : filtered.length ? <div className="entry-card-grid">{filtered.map((entry) => <EntryCard key={entry.slug} entry={entry} />)}</div>
        : all.length ? <div className="empty-wiki"><p>Nenhum registro encontrado com esse filtro.</p></div>
        : <EmptyState category={category} />}
    </div>
  )
}

export function Releases({ data }: { data: PublicData }) {
  const releases = data.entries.filter((entry) => entry.category_slug === 'new-releases' || inferType(entry) === 'evento')
  return (
    <div className="page-content">
      <div className="page-intro">
        <span className="eyebrow">ARQUIVO DE ATUALIZAÇÕES</span>
        <h1>Novidades</h1>
        <p>Atualizações e registros de Adventure of Liberty.</p>
      </div>
      {releases.length ? <div className="entry-card-grid">{releases.map((entry) => <EntryCard key={entry.slug} entry={entry} />)}</div> : <EmptyState />}
    </div>
  )
}

function QuestDetails({ quest, entries }: { quest: QuestData; entries?: WikiEntry[] }) {
  const rewards: string[] = []
  if (quest.rewardsGold) rewards.push(`${quest.rewardsGold} de ouro`)
  if (quest.rewardsXp) rewards.push(`${quest.rewardsXp} de XP`)
  if (quest.rewardsReputation) rewards.push(`${quest.rewardsReputation} de reputação${quest.rewardsFaction ? ` (${quest.rewardsFaction})` : ''}`)
  return (
    <div className="quest-details">
      {quest.requirements && <p><strong>Requisitos:</strong> {quest.requirements}</p>}
      {quest.description && <RichText text={quest.description} entries={entries} />}
      {quest.howTo && <><h5>Como concluir</h5><RichText text={quest.howTo} entries={entries} /></>}
      {!!quest.items?.length && (
        <>
          <h5>Itens necessários</h5>
          <ul className="quest-items">
            {quest.items.map((item, i) => (
              <li key={i}><EntryRef name={item.name} slug={item.slug} />{item.quantity ? ` x${item.quantity}` : ''}{item.source ? <span className="muted-note"> — {item.source}</span> : null}</li>
            ))}
          </ul>
        </>
      )}
      {(rewards.length > 0 || !!quest.rewardsItems?.length) && (
        <>
          <h5>Recompensas</h5>
          <ul className="quest-items">
            {rewards.map((r) => <li key={r}>{r}</li>)}
            {quest.rewardsItems?.map((item, i) => <li key={i}><EntryRef name={item.name} slug={item.slug} />{item.quantity ? ` x${item.quantity}` : ''}</li>)}
          </ul>
        </>
      )}
      {quest.repeatable && <p className="muted-note">{quest.repeatable}</p>}
      {quest.slug && <Link className="text-link" to={`/entry/${quest.slug}`}>Abrir página da quest <span>→</span></Link>}
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="article-section"><h2>{title}</h2>{children}</section>
}

export function ArticleView({ entry, categories, allEntries, coreOptions }: { entry: WikiEntry; categories: WikiCategory[]; allEntries?: WikiEntry[]; coreOptions?: CoreOption[] }) {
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
  row('Tipo', typeLabel(type))
  row('Seção', <Link className="inline-entry-link" to={categoryPath(category)}>{categoryTitle(category)}</Link>)
  if (meta.npcTitle) row('Título / Cargo', <LinkedText text={meta.npcTitle} entries={allEntries} />)
  if (meta.faction) row('Facção', <CoreBadge name={meta.faction} kind="faction" coreOptions={coreOptions} />)
  if (meta.location) row('Localização', meta.locationSlug ? <EntryRef name={meta.location} slug={meta.locationSlug} /> : <LinkedText text={meta.location} entries={allEntries} />)
  if (meta.mapName) row('Mapa', <LinkedText text={meta.mapName} entries={allEntries} />)
  row('Nível', meta.level)
  row('Faixa de nível', meta.levelRange)
  if (meta.difficulty) row('Dificuldade', <Stars value={meta.difficulty} />)
  row('HP (vida)', meta.hp)
  row('Ataque', meta.attack)
  row('Defesa', meta.defense)
  row('Dano', meta.damage)
  if (meta.attributes) row('Atributos', <LinkedText text={meta.attributes} entries={allEntries} />)
  row('XP', meta.xp)
  row('Ouro', meta.gold)
  if (meta.element) row('Elemento', <CoreBadge name={meta.element} kind="element" coreOptions={coreOptions} />)
  if (meta.weaknesses) row('Fraquezas', <LinkedText text={meta.weaknesses} entries={allEntries} />)
  if (meta.resistances) row('Resistências', <LinkedText text={meta.resistances} entries={allEntries} />)
  row('Respawn', meta.respawn)
  row('Nível necessário', meta.levelRequired)
  if (meta.rarity) row('Raridade', <CoreBadge name={meta.rarity} kind="rarity" coreOptions={coreOptions} />)
  row('Preço', meta.price)
  row('Venda', meta.sellback)
  if (meta.weapon) row('Arma', <LinkedText text={meta.weapon} entries={allEntries} />)
  row('Dano da arma', meta.weaponDamage)
  row('Modelo de atributos', meta.statModel)
  row('Tipo de local', meta.locationType)
  row('Acesso / comando', meta.accessCommand)
  row('Dono / responsável', meta.owner)
  row('Data do evento', meta.eventDate)
  row('Gênero / versão', meta.gender)
  for (const field of meta.customFields ?? []) if (field.name && field.value) row(field.name, <LinkedText text={field.value} entries={allEntries} />)

  return (
    <article className="wiki-article">
      <span className="eyebrow">{groupLabel(category.group)} · {typeLabel(type)}</span>
      <h1>{entry.title}</h1>
      {meta.npcTitle && <p className="article-subtitle">{meta.npcTitle}</p>}
      {entry.summary && <p className="article-summary">{entry.summary}</p>}

      <div className="article-main">
        {entry.content?.trim() ? (
          <details className="skill-item description-item" open>
            <summary><b>+</b><span>Descrição</span></summary>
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
            <summary><b>+</b><span>Imagem — {entry.title}</span><small>clique para ver</small></summary>
            <figure className="article-photo">
              <img src={mainImage} alt={variations[activeVariation]?.alt || entry.title} />
              {variations.length > 1 && (
                <div className="variation-switcher">
                  <small>VERSÃO</small>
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
            <Section title="Diálogo">
              {meta.dialogue.map((block, i) => (
                <div className="dialogue-block" key={i}>
                  {block.condition && <small>{block.condition}</small>}
                  <RichText text={block.text} entries={allEntries} />
                </div>
              ))}
            </Section>
          )}

          {!!meta.npcButtons?.length && (
            <Section title="Opções">
              <div className="npc-buttons">
                {meta.npcButtons.map((button, i) => button.slug
                  ? <Link key={i} className="gold-button" to={`/entry/${button.slug}`}>{button.label}</Link>
                  : <span key={i} className="gold-button npc-button-static" title={button.action || ''}>{button.label}</span>)}
              </div>
            </Section>
          )}

          {!!meta.quests?.length && (
            <Section title="Quests">
              <div className="quest-accordion">
                {meta.quests.map((quest, i) => (
                  <details key={i} className="quest-item">
                    <summary>
                      <span>{quest.name || `Quest ${i + 1}`}</span>
                      {quest.repeatable && <small>{quest.repeatable}</small>}
                      <b>⌄</b>
                    </summary>
                    <QuestDetails quest={quest} entries={allEntries} />
                  </details>
                ))}
              </div>
            </Section>
          )}

          {type === 'quest' && meta.quest && (
            <Section title="Detalhes da quest">
              {(meta.questNpc || meta.quest.location) && (
                <p>
                  {meta.questNpc && <>Começa com: <EntryRef name={meta.questNpc} slug={meta.questNpcSlug} />. </>}
                  {meta.quest.location && <>Local: {meta.quest.location}.</>}
                </p>
              )}
              <QuestDetails quest={{ ...meta.quest, slug: undefined }} entries={allEntries} />
              {(meta.previousQuest || meta.nextQuest) && (
                <p className="quest-chain">
                  {meta.previousQuest && <>← Anterior: <EntryRef name={meta.previousQuest} slug={meta.previousQuestSlug} /> </>}
                  {meta.nextQuest && <>Próxima: <EntryRef name={meta.nextQuest} slug={meta.nextQuestSlug} /> →</>}
                </p>
              )}
            </Section>
          )}

          {!!meta.attacks?.length && (
            <Section title="Ataques">
              <div className="skill-accordion">
                {meta.attacks.map((attack, i) => (
                  <details key={i} className="skill-item">
                    <summary><b>+</b><span>{attack.name}</span>{(attack.damageMin || attack.damageMax) && <small>Dano {attack.damageMin || '?'} – {attack.damageMax || '?'}</small>}</summary>
                    <div className="skill-details">
                      {(attack.damageMin || attack.damageMax) && <p><strong>Dano:</strong> {attack.damageMin || '?'} – {attack.damageMax || '?'}</p>}
                      {attack.description && <RichText text={attack.description} entries={allEntries} />}
                    </div>
                  </details>
                ))}
              </div>
            </Section>
          )}

          {!!meta.skills?.length && (
            <Section title="Habilidades">
              <div className="skill-accordion">
                {meta.skills.map((skill, i) => (
                  <details key={i} className="skill-item">
                    <summary><b>+</b><span>{skill.name}</span>{skill.cost && <small>{skill.cost}</small>}</summary>
                    <div className="skill-details">
                      {skill.cost && <p><strong>Custo:</strong> {skill.cost}</p>}
                      {skill.description && <RichText text={skill.description} entries={allEntries} />}
                    </div>
                  </details>
                ))}
              </div>
            </Section>
          )}

          {meta.behavior && <Section title="Comportamento"><RichText text={meta.behavior} entries={allEntries} /></Section>}
          {meta.howToObtain && <Section title="Como obter"><RichText text={meta.howToObtain} entries={allEntries} /></Section>}
          {meta.howToReach && <Section title="Como chegar"><RichText text={meta.howToReach} entries={allEntries} /></Section>}

          {normalDrops.length > 0 && (
            <Section title="Drops">
              <table className="wiki-table">
                <thead><tr><th>Item</th><th>Qtd.</th><th>Chance</th></tr></thead>
                <tbody>
                  {normalDrops.map((drop, i) => (
                    <tr key={i}><td><EntryRef name={drop.name} slug={drop.slug} />{drop.rare ? <span className="rare-badge">RARO</span> : null}</td><td>{drop.quantity || '1'}</td><td>{drop.chance || '—'}</td></tr>
                  ))}
                </tbody>
              </table>
            </Section>
          )}
          {tempDrops.length > 0 && (
            <Section title="Drops temporários">
              <table className="wiki-table">
                <thead><tr><th>Item</th><th>Qtd.</th><th>Durante a quest</th></tr></thead>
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
              {meta.shopSlug && <Link className="text-link" to={`/entry/${meta.shopSlug}`}>Abrir página da loja <span>→</span></Link>}
            </Section>
          )}

          {([
            ['Monstros neste local', meta.linkedMonsters],
            ['NPCs neste local', meta.linkedNpcs],
            ['Quests neste local', meta.linkedQuests],
            ['Lojas neste local', meta.linkedShops],
          ] as const).map(([title, list]) => list?.length ? (
            <Section key={title} title={title}>
              <ul className="linked-list">
                {list.map((item, i) => <li key={i}><EntryRef name={item.name} slug={item.slug} />{item.quantity ? ` x${item.quantity}` : ''}{item.note ? <span className="muted-note"> · {item.note}</span> : null}</li>)}
              </ul>
            </Section>
          ) : null)}

          {!!meta.locations?.length && (
            <Section title="Localizações">
              <table className="wiki-table">
                <thead><tr><th>Local</th><th>Tela / área</th><th>Qtd.</th><th>Observação</th></tr></thead>
                <tbody>
                  {meta.locations.map((loc, i) => (
                    <tr key={i}><td><EntryRef name={loc.name} slug={loc.slug} /></td><td>{loc.screen || '—'}</td><td>{loc.quantity || '—'}</td><td>{loc.note || ''}</td></tr>
                  ))}
                </tbody>
              </table>
            </Section>
          )}

          {gallery.length > 0 && (
            <Section title="Galeria">
              <div className="skill-accordion">
                {gallery.map((image, i) => (
                  <details key={`${image}-${i}`} className="skill-item image-item">
                    <summary><b>+</b><span>{meta.imageAlts?.[i] || `Imagem ${i + 1} — ${entry.title}`}</span><small>clique para ver</small></summary>
                    <figure className="article-photo">
                      <img src={image} alt={meta.imageAlts?.[i] || `${entry.title} ${i + 1}`} loading="lazy" />
                    </figure>
                  </details>
                ))}
              </div>
            </Section>
          )}

          {meta.specialEffects && <Section title="Efeitos especiais"><RichText text={meta.specialEffects} entries={allEntries} /></Section>}
          {(meta.notes || !!meta.notesList?.length) && (
            <Section title="Notas">
              {meta.notes && <RichText text={meta.notes} entries={allEntries} />}
              {!!meta.notesList?.length && (
                <ul className="linked-list">
                  {meta.notesList.map((item, i) => <li key={i}><EntryRef name={item.name} slug={item.slug} />{item.note ? <span className="muted-note"> · {item.note}</span> : null}</li>)}
                </ul>
              )}
            </Section>
          )}
          {meta.curiosities && <Section title="Curiosidades"><RichText text={meta.curiosities} entries={allEntries} /></Section>}

          {!!meta.seeAlso?.length && (
            <Section title="Veja também">
              <ul className="linked-list">
                {meta.seeAlso.map((item, i) => <li key={i}><EntryRef name={item.name} slug={item.slug} />{item.note ? <span className="muted-note"> · {item.note}</span> : null}</li>)}
              </ul>
            </Section>
          )}

          {tags.length > 0 && <p className="article-tags">{tags.map((tag) => <span key={tag}><CoreBadge name={tag} kind="tag" coreOptions={coreOptions} /></span>)}</p>}
          {entry.updated_at && <p className="article-updated">Última atualização: {formatDate(entry.updated_at)}</p>}
      </div>
    </article>
  )
}

export function EntryPage({ data }: { data: PublicData }) {
  const { slug = '' } = useParams()
  const entry = data.entries.find((item) => item.slug === slug)
  if (data.loading) return <div className="page-content"><div className="empty-wiki"><p>Carregando conteúdo…</p></div></div>
  if (!entry) {
    return (
      <div className="page-content">
        <div className="breadcrumb"><Link to="/encyclopedia">Enciclopédia</Link><span>/</span>Registro</div>
        <EmptyState />
      </div>
    )
  }
  const category = getCategory(data.categories, entry.category_slug)
  return (
    <div className="page-content article-page">
      <div className="breadcrumb">
        <Link to="/">AOL Wiki</Link><span>»</span>
        <Link to="/encyclopedia">{groupLabel(category.group)}</Link><span>»</span>
        <Link to={categoryPath(category)}>{categoryTitle(category)}</Link><span>»</span>{entry.title}
      </div>
      <ArticleView entry={entry} categories={data.categories} allEntries={data.entries} coreOptions={data.coreOptions} />
    </div>
  )
}
