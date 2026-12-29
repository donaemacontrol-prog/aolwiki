import { resolveIcon } from './icons'
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { errorMessage, requireSupabase, storagePathFromUrl, uploadWikiImage } from './data'
import { EntryForm, ImageField, SelectionLinkBar, blankEntry } from './EntryForm'
import type { PublicData } from './Public'
import {
  permissionsFromProfile, permissionsToProfile,
  type CoreOption, type SiteTexts, type TeamProfile, type WikiCategory, type WikiEntry, type WikiMedia, type WikiPermissions,
} from './types'
import { ITEM_SUBGROUPS, categoryTitle, entryCover, formatDate, groupCategories, groupLabel, inferType, slugify, typeLabel } from './utils'

export const SITE_TEXTS_SLUG = '__site-texts'

export function WikiLogin() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError(''); setBusy(true)
    try {
      const client = requireSupabase()
      const normalized = username.trim().toLowerCase()
      const login = normalized.includes('@') ? normalized : `${normalized}@aolwiki.local`
      const { error: authError } = await client.auth.signInWithPassword({ email: login, password })
      if (authError) setError('Usuário ou senha inválidos, ou conta ainda não autorizada na AOL Wiki.')
    } catch (err) {
      setError(errorMessage(err))
    } finally { setBusy(false) }
  }
  return (
    <div className="login-page">
      <div className="admin-form login-card">
        <img className="login-logo" src="https://www.adventureofliberty.com/assets/logo-aol-2026.webp" alt="Adventure of Liberty" />
        <span className="eyebrow">AOL WIKI</span>
        <h1>Acesso administrativo</h1>
        <p>Entre para criar e publicar páginas do universo Adventure of Liberty.</p>
        <form onSubmit={submit}>
          <label>Usuário<input value={username} onChange={(e) => setUsername(e.target.value)} required autoComplete="username" placeholder="Digite seu usuário" /></label>
          <label>Senha<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" placeholder="Digite sua senha" /></label>
          {error && <div className="admin-message error">{error}</div>}
          <button className="gold-button" disabled={busy}>{busy ? 'Entrando…' : 'Entrar no painel'}</button>
        </form>
        <Link to="/" className="text-link">← Voltar à Wiki</Link>
      </div>
    </div>
  )
}

type Section = 'central' | 'artigos' | 'studio' | 'categorias' | 'ordem' | 'midia' | 'core' | 'menu' | 'aparencia' | 'equipe' | 'tutorial'
const SECTION_PERMISSION: Record<Section, keyof WikiPermissions | null> = {
  central: null, artigos: 'articles', studio: 'articles', categorias: 'categories', ordem: 'categories',
  midia: 'media', core: 'core', menu: 'appearance', aparencia: 'appearance', equipe: 'team', tutorial: null,
}
function sectionFromPath(pathname: string): Section {
  if (pathname.includes('/studio')) return 'studio'
  if (pathname.includes('/artigos')) return 'artigos'
  if (pathname.includes('/ordem')) return 'ordem'
  if (pathname.includes('/categorias') || pathname.includes('/categories')) return 'categorias'
  if (pathname.includes('/midia') || pathname.includes('/media')) return 'midia'
  if (pathname.includes('/core')) return 'core'
  if (pathname.includes('/menu')) return 'menu'
  if (pathname.includes('/aparencia')) return 'aparencia'
  if (pathname.includes('/tutorial')) return 'tutorial'
  if (pathname.includes('/equipe') || pathname.includes('/team')) return 'equipe'
  return 'central'
}

export function Admin({ data, reload, permissions, userLabel }: {
  data: PublicData
  reload: () => Promise<void>
  permissions: WikiPermissions
  userLabel: string
}) {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const section = sectionFromPath(location.pathname)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [allEntries, setAllEntries] = useState<WikiEntry[]>([])
  const [coreOptions, setCoreOptions] = useState<CoreOption[]>([])
  const [media, setMedia] = useState<WikiMedia[]>([])
  const [adminMenuOpen, setAdminMenuOpen] = useState(false)
  const [loadingAdmin, setLoadingAdmin] = useState(true)
  const [savingEntry, setSavingEntry] = useState(false)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [passwordForm, setPasswordForm] = useState({ next: '', confirm: '' })

  const notify = (msg: string) => { setMessage(msg); setError('') }
  const fail = (err: unknown) => { setError(errorMessage(err)); setMessage('') }

  const loadAdmin = useCallback(async () => {
    setLoadingAdmin(true)
    try {
      const client = requireSupabase()
      const [entriesResult, coreResult, mediaResult] = await Promise.all([
        client.from('wiki_entries').select('*').order('updated_at', { ascending: false }),
        client.from('wiki_core_options').select('*').order('sort_order'),
        client.from('wiki_media').select('*').order('created_at', { ascending: false }),
      ])
      if (entriesResult.error) throw entriesResult.error
      if (coreResult.error) throw coreResult.error
      if (mediaResult.error) throw mediaResult.error
      setAllEntries((entriesResult.data ?? []) as WikiEntry[])
      setCoreOptions((coreResult.data ?? []) as CoreOption[])
      setMedia((mediaResult.data ?? []) as WikiMedia[])
    } catch (err) {
      fail(err)
    } finally { setLoadingAdmin(false) }
  }, [])

  useEffect(() => { void loadAdmin() }, [loadAdmin])

  const refreshAll = useCallback(async () => { await Promise.all([loadAdmin(), reload()]) }, [loadAdmin, reload])

  const visibleEntries = useMemo(() => allEntries.filter((e) => e.slug !== SITE_TEXTS_SLUG), [allEntries])
  const hasAnyPermission = Object.values(permissions).some(Boolean)
  const sectionAllowed = SECTION_PERMISSION[section] === null || permissions[SECTION_PERMISSION[section]!]

  // O endereco (slug) e gerado sozinho a partir do nome. Se ja existir um
  // registro com o mesmo endereco, reaproveita o rascunho do mesmo registro
  // (autosave) ou gera um endereco novo (nome-2, nome-3...) sem dar erro.
  const resolveSlug = async (entry: WikiEntry): Promise<{ slug: string; existingId?: string }> => {
    const client = requireSupabase()
    if (entry.id) return { slug: entry.slug || slugify(entry.title), existingId: entry.id }
    const base = slugify(entry.title) || 'registro'
    const { data, error } = await client.from('wiki_entries').select('id, slug, title, status').like('slug', `${base}%`)
    if (error) throw error
    const taken = new Map((data ?? []).map((row: { id: string; slug: string; title: string; status: string }) => [row.slug, row]))
    const same = taken.get(base)
    if (!same) return { slug: base }
    if (same.title.trim().toLowerCase() === entry.title.trim().toLowerCase() && same.status === 'draft') {
      return { slug: base, existingId: same.id }
    }
    for (let n = 2; ; n += 1) {
      const candidate = `${base}-${n}`
      const row = taken.get(candidate)
      if (!row) return { slug: candidate }
      if (row.title.trim().toLowerCase() === entry.title.trim().toLowerCase() && row.status === 'draft') {
        return { slug: candidate, existingId: row.id }
      }
    }
  }

  const saveEntry = async (entry: WikiEntry) => {
    const client = requireSupabase()
    if (!entry.title.trim() || !entry.category_slug) throw new Error('Preencha nome e seção do registro.')
    const { slug, existingId } = await resolveSlug(entry)
    const payload = {
      title: entry.title.trim(),
      slug,
      category_slug: entry.category_slug,
      summary: entry.summary,
      content: entry.content,
      status: entry.status,
      metadata: entry.metadata ?? {},
      cover_image_url: entry.cover_image_url || null,
    }
    if (existingId) {
      const { error: updateError } = await client.from('wiki_entries').update(payload).eq('id', existingId)
      if (updateError) throw updateError
    } else {
      const { error: insertError } = await client.from('wiki_entries').insert(payload)
      if (insertError) throw insertError
    }
    return payload
  }

  const handleSubmitEntry = async (entry: WikiEntry) => {
    setSavingEntry(true)
    try {
      const saved = await saveEntry(entry)
      notify(entry.status === 'published' ? `“${saved.title}” publicado na Wiki em tempo real.` : `Rascunho “${saved.title}” salvo.`)
      await refreshAll()
      navigate('/admin/artigos')
    } catch (err) { fail(err) } finally { setSavingEntry(false) }
  }

  const handleAutosave = async (entry: WikiEntry): Promise<string> => {
    // Só rascunhos chegam aqui (o formulário bloqueia autosave de publicado).
    await saveEntry({ ...entry, status: 'draft' })
    return `Rascunho salvo às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
  }

  const logout = async () => {
    try {
      const { error: signOutError } = await requireSupabase().auth.signOut()
      if (signOutError) throw signOutError
      navigate('/admin')
    } catch (err) { fail(err) }
  }

  const changePassword = async (event: FormEvent) => {
    event.preventDefault()
    if (passwordForm.next.length < 8 || passwordForm.next !== passwordForm.confirm) {
      setError('A nova senha precisa ter pelo menos 8 caracteres e as duas confirmações devem ser iguais.')
      return
    }
    try {
      const { error: pwError } = await requireSupabase().auth.updateUser({ password: passwordForm.next })
      if (pwError) throw pwError
      notify('Senha alterada com sucesso.')
      setPasswordForm({ next: '', confirm: '' })
      setPasswordOpen(false)
    } catch (err) { fail(err) }
  }

  const navItems: { section: Section; label: string; path: string; badge?: number }[] = [
    { section: 'central', label: '◈ Central', path: '/admin' },
    ...(permissions.articles ? [
      { section: 'artigos' as Section, label: 'Artigos', path: '/admin/artigos', badge: visibleEntries.length },
      { section: 'studio' as Section, label: '+ Novo registro', path: '/admin/studio' },
    ] : []),
    ...(permissions.categories ? [
      { section: 'categorias' as Section, label: 'Categorias', path: '/admin/categorias', badge: data.categories.length },
      { section: 'ordem' as Section, label: '↕ Ordem', path: '/admin/ordem' },
    ] : []),
    ...(permissions.media ? [{ section: 'midia' as Section, label: 'Mídia', path: '/admin/midia', badge: media.length }] : []),
    ...(permissions.core ? [{ section: 'core' as Section, label: 'Dados Core', path: '/admin/core' }] : []),
    ...(permissions.appearance ? [
      { section: 'menu' as Section, label: '☰ Menu', path: '/admin/menu' },
      { section: 'aparencia' as Section, label: 'Aparência e Textos', path: '/admin/aparencia' },
    ] : []),
    ...(permissions.team ? [{ section: 'equipe' as Section, label: '🛡 Equipe / Acessos', path: '/admin/equipe' }] : []),
    { section: 'tutorial' as Section, label: '🎓 Tutorial', path: '/admin/tutorial' },
  ]

  const editSlug = searchParams.get('edit')
  const editingEntry = editSlug ? visibleEntries.find((e) => e.slug === editSlug) : undefined

  return (
    <div className="admin-page">
      <SelectionLinkBar entries={visibleEntries} />
      <div className="admin-heading">
        <div>
          <span className="eyebrow">CENTRAL ADMINISTRATIVA</span>
          <span className="admin-badge">◈ ADMIN</span>
          <h1>Painel da Wiki</h1>
          <p>Logado como <strong>{userLabel}</strong>. Edite artigos, categorias, mídia, aparência e acessos — tudo reflete no site em tempo real ao publicar.</p>
        </div>
        <div className="admin-heading-actions">
          <button type="button" className="light-button dark" onClick={() => setPasswordOpen((open) => !open)}>Alterar senha</button>
          <button type="button" className="light-button dark" onClick={() => void logout()}>Sair</button>
          <Link to="/" className="light-button dark">Ver Wiki</Link>
        </div>
      </div>

      {message && <div className="admin-message success">{message}</div>}
      {error && <div className="admin-message error">{error}</div>}

      {passwordOpen && (
        <form className="password-panel" onSubmit={changePassword}>
          <input type="password" minLength={8} value={passwordForm.next} onChange={(e) => setPasswordForm({ ...passwordForm, next: e.target.value })} placeholder="Nova senha" required />
          <input type="password" minLength={8} value={passwordForm.confirm} onChange={(e) => setPasswordForm({ ...passwordForm, confirm: e.target.value })} placeholder="Confirme a nova senha" required />
          <button className="gold-button">Salvar nova senha</button>
        </form>
      )}

      {!hasAnyPermission ? (
        <div className="empty-wiki">
          <h2>Sem permissões neste painel</h2>
          <p>Sua conta entrou, mas ainda não tem áreas liberadas. Peça a um administrador da Wiki para liberar seu acesso na aba Equipe.</p>
        </div>
      ) : (
        <>
          <button type="button" className={`hamburger admin-hamburger ${adminMenuOpen ? 'open' : ''}`} onClick={() => setAdminMenuOpen((open) => !open)} aria-expanded={adminMenuOpen} aria-label="Menu do painel">
          <span /><span /><span />
        </button>
        <nav className={`admin-tabs ${adminMenuOpen ? 'open' : ''}`} aria-label="Áreas do painel">
            {navItems.map((item) => (
              <Link key={item.section} className={section === item.section ? 'active' : ''} to={item.path} onClick={() => setAdminMenuOpen(false)}>
                {item.label}{item.badge !== undefined && <b>{item.badge}</b>}
              </Link>
            ))}
          </nav>

          {!sectionAllowed ? (
            <div className="empty-wiki"><h2>Área não liberada</h2><p>Seu acesso não inclui esta área do painel.</p></div>
          ) : loadingAdmin && section !== 'central' ? (
            <p className="muted-note">Carregando dados do painel…</p>
          ) : (
            <>
              {section === 'central' && (
                <Central entries={visibleEntries} categories={data.categories} mediaCount={media.length} coreCount={coreOptions.length} permissions={permissions} />
              )}
              {section === 'artigos' && (
                <ArticlesManager entries={visibleEntries} categories={data.categories} refresh={refreshAll} notify={notify} fail={fail} />
              )}
              {section === 'studio' && (
                editSlug && !editingEntry && !loadingAdmin
                  ? <div className="empty-wiki"><h2>Artigo não encontrado</h2><p>O slug “{editSlug}” não existe ou foi excluído.</p><Link className="gold-button" to="/admin/artigos">Voltar aos artigos</Link></div>
                  : <EntryForm
                      key={editingEntry?.id ?? 'novo'}
                      initial={editingEntry ?? blankEntry()}
                      categories={data.categories}
                      coreOptions={coreOptions}
                      allEntries={visibleEntries}
                      onSubmit={handleSubmitEntry}
                      onAutosave={handleAutosave}
                      saving={savingEntry}
                    />
              )}
              {section === 'categorias' && (
                <CategoriesManager categories={data.categories} refresh={refreshAll} notify={notify} fail={fail} />
              )}
              {section === 'ordem' && (
                <CategoryOrderManager categories={data.categories} refresh={refreshAll} notify={notify} fail={fail} />
              )}
              {section === 'midia' && (
                <MediaManager media={media} refresh={refreshAll} notify={notify} fail={fail} />
              )}
              {section === 'core' && (
                <CoreManager coreOptions={coreOptions} refresh={refreshAll} notify={notify} fail={fail} />
              )}
              {section === 'menu' && (
                <MenuManager data={data} allEntries={allEntries} refresh={refreshAll} notify={notify} fail={fail} />
              )}
              {section === 'aparencia' && (
                <AppearanceManager data={data} allEntries={allEntries} refresh={refreshAll} notify={notify} fail={fail} />
              )}
              {section === 'tutorial' && <TutorialManager />}
              {section === 'equipe' && (
                <TeamManager notify={notify} fail={fail} />
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}

function Central({ entries, categories, mediaCount, coreCount, permissions }: {
  entries: WikiEntry[]; categories: WikiCategory[]; mediaCount: number; coreCount: number; permissions: WikiPermissions
}) {
  const published = entries.filter((e) => e.status === 'published').length
  const drafts = entries.length - published
  return (
    <div className="admin-overview">
      <div className="admin-stat"><span>Artigos publicados</span><strong>{published}</strong><small>visíveis no site</small></div>
      <div className="admin-stat"><span>Rascunhos</span><strong>{drafts}</strong><small>aguardando publicação</small></div>
      <div className="admin-stat"><span>Categorias</span><strong>{categories.length}</strong><small>estrutura da enciclopédia</small></div>
      <div className="admin-stat"><span>Imagens na mídia</span><strong>{mediaCount}</strong><small>galeria da Wiki</small></div>
      <div className="admin-stat"><span>Dados Core</span><strong>{coreCount}</strong><small>raridades, tags, elementos...</small></div>
      <div className="admin-guide">
        <span className="eyebrow">WIKI STUDIO</span>
        <h2>Pronto para criar?</h2>
        <p>Crie NPCs com quests clicáveis, monstros com HP/ataques/drops, localizações com mapa, itens com versões Old/New — tudo com foto enviada direto do aparelho e prévia ao vivo.</p>
        <div className="admin-heading-actions">
          {permissions.articles && <Link to="/admin/studio" className="gold-button">+ Novo registro</Link>}
          {permissions.articles && <Link to="/admin/artigos" className="light-button">Gerenciar artigos</Link>}
        </div>
      </div>
      {entries.length > 0 && (
        <div className="admin-list saved-entries">
          <h3>Atualizados recentemente</h3>
          {entries.slice(0, 8).map((entry) => (
            <div className="admin-row" key={entry.id ?? entry.slug}>
              <span><strong>{entry.title}</strong><small>{typeLabel(inferType(entry))} · {entry.status === 'published' ? 'Publicado' : 'Rascunho'} · {formatDate(entry.updated_at)}</small></span>
              {permissions.articles && <div className="admin-row-actions"><Link to={`/admin/studio?edit=${entry.slug}`}>Editar</Link></div>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function ArticlesManager({ entries, categories, refresh, notify, fail }: {
  entries: WikiEntry[]; categories: WikiCategory[]; refresh: () => Promise<void>; notify: (m: string) => void; fail: (e: unknown) => void
}) {
  const [query, setQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [busySlug, setBusySlug] = useState('')
  const types = useMemo(() => [...new Set(entries.map((e) => inferType(e)))], [entries])
  const filtered = entries.filter((entry) => {
    if (categoryFilter && entry.category_slug !== categoryFilter) return false
    if (typeFilter && inferType(entry) !== typeFilter) return false
    if (statusFilter && entry.status !== statusFilter) return false
    if (!query.trim()) return true
    const q = query.toLowerCase()
    return [entry.title, entry.slug, entry.summary, entry.metadata?.tags ?? ''].join(' ').toLowerCase().includes(q)
  })

  const toggleStatus = async (entry: WikiEntry) => {
    setBusySlug(entry.slug)
    try {
      const next = entry.status === 'published' ? 'draft' : 'published'
      const { error } = await requireSupabase().from('wiki_entries').update({ status: next }).eq('id', entry.id)
      if (error) throw error
      notify(next === 'published' ? `“${entry.title}” publicado.` : `“${entry.title}” voltou para rascunho.`)
      await refresh()
    } catch (err) { fail(err) } finally { setBusySlug('') }
  }
  const duplicate = async (entry: WikiEntry) => {
    setBusySlug(entry.slug)
    try {
      let slug = `${entry.slug}-copia`
      let counter = 2
      while (entries.some((e) => e.slug === slug)) slug = `${entry.slug}-copia-${counter++}`
      const { error } = await requireSupabase().from('wiki_entries').insert({
        title: `${entry.title} (cópia)`, slug, category_slug: entry.category_slug, summary: entry.summary,
        content: entry.content, status: 'draft', metadata: entry.metadata ?? {}, cover_image_url: entry.cover_image_url,
      })
      if (error) throw error
      notify(`Cópia de “${entry.title}” criada como rascunho.`)
      await refresh()
    } catch (err) { fail(err) } finally { setBusySlug('') }
  }
  const remove = async (entry: WikiEntry) => {
    if (!window.confirm(`Excluir “${entry.title}” definitivamente? Essa ação não tem volta.`)) return
    setBusySlug(entry.slug)
    try {
      const { error } = await requireSupabase().from('wiki_entries').delete().eq('id', entry.id)
      if (error) throw error
      notify(`“${entry.title}” excluído.`)
      await refresh()
    } catch (err) { fail(err) } finally { setBusySlug('') }
  }

  return (
    <div>
      <div className="manager-tools">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar artigo..." />
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="">Todas as seções</option>
          {categories.map((c) => <option key={c.slug} value={c.slug}>{categoryTitle(c)}</option>)}
        </select>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="">Todos os tipos</option>
          {types.map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">Publicados e rascunhos</option>
          <option value="published">Só publicados</option>
          <option value="draft">Só rascunhos</option>
        </select>
        <Link className="gold-button" to="/admin/studio">+ Novo registro</Link>
      </div>
      <p className="muted-note">{filtered.length} de {entries.length} artigos</p>
      <div className="admin-list">
        {filtered.map((entry) => {
          const cover = entryCover(entry)
          return (
            <div className="admin-row article-row" key={entry.id ?? entry.slug}>
              {cover ? <img src={cover} alt="" className="article-row-thumb" /> : <span className="article-row-thumb placeholder">✦</span>}
              <span className="article-row-main">
                <strong>{entry.title}</strong>
                <small>{typeLabel(inferType(entry))} · {categoryTitle(categories.find((c) => c.slug === entry.category_slug) ?? { title: entry.category_slug, slug: entry.category_slug, group: '', description: '', sort_order: 0 })} · /{entry.slug} · {formatDate(entry.updated_at)}</small>
              </span>
              <span className={entry.status === 'published' ? 'status-badge published' : 'status-badge draft'}>{entry.status === 'published' ? 'Publicado' : 'Rascunho'}</span>
              <div className="admin-row-actions">
                <Link to={`/admin/studio?edit=${entry.slug}`}>Editar</Link>
                <button type="button" disabled={busySlug === entry.slug} onClick={() => void toggleStatus(entry)}>{entry.status === 'published' ? 'Despublicar' : 'Publicar'}</button>
                <button type="button" disabled={busySlug === entry.slug} onClick={() => void duplicate(entry)}>Duplicar</button>
                {entry.status === 'published' && <Link to={`/entry/${entry.slug}`}>Ver</Link>}
                <button type="button" className="danger" disabled={busySlug === entry.slug} onClick={() => void remove(entry)}>Excluir</button>
              </div>
            </div>
          )
        })}
        {!filtered.length && <div className="empty-wiki"><p>Nenhum artigo encontrado. Crie o primeiro em “+ Novo registro”.</p></div>}
      </div>
    </div>
  )
}

function CategoriesManager({ categories, refresh, notify, fail }: {
  categories: WikiCategory[]; refresh: () => Promise<void>; notify: (m: string) => void; fail: (e: unknown) => void
}) {
  const [form, setForm] = useState<WikiCategory>({ title: '', slug: '', group: 'Mundo', description: '', sort_order: 999 })
  const [busy, setBusy] = useState(false)
  const groups = groupCategories(categories)
  const groupNames = [...new Set([...groups.map((g) => g.title), 'Mundo', 'Itens'])]

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      const nextOrder = Math.max(0, ...categories.filter((c) => groupLabel(c.group) === groupLabel(form.group)).map((c) => c.sort_order)) + 10
      const payload = { ...form, title: form.title.trim(), slug: form.slug || slugify(form.title), sort_order: form.id ? form.sort_order : nextOrder }
      if (!payload.title || !payload.slug) throw new Error('Preencha o título da categoria.')
      const client = requireSupabase()
      const { error } = form.id
        ? await client.from('wiki_categories').update(payload).eq('id', form.id)
        : await client.from('wiki_categories').insert(payload)
      if (error) throw error
      notify(`Categoria “${payload.title}” salva. Ela já aparece no menu e na Enciclopédia.`)
      setForm({ title: '', slug: '', group: 'Mundo', description: '', sort_order: 999 })
      await refresh()
    } catch (err) { fail(err) } finally { setBusy(false) }
  }
  const remove = async (category: WikiCategory) => {
    if (!window.confirm(`Excluir a categoria “${categoryTitle(category)}”? Artigos dentro dela podem impedir a exclusão.`)) return
    try {
      const { error } = await requireSupabase().from('wiki_categories').delete().eq('slug', category.slug)
      if (error) throw error
      notify(`Categoria “${categoryTitle(category)}” excluída.`)
      await refresh()
    } catch (err) { fail(err) }
  }
  const move = async (category: WikiCategory, dir: -1 | 1) => {
    const siblings = categories.filter((c) => groupLabel(c.group) === groupLabel(category.group)).sort((a, b) => a.sort_order - b.sort_order)
    const index = siblings.findIndex((c) => c.slug === category.slug)
    const other = siblings[index + dir]
    if (!other) return
    try {
      const client = requireSupabase()
      const first = await client.from('wiki_categories').update({ sort_order: other.sort_order }).eq('slug', category.slug)
      if (first.error) throw first.error
      const second = await client.from('wiki_categories').update({ sort_order: category.sort_order }).eq('slug', other.slug)
      if (second.error) throw second.error
      await refresh()
    } catch (err) { fail(err) }
  }

  return (
    <div className="admin-editor single-editor">
      <form className="admin-form" onSubmit={submit}>
        <h2>{form.id ? 'Editar categoria' : 'Nova categoria'}</h2>
        <p className="form-help">Categoria nova entra no fim do grupo automaticamente e aparece na lateral, na Enciclopédia e na home. Para mudar a posição depois, use a aba ↕ Ordem.</p>
        <label>Título<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></label>
        <label>Slug<input value={form.slug} onChange={(e) => setForm({ ...form, slug: slugify(e.target.value) })} placeholder="Gerado automaticamente" /></label>
        <label>Grupo
          <select value={groupNames.includes(form.group) ? form.group : '__novo__'} onChange={(e) => setForm({ ...form, group: e.target.value === '__novo__' ? '' : e.target.value })}>
            {groupNames.map((g) => <option key={g} value={g}>{g}</option>)}
            <option value="__novo__">＋ Criar um grupo…</option>
          </select>
        </label>
        {!groupNames.includes(form.group) && (
          <label>Nome do grupo novo<input autoFocus value={form.group} onChange={(e) => setForm({ ...form, group: e.target.value })} placeholder="Ex.: Eventos especiais" required /></label>
        )}
        <label>Descrição<textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
        <ImageField label="Ícone da categoria (imagem enviada)" value={form.icon_url ?? ''} onChange={(url) => setForm({ ...form, icon_url: url || null })} folder="icons" />
        <div className="form-actions">
          <button className="gold-button" disabled={busy}>{busy ? 'Salvando…' : 'Salvar categoria'}</button>
          {form.id && <button type="button" className="mini-button" onClick={() => setForm({ title: '', slug: '', group: 'Mundo', description: '', sort_order: 999 })}>Cancelar edição</button>}
        </div>
      </form>
      <div className="admin-list">
        {groups.map((group) => (
          <div key={group.slug}>
            <h3 className="manager-group-title">{group.title}</h3>
            {group.categories.map((category) => (
              <div className="admin-row" key={category.slug}>
                <span className="category-row-name">{category.icon_url && <img className="category-icon" src={resolveIcon(category.icon_url)} alt="" />}<span><strong>{categoryTitle(category)}</strong><small>/{category.slug} · posição automática{category.description ? ` · ${category.description}` : ''}</small></span></span>
                <div className="admin-row-actions">
                  <button type="button" onClick={() => setForm({ ...category, group: groupLabel(category.group) })}>Editar</button>
                  <button type="button" className="danger" onClick={() => void remove(category)}>Excluir</button>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function CategoryOrderManager({ categories, refresh, notify, fail }: {
  categories: WikiCategory[]; refresh: () => Promise<void>; notify: (m: string) => void; fail: (e: unknown) => void
}) {
  const [busy, setBusy] = useState(false)
  const groups = groupCategories(categories)
  const move = async (category: WikiCategory, dir: -1 | 1) => {
    const siblings = [...(groups.find((g) => g.categories.some((c) => c.slug === category.slug))?.categories ?? [])]
      .sort((a, b) => a.sort_order - b.sort_order)
    const index = siblings.findIndex((c) => c.slug === category.slug)
    const other = siblings[index + dir]
    if (!other || busy) return
    setBusy(true)
    try {
      const client = requireSupabase()
      // renumera o grupo inteiro de 10 em 10 na nova ordem (sem empate)
      const reordered = [...siblings]
      reordered[index] = other; reordered[index + dir] = category
      for (let i = 0; i < reordered.length; i += 1) {
        const { error } = await client.from('wiki_categories').update({ sort_order: (i + 1) * 10 }).eq('slug', reordered[i].slug)
        if (error) throw error
      }
      notify(`Ordem atualizada: “${categoryTitle(category)}” ${dir < 0 ? 'subiu' : 'desceu'}.`)
      await refresh()
    } catch (err) { fail(err) } finally { setBusy(false) }
  }
  return (
    <div className="admin-list">
      <h2>Ordem das categorias</h2>
      <p className="form-help">Categoria nova entra no fim do grupo sozinha. Aqui você muda a posição com ↑ ↓ — vale pro menu lateral, hambúrguer e Enciclopédia na hora.</p>
      {groups.map((group) => (
        <div key={group.slug}>
          <h3 className="manager-group-title">{group.title}</h3>
          {[...group.categories].sort((a, b) => a.sort_order - b.sort_order).map((category, index, arr) => (
            <div className="admin-row" key={category.slug}>
              <span className="category-row-name"><b>{index + 1}.</b>{category.icon_url && <img className="category-icon" src={resolveIcon(category.icon_url)} alt="" />}<span><strong>{categoryTitle(category)}</strong><small>/{category.slug}</small></span></span>
              <div className="admin-row-actions">
                <button type="button" title="Subir" disabled={busy || index === 0} onClick={() => void move(category, -1)}>↑ Subir</button>
                <button type="button" title="Descer" disabled={busy || index === arr.length - 1} onClick={() => void move(category, 1)}>↓ Descer</button>
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

function MediaManager({ media, refresh, notify, fail }: {
  media: WikiMedia[]; refresh: () => Promise<void>; notify: (m: string) => void; fail: (e: unknown) => void
}) {
  const [busy, setBusy] = useState(false)
  const [folder, setFolder] = useState('wiki')
  const [query, setQuery] = useState('')
  const upload = async (files: FileList) => {
    setBusy(true)
    try {
      for (const file of [...files]) await uploadWikiImage(file, folder || 'wiki')
      notify(`${files.length} imagem(ns) enviada(s) para a galeria.`)
      await refresh()
    } catch (err) { fail(err) } finally { setBusy(false) }
  }
  const copy = async (url: string) => {
    try { await navigator.clipboard.writeText(url); notify('URL copiada.') }
    catch { window.prompt('Copie a URL da imagem:', url) }
  }
  const remove = async (item: WikiMedia) => {
    if (!window.confirm(`Excluir “${item.name}” da galeria e do armazenamento? Artigos que usam essa imagem vão ficar sem ela.`)) return
    try {
      const client = requireSupabase()
      if (/\.public\.blob\.vercel-storage\.com\//.test(item.url)) {
        const { data: sessionData } = await client.auth.getSession()
        const res = await fetch('/api/upload', {
          method: 'DELETE',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ url: item.url, token: sessionData.session?.access_token || '' }),
        })
        if (!res.ok) throw new Error('Falha ao excluir o arquivo do armazenamento.')
      } else {
        const path = storagePathFromUrl(item.url)
        if (path) {
          const { error: storageError } = await client.storage.from('wiki-media').remove([path])
          if (storageError) throw storageError
        }
      }
      const { error } = await client.from('wiki_media').delete().eq('id', item.id)
      if (error) throw error
      notify(`“${item.name}” excluída.`)
      await refresh()
    } catch (err) { fail(err) }
  }
  const filtered = media.filter((item) => !query.trim() || item.name.toLowerCase().includes(query.toLowerCase()) || item.folder.toLowerCase().includes(query.toLowerCase()))
  return (
    <div>
      <div className="manager-tools">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar na galeria..." />
        <input value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="Pasta (ex.: npcs, mobs)" aria-label="Pasta de destino" />
        <label className="gold-button upload-label">
          {busy ? 'Enviando…' : 'Enviar imagens'}
          <input type="file" accept="image/*" multiple hidden disabled={busy} onChange={(e) => { if (e.target.files?.length) void upload(e.target.files); e.target.value = '' }} />
        </label>
      </div>
      <p className="muted-note">{filtered.length} de {media.length} imagens · armazenamento da Wiki (até 50 MB por imagem)</p>
      <div className="media-grid">
        {filtered.map((item) => (
          <figure className="media-item" key={item.id ?? item.url}>
            <img src={item.url} alt={item.alt_text || item.name} loading="lazy" />
            <figcaption>
              <strong>{item.name}</strong>
              <small>{item.folder} · {formatDate(item.created_at)}</small>
              <div className="admin-row-actions">
                <button type="button" onClick={() => void copy(item.url)}>Copiar URL</button>
                <a href={item.url} target="_blank" rel="noreferrer">Abrir</a>
                <button type="button" className="danger" onClick={() => void remove(item)}>Excluir</button>
              </div>
            </figcaption>
          </figure>
        ))}
        {!filtered.length && <div className="empty-wiki"><p>Nenhuma imagem na galeria ainda. Envie a primeira acima.</p></div>}
      </div>
    </div>
  )
}

type CoreKindUi = 'location' | 'rarity' | 'tag' | 'element' | 'faction' | 'npc' | 'quest' | 'custom'
const CORE_KINDS: { value: CoreKindUi; label: string }[] = [
  { value: 'rarity', label: 'Raridade' },
  { value: 'location', label: 'Localização' },
  { value: 'tag', label: 'Tag' },
  { value: 'element', label: 'Elemento' },
  { value: 'faction', label: 'Facção' },
  { value: 'npc', label: 'NPC' },
  { value: 'quest', label: 'Quest' },
  { value: 'custom', label: 'Outro (custom)' },
]
function coreKindUi(option: CoreOption): CoreKindUi {
  if (option.kind === 'custom' && option.slug.startsWith('element-')) return 'element'
  if (option.kind === 'custom' && option.slug.startsWith('faction-')) return 'faction'
  if (option.kind === 'custom' && option.slug.startsWith('npc-')) return 'npc'
  if (option.kind === 'custom' && option.slug.startsWith('quest-')) return 'quest'
  return option.kind
}
function coreKindLabel(option: CoreOption) {
  return CORE_KINDS.find((k) => k.value === coreKindUi(option))?.label ?? option.kind
}

function CoreManager({ coreOptions, refresh, notify, fail }: {
  coreOptions: CoreOption[]; refresh: () => Promise<void>; notify: (m: string) => void; fail: (e: unknown) => void
}) {
  const blankForm = { kindUi: 'rarity' as CoreKindUi, name: '', active: true, sort_order: 999, color: '#9a6a24', description: '' }
  const [form, setForm] = useState<{ id?: string; kindUi: CoreKindUi; name: string; active: boolean; sort_order: number; color: string; description: string }>(blankForm)
  const [busy, setBusy] = useState(false)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      const isPrefixed = ['element', 'faction', 'npc', 'quest'].includes(form.kindUi)
      const kind: CoreOption['kind'] = isPrefixed ? 'custom' : (form.kindUi as CoreOption['kind'])
      const slug = isPrefixed ? `${form.kindUi}-${slugify(form.name)}` : slugify(form.name)
      const payload = { kind, name: form.name.trim(), slug, active: form.active, sort_order: form.sort_order, color: form.color || null, description: form.description.trim() || null }
      if (!payload.name) throw new Error('Preencha o nome.')
      const client = requireSupabase()
      const { error } = form.id
        ? await client.from('wiki_core_options').update(payload).eq('id', form.id)
        : await client.from('wiki_core_options').insert(payload)
      if (error) throw error
      notify(`Dado Core “${payload.name}” salvo.`)
      setForm({ ...blankForm, kindUi: form.kindUi })
      await refresh()
    } catch (err) { fail(err) } finally { setBusy(false) }
  }
  const remove = async (option: CoreOption) => {
    if (!window.confirm(`Excluir “${option.name}” dos Dados Core?`)) return
    try {
      const { error } = await requireSupabase().from('wiki_core_options').delete().eq('id', option.id)
      if (error) throw error
      notify(`“${option.name}” excluído.`)
      await refresh()
    } catch (err) { fail(err) }
  }
  return (
    <div className="admin-editor single-editor">
      <form className="admin-form" onSubmit={submit}>
        <h2>{form.id ? 'Editar dado Core' : 'Novo dado Core'}</h2>
        <p className="form-help">Raridades, elementos, facções, tags e localizações alimentam os seletores do Studio. A cor aparece no nome exibido na página do registro, na fonte Cinzel dos títulos.</p>
        <label>Tipo
          <select value={form.kindUi} onChange={(e) => setForm({ ...form, kindUi: e.target.value as CoreKindUi })}>
            {CORE_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select>
        </label>
        <label>Nome<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex.: Lendário, Fogo, Mogrown" required /></label>
        <div className="field-grid">
          <label>Cor
            <span className="color-field">
              <input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} />
              <input value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} placeholder="#9a6a24" />
            </span>
          </label>
          </div>
        <div className="core-preview">
          <small>PRÉVIA NA PÁGINA</small>
          <span className="core-badge" style={{ color: form.color }}>{form.name || 'Nome do registro'}</span>
        </div>
        <label>Descrição (opcional)<textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Ex.: Raridade máxima, drops de bosses..." /></label>
        <label className="checkbox-field"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Ativo (aparece nos seletores)</label>
        <div className="form-actions">
          <button className="gold-button" disabled={busy}>{busy ? 'Salvando…' : 'Salvar dado Core'}</button>
          {form.id && <button type="button" className="mini-button" onClick={() => setForm(blankForm)}>Cancelar edição</button>}
        </div>
      </form>
      <div className="admin-list">
        {CORE_KINDS.map((kind) => {
          const items = coreOptions.filter((o) => coreKindUi(o) === kind.value)
          if (!items.length) return null
          return (
            <div key={kind.value}>
              <h3 className="manager-group-title">{kind.label}</h3>
              {items.map((option) => (
                <div className="admin-row" key={option.id ?? `${option.kind}-${option.slug}`}>
                  <span>
                    <strong className="core-badge" style={option.color ? { color: option.color } : undefined}>
                      {option.color && <i className="color-dot" style={{ background: option.color }} />}{option.name}
                    </strong>
                    <small>{coreKindLabel(option)} · {option.active ? 'ativo' : 'inativo'}{option.description ? ` · ${option.description}` : ''}</small>
                  </span>
                  <div className="admin-row-actions">
                    <button type="button" onClick={() => setForm({ id: option.id, kindUi: coreKindUi(option), name: option.name, active: option.active, sort_order: option.sort_order, color: option.color || '#9a6a24', description: option.description || '' })}>Editar</button>
                    <button type="button" className="danger" onClick={() => void remove(option)}>Excluir</button>
                  </div>
                </div>
              ))}
            </div>
          )
        })}
        {!coreOptions.length && <div className="empty-wiki"><p>Nenhum dado Core ainda.</p></div>}
      </div>
    </div>
  )
}


function MenuManager({ data, allEntries, refresh, notify, fail }: {
  data: PublicData; allEntries: WikiEntry[]; refresh: () => Promise<void>; notify: (m: string) => void; fail: (e: unknown) => void
}) {
  const [texts, setTexts] = useState<SiteTexts>(() => ({
    ...data.texts,
    menuItems: data.texts.menuItems?.length ? data.texts.menuItems : [
      { label: 'Início', url: '/', visible: true },
      { label: 'Enciclopédia', url: '/encyclopedia', visible: true },
      { label: 'Novidades', url: '/new-releases', visible: true },
      { label: data.texts.mainSiteLabel || 'Site Oficial', url: data.texts.mainSiteUrl || 'https://adventureofliberty.com/', visible: true },
      { label: data.texts.discordLabel || 'AOL Oficial', url: data.texts.discordUrl || 'https://discord.gg/CAfmBDkgA', visible: true, discord: true },
    ],
  }))
  const [subgroups, setSubgroups] = useState<{ title: string; slugs: string[]; icon?: string }[]>(() =>
    data.texts.itemSubgroups?.length ? data.texts.itemSubgroups : ITEM_SUBGROUPS.map((g) => ({ title: g.title, slugs: [...g.slugs] })))
  const [editingSubgroup, setEditingSubgroup] = useState<number | null>(null)
  const [editingMenuIndex, setEditingMenuIndex] = useState<number | null>(null)
  const [menuItemBackup, setMenuItemBackup] = useState<string>('')
  const [busy, setBusy] = useState(false)
  const save = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      const existing = allEntries.find((e) => e.slug === SITE_TEXTS_SLUG)
      const categorySlug = existing?.category_slug ?? data.categories[0]?.slug
      if (!categorySlug) throw new Error('Crie ao menos uma categoria antes de salvar o menu.')
      const payload = {
        title: 'Textos do site (registro especial)', slug: SITE_TEXTS_SLUG, category_slug: categorySlug,
        summary: '', content: '', status: 'published' as const,
        metadata: { type: 'pagina' as const, siteTexts: { ...data.texts, ...texts, itemSubgroups: subgroups } }, cover_image_url: null,
      }
      const client = requireSupabase()
      const { error } = existing?.id
        ? await client.from('wiki_entries').update(payload).eq('id', existing.id)
        : await client.from('wiki_entries').insert(payload)
      if (error) throw error
      notify('Menu salvo e aplicado no site.')
      await refresh()
    } catch (err) { fail(err) } finally { setBusy(false) }
  }
  return (
    <form className="admin-form menu-manager" onSubmit={save}>
      <h2>☰ Menu do site</h2>
      <p className="form-help">Área exclusiva do menu: itens um abaixo do outro, fonte, cores, botão Discord e idiomas. Edite um item por vez e salve no fim.</p>
      <fieldset className="list-editor">
          <legend>Menu principal (edição total)</legend>
          <p className="form-help">Itens do menu do topo e do hambúrguer no celular. Clique em Editar para mexer em um item por vez. URL começando com / é página da Wiki; https:// abre fora.</p>
          {(texts.menuItems ?? []).map((item, index) => (
            <div className="list-editor-row" key={index}>
              {editingMenuIndex === index ? (
                <>
                  <div className="list-editor-fields">
                    <div className="field-grid">
                      <label>Texto do item<input autoFocus value={item.label} onChange={(e) => setTexts({ ...texts, menuItems: (texts.menuItems ?? []).map((it, i) => i === index ? { ...it, label: e.target.value } : it) })} placeholder="Ex.: Início" /></label>
                      <label>Link (URL)<input value={item.url} onChange={(e) => setTexts({ ...texts, menuItems: (texts.menuItems ?? []).map((it, i) => i === index ? { ...it, url: e.target.value } : it) })} placeholder="/encyclopedia ou https://..." /></label>
                    </div>
                    <label className="checkbox-field"><input type="checkbox" checked={item.visible !== false} onChange={(e) => setTexts({ ...texts, menuItems: (texts.menuItems ?? []).map((it, i) => i === index ? { ...it, visible: e.target.checked } : it) })} /> Visível no menu</label>
                    <div className="field-grid">
                      <label>Fonte deste item
                        <select value={item.font ?? ''} onChange={(e) => setTexts({ ...texts, menuItems: (texts.menuItems ?? []).map((it, i) => i === index ? { ...it, font: e.target.value || undefined } : it) })}>
                          <option value="">Padrão (Manrope)</option>
                          <option value="Cinzel, serif">Cinzel (títulos do site oficial)</option>
                          <option value="Manrope, sans-serif">Manrope</option>
                          <option value="Georgia, serif">Georgia</option>
                          <option value="'Times New Roman', serif">Times New Roman</option>
                          <option value="Verdana, sans-serif">Verdana</option>
                        </select>
                      </label>
                      <label>Cor do texto deste item
                        <span className="color-row">
                          <input type="color" value={item.color || '#6d675c'} onChange={(e) => setTexts({ ...texts, menuItems: (texts.menuItems ?? []).map((it, i) => i === index ? { ...it, color: e.target.value } : it) })} />
                          <input value={item.color ?? ''} onChange={(e) => setTexts({ ...texts, menuItems: (texts.menuItems ?? []).map((it, i) => i === index ? { ...it, color: e.target.value || undefined } : it) })} placeholder="padrão" />
                        </span>
                      </label>
                      <label>Cor ao passar o mouse
                        <span className="color-row">
                          <input type="color" value={item.hoverColor || '#9a6a24'} onChange={(e) => setTexts({ ...texts, menuItems: (texts.menuItems ?? []).map((it, i) => i === index ? { ...it, hoverColor: e.target.value } : it) })} />
                          <input value={item.hoverColor ?? ''} onChange={(e) => setTexts({ ...texts, menuItems: (texts.menuItems ?? []).map((it, i) => i === index ? { ...it, hoverColor: e.target.value || undefined } : it) })} placeholder="padrão" />
                        </span>
                      </label>
                      <label>Cor de fundo deste item
                        <span className="color-row">
                          <input type="color" value={item.bg || '#fbfaf7'} onChange={(e) => setTexts({ ...texts, menuItems: (texts.menuItems ?? []).map((it, i) => i === index ? { ...it, bg: e.target.value } : it) })} />
                          <input value={item.bg ?? ''} onChange={(e) => setTexts({ ...texts, menuItems: (texts.menuItems ?? []).map((it, i) => i === index ? { ...it, bg: e.target.value || undefined } : it) })} placeholder="padrão" />
                        </span>
                      </label>
                    </div>
                    <div className="core-preview">
                      <small>PRÉVIA DESTE ITEM</small>
                      <span style={{ fontFamily: item.font, color: item.color, background: item.bg, padding: item.bg ? '4px 12px' : undefined, fontWeight: 700 }}>{item.label || 'Texto do item'}</span>
                    </div>
                    <div className="form-actions">
                      <button type="button" className="gold-button" onClick={() => setEditingMenuIndex(null)}>Concluir este item</button>
                      <button type="button" className="mini-button" onClick={() => {
                        const backup = JSON.parse(menuItemBackup || 'null')
                        if (backup) setTexts({ ...texts, menuItems: (texts.menuItems ?? []).map((it, i) => i === index ? backup : it) })
                        setEditingMenuIndex(null)
                      }}>Cancelar</button>
                    </div>
                    <p className="form-help">Depois de concluir, clique em “Salvar menu” no fim para aplicar no site.</p>
                  </div>
                </>
              ) : (
                <>
                  <div className="list-editor-fields">
                    <strong>{item.label || '(sem texto)'}</strong>
                    <small className="menu-item-summary">{item.url} · {item.visible !== false ? 'visível' : 'oculto'}</small>
                  </div>
                  <div className="list-editor-actions">
                    <button type="button" title="Editar este item" onClick={() => { setMenuItemBackup(JSON.stringify(item)); setEditingMenuIndex(index) }}>Editar</button>
                    <button type="button" title="Mover para cima" onClick={() => { const items = [...(texts.menuItems ?? [])]; if (index > 0) { [items[index - 1], items[index]] = [items[index], items[index - 1]]; setTexts({ ...texts, menuItems: items }) } }}>↑</button>
                    <button type="button" title="Mover para baixo" onClick={() => { const items = [...(texts.menuItems ?? [])]; if (index < items.length - 1) { [items[index + 1], items[index]] = [items[index], items[index + 1]]; setTexts({ ...texts, menuItems: items }) } }}>↓</button>
                    <button type="button" className="danger" title="Remover item" onClick={() => { if (window.confirm(`Remover “${item.label}” do menu?`)) setTexts({ ...texts, menuItems: (texts.menuItems ?? []).filter((_, i) => i !== index) }) }}>✕</button>
                  </div>
                </>
              )}
            </div>
          ))}
          <div className="form-actions">
            <button type="button" className="mini-button" onClick={() => { const items = [...(texts.menuItems ?? []), { label: '', url: '/', visible: true }]; setTexts({ ...texts, menuItems: items }); setMenuItemBackup(JSON.stringify(items[items.length - 1])); setEditingMenuIndex(items.length - 1) }}>+ Adicionar item ao menu</button>
          </div>
          <label className="checkbox-field"><input type="checkbox" checked={texts.langVisible !== false} onChange={(e) => setTexts({ ...texts, langVisible: e.target.checked })} /> Mostrar seletor de idioma (PT-BR, EN-US, ES, PH)</label>
      </fieldset>
      <fieldset className="list-editor">
        <legend>Ícones dos grupos (Mundo, Itens...)</legend>
        <p className="form-help">Ícone enviado para cada grupo principal do menu lateral e da Enciclopédia.</p>
        <div className="field-grid">
          {groupCategories(data.categories).map((group) => (
            <ImageField key={group.slug} label={`Ícone de ${group.title}`} value={texts.groupIcons?.[group.slug] ?? ''} onChange={(url) => setTexts({ ...texts, groupIcons: { ...(texts.groupIcons ?? {}), [group.slug]: url } })} folder="icons" />
          ))}
        </div>
      </fieldset>
      <fieldset className="list-editor">
        <legend>Dropdowns de Itens (Armaduras, Armas, Drops, Classes, Pets, Montarias...)</legend>
        <p className="form-help">Grupos que aparecem dentro de Itens no menu lateral, no hambúrguer e na Enciclopédia. Edite um grupo por vez: nome do dropdown e quais seções entram nele.</p>
        {subgroups.map((sub, index) => (
          <div className="list-editor-row" key={index}>
            {editingSubgroup === index ? (
              <div className="list-editor-fields">
                <label>Nome do dropdown<input autoFocus value={sub.title} onChange={(e) => setSubgroups(subgroups.map((g, i) => i === index ? { ...g, title: e.target.value } : g))} /></label>
                <ImageField label="Ícone do dropdown (imagem enviada)" value={sub.icon ?? ''} onChange={(url) => setSubgroups(subgroups.map((g, i) => i === index ? { ...g, icon: url || undefined } : g))} folder="icons" />
                <div className="subgroup-cats">
                  {data.categories.filter((c) => c.group === 'Items' || c.group === 'Itens').map((category) => (
                    <label key={category.slug} className="checkbox-field">
                      <input type="checkbox" checked={sub.slugs.includes(category.slug)} onChange={(e) => setSubgroups(subgroups.map((g, i) => i === index
                        ? { ...g, slugs: e.target.checked ? [...g.slugs, category.slug] : g.slugs.filter((slug) => slug !== category.slug) }
                        : g))} />
                      {categoryTitle(category)}
                    </label>
                  ))}
                </div>
                <div className="form-actions">
                  <button type="button" className="gold-button" onClick={() => setEditingSubgroup(null)}>Concluir este dropdown</button>
                </div>
              </div>
            ) : (
              <>
                <div className="list-editor-fields">
                  <strong>{sub.icon && <img className="category-icon" src={sub.icon} alt="" />}{sub.title}</strong>
                  <small className="menu-item-summary">{sub.slugs.map((slug) => { const cat = data.categories.find((c) => c.slug === slug); return cat ? categoryTitle(cat) : slug }).join(' · ') || 'nenhuma seção'}</small>
                </div>
                <div className="list-editor-actions">
                  <button type="button" onClick={() => setEditingSubgroup(index)}>Editar</button>
                  <button type="button" title="Mover para cima" onClick={() => { const next = [...subgroups]; if (index > 0) { [next[index - 1], next[index]] = [next[index], next[index - 1]]; setSubgroups(next) } }}>↑</button>
                  <button type="button" title="Mover para baixo" onClick={() => { const next = [...subgroups]; if (index < next.length - 1) { [next[index + 1], next[index]] = [next[index], next[index + 1]]; setSubgroups(next) } }}>↓</button>
                  <button type="button" className="danger" title="Remover dropdown" onClick={() => { if (window.confirm(`Remover o dropdown “${sub.title}”? As seções continuam existindo.`)) setSubgroups(subgroups.filter((_, i) => i !== index)) }}>✕</button>
                </div>
              </>
            )}
          </div>
        ))}
        <div className="form-actions">
          <button type="button" className="mini-button" onClick={() => { setSubgroups([...subgroups, { title: 'Novo dropdown', slugs: [] }]); setEditingSubgroup(subgroups.length) }}>+ Adicionar dropdown</button>
        </div>
      </fieldset>
      <button className="gold-button" disabled={busy}>{busy ? 'Salvando…' : 'Salvar menu'}</button>
    </form>
  )
}


const TUTORIAL_CHAPTERS: { id: string; icon: string; title: string; path?: string; body: string[]; preview: string }[] = [
  { id: 'visao', icon: '◈', title: 'Visão geral do painel', path: '/admin', preview: 'central', body: [
    'Este painel controla 100% da AOL Wiki: artigos, categorias, mídia, Dados Core, menu, aparência e acessos da equipe.',
    'Tudo que você salva aqui reflete no site em tempo real. Não precisa mexer em código nem em banco de dados.',
    'A aba Central mostra os números da Wiki e atalhos rápidos. As outras abas ficam no topo: Artigos, Novo registro, Categorias, Mídia, Dados Core, Menu, Aparência e Textos, Equipe / Acessos e este Tutorial.',
  ] },
  { id: 'artigos', icon: '▤', title: 'Artigos: gerenciar tudo que já existe', path: '/admin/artigos', preview: 'artigos', body: [
    'Lista todos os registros: publicados e rascunhos. Use a busca e os filtros por seção/tipo para achar rápido.',
    'Em cada registro: Editar (abre no Studio), Duplicar (cria cópia em rascunho), Publicar/Despublicar e Excluir.',
    'Rascunho não aparece no site. Só depois de publicar ele entra nas listagens, na busca e nos links.',
  ] },
  { id: 'studio', icon: '+', title: 'Novo registro (Studio): criar mob, NPC, item, quest...', path: '/admin/studio', preview: 'studio', body: [
    'Escolha o tipo do registro: NPC, Monstro/Mob, Boss, Item, Arma, Armadura, Classe, Localização/Mapa, Quest, Loja, Pet, Montaria, Evento ou Página genérica. Os campos mudam conforme o tipo.',
    'Preencha título, seção, resumo e descrição. Não existe campo de link/URL para digitar: ele é gerado sozinho do título, sem erro de duplicado.',
    'Vínculos são sempre por seleção: localização, NPC, quest, item, loja, drops e "Veja também" escolhem registros que já existem pelo nome.',
    'O Studio salva rascunho automaticamente enquanto você digita. No fim, clique em Publicar. A prévia ao lado mostra exatamente como a página vai ficar.',
  ] },
  { id: 'tipos', icon: '⚔', title: 'Campos de cada tipo', path: '/admin/studio', preview: 'tipos', body: [
    'NPC: cargo, diálogo (com condição), botões de opção, facção, loja e itens, várias localizações e quests dele.',
    'Mob/Boss: nível, dificuldade de 1 a 5 estrelas, HP, ataque/defesa, XP/ouro, elemento, fraquezas/resistências, ataques (nome, dano mínimo-máximo, descrição), habilidades, drops com quantidade/chance/temporário/raro, respawn e comportamento.',
    'Item/Arma/Armadura/Pet: dano, dano da arma, defesa, nível necessário, preço, venda (sellback), raridade e como obter.',
    'Montaria: velocidade, bônus, nível necessário, preço, venda (sellback), raridade, localização/NPC e como obter.',
    'Classe: arma, dano da arma, preço, venda, modelo de atributos, efeitos especiais, atributos e habilidades clicáveis.',
    'Localização: tipo de local, faixa de nível, comando de acesso, como chegar e os monstros/NPCs/quests/lojas daquele lugar.',
    'Quest: local, NPC que entrega, requisitos, repetível/uma vez/diária, objetivos e itens necessários com a fonte, recompensas (ouro, XP, reputação, itens), quest anterior e próxima.',
  ] },
  { id: 'imagens', icon: '▦', title: 'Imagens: upload, capa, galeria e versões Old/New', path: '/admin/studio', preview: 'imagens', body: [
    'Envie imagens direto do aparelho no campo de foto — sobe na hora para a Wiki, sem precisar de link externo.',
    'Foto principal + galeria com várias imagens: remover com ✕, reordenar e colocar legenda (texto alternativo).',
    'Versões: cadastre variações com rótulo livre (Old, New, Masculino, Feminino...). Com 1 versão aparece só a foto; com 2 ou mais, o visitante troca pelo seletor de versão.',
    'Na página pública, foto e galeria ficam dentro de um "+" fechado com o título em destaque: clicou, abre; clicou de novo, fecha.',
  ] },
  { id: 'links', icon: '🔗', title: 'Links dentro dos textos: selecionar e linkar + comando $', path: '/admin/studio', preview: 'links', body: [
    'Selecione qualquer palavra ou trecho em qualquer campo de texto: aparece uma barrinha embaixo da tela para linkar um registro existente da Wiki, colar uma URL qualquer ou deixar em negrito. O texto exibido continua sendo o trecho que você selecionou.',
    'Comando rápido: escreva $Mogrown em qualquer texto e vira link para a página do Mogrown. Nome composto: $[Red Fungo].',
    'Se a página ainda não existe, aparece só o nome, sem o $. Quando você criar a página, o link passa a funcionar sozinho.',
    'Funciona em descrição, localização, mapa, diálogo, ataques, habilidades, notas, comportamento e quests.',
  ] },
  { id: 'pagina', icon: '✦', title: 'Como a página pública é montada', preview: 'pagina', body: [
    'Rota no topo: AOL Wiki » Grupo » Seção » Título. Depois título grande, resumo e a Descrição dentro de um "+" clicável.',
    'Informações em lista: tipo, seção, localização clicável, mapa, dificuldade em estrelas, raridade colorida em Cinzel, preço, venda, dano da arma, modelo de atributos e o que mais o tipo tiver.',
    'Foto por último, dentro do "+". Ataques e habilidades são itens clicáveis com a descrição embaixo do nome. Quests expandem mostrando recompensas, como concluir e o que matar.',
    'Notas, notas clicáveis, curiosidades, efeitos especiais e "Veja também" clicável fecham a página.',
  ] },
  { id: 'categorias', icon: '☰', title: 'Categorias (seções da Wiki)', path: '/admin/categorias', preview: 'categorias', body: [
    'Crie, edite e exclua seções: título, grupo (Mundo/Itens ou outro nome livre), descrição e ordem de exibição.',
    'O menu lateral, a Enciclopédia, a home e o seletor de seção do Studio derivam daqui automaticamente.',
    'Hoje são 21 seções: Mundo (6) + Itens (15).',
  ] },
  { id: 'midia', icon: '🖼', title: 'Mídia: galeria de imagens', path: '/admin/midia', preview: 'midia', body: [
    'Todas as imagens enviadas ficam aqui: enviar novas, buscar, copiar a URL e excluir (apaga da galeria e do armazenamento).',
    'Imagens enviadas pelo Studio também aparecem aqui.',
  ] },
  { id: 'core', icon: '◆', title: 'Dados Core: raridade, elemento, facção, tag, localização', path: '/admin/core', preview: 'core', body: [
    'Registros que alimentam os seletores do Studio: raridades, localizações, tags, elementos e facções.',
    'Edição completa: nome, cor (seletor visual + código hex), descrição, ordem e ativo/inativo, com prévia ao vivo.',
    'A cor aparece no nome exibido na página, na fonte Cinzel dos títulos. Raridades atuais: Comum cinza, Incomum verde, Raro azul, Épico roxo, Lendário dourado — mude quando quiser, muda em todas as páginas de uma vez.',
    'No Studio, o campo Raridade é um seletor com as raridades cadastradas aqui.',
  ] },
  { id: 'menu', icon: '☰', title: 'Menu: editar item por item', path: '/admin/menu', preview: 'menu', body: [
    'Área exclusiva do menu do topo (e do hambúrguer no celular). Itens um abaixo do outro: Início, Enciclopédia, Novidades, Site Oficial e o botão Discord "AOL Oficial".',
    'Clique em Editar para mexer em um item por vez: texto, link, visível/oculto, fonte, cor do texto, cor ao passar o mouse e cor de fundo — tudo valendo só para aquele item, com prévia.',
    'Adicionar item novo, reordenar com ↑ ↓ e remover com ✕. URL começando com / é página da Wiki; https:// abre fora.',
    'No fim, clique em Salvar menu para aplicar no site.',
  ] },
  { id: 'aparencia', icon: '🎨', title: 'Aparência e Textos', path: '/admin/aparencia', preview: 'aparencia', body: [
    'Identidade: título do site, descrição, logo (upload direto) e cor de destaque da Wiki inteira.',
    'Textos: home (texto pequeno, título, subtítulo, botões, bloco Novidades), nota do menu lateral, rodapé e link do site oficial.',
    'Deixar um campo vazio usa o texto padrão — que já é traduzido automaticamente nas 4 línguas.',
  ] },
  { id: 'equipe', icon: '🛡', title: 'Equipe / Acessos: moderadores com permissões', path: '/admin/equipe', preview: 'equipe', body: [
    'Crie acessos para a equipe com usuário e senha, cargo e permissões por área: Artigos, Categorias, Mídia, Dados Core, Aparência e Equipe.',
    'Quem não tem permissão de uma área nem vê a aba dela. Editar e excluir acessos também é aqui.',
    'Seu acesso Ozy é admin total: vê e edita tudo e cria os futuros moderadores. Troque a senha em "Alterar senha" sempre que ela passar por algum chat.',
  ] },
  { id: 'linguas', icon: '🌐', title: '4 línguas + tradução automática', preview: 'linguas', body: [
    'Seletor no menu: PT-BR, EN-US, ES e PH, igual ao site oficial. A escolha fica salva no aparelho do visitante.',
    'Menu, seções, categorias, tipos e rótulos do post já são traduzidos. O conteúdo dos registros também: ao trocar a língua, título, descrição e campos são traduzidos automaticamente, com cache para ficar rápido.',
    'Você escreve só em português: registro novo já nasce traduzido, sem cadastrar nada a mais.',
    'No celular, o menu vira hambúrguer com navegação, Discord, idiomas e as seções Mundo/Itens expansíveis.',
  ] },
]

const TUTORIAL_FUNGO = '/media/1797112943739-red-fungo.webp'
const TUTORIAL_LOGO = 'https://www.adventureofliberty.com/assets/logo-aol-2026.webp'

function TutorialPreview({ kind }: { kind: string }) {
  if (kind === 'menu') return (
    <div className="tutorial-preview">
      {['Início — /', 'Enciclopédia — /encyclopedia', 'Novidades — /new-releases', 'Site Oficial ↗ — adventureofliberty.com'].map((item) => (
        <div className="list-editor-row" key={item}><div className="list-editor-fields"><strong>{item.split(' — ')[0]}</strong><small className="menu-item-summary">{item.split(' — ')[1]} · visível</small></div><div className="list-editor-actions"><button type="button">Editar</button><button type="button">↑</button><button type="button">↓</button><button type="button" className="danger">✕</button></div></div>
      ))}
      <div className="list-editor-row"><div className="list-editor-fields"><strong>AOL Oficial</strong><small className="menu-item-summary">discord.gg/CAfmBDkgA · visível</small></div><div className="list-editor-actions"><button type="button">Editar</button></div></div>
      <p className="form-help">Exemplo real: clicando em Editar no “Início”, abre só ele — texto, link, fonte Cinzel, cor dourada — sem mexer nos outros.</p>
    </div>
  )
  if (kind === 'core') return (
    <div className="tutorial-preview">
      <div className="tutorial-row">
        {[['Comum', '#8a8378'], ['Incomum', '#2e9e4f'], ['Raro', '#2f6fd0'], ['Épico', '#8b3fd9'], ['Lendário', '#d9930d']].map(([name, color]) => (
          <span key={name} className="core-badge" style={{ color, fontSize: 21 }}>{name}</span>
        ))}
      </div>
      <p className="form-help">Exemplo real: o Red Fungo é <span className="core-badge" style={{ color: '#8a8378' }}>Comum</span>. Se você mudar a cor do Comum aqui, muda na página dele e de todos os itens comuns.</p>
    </div>
  )
  if (kind === 'pagina' || kind === 'imagens') return (
    <div className="tutorial-preview">
      <p className="tutorial-route">AOL Wiki » Mundo » Monstros » <strong>Red Fungo</strong></p>
      <h4 className="tutorial-entry-title">Red Fungo</h4>
      <details className="skill-item"><summary><b>+</b><span>Descrição</span></summary><div className="skill-body"><p>Primeiro mob do jogo, encontrado na Red Forest, próximo ao Mogrown.</p></div></details>
      <div className="aqw-info tutorial-info">
        <div><span>Tipo</span><strong>Monstro / Mob</strong></div>
        <div><span>Localização</span><strong>Próximo ao Mogrown</strong></div>
        <div><span>Mapa</span><strong>Red Forest</strong></div>
        <div><span>Raridade</span><strong><span className="core-badge" style={{ color: '#8a8378' }}>Comum</span></strong></div>
      </div>
      <details className="skill-item image-item" open>
        <summary><b>+</b><span>Imagem — Red Fungo</span><small>clique para ver</small></summary>
        <figure className="article-photo"><img src={TUTORIAL_FUNGO} alt="Red Fungo (foto real da Wiki)" /></figure>
      </details>
      <details className="skill-item"><summary><b>+</b><span>Ataque de Esporos</span><small>Dano 5–10</small></summary><div className="skill-body"><p>Descrição do ataque embaixo do nome, em largura total.</p></div></details>
      <p className="form-help">Foto e dados reais da página do Red Fungo, do jeito que o visitante vê.</p>
    </div>
  )
  if (kind === 'links') return (
    <div className="tutorial-preview">
      <p>Localização: Próximo ao <mark>$Mogrown</mark> → vira link para a página do <a href="#tutorial" onClick={(e) => e.preventDefault()}>Mogrown</a></p>
      <p>Drop: <mark>$[Esporo Vermelho]</mark> → link para o item, mesmo com nome composto.</p>
      <div className="tutorial-bar"><span>Linkar “Mogrown”</span><button type="button">Linkar registro</button><button type="button">Linkar URL</button><button type="button"><strong>Negrito</strong></button><button type="button">✕</button></div>
      <p className="form-help">Exemplo real: selecione “Red Forest” na descrição e linke o registro da localização — o texto continua “Red Forest”, clicável.</p>
    </div>
  )
  if (kind === 'linguas') return (
    <div className="tutorial-preview">
      <div className="tutorial-row">
        {['🇧🇷 PT-BR', '🇺🇸 EN-US', '🇪🇸 ES', '🇵🇭 PH'].map((l) => <span key={l} className="tutorial-chip">{l}</span>)}
        <span className="hamburger tutorial-hamburger"><span /><span /><span /></span>
      </div>
      <p className="form-help">Exemplo real: “Monstros” vira Monsters / Monstruos / Mga Halimaw, e a descrição do Red Fungo é traduzida sozinha ao trocar a língua.</p>
    </div>
  )
  if (kind === 'studio' || kind === 'tipos') return (
    <div className="tutorial-preview">
      <div className="tutorial-row">
        {['NPC', 'Mob', 'Boss', 'Item', 'Arma', 'Armadura', 'Classe', 'Localização', 'Quest', 'Loja', 'Pet', 'Montaria', 'Evento'].map((tp) => <span key={tp} className="tutorial-chip">{tp}</span>)}
      </div>
      <div className="tutorial-example-form">
        <label>Tipo<input value="Monstro / Mob" readOnly /></label>
        <label>Título<input value="Red Fungo" readOnly /></label>
        <label>Seção<input value="Monstros" readOnly /></label>
        <label>Localização<input value="Próximo ao $Mogrown" readOnly /></label>
        <label>Raridade<input value="Comum" readOnly /></label>
      </div>
      <p className="form-help">Exemplo real preenchido: é assim que o Red Fungo foi cadastrado. Sem campo de URL — o link /entry/red-fungo nasceu sozinho do título.</p>
    </div>
  )
  if (kind === 'artigos') return (
    <div className="tutorial-preview">
      <div className="admin-row"><span><strong>Red Fungo</strong><small>Monstro / Mob · Monstros · publicado</small></span><div className="admin-row-actions"><button type="button">Editar</button><button type="button">Duplicar</button><button type="button">Despublicar</button><button type="button" className="danger">Excluir</button></div></div>
      <div className="admin-row"><span><strong>Red Forest</strong><small>Localização / Mapa · Localizações · rascunho</small></span><div className="admin-row-actions"><button type="button">Editar</button><button type="button">Publicar</button></div></div>
      <p className="form-help">Exemplo real: Red Fungo publicado aparece no site; Red Forest em rascunho ainda não — publique quando estiver pronta.</p>
    </div>
  )
  if (kind === 'categorias') return (
    <div className="tutorial-preview">
      <div className="tutorial-banners">
        <figure><img src="/assets/aol-encyclopedia-world.jpg" alt="Mundo" /><figcaption>Mundo (10 seções)</figcaption></figure>
        <figure><img src="/assets/aol-encyclopedia-items.jpg" alt="Itens" /><figcaption>Itens (23 seções)</figcaption></figure>
      </div>
      <p className="form-help">Banners reais da Enciclopédia. Criar uma seção aqui faz ela aparecer no menu lateral e no Studio na hora.</p>
    </div>
  )
  if (kind === 'midia') return (
    <div className="tutorial-preview">
      <div className="tutorial-banners">
        <figure><img src={TUTORIAL_FUNGO} alt="Red Fungo" /><figcaption>red-fungo.png</figcaption></figure>
        <figure><img src={TUTORIAL_LOGO} alt="Logo AOL" /><figcaption>logo-aol-2026.webp</figcaption></figure>
        <figure><img src="/assets/aol-wiki-wallpaper.jpg" alt="Wallpaper" /><figcaption>wallpaper da home</figcaption></figure>
      </div>
      <p className="form-help">Imagens reais que já estão na galeria da Wiki.</p>
    </div>
  )
  if (kind === 'aparencia') return (
    <div className="tutorial-preview tutorial-row">
      <img src={TUTORIAL_LOGO} alt="Logo AOL real" className="tutorial-logo" />
      <div>
        <p><strong>Logo real atual:</strong> dragão dourado AOL — aparece no menu, na home, no rodapé e no login.</p>
        <p className="form-help">Trocar a logo aqui troca em todos esses lugares de uma vez.</p>
      </div>
    </div>
  )
  if (kind === 'equipe') return (
    <div className="tutorial-preview">
      <div className="admin-row"><span><strong>ozy</strong><small>administrador · acesso total</small></span><span className="tutorial-chip">tudo liberado</span></div>
      <div className="admin-row"><span><strong>moderador-exemplo</strong><small>moderador · só Artigos e Mídia</small></span><span className="tutorial-chip">sem Menu/Aparência</span></div>
      <p className="form-help">Exemplo: moderador só de conteúdo não vê Menu, Aparência nem Equipe — só o que você liberar.</p>
    </div>
  )
  return (
    <div className="tutorial-preview">
      <div className="tutorial-row">
        {['◈ Central', 'Artigos', '+ Novo registro', 'Categorias', 'Mídia', 'Dados Core', '☰ Menu', 'Aparência e Textos', '🛡 Equipe / Acessos', '🎓 Tutorial'].map((tab) => <span key={tab} className="tutorial-chip">{tab}</span>)}
      </div>
      <img src="/assets/aol-wiki-wallpaper.jpg" alt="Visual real da AOL Wiki" className="tutorial-wide" />
      <p className="form-help">Visual real da home da Wiki que este painel controla.</p>
    </div>
  )
}

const TUTORIAL_DEVICE_TIPS: Record<string, { desktop: string; mobile: string }> = {
  visao: { desktop: 'No computador, as abas do painel ficam todas no topo, lado a lado.', mobile: 'No celular, as abas rolam para o lado com o dedo; a Central mostra os números empilhados.' },
  artigos: { desktop: 'Na tela grande, busca, filtros e ações ficam na mesma linha.', mobile: 'No celular, cada registro vira um bloco com os botões embaixo, sem cortar texto.' },
  studio: { desktop: 'No computador, o formulário fica à esquerda e a prévia ao vivo à direita.', mobile: 'No celular, formulário e prévia ficam um embaixo do outro; role para ver como a página está ficando.' },
  tipos: { desktop: 'Campos em duas colunas para preencher rápido com teclado e mouse.', mobile: 'Campos em uma coluna, com fonte grande para não dar zoom sozinho ao tocar.' },
  imagens: { desktop: 'Arraste ou clique para enviar; reordene com as setas.', mobile: 'Toque no campo de foto e escolha da galeria ou tire na hora com a câmera.' },
  links: { desktop: 'Selecione o texto com o mouse: a barrinha de linkar aparece embaixo da tela.', mobile: 'Segure o dedo sobre a palavra e arraste as alças para selecionar: a barrinha aparece embaixo.' },
  pagina: { desktop: 'Página em coluna única centralizada, fonte grande, sem vão ao lado da foto.', mobile: 'Mesma coluna, ocupando a largura do celular; toque no "+" para abrir descrição, foto e ataques.' },
  categorias: { desktop: 'Lista completa com grupo, ordem e ações visíveis.', mobile: 'Cada seção em um bloco, com Editar/Excluir embaixo.' },
  midia: { desktop: 'Grade de imagens com busca e copiar URL.', mobile: 'Grade em uma coluna; toque para copiar a URL ou excluir.' },
  core: { desktop: 'Seletor de cor visual + código hex, com prévia em Cinzel ao lado.', mobile: 'Toque na cor para abrir o seletor do aparelho; a prévia fica logo abaixo.' },
  menu: { desktop: 'Itens um abaixo do outro; Editar abre só aquele item, com fonte e cores dele.', mobile: 'Mesma lista empilhada; o Editar abre embaixo do item, sem sair da tela.' },
  aparencia: { desktop: 'Identidade e textos lado a lado.', mobile: 'Um formulário embaixo do outro, campos em largura total.' },
  equipe: { desktop: 'Permissões em grade, marcando por área.', mobile: 'Permissões empilhadas com caixas grandes para tocar.' },
  linguas: { desktop: 'Seletor de idioma no topo, ao lado do Discord e da busca.', mobile: 'Idiomas dentro do menu hambúrguer, em botões grandes: PT-BR, EN-US, ES, PH.' },
}

function TutorialManager() {
  const [openId, setOpenId] = useState(TUTORIAL_CHAPTERS[0].id)
  const [device, setDevice] = useState<'desktop' | 'mobile'>(() => (typeof window !== 'undefined' && window.innerWidth <= 860 ? 'mobile' : 'desktop'))
  const navigate = useNavigate()
  return (
    <div className="tutorial-page">
      <h2>🎓 Tutorial do painel</h2>
      <p className="form-help">Tudo que dá para fazer na AOL Wiki, capítulo por capítulo, com visualização real. Clique num capítulo para abrir; o botão dourado leva direto para a área de verdade.</p>
      <div className="tutorial-device-switch" role="tablist" aria-label="Versão do tutorial">
        <button type="button" className={device === 'desktop' ? 'active' : ''} onClick={() => setDevice('desktop')}>🖥 Tutorial Desktop</button>
        <button type="button" className={device === 'mobile' ? 'active' : ''} onClick={() => setDevice('mobile')}>📱 Tutorial Mobile</button>
      </div>
      <div className="tutorial-layout">
        <nav className="tutorial-index">
          {TUTORIAL_CHAPTERS.map((chapter, index) => (
            <button key={chapter.id} type="button" className={openId === chapter.id ? 'active' : ''} onClick={() => setOpenId(chapter.id)}>
              <span>{index + 1}. {chapter.icon} {chapter.title}</span>
            </button>
          ))}
        </nav>
        <div className="tutorial-chapters">
          {TUTORIAL_CHAPTERS.filter((chapter) => chapter.id === openId).map((chapter) => (
            <article key={chapter.id} className="tutorial-chapter">
              <h3>{chapter.icon} {chapter.title}</h3>
              {chapter.body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              <p className="tutorial-device-tip">{device === 'desktop' ? '🖥 No Desktop: ' : '📱 No Mobile: '}{TUTORIAL_DEVICE_TIPS[chapter.id]?.[device]}</p>
              <div className={device === 'mobile' ? 'device-frame phone' : 'device-frame desktop'}>
                <div className="device-bar"><span /><span /><span /><small>{device === 'mobile' ? 'wiki.adventureofliberty.com — celular' : 'wiki.adventureofliberty.com — computador'}</small></div>
                {device === 'mobile' ? (
                  <div className="device-mobile-head">
                    <strong>AOL Wiki</strong>
                    <span className="discord-button">AOL Oficial</span>
                    <span className="hamburger tutorial-hamburger"><span /><span /><span /></span>
                  </div>
                ) : (
                  <div className="device-desktop-head">
                    <strong>AOL Wiki</strong><span>Início</span><span>Enciclopédia</span><span>Novidades</span><span>Site Oficial ↗</span>
                    <span className="discord-button">AOL Oficial</span><span>🌐 PT-BR</span>
                  </div>
                )}
                <TutorialPreview kind={chapter.preview} />
              </div>
              {chapter.path && <button type="button" className="gold-button" onClick={() => navigate(chapter.path!)}>Abrir esta área →</button>}
            </article>
          ))}
        </div>
      </div>
    </div>
  )
}

function AppearanceManager({ data, allEntries, refresh, notify, fail }: {
  data: PublicData; allEntries: WikiEntry[]; refresh: () => Promise<void>; notify: (m: string) => void; fail: (e: unknown) => void
}) {
  const [settings, setSettings] = useState({
    site_title: data.settings?.site_title ?? 'AOL Wiki',
    site_description: data.settings?.site_description ?? '',
    logo_url: data.settings?.logo_url ?? '',
    accent_color: data.settings?.accent_color ?? '#9a6a24',
  })
  const [texts, setTexts] = useState<SiteTexts>({ ...data.texts })
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    setSettings({
      site_title: data.settings?.site_title ?? 'AOL Wiki',
      site_description: data.settings?.site_description ?? '',
      logo_url: data.settings?.logo_url ?? '',
      accent_color: data.settings?.accent_color ?? '#9a6a24',
    })
    setTexts({ ...data.texts })
  }, [data.settings, data.texts])

  const saveSettings = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      const { error } = await requireSupabase().from('wiki_settings').upsert({
        id: 'main', site_title: settings.site_title, site_description: settings.site_description,
        logo_url: settings.logo_url || null, accent_color: settings.accent_color,
      }, { onConflict: 'id' })
      if (error) throw error
      notify('Aparência salva e aplicada no site.')
      await refresh()
    } catch (err) { fail(err) } finally { setBusy(false) }
  }

  const saveTexts = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      // Textos da home/menu/rodapé vivem num registro especial publicado e oculto das listagens,
      // para não exigir migração de banco.
      const existing = allEntries.find((e) => e.slug === SITE_TEXTS_SLUG)
      const categorySlug = existing?.category_slug ?? data.categories[0]?.slug
      if (!categorySlug) throw new Error('Crie ao menos uma categoria antes de salvar os textos do site.')
      const payload = {
        title: 'Textos do site (registro especial)', slug: SITE_TEXTS_SLUG, category_slug: categorySlug,
        summary: '', content: '', status: 'published' as const,
        metadata: { type: 'pagina' as const, siteTexts: { ...data.texts, ...texts, menuItems: data.texts.menuItems, menuFont: data.texts.menuFont, menuColor: data.texts.menuColor, menuBg: data.texts.menuBg, menuHoverColor: data.texts.menuHoverColor, discordLabel: data.texts.discordLabel, discordUrl: data.texts.discordUrl, discordVisible: data.texts.discordVisible, langVisible: data.texts.langVisible } }, cover_image_url: null,
      }
      const client = requireSupabase()
      const { error } = existing?.id
        ? await client.from('wiki_entries').update(payload).eq('id', existing.id)
        : await client.from('wiki_entries').insert(payload)
      if (error) throw error
      notify('Textos do site salvos e aplicados.')
      await refresh()
    } catch (err) { fail(err) } finally { setBusy(false) }
  }

  const textField = (label: string, key: 'heroEyebrow' | 'heroTitle' | 'heroSubtitle' | 'heroButton1' | 'heroButton2' | 'sidebarNoteTitle' | 'sidebarNote' | 'homeNewsTitle' | 'homeNewsText' | 'footerLeft' | 'footerRight' | 'mainSiteLabel' | 'mainSiteUrl' | 'discordLabel' | 'discordUrl', placeholder?: string) => (
    <label>{label}<input value={texts[key] ?? ''} onChange={(e) => setTexts({ ...texts, [key]: e.target.value })} placeholder={placeholder} /></label>
  )

  return (
    <div className="appearance-grid">
      <form className="admin-form" onSubmit={saveSettings}>
        <h2>Identidade da Wiki</h2>
        <label>Título do site<input value={settings.site_title} onChange={(e) => setSettings({ ...settings, site_title: e.target.value })} /></label>
        <label>Descrição<textarea rows={2} value={settings.site_description} onChange={(e) => setSettings({ ...settings, site_description: e.target.value })} /></label>
        <ImageField label="Logo" value={settings.logo_url} onChange={(url) => setSettings({ ...settings, logo_url: url })} folder="branding" />
        <label>Cor de destaque
          <span className="color-row">
            <input type="color" value={settings.accent_color} onChange={(e) => setSettings({ ...settings, accent_color: e.target.value })} />
            <input value={settings.accent_color} onChange={(e) => setSettings({ ...settings, accent_color: e.target.value })} />
          </span>
        </label>
        <button className="gold-button" disabled={busy}>{busy ? 'Salvando…' : 'Salvar aparência'}</button>
      </form>
      <form className="admin-form" onSubmit={saveTexts}>
        <h2>Textos da home, menu e rodapé</h2>
        {textField('Home: texto pequeno acima do título', 'heroEyebrow', 'A ENCICLOPÉDIA OFICIAL')}
        {textField('Home: título principal', 'heroTitle', 'Adventure of Liberty Wiki.')}
        {textField('Home: subtítulo', 'heroSubtitle', 'O arquivo vivo do mundo...')}
        <div className="field-grid">
          {textField('Botão 1', 'heroButton1', 'Explorar enciclopédia')}
          {textField('Botão 2', 'heroButton2', 'Ver novidades')}
        </div>
        <div className="field-grid">
          {textField('Menu lateral: título da nota', 'sidebarNoteTitle', 'A AOL WIKI')}
          {textField('Menu lateral: nota', 'sidebarNote', 'O arquivo vivo...')}
        </div>
        {textField('Home: título do bloco Novidades', 'homeNewsTitle')}
        {textField('Home: texto do bloco Novidades', 'homeNewsText')}
        <div className="field-grid">
          {textField('Rodapé: esquerda', 'footerLeft')}
          {textField('Rodapé: direita', 'footerRight')}
        </div>
        <div className="field-grid">
          {textField('Link do site oficial: rótulo', 'mainSiteLabel', 'Site Oficial')}
          {textField('Link do site oficial: URL', 'mainSiteUrl', 'https://adventureofliberty.com/')}
        </div>

                <button className="gold-button" disabled={busy}>{busy ? 'Salvando…' : 'Salvar textos'}</button>
      </form>
    </div>
  )
}

const PERMISSION_LABELS: { key: keyof WikiPermissions; label: string }[] = [
  { key: 'articles', label: 'Artigos (criar/editar/publicar)' },
  { key: 'categories', label: 'Categorias' },
  { key: 'media', label: 'Mídia' },
  { key: 'core', label: 'Dados Core' },
  { key: 'appearance', label: 'Aparência e Textos' },
  { key: 'team', label: 'Equipe / Acessos' },
]

function TeamManager({ notify, fail }: { notify: (m: string) => void; fail: (e: unknown) => void }) {
  const [profiles, setProfiles] = useState<TeamProfile[]>([])
  const [loadError, setLoadError] = useState('')
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ username: '', password: '', role_name: 'moderador' })
  const [formPermissions, setFormPermissions] = useState<WikiPermissions>({
    articles: true, categories: false, media: true, core: false, appearance: false, team: false,
  })
  const [editing, setEditing] = useState<TeamProfile | null>(null)
  const [editPermissions, setEditPermissions] = useState<WikiPermissions>({
    articles: false, categories: false, media: false, core: false, appearance: false, team: false,
  })

  const loadProfiles = useCallback(async () => {
    try {
      const { data, error } = await requireSupabase().from('wiki_team_profiles').select('*').order('username')
      if (error) throw error
      setProfiles((data ?? []) as TeamProfile[])
      setLoadError('')
    } catch (err) {
      setLoadError(`Não foi possível listar os acessos: ${errorMessage(err)}. Se for permissão (RLS), a política de leitura de wiki_team_profiles precisa liberar admins.`)
    }
  }, [])
  useEffect(() => { void loadProfiles() }, [loadProfiles])

  const createAccess = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      const { error } = await requireSupabase().functions.invoke('create-wiki-user', {
        body: {
          username: form.username.trim(), password: form.password, role_name: form.role_name,
          permissions: permissionsToProfile(formPermissions),
        },
      })
      if (error) throw error
      notify(`Acesso “${form.username.trim()}” criado. A pessoa entra em /admin com esse login e senha.`)
      setForm({ username: '', password: '', role_name: 'moderador' })
      await loadProfiles()
    } catch (err) { fail(err) } finally { setBusy(false) }
  }

  const startEdit = (profile: TeamProfile) => {
    setEditing({ ...profile })
    setEditPermissions(permissionsFromProfile(profile.permissions))
  }
  const saveEdit = async () => {
    if (!editing) return
    setBusy(true)
    try {
      const { error } = await requireSupabase().from('wiki_team_profiles').update({
        role_name: editing.role_name, active: editing.active, permissions: permissionsToProfile(editPermissions),
      }).eq('user_id', editing.user_id)
      if (error) throw error
      notify(`Acesso “${editing.username}” atualizado.`)
      setEditing(null)
      await loadProfiles()
    } catch (err) { fail(err) } finally { setBusy(false) }
  }
  const removeProfile = async (profile: TeamProfile) => {
    if (!window.confirm(`Remover o acesso de “${profile.username}” ao painel? A conta de login continua existindo, mas sem permissões.`)) return
    try {
      const { error } = await requireSupabase().from('wiki_team_profiles').delete().eq('user_id', profile.user_id)
      if (error) throw error
      notify(`Acesso de “${profile.username}” removido.`)
      await loadProfiles()
    } catch (err) { fail(err) }
  }

  const permissionChecks = (value: WikiPermissions, onChange: (p: WikiPermissions) => void) => (
    <div className="permission-grid">
      {PERMISSION_LABELS.map(({ key, label }) => (
        <label key={key}>
          <input type="checkbox" checked={value[key]} onChange={(e) => onChange({ ...value, [key]: e.target.checked })} /> {label}
        </label>
      ))}
    </div>
  )

  return (
    <div className="admin-editor single-editor">
      <form className="admin-form" onSubmit={createAccess}>
        <h2>Criar acesso</h2>
        <p className="form-help">Crie login, senha, cargo e o que essa pessoa pode editar. Ela entra em /admin com o login criado.</p>
        <label>Login<input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required placeholder="Ex.: Ozy" /></label>
        <label>Senha inicial<input type="password" minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required /></label>
        <label>Cargo<input value={form.role_name} onChange={(e) => setForm({ ...form, role_name: e.target.value })} placeholder="administrador, moderador, editor..." required /></label>
        <span className="image-field-label">Permissões</span>
        {permissionChecks(formPermissions, setFormPermissions)}
        <button className="gold-button" disabled={busy}>{busy ? 'Criando…' : 'Criar acesso'}</button>
      </form>
      <div className="admin-list">
        <h3 className="manager-group-title">Acessos existentes</h3>
        {loadError && <div className="admin-message error">{loadError}</div>}
        {profiles.map((profile) => (
          <div className="admin-row" key={profile.user_id}>
            <span>
              <strong>{profile.username}</strong>
              <small>{profile.role_name} · {profile.active ? 'ativo' : 'inativo'} · {PERMISSION_LABELS.filter(({ key }) => permissionsFromProfile(profile.permissions)[key]).map(({ label }) => label.split(' ')[0]).join(', ') || 'sem permissões'}</small>
            </span>
            <div className="admin-row-actions">
              <button type="button" onClick={() => startEdit(profile)}>Editar</button>
              <button type="button" className="danger" onClick={() => void removeProfile(profile)}>Excluir</button>
            </div>
          </div>
        ))}
        {!profiles.length && !loadError && <div className="empty-wiki"><p>Nenhum perfil de equipe listado.</p></div>}
        {editing && (
          <div className="admin-form">
            <h2>Editar acesso: {editing.username}</h2>
            <label>Cargo<input value={editing.role_name} onChange={(e) => setEditing({ ...editing, role_name: e.target.value })} /></label>
            <label className="checkbox-field"><input type="checkbox" checked={editing.active} onChange={(e) => setEditing({ ...editing, active: e.target.checked })} /> Acesso ativo</label>
            <span className="image-field-label">Permissões</span>
            {permissionChecks(editPermissions, setEditPermissions)}
            <div className="form-actions">
              <button type="button" className="gold-button" disabled={busy} onClick={() => void saveEdit()}>Salvar acesso</button>
              <button type="button" className="mini-button" onClick={() => setEditing(null)}>Cancelar</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
