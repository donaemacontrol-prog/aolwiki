import { FormEvent, type ReactNode, useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { supabase } from './lib/supabase'

type WikiEntry = { id?: string; title: string; slug: string; category_slug: string; summary: string; content: string; status: 'draft' | 'published'; updated_at?: string }
type WikiCategory = { id?: string; title: string; slug: string; group: string; description: string; sort_order: number }
type TaxonomyGroup = { title: string; slug: string; items: string[] }

const taxonomy: TaxonomyGroup[] = [
  { title: 'World', slug: 'world', items: ['Book of Lore', 'Chaos', 'Cutscene Scripts', 'Events', 'Factions', 'Game Menu', 'Locations', 'Map of Lore', 'Mini-Games', 'Monsters', 'NPCs', 'Quests', 'The Story', 'Shops', 'Hair Shops', 'Merge Shops', 'Wars'] },
  { title: 'Items', slug: 'items', items: ['Armors', 'Capes & Back Items', 'Classes', 'Enhancements', 'Helmets & Hoods', 'Housing', 'Houses', 'Floor Items', 'Wall Items', 'Misc. Items', 'Use Items', 'Necklaces', 'Grounds', 'Pets', 'Battle Pets', 'Weapons', 'Axes', 'Bows', 'Daggers', 'Gauntlets', 'Guns', 'HandGuns', 'Maces', 'Polearms', 'Rifles', 'Staffs', 'Swords', 'Wands', 'Whips'] },
  { title: 'Other Info', slug: 'other-info', items: ['Abbreviations/Acronyms', 'AQW FAQ', 'AQW Staff Colors', 'Bonus Packages', 'Character Page Backgrounds', 'Character Page Badges', 'Character Page Titles', 'Chronicle of Releases', 'Commands & Canned Chat', 'Excluded "Item of Digital Awesomeness" Items', 'Exp/Class Points/Rep', 'Friendships', 'Glossary', 'Key', 'PTR', 'PvP'] },
]

const flatCategories: WikiCategory[] = taxonomy.flatMap((group, groupIndex) => group.items.map((title, itemIndex) => ({ title, slug: slugify(title), group: group.title, description: '', sort_order: groupIndex * 100 + itemIndex })))

function slugify(value: string) { return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') }
function categoryPath(category: WikiCategory) { return `/category/${category.slug}` }
function getCategory(slug: string) { return flatCategories.find((category) => category.slug === slug) ?? { title: slug.replace(/-/g, ' '), slug, group: 'Wiki', description: '', sort_order: 999 } }

function useWikiData() {
  const [categories, setCategories] = useState<WikiCategory[]>(flatCategories)
  const [entries, setEntries] = useState<WikiEntry[]>([])
  const [loading, setLoading] = useState(Boolean(supabase))
  const load = async () => {
    if (!supabase) { setLoading(false); return }
    const [categoryResult, entryResult] = await Promise.all([
      supabase.from('wiki_categories').select('id,title,slug,group,description,sort_order').order('sort_order'),
      supabase.from('wiki_entries').select('id,title,slug,category_slug,summary,content,status,updated_at').eq('status', 'published').order('updated_at', { ascending: false }),
    ])
    if (categoryResult.data?.length) setCategories(categoryResult.data as WikiCategory[])
    if (entryResult.data) setEntries(entryResult.data as WikiEntry[])
    setLoading(false)
  }
  useEffect(() => { void load() }, [])
  const saveCategory = async (category: WikiCategory) => {
    setCategories((current) => [...current.filter((item) => item.slug !== category.slug), category].sort((a, b) => a.sort_order - b.sort_order))
    if (supabase) await supabase.from('wiki_categories').upsert(category, { onConflict: 'slug' })
  }
  const deleteCategory = async (slug: string) => {
    setCategories((current) => current.filter((item) => item.slug !== slug))
    if (supabase) await supabase.from('wiki_categories').delete().eq('slug', slug)
  }
  const saveEntry = async (entry: WikiEntry) => {
    setEntries((current) => [...current.filter((item) => item.slug !== entry.slug), entry])
    if (supabase) await supabase.from('wiki_entries').upsert(entry, { onConflict: 'slug' })
  }
  const deleteEntry = async (slug: string) => {
    setEntries((current) => current.filter((item) => item.slug !== slug))
    if (supabase) await supabase.from('wiki_entries').delete().eq('slug', slug)
  }
  return { categories, entries, loading, saveCategory, deleteCategory, saveEntry, deleteEntry }
}

function ScrollTop() { const location = useLocation(); useEffect(() => window.scrollTo({ top: 0, behavior: 'auto' }), [location.pathname]); return null }

function Header({ entries }: { entries: WikiEntry[] }) {
  const [searchOpen, setSearchOpen] = useState(false); const [query, setQuery] = useState(''); const navigate = useNavigate()
  const results = entries.filter((entry) => entry.title.toLowerCase().includes(query.toLowerCase())).slice(0, 7)
  const go = (event: FormEvent) => { event.preventDefault(); const match = results[0]; if (match) navigate(`/entry/${match.slug}`); else if (query.trim()) navigate(`/category/${slugify(query)}`); setSearchOpen(false) }
  return <header className="wiki-header"><div className="header-inner"><Link to="/" className="wiki-brand"><span className="brand-mark">A</span><span><strong>AOL WIKI</strong><small>Adventure of Liberty</small></span></Link><nav className="top-nav"><NavLink to="/">Homepage</NavLink><NavLink to="/new-releases">New Releases</NavLink><NavLink to="/encyclopedia">Encyclopedia</NavLink></nav><div className="header-tools"><button className="search-trigger" onClick={() => setSearchOpen((open) => !open)} aria-expanded={searchOpen}>Search <span>⌄</span></button><Link className="admin-link" to="/admin">Admin</Link></div></div>{searchOpen && <div className="search-panel"><form onSubmit={go}><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search the AOL Wiki..." /><button>Search</button></form>{query && <div className="search-results">{results.length ? results.map((entry) => <button key={entry.slug} onClick={() => { navigate(`/entry/${entry.slug}`); setSearchOpen(false) }}>{entry.title}<small>{entry.category_slug}</small></button>) : <span>No entries yet. The structure is ready for your first article.</span>}</div>}</div>}</header>
}

function WikiSidebar({ categories }: { categories: WikiCategory[] }) {
  return <aside className="wiki-sidebar"><Link className="sidebar-home" to="/">⌂ <span>Wiki Home</span></Link><div className="sidebar-menu">{taxonomy.map((group) => <details key={group.slug} open={group.slug === 'world'}><summary>{group.title}<span>⌄</span></summary><div>{group.items.map((item) => { const category = categories.find((cat) => cat.slug === slugify(item)) ?? { title: item, slug: slugify(item), group: group.title, description: '', sort_order: 0 }; return <Link key={item} to={categoryPath(category)}>{item}</Link> })}</div></details>)}</div><div className="sidebar-note"><span>THE AOL WIKI</span><p>A estrutura editorial do universo de Adventure of Liberty.</p></div></aside>
}

function Layout({ children, categories, entries }: { children: ReactNode; categories: WikiCategory[]; entries: WikiEntry[] }) {
  return <><Header entries={entries} /><div className="wiki-layout"><WikiSidebar categories={categories} /><main className="wiki-main">{children}</main></div><footer className="wiki-footer"><span>© Adventure of Liberty Wiki</span><span>Uma enciclopédia construída pela comunidade.</span></footer></>
}

function EmptyState({ category }: { category?: WikiCategory }) { return <div className="empty-wiki"><div className="empty-glyph">✦</div><h2>{category ? `${category.title} ainda está vazio.` : 'A história começa aqui.'}</h2><p>Esta seção já está criada no AOL Wiki, mas ainda não possui registros. Use o painel administrativo para adicionar o primeiro conteúdo.</p><Link to="/admin" className="gold-button">Abrir painel admin</Link></div> }

function Home({ categories, entries }: { categories: WikiCategory[]; entries: WikiEntry[] }) {
  const groups = taxonomy.map((group) => ({ ...group, count: categories.filter((category) => category.group === group.title).length, populated: entries.filter((entry) => categories.some((category) => category.group === group.title && category.slug === entry.category_slug)).length }))
  return <div className="home-page"><section className="wiki-hero"><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" /><div className="hero-copy"><span className="eyebrow">THE OFFICIAL ENCYCLOPEDIA</span><h1>Adventure of<br /><em>Liberty Wiki.</em></h1><p>O arquivo vivo do mundo, dos itens e das histórias de Adventure of Liberty.</p><div className="hero-actions"><Link to="/encyclopedia" className="gold-button">Explorar enciclopédia</Link><Link to="/new-releases" className="light-button">New Releases <span>→</span></Link></div></div><div className="hero-sigil">A<span>✦</span></div></section><section className="home-content"><div className="section-heading"><div><span className="eyebrow">A estrutura do universo</span><h2>Encyclopedia</h2></div><span className="muted-label">{categories.length} seções · {entries.length} registros</span></div><div className="group-grid">{groups.map((group) => <Link to={`/encyclopedia#${group.slug}`} className="group-card" key={group.slug}><span className="group-number">0{taxonomy.indexOf(group) + 1}</span><h3>{group.title}</h3><p>{group.count} categorias prontas para receber conteúdo.</p><span className="group-arrow">↗</span></Link>)}</div><div className="home-columns"><div><span className="eyebrow">New Releases</span><h2>O próximo capítulo ainda está em branco.</h2><p>Quando a equipe publicar novidades, elas aparecerão aqui. A base já está pronta para abrigar lançamentos, changelogs e notas do mundo.</p><Link to="/new-releases" className="text-link">Ver lançamentos <span>→</span></Link></div><div className="blueprint-card"><span>AO LORE ARCHIVE</span><strong>WORLD<br /><em>IN PROGRESS</em></strong><small>Estrutura inicial · 0.1</small></div></div></section></div>
}

function Encyclopedia({ categories }: { categories: WikiCategory[] }) { return <div className="page-content"><div className="page-intro"><span className="eyebrow">REFERENCE INDEX</span><h1>Encyclopedia</h1><p>Explore a estrutura de referência do universo AOL. Todas as seções começam vazias e podem ser preenchidas pelo painel administrativo.</p></div><div className="encyclopedia-groups">{taxonomy.map((group) => <section id={group.slug} className="encyclopedia-group" key={group.slug}><div className="group-heading"><span>{String(taxonomy.indexOf(group) + 1).padStart(2, '0')}</span><h2>{group.title}</h2></div><div className="category-grid">{group.items.map((item) => { const category = categories.find((cat) => cat.slug === slugify(item)) ?? { title: item, slug: slugify(item), group: group.title, description: '', sort_order: 0 }; return <Link className="category-link" key={item} to={categoryPath(category)}><span>{item}</span><b>→</b></Link> })}</div></section>)}</div></div> }

function CategoryPage({ categories, entries }: { categories: WikiCategory[]; entries: WikiEntry[] }) { const { slug = '' } = useParams(); const category = categories.find((item) => item.slug === slug) ?? getCategory(slug); const categoryEntries = entries.filter((entry) => entry.category_slug === slug); return <div className="page-content"><div className="breadcrumb"><Link to="/encyclopedia">Encyclopedia</Link><span>/</span>{category.group}<span>/</span>{category.title}</div><div className="page-intro compact"><span className="eyebrow">{category.group}</span><h1>{category.title}</h1><p>{category.description || `A seção de ${category.title} do AOL Wiki.`}</p></div>{categoryEntries.length ? <div className="entry-list">{categoryEntries.map((entry) => <Link key={entry.slug} to={`/entry/${entry.slug}`}><span><strong>{entry.title}</strong><small>{entry.summary || 'Sem resumo.'}</small></span><b>→</b></Link>)}</div> : <EmptyState category={category} />}</div> }

function EntryPage({ entries }: { entries: WikiEntry[] }) { const { slug = '' } = useParams(); const entry = entries.find((item) => item.slug === slug); if (!entry) return <div className="page-content"><div className="breadcrumb"><Link to="/encyclopedia">Encyclopedia</Link><span>/</span>Entry</div><EmptyState /></div>; return <div className="page-content"><div className="breadcrumb"><Link to={categoryPath(getCategory(entry.category_slug))}>← {getCategory(entry.category_slug).title}</Link></div><article className="wiki-article"><span className="eyebrow">{getCategory(entry.category_slug).group}</span><h1>{entry.title}</h1><p className="article-summary">{entry.summary}</p><div className="article-placeholder">{entry.content || 'Este artigo ainda não possui conteúdo.'}</div></article></div> }

function Releases({ entries }: { entries: WikiEntry[] }) { return <div className="page-content"><div className="page-intro"><span className="eyebrow">CHANGELOG ARCHIVE</span><h1>New Releases</h1><p>Novidades e registros de atualização de Adventure of Liberty.</p></div>{entries.filter((entry) => entry.category_slug === 'new-releases').length ? <div /> : <EmptyState />}</div> }

function WikiLogin({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [error, setError] = useState('')
  const submit = async (event: FormEvent) => { event.preventDefault(); if (!supabase) { onLogin(); return } const { error: authError } = await supabase.auth.signInWithPassword({ email, password }); if (authError) setError('Não foi possível entrar. Use uma conta Auth autorizada no projeto aolwiki.') }
  return <div className="login-page"><div className="admin-form"><span className="eyebrow">AOL WIKI</span><h1>Admin access</h1><p>Entre com uma conta autorizada no Supabase exclusivo da wiki.</p><form onSubmit={submit}><label>E-mail<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="username" /></label><label>Senha<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" /></label>{error && <div className="admin-message">{error}</div>}<button className="gold-button">Entrar</button></form></div></div>
}

function Admin({ categories, entries, saveCategory, deleteCategory, saveEntry, deleteEntry }: ReturnType<typeof useWikiData>) {
  const [tab, setTab] = useState<'overview' | 'categories' | 'entries'>('overview'); const [categoryForm, setCategoryForm] = useState<WikiCategory>({ title: '', slug: '', group: 'World', description: '', sort_order: 999 }); const [entryForm, setEntryForm] = useState<WikiEntry>({ title: '', slug: '', category_slug: '', summary: '', content: '', status: 'published' }); const [message, setMessage] = useState('')
  const submitCategory = async (event: FormEvent) => { event.preventDefault(); if (!categoryForm.title.trim()) return; const next = { ...categoryForm, slug: categoryForm.slug || slugify(categoryForm.title) }; await saveCategory(next); setMessage(`Categoria “${next.title}” salva.`); setCategoryForm({ title: '', slug: '', group: 'World', description: '', sort_order: 999 }) }
  const submitEntry = async (event: FormEvent) => { event.preventDefault(); if (!entryForm.title.trim() || !entryForm.category_slug) return; const next = { ...entryForm, slug: entryForm.slug || slugify(entryForm.title) }; await saveEntry(next); setMessage(`Registro “${next.title}” salvo.`); setEntryForm({ title: '', slug: '', category_slug: '', summary: '', content: '', status: 'published' }) }
  return <div className="admin-page"><div className="admin-heading"><div><span className="eyebrow">EDITORIAL CONTROL ROOM</span><h1>Wiki Admin</h1><p>Gerencie a estrutura, categorias e registros da AOL Wiki.</p></div><Link to="/" className="light-button">Voltar à wiki</Link></div>{message && <div className="admin-message">{message}</div>}<div className="admin-tabs"><button className={tab === 'overview' ? 'active' : ''} onClick={() => setTab('overview')}>Overview</button><button className={tab === 'categories' ? 'active' : ''} onClick={() => setTab('categories')}>Categorias <b>{categories.length}</b></button><button className={tab === 'entries' ? 'active' : ''} onClick={() => setTab('entries')}>Registros <b>{entries.length}</b></button></div>{tab === 'overview' && <div className="admin-overview"><div className="admin-stat"><span>Categorias</span><strong>{categories.length}</strong><small>estrutura disponível</small></div><div className="admin-stat"><span>Registros</span><strong>{entries.length}</strong><small>artigos publicados</small></div><div className="admin-stat"><span>Grupos</span><strong>{taxonomy.length}</strong><small>world · items · other</small></div><div className="admin-guide"><span className="eyebrow">WORKFLOW</span><h2>Comece pela estrutura.</h2><p>As categorias já foram criadas sem conteúdo. Adicione um registro, escolha a seção e publique quando estiver pronto.</p></div></div>}{tab === 'categories' && <div className="admin-editor"><form className="admin-form" onSubmit={submitCategory}><h2>Nova categoria</h2><label>Título<input value={categoryForm.title} onChange={(event) => setCategoryForm({ ...categoryForm, title: event.target.value })} placeholder="Ex.: Regions" /></label><label>Slug<input value={categoryForm.slug} onChange={(event) => setCategoryForm({ ...categoryForm, slug: event.target.value })} placeholder="gerado automaticamente" /></label><label>Grupo<select value={categoryForm.group} onChange={(event) => setCategoryForm({ ...categoryForm, group: event.target.value })}>{taxonomy.map((group) => <option key={group.slug}>{group.title}</option>)}</select></label><label>Descrição<textarea value={categoryForm.description} onChange={(event) => setCategoryForm({ ...categoryForm, description: event.target.value })} rows={3} /></label><button className="gold-button">Salvar categoria</button></form><div className="admin-list">{categories.map((category) => <div className="admin-row" key={category.slug}><span><strong>{category.title}</strong><small>{category.group} · /{category.slug}</small></span><button onClick={() => void deleteCategory(category.slug)}>Excluir</button></div>)}</div></div>}{tab === 'entries' && <div className="admin-editor"><form className="admin-form" onSubmit={submitEntry}><h2>Novo registro</h2><label>Título<input value={entryForm.title} onChange={(event) => setEntryForm({ ...entryForm, title: event.target.value })} placeholder="Ex.: The First Gate" /></label><label>Categoria<select value={entryForm.category_slug} onChange={(event) => setEntryForm({ ...entryForm, category_slug: event.target.value })}><option value="">Selecione uma categoria</option>{categories.map((category) => <option value={category.slug} key={category.slug}>{category.title}</option>)}</select></label><label>Resumo<input value={entryForm.summary} onChange={(event) => setEntryForm({ ...entryForm, summary: event.target.value })} /></label><label>Conteúdo<textarea value={entryForm.content} onChange={(event) => setEntryForm({ ...entryForm, content: event.target.value })} rows={8} /></label><button className="gold-button">Publicar registro</button></form><div className="admin-list">{entries.map((entry) => <div className="admin-row" key={entry.slug}><span><strong>{entry.title}</strong><small>{entry.category_slug}</small></span><button onClick={() => void deleteEntry(entry.slug)}>Excluir</button></div>)}</div></div>}</div>
}

function App() {
  const data = useWikiData(); const [session, setSession] = useState<unknown>(null); const [authLoading, setAuthLoading] = useState(Boolean(supabase));
  useEffect(() => { if (!supabase) { setAuthLoading(false); return }; void supabase.auth.getSession().then(({ data: auth }) => { setSession(auth.session); setAuthLoading(false) }); const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next)); return () => listener.subscription.unsubscribe() }, [])
  const adminElement = authLoading ? <div className="login-page"><p>Carregando autenticação…</p></div> : supabase && !session ? <WikiLogin onLogin={() => undefined} /> : <Admin {...data} />
  return <><ScrollTop /><Layout categories={data.categories} entries={data.entries}><Routes><Route path="/" element={<Home categories={data.categories} entries={data.entries} />} /><Route path="/encyclopedia" element={<Encyclopedia categories={data.categories} />} /><Route path="/category/:slug" element={<CategoryPage categories={data.categories} entries={data.entries} />} /><Route path="/entry/:slug" element={<EntryPage entries={data.entries} />} /><Route path="/new-releases" element={<Releases entries={data.entries} />} /><Route path="/admin" element={adminElement} /><Route path="*" element={<Home categories={data.categories} entries={data.entries} />} /></Routes></Layout></>
}

export default App
