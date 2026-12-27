import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { supabase } from './lib/supabase'
const Admin = lazy(() => import('./wiki/Admin').then((m) => ({ default: m.Admin })))
const WikiLogin = lazy(() => import('./wiki/Admin').then((m) => ({ default: m.WikiLogin })))
const SITE_TEXTS_SLUG = '__site-texts'
import { errorMessage } from './wiki/data'
import {
  CategoryPage, CookieBanner, Encyclopedia, EntryPage, Home, Layout, Releases, type PublicData, TagPage, FilterPage } from './wiki/Public'
import {
  ALL_PERMISSIONS, NO_PERMISSIONS, permissionsFromProfile,
  type CoreOption, type SiteTexts, type WikiCategory, type WikiEntry, type WikiPermissions, type WikiSettings,
} from './wiki/types'

function useWikiData() {
  const [categories, setCategories] = useState<WikiCategory[]>([])
  const [entries, setEntries] = useState<WikiEntry[]>([])
  const [settings, setSettings] = useState<WikiSettings | null>(null)
  const [coreOptions, setCoreOptions] = useState<CoreOption[]>([])
  const [texts, setTexts] = useState<SiteTexts>({})
  const [loading, setLoading] = useState(Boolean(supabase))
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!supabase) { setLoading(false); return }
    setError('')
    try {
      const [categoryResult, entryResult, settingsResult, coreResult] = await Promise.all([
        supabase.from('wiki_categories').select('id,title,slug,group,description,sort_order,icon_url').order('sort_order'),
        supabase.from('wiki_entries').select('*').eq('status', 'published').order('updated_at', { ascending: false }),
        supabase.from('wiki_settings').select('*').eq('id', 'main').maybeSingle(),
        supabase.from('wiki_core_options').select('*').order('sort_order'),
      ])
      if (categoryResult.error) throw categoryResult.error
      if (entryResult.error) throw entryResult.error
      if (settingsResult.error) throw settingsResult.error
      if (categoryResult.data?.length) setCategories(categoryResult.data as WikiCategory[])
      const allPublished = (entryResult.data ?? []) as WikiEntry[]
      const textsEntry = allPublished.find((e) => e.slug === SITE_TEXTS_SLUG)
      if (textsEntry?.metadata?.siteTexts) setTexts(textsEntry.metadata.siteTexts)
      setEntries(allPublished.filter((e) => e.slug !== SITE_TEXTS_SLUG))
      if (settingsResult.data) setSettings(settingsResult.data as WikiSettings)
      if (coreResult.data) setCoreOptions(coreResult.data as CoreOption[])
    } catch (loadError) {
      setError(errorMessage(loadError))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  // Cor de destaque e título da aba a partir das configurações editáveis.
  useEffect(() => {
    if (settings?.accent_color) document.documentElement.style.setProperty('--gold', settings.accent_color)
    if (settings?.site_title) document.title = `${settings.site_title} — Adventure of Liberty`
  }, [settings])

  const data: PublicData = { categories, entries, settings, texts, coreOptions, loading, error }
  return { data, reload: load }
}

function ScrollTop() {
  const location = useLocation()
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'auto' }) }, [location.pathname])
  return null
}

type SessionState = { userId: string; label: string } | null

function App() {
  const { data, reload } = useWikiData()
  const location = useLocation()
  const [session, setSession] = useState<SessionState>(null)
  const [permissions, setPermissions] = useState<WikiPermissions>({ ...NO_PERMISSIONS })
  const [authLoading, setAuthLoading] = useState(Boolean(supabase))

  const resolvePermissions = useCallback(async (userId: string) => {
    if (!supabase) return
    try {
      const [adminResult, profileResult] = await Promise.all([
        supabase.from('wiki_admins').select('role').eq('user_id', userId).maybeSingle(),
        supabase.from('wiki_team_profiles').select('username,role_name,permissions,active').eq('user_id', userId).maybeSingle(),
      ])
      if (adminResult.data) {
        setPermissions({ ...ALL_PERMISSIONS })
        return
      }
      const profile = profileResult.data as { permissions: Record<string, unknown>; active: boolean } | null
      if (profile?.active) setPermissions(permissionsFromProfile(profile.permissions))
      else setPermissions({ ...NO_PERMISSIONS })
    } catch {
      setPermissions({ ...NO_PERMISSIONS })
    }
  }, [])

  useEffect(() => {
    const client = supabase
    if (!client) { setAuthLoading(false); return undefined }
    let cancelled = false
    void client.auth.getSession().then(async ({ data: auth }) => {
      if (cancelled) return
      const user = auth.session?.user
      setSession(user ? { userId: user.id, label: user.email?.replace('@aolwiki.local', '') ?? 'admin' } : null)
      if (user) await resolvePermissions(user.id)
      if (!cancelled) setAuthLoading(false)
    })
    const { data: listener } = client.auth.onAuthStateChange((_event, next) => {
      const user = next?.user
      setSession(user ? { userId: user.id, label: user.email?.replace('@aolwiki.local', '') ?? 'admin' } : null)
      if (user) void resolvePermissions(user.id)
      else setPermissions({ ...NO_PERMISSIONS })
      setAuthLoading(false)
    })
    return () => { cancelled = true; void listener.subscription.unsubscribe() }
  }, [resolvePermissions])

  const adminElement = (
    <Suspense fallback={<div className="login-page"><p>Carregando…</p></div>}>
      {authLoading
        ? <div className="login-page"><p>Carregando autenticação…</p></div>
        : supabase && !session
          ? <WikiLogin />
          : <Admin data={data} reload={reload} permissions={permissions} userLabel={session?.label ?? 'admin'} />}
    </Suspense>
  )

  const routeTree = (
    <Routes>
      <Route path="/" element={<Home data={data} />} />
      <Route path="/encyclopedia" element={<Encyclopedia data={data} />} />
      <Route path="/category/:slug" element={<CategoryPage data={data} />} />
      <Route path="/entry/:slug" element={<EntryPage data={data} />} />
      <Route path="/tag/:tag" element={<TagPage data={data} />} />
      <Route path="/raridade/:value" element={<FilterPage data={data} kind="raridade" />} />
      <Route path="/rank/:value" element={<FilterPage data={data} kind="rank" />} />
      <Route path="/tipo-arma/:value" element={<FilterPage data={data} kind="tipo-arma" />} />
      <Route path="/new-releases" element={<Releases data={data} />} />
      <Route path="/admin" element={adminElement} />
      <Route path="/admin/artigos" element={adminElement} />
      <Route path="/admin/studio" element={adminElement} />
      <Route path="/admin/categorias" element={adminElement} />
      <Route path="/admin/categories" element={adminElement} />
      <Route path="/admin/midia" element={adminElement} />
      <Route path="/admin/core" element={adminElement} />
      <Route path="/admin/menu" element={adminElement} />
      <Route path="/admin/aparencia" element={adminElement} />
      <Route path="/admin/equipe" element={adminElement} />
      <Route path="/admin/tutorial" element={adminElement} />
      <Route path="/admin/team" element={adminElement} />
      <Route path="*" element={<div className="page-content"><div className="empty-wiki"><h1>Página não encontrada</h1><p>Esta página não existe nas crônicas da Wiki.</p><p><a className="gold-button" href="/encyclopedia">Enciclopédia</a></p></div></div>} />
    </Routes>
  )

  const isAdminRoute = location.pathname.startsWith('/admin')
  return (
    <>
      <ScrollTop />
      {isAdminRoute ? routeTree : (
        <Layout data={data}>
          {data.error && <div className="admin-message error page-error">Não foi possível carregar os dados da Wiki: {data.error}</div>}
          {routeTree}
        </Layout>
      )}
      {!isAdminRoute && location.pathname === '/' && <CookieBanner />}
    </>
  )
}

export default App
