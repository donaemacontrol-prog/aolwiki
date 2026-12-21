import { type ReactNode, useEffect, useRef, useState } from 'react'
import { uploadWikiImage, errorMessage } from './data'
import { ArticleView } from './Public'
import {
  ENTRY_TYPES, type AttackData, type CoreOption, type CustomField, type DialogueBlock, type DropData,
  type EntryMetadata, type EntryType, type EntryVariation, type LinkedRef, type LocationRef, type NpcButton,
  type QuestData, type SkillData, type WikiCategory, type WikiEntry,
} from './types'
import { categoryTitle, groupCategories, inferType, slugify, typeLabel } from './utils'

export const blankEntry = (): WikiEntry => ({
  title: '', slug: '', category_slug: '', summary: '', content: '', status: 'draft',
  metadata: { type: 'pagina', images: [], variations: [], tags: '' },
})

// Seleciona um registro que ja existe na Wiki (mostra o nome, guarda o vinculo).
export function EntrySelect({ entries, value, onPick, placeholder = '— nenhum —' }: {
  entries: WikiEntry[]
  value?: string
  onPick: (entry: WikiEntry | null) => void
  placeholder?: string
}) {
  const sorted = [...entries].sort((a, b) => a.title.localeCompare(b.title))
  return (
    <select value={value ?? ''} onChange={(e) => onPick(sorted.find((entry) => entry.slug === e.target.value) ?? null)}>
      <option value="">{placeholder}</option>
      {sorted.map((entry) => (
        <option key={entry.slug} value={entry.slug}>{entry.title}{entry.status === 'draft' ? ' (rascunho)' : ''}</option>
      ))}
    </select>
  )
}

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="form-field"><span>{label}</span>{children}{hint && <small className="field-hint">{hint}</small>}</label>
}

function ListEditor<T>({ title, hint, items, onChange, newItem, addLabel, render }: {
  title: string
  hint?: string
  items: T[]
  onChange: (items: T[]) => void
  newItem: () => T
  addLabel: string
  render: (item: T, update: (patch: Partial<T>) => void) => ReactNode
}) {
  const move = (index: number, dir: -1 | 1) => {
    const next = [...items]
    const target = index + dir
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange(next)
  }
  return (
    <fieldset className="list-editor">
      <legend>{title}</legend>
      {hint && <p className="form-help">{hint}</p>}
      {items.map((item, index) => (
        <div className="list-editor-row" key={index}>
          <div className="list-editor-fields">{render(item, (patch) => onChange(items.map((it, i) => (i === index ? { ...it, ...patch } : it))))}</div>
          <div className="list-editor-actions">
            <button type="button" title="Mover para cima" onClick={() => move(index, -1)}>↑</button>
            <button type="button" title="Mover para baixo" onClick={() => move(index, 1)}>↓</button>
            <button type="button" className="danger" title="Remover" onClick={() => onChange(items.filter((_, i) => i !== index))}>✕</button>
          </div>
        </div>
      ))}
      <button type="button" className="mini-button" onClick={() => onChange([...items, newItem()])}>+ {addLabel}</button>
    </fieldset>
  )
}

export function ImageField({ label, value, onChange, folder = 'wiki' }: {
  label: string
  value: string
  onChange: (url: string) => void
  folder?: string
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const upload = async (file: File) => {
    setBusy(true); setError('')
    try { onChange(await uploadWikiImage(file, folder)) } catch (err) { setError(errorMessage(err)) } finally { setBusy(false) }
  }
  return (
    <div className="image-field">
      <span className="image-field-label">{label}</span>
      <div className="image-field-row">
        {value ? <img src={value} alt="" className="image-field-thumb" /> : <span className="image-field-empty">Sem imagem</span>}
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="URL da imagem ou envie um arquivo →" />
        <button type="button" className="mini-button" disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? 'Enviando…' : 'Enviar imagem'}</button>
        {value && <button type="button" className="mini-button danger" title="Remover imagem" onClick={() => onChange('')}>✕</button>}
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) void upload(file); e.target.value = '' }} />
      </div>
      {error && <p className="form-error">{error}</p>}
    </div>
  )
}

function GalleryManager({ entry, updateMeta }: { entry: WikiEntry; updateMeta: (patch: Partial<EntryMetadata>) => void }) {
  const images = entry.metadata?.images ?? []
  const alts = entry.metadata?.imageAlts ?? []
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const setImages = (next: string[], nextAlts?: string[]) => updateMeta({ images: next, imageAlts: nextAlts ?? alts })
  const uploadMany = async (files: FileList) => {
    setBusy(true); setError('')
    const added: string[] = []
    try {
      for (const file of [...files]) added.push(await uploadWikiImage(file, 'wiki'))
    } catch (err) { setError(errorMessage(err)) }
    if (added.length) setImages([...images, ...added])
    setBusy(false)
  }
  const move = (index: number, dir: -1 | 1) => {
    const next = [...images]; const nextAlts = [...alts]
    const target = index + dir
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    ;[nextAlts[index], nextAlts[target]] = [nextAlts[target] ?? '', nextAlts[index] ?? '']
    setImages(next, nextAlts)
  }
  return (
    <fieldset className="list-editor">
      <legend>Galeria de imagens</legend>
      <p className="form-help">Envie direto do aparelho ou cole URLs. A primeira imagem vira capa se nenhuma capa for definida.</p>
      <div className="image-field-row">
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://.../imagem.png" />
        <button type="button" className="mini-button" onClick={() => { if (url.trim()) { setImages([...images, url.trim()]); setUrl('') } }}>Adicionar URL</button>
        <button type="button" className="mini-button" disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? 'Enviando…' : 'Enviar imagens'}</button>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { if (e.target.files?.length) void uploadMany(e.target.files); e.target.value = '' }} />
      </div>
      {error && <p className="form-error">{error}</p>}
      {images.length > 0 && (
        <div className="gallery-admin">
          {images.map((image, index) => (
            <div className="gallery-admin-item" key={`${image}-${index}`}>
              <img src={image} alt="" />
              <input value={alts[index] ?? ''} placeholder="Texto alternativo" onChange={(e) => { const next = [...alts]; next[index] = e.target.value; updateMeta({ imageAlts: next }) }} />
              <div className="list-editor-actions">
                <button type="button" title="Mover para esquerda" onClick={() => move(index, -1)}>←</button>
                <button type="button" title="Mover para direita" onClick={() => move(index, 1)}>→</button>
                <button type="button" className="danger" title="Remover" onClick={() => setImages(images.filter((_, i) => i !== index), alts.filter((_, i) => i !== index))}>✕</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </fieldset>
  )
}

function QuestFields({ quest, update, allEntries, mapNames = [], npcNames = [] }: { quest: QuestData; update: (patch: Partial<QuestData>) => void; allEntries: WikiEntry[]; mapNames?: string[]; npcNames?: string[] }) {
  return (
    <div className="quest-fields">
      <div className="field-grid">
        <Field label="Nome da quest"><input value={quest.name} onChange={(e) => update({ name: e.target.value })} placeholder="Ex.: O Fungo Perdido" /></Field>
        <Field label="Vincular artigo de quest (opcional)" hint="Se selecionar, a página mostra link para o artigo completo.">
          <EntrySelect entries={allEntries.filter((e) => inferType(e) === 'quest')} value={quest.slug} onPick={(picked) => update({ slug: picked?.slug ?? '', name: quest.name || picked?.title || '' })} />
        </Field>
        <Field label="Mapa / localização da quest" hint="Selecione um mapa registrado (Dados Core ou localização).">
          <select value={quest.location ?? ''} onChange={(e) => update({ location: e.target.value })}>
            <option value="">— selecionar mapa existente —</option>
            {mapNames.map((name) => <option key={name} value={name}>{name}</option>)}
            {quest.location && !mapNames.includes(quest.location) && <option value={quest.location}>{quest.location}</option>}
          </select>
        </Field>
        <Field label="NPC da quest" hint="Selecione um NPC registrado (Dados Core ou registro de NPC).">
          <select value={quest.npc ?? ''} onChange={(e) => update({ npc: e.target.value })}>
            <option value="">— selecionar NPC existente —</option>
            {npcNames.map((name) => <option key={name} value={name}>{name}</option>)}
            {quest.npc && !npcNames.includes(quest.npc) && <option value={quest.npc}>{quest.npc}</option>}
          </select>
        </Field>
        <Field label="Requisitos"><input value={quest.requirements ?? ''} onChange={(e) => update({ requirements: e.target.value })} placeholder="Ex.: Nível 5, completar a quest anterior" /></Field>
        <Field label="Tipo">
          <select value={quest.repeatable ?? ''} onChange={(e) => update({ repeatable: e.target.value })}>
            <option value="">—</option><option>Uma vez</option><option>Repetível</option><option>Diária</option><option>Semanal</option>
          </select>
        </Field>
      </div>
      <Field label="Descrição / diálogo da quest"><textarea rows={3} value={quest.description ?? ''} onChange={(e) => update({ description: e.target.value })} /></Field>
      <Field label="Como concluir (o que matar / onde ir)"><textarea rows={2} value={quest.howTo ?? ''} onChange={(e) => update({ howTo: e.target.value })} placeholder="Ex.: Mate Red Fungos na Red Forest até dropar..." /></Field>
      <ListEditor
        title="Itens necessários"
        items={quest.items ?? []}
        onChange={(items) => update({ items })}
        newItem={() => ({ name: '', quantity: '', source: '' })}
        addLabel="Adicionar item necessário"
        render={(item, patch) => (
          <div className="field-grid-3">
            <Field label="Item"><input value={item.name} onChange={(e) => patch({ name: e.target.value })} /></Field>
            <Field label="Quantidade"><input value={item.quantity ?? ''} onChange={(e) => patch({ quantity: e.target.value })} placeholder="5" /></Field>
            <Field label="Onde dropa / quem matar"><input value={item.source ?? ''} onChange={(e) => patch({ source: e.target.value })} placeholder="Dropado por Red Fungo" /></Field>
            <Field label="Vincular item existente"><EntrySelect entries={allEntries} value={item.slug} onPick={(picked) => patch({ slug: picked?.slug ?? '', name: item.name || picked?.title || '' })} /></Field>
          </div>
        )}
      />
      <div className="field-grid">
        <Field label="Recompensa: ouro"><input value={quest.rewardsGold ?? ''} onChange={(e) => update({ rewardsGold: e.target.value })} /></Field>
        <Field label="Recompensa: XP"><input value={quest.rewardsXp ?? ''} onChange={(e) => update({ rewardsXp: e.target.value })} /></Field>
        <Field label="Recompensa: reputação"><input value={quest.rewardsReputation ?? ''} onChange={(e) => update({ rewardsReputation: e.target.value })} /></Field>
        <Field label="Facção da reputação"><input value={quest.rewardsFaction ?? ''} onChange={(e) => update({ rewardsFaction: e.target.value })} /></Field>
      </div>
      <ListEditor
        title="Etapas da Quest"
        hint="Etapa 1, Etapa 2... nome alterável, quantas quiser. Cada etapa pode ter imagem (local do mapa, NPC...), descrição, mapa, NPC, recompensas e itens expansíveis +. Na página, tudo fica dentro do + Etapas da Quest."
        items={quest.steps ?? []}
        onChange={(steps) => update({ steps })}
        newItem={() => ({ title: `Etapa ${(quest.steps?.length ?? 0) + 1}`, description: '', expandables: [] })}
        addLabel="Adicionar etapa"
        render={(step, patch) => (
          <div className="quest-step-fields">
            <div className="field-grid">
              <Field label="Nome da etapa (alterável)"><input value={step.title} onChange={(e) => patch({ title: e.target.value })} placeholder="Etapa 1" /></Field>
              <Field label="Mapa / local">
                <select value={step.map ?? ''} onChange={(e) => patch({ map: e.target.value })}>
                  <option value="">— selecionar mapa existente —</option>
                  {mapNames.map((name) => <option key={name} value={name}>{name}</option>)}
                  {step.map && !mapNames.includes(step.map) && <option value={step.map}>{step.map}</option>}
                </select>
              </Field>
              <Field label="NPC">
                <select value={step.npc ?? ''} onChange={(e) => patch({ npc: e.target.value })}>
                  <option value="">— selecionar NPC existente —</option>
                  {npcNames.map((name) => <option key={name} value={name}>{name}</option>)}
                  {step.npc && !npcNames.includes(step.npc) && <option value={step.npc}>{step.npc}</option>}
                </select>
              </Field>
              <Field label="Recompensas desta etapa"><input value={step.rewards ?? ''} onChange={(e) => patch({ rewards: e.target.value })} placeholder="Ex.: 100 de ouro, $Esporo Vermelho x5" /></Field>
            </div>
            <ImageField label="Imagem da etapa (mapa, NPC, local...)" value={step.image ?? ''} onChange={(url) => patch({ image: url })} folder="quests" />
            <Field label="Descrição da etapa"><textarea rows={3} value={step.description ?? ''} onChange={(e) => patch({ description: e.target.value })} placeholder="O que fazer nesta etapa, onde ir, o que matar..." /></Field>
            <ListEditor
              title="Itens expansíveis + desta etapa"
              hint="Cada um vira um + clicável dentro da etapa: recompensas, NPCs, mapas, dicas..."
              items={step.expandables ?? []}
              onChange={(expandables) => patch({ expandables })}
              newItem={() => ({ title: '', description: '' })}
              addLabel="Adicionar item expansível +"
              render={(exp, patchExp) => (
                <div>
                  <Field label="Título do +"><input value={exp.title} onChange={(e) => patchExp({ title: e.target.value })} placeholder="Ex.: Recompensas, NPCs, Mapa..." /></Field>
                  <Field label="Descrição"><textarea rows={2} value={exp.description ?? ''} onChange={(e) => patchExp({ description: e.target.value })} /></Field>
                </div>
              )}
            />
          </div>
        )}
      />
      <ListEditor
        title="Itens de recompensa"
        items={quest.rewardsItems ?? []}
        onChange={(rewardsItems) => update({ rewardsItems })}
        newItem={() => ({ name: '', quantity: '' })}
        addLabel="Adicionar recompensa"
        render={(item, patch) => (
          <div className="field-grid-3">
            <Field label="Item"><input value={item.name} onChange={(e) => patch({ name: e.target.value })} /></Field>
            <Field label="Quantidade"><input value={item.quantity ?? ''} onChange={(e) => patch({ quantity: e.target.value })} /></Field>
            <Field label="Vincular item existente"><EntrySelect entries={allEntries} value={item.slug} onPick={(picked) => patch({ slug: picked?.slug ?? '', name: item.name || picked?.title || '' })} /></Field>
          </div>
        )}
      />
    </div>
  )
}

function LinkedEditor({ title, hint, items, onChange, quantityLabel = 'Quantidade', allEntries = [], entryTypes }: {
  title: string; hint?: string; items: LinkedRef[]; onChange: (items: LinkedRef[]) => void; quantityLabel?: string
  allEntries?: WikiEntry[]; entryTypes?: EntryType[]
}) {
  const pickable = entryTypes ? allEntries.filter((e) => entryTypes.includes(inferType(e))) : allEntries
  return (
    <ListEditor
      title={title} hint={hint} items={items} onChange={onChange}
      newItem={() => ({ name: '', slug: '', quantity: '', note: '' })}
      addLabel={`Adicionar em ${title}`}
      render={(item, patch) => (
        <div className="field-grid">
          <Field label="Selecionar registro existente"><EntrySelect entries={pickable} value={item.slug} onPick={(picked) => patch({ slug: picked?.slug ?? '', name: picked?.title ?? item.name })} /></Field>
          <Field label="Nome (ou digite se ainda não existe)"><input value={item.name} onChange={(e) => patch({ name: e.target.value })} /></Field>
          <Field label={quantityLabel}><input value={item.quantity ?? ''} onChange={(e) => patch({ quantity: e.target.value })} /></Field>
          <Field label="Observação"><input value={item.note ?? ''} onChange={(e) => patch({ note: e.target.value })} /></Field>
        </div>
      )}
    />
  )
}


// Barrinha que aparece ao selecionar texto em qualquer campo: transforma a
// selecao em link para um registro existente da Wiki ou para uma URL.
export function SelectionLinkBar({ entries }: { entries: WikiEntry[] }) {
  const [target, setTarget] = useState<{ el: HTMLTextAreaElement | HTMLInputElement; start: number; end: number; text: string } | null>(null)
  const [url, setUrl] = useState('')
  const [pick, setPick] = useState('')

  useEffect(() => {
    const check = () => {
      const el = document.activeElement
      if (!(el instanceof HTMLTextAreaElement) && !(el instanceof HTMLInputElement)) return
      if (el instanceof HTMLInputElement && !['text', 'search', ''].includes(el.type)) return
      const start = el.selectionStart ?? 0
      const end = el.selectionEnd ?? 0
      if (end > start) setTarget({ el, start, end, text: el.value.slice(start, end) })
    }
    document.addEventListener('mouseup', check)
    document.addEventListener('keyup', check)
    return () => { document.removeEventListener('mouseup', check); document.removeEventListener('keyup', check) }
  }, [])

  if (!target) return null
  const sorted = [...entries].sort((a, b) => a.title.localeCompare(b.title))

  const replace = (replacement: string) => {
    const { el, start, end } = target
    const next = el.value.slice(0, start) + replacement + el.value.slice(end)
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set
    setter?.call(el, next)
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.focus()
    el.setSelectionRange(start, start + replacement.length)
    setTarget(null); setUrl(''); setPick('')
  }
  const linkEntry = () => {
    const entry = sorted.find((e) => e.slug === pick)
    if (!entry) return
    replace(entry.title === target.text ? `$[${entry.title}]` : `[[${entry.slug}|${target.text}]]`)
  }
  const linkUrl = () => {
    const href = url.trim()
    if (!href) return
    replace(`[${target.text}](${href.startsWith('http') || href.startsWith('/') ? href : `https://${href}`})`)
  }

  return (
    <div className="selection-link-bar" onMouseDown={(e) => e.stopPropagation()}>
      <span className="selection-link-text">Linkar “{target.text.length > 28 ? `${target.text.slice(0, 28)}…` : target.text}”:</span>
      <select value={pick} onChange={(e) => setPick(e.target.value)}>
        <option value="">Registro existente da Wiki…</option>
        {sorted.map((entry) => <option key={entry.slug} value={entry.slug}>{entry.title}{entry.status === 'draft' ? ' (rascunho)' : ''}</option>)}
      </select>
      <button type="button" className="mini-button" disabled={!pick} onClick={linkEntry}>Linkar registro</button>
      <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="ou cole um link (https://...)" />
      <button type="button" className="mini-button" disabled={!url.trim()} onClick={linkUrl}>Linkar URL</button>
      <button type="button" className="mini-button" onClick={() => replace(`**${target.text}**`)}>Negrito</button>
      <button type="button" className="mini-button danger" title="Fechar" onClick={() => setTarget(null)}>✕</button>
    </div>
  )
}

export function EntryForm({ initial, categories, coreOptions, allEntries, onSubmit, onAutosave, saving }: {
  initial: WikiEntry
  categories: WikiCategory[]
  coreOptions: CoreOption[]
  allEntries: WikiEntry[]
  onSubmit: (entry: WikiEntry) => Promise<void>
  onAutosave?: (entry: WikiEntry) => Promise<string>
  saving: boolean
}) {
  const [entry, setEntry] = useState<WikiEntry>(() => ({ ...initial, metadata: { ...initial.metadata } }))
  const [showPreview, setShowPreview] = useState(true)
  const [autosaveState, setAutosaveState] = useState('')
  const meta = entry.metadata ?? {}
  const type: EntryType = meta.type ?? inferType(entry)
  const isPublished = initial.status === 'published' && Boolean(initial.id)

  const update = (patch: Partial<WikiEntry>) => setEntry((current) => ({ ...current, ...patch }))
  const updateMeta = (patch: Partial<EntryMetadata>) => setEntry((current) => ({ ...current, metadata: { ...current.metadata, ...patch } }))
  const setTitle = (title: string) => setEntry((current) => ({ ...current, title, slug: current.id ? current.slug : slugify(title) }))

  // Autosave só para rascunho/novo: nunca rebaixa um artigo publicado.
  useEffect(() => {
    if (!onAutosave || isPublished || entry.status !== 'draft') return undefined
    if (!entry.title.trim() || !entry.category_slug) return undefined
    const timeout = window.setTimeout(() => {
      setAutosaveState('Salvando rascunho…')
      onAutosave({ ...entry, slug: entry.slug || slugify(entry.title) })
        .then((msg) => setAutosaveState(msg))
        .catch((err) => setAutosaveState(`Erro no autosave: ${errorMessage(err)}`))
    }, 1500)
    return () => window.clearTimeout(timeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry])

  const coreNames = (kind: CoreOption['kind'], prefix?: string) => coreOptions
    .filter((o) => o.kind === kind && o.active && (!prefix || o.slug.startsWith(prefix)))
    .map((o) => o.name)
  const rarities = coreNames('rarity')
  const elements = coreNames('custom', 'element-')
  const factions = coreNames('custom', 'faction-')
  const coreTags = coreNames('tag')
  const selectedTags = (meta.tags ?? '').split(',').map((t) => t.trim()).filter(Boolean)
  const toggleTag = (tag: string) => {
    const next = selectedTags.includes(tag) ? selectedTags.filter((t) => t !== tag) : [...selectedTags, tag]
    updateMeta({ tags: next.join(', ') })
  }
  const locationEntries = allEntries.filter((e) => inferType(e) === 'localizacao')
  const npcEntries = allEntries.filter((e) => (e.metadata?.type ?? inferType(e)) === 'npc' || e.category_slug === 'npcs')

  const submit = (status: 'draft' | 'published') => {
    void onSubmit({ ...entry, status, slug: entry.slug || slugify(entry.title), metadata: { ...meta, type } })
  }

  const isMob = type === 'mob' || type === 'boss'
  const isItemLike = ['item', 'arma', 'armadura', 'pet', 'montaria'].includes(type)

  return (
    <div className="admin-entry-workspace">
      <SelectionLinkBar entries={allEntries} />
      <form className="admin-form entry-form" onSubmit={(e) => { e.preventDefault(); submit(entry.status) }}>
        <div className="form-title">
          <div>
            <span className="eyebrow">ESTÚDIO DE CONTEÚDO</span>
            <h2>{entry.id ? `Editar: ${initial.title}` : 'Novo conteúdo da Wiki'}</h2>
          </div>
          <span className="draft-badge">{isPublished ? 'PUBLICADO — autosave desligado' : autosaveState || 'AUTOSAVE DE RASCUNHO ATIVO'}</span>
        </div>

        <div className="field-grid">
          <Field label="Tipo de registro">
            <select value={type} onChange={(e) => updateMeta({ type: e.target.value as EntryType })}>
              {ENTRY_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </Field>
          <Field label="Seção da Wiki">
            <select value={entry.category_slug} onChange={(e) => update({ category_slug: e.target.value })} required>
              <option value="">Selecione uma seção</option>
              {groupCategories(categories).map((group) => (
                <optgroup key={group.slug} label={group.title}>
                  {group.categories.map((category) => <option key={category.slug} value={category.slug}>{categoryTitle(category)}</option>)}
                </optgroup>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Nome do registro"><input value={entry.title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Red Fungo, Mogrown, Guardião das Ruínas" required /></Field>
        <div className="field-grid">
          <Field label="Status">
            <select value={entry.status} onChange={(e) => update({ status: e.target.value as WikiEntry['status'] })}>
              <option value="draft">Rascunho (não aparece no site)</option>
              <option value="published">Publicado</option>
            </select>
          </Field>
        </div>
        <Field label="Resumo"><input value={entry.summary} onChange={(e) => update({ summary: e.target.value })} placeholder="Uma frase curta para listagens e busca" /></Field>

        <details className="form-section" open>
          <summary>Foto, capa e versões</summary>
          <ImageField label="Foto de capa" value={entry.cover_image_url ?? ''} onChange={(url) => update({ cover_image_url: url || null })} />
          <ListEditor
            title="Versões da foto (Old / New / Masculino / Feminino / por local)"
            hint="Com 1 versão, a página mostra só a foto. Com 2 ou mais, aparece o seletor de versão."
            items={meta.variations ?? []}
            onChange={(variations: EntryVariation[]) => updateMeta({ variations })}
            newItem={() => ({ label: '', image: '', alt: '' })}
            addLabel="Adicionar versão"
            render={(variation, patch) => (
              <div>
                <Field label="Rótulo da versão"><input value={variation.label} onChange={(e) => patch({ label: e.target.value })} placeholder="Old, New, Masculino, Feminino, Normal..." /></Field>
                <ImageField label="Foto desta versão" value={variation.image} onChange={(image) => patch({ image })} />
              </div>
            )}
          />
          <GalleryManager entry={entry} updateMeta={updateMeta} />
        </details>

        <details className="form-section" open>
          <summary>Localização e classificação</summary>
          <div className="field-grid">
            <Field label="Localização principal" hint="Selecione uma localização já cadastrada na Wiki.">
              <EntrySelect entries={locationEntries} value={meta.locationSlug} placeholder="— selecionar localização existente —"
                onPick={(picked) => updateMeta({ locationSlug: picked?.slug ?? '', location: picked?.title ?? meta.location ?? '' })} />
            </Field>
            <Field label="Ou nome do local (se ainda não existe)" hint="Ex.: Próximo ao $Mogrown — o $ vira link clicável">
              <input value={meta.location ?? ''} onChange={(e) => updateMeta({ location: e.target.value, locationSlug: locationEntries.some((loc) => loc.title === e.target.value) ? meta.locationSlug : '' })} placeholder="Mogrown" list="location-names" />
              <datalist id="location-names">{locationEntries.map((e) => <option key={e.slug} value={e.title} />)}{coreNames('location').map((name) => <option key={name} value={name} />)}</datalist>
            </Field>
            <Field label="Mapa onde fica" hint="Selecione um mapa/localização registrado (Dados Core ou registro de localização).">
              <select value={meta.mapName ?? ''} onChange={(e) => updateMeta({ mapName: e.target.value })}>
                <option value="">— selecionar mapa existente —</option>
                {[...new Set([...coreNames('location'), ...locationEntries.map((e) => e.title)])].map((name) => <option key={name} value={name}>{name}</option>)}
                {meta.mapName && ![...coreNames('location'), ...locationEntries.map((e) => e.title)].includes(meta.mapName) && <option value={meta.mapName}>{meta.mapName}</option>}
              </select>
            </Field>
            <Field label="NPC" hint="Selecione um NPC já cadastrado na Wiki.">
              <EntrySelect entries={npcEntries} value={meta.npcSlug} placeholder="— selecionar NPC existente —"
                onPick={(picked) => updateMeta({ npcSlug: picked?.slug ?? '', npcName: picked?.title ?? meta.npcName ?? '' })} />
            </Field>
            <Field label="Ou nome do NPC (se ainda não existe)">
              <input value={meta.npcName ?? ''} onChange={(e) => updateMeta({ npcName: e.target.value, npcSlug: npcEntries.some((n) => n.title === e.target.value) ? meta.npcSlug : '' })} placeholder="Ex.: Sapo" />
            </Field>
            <Field label="Raridade" hint="As cores e nomes são editados em Dados Core.">
              <select value={meta.rarity ?? ''} onChange={(e) => updateMeta({ rarity: e.target.value })}>
                <option value="">— selecionar raridade —</option>
                {coreOptions.filter((o) => o.kind === 'rarity' && o.active).map((o) => <option key={o.slug} value={o.name}>{o.name}</option>)}
                {meta.rarity && !rarities.includes(meta.rarity) && <option value={meta.rarity}>{meta.rarity}</option>}
              </select>
            </Field>
          </div>
          <ListEditor
            title="Outras localizações onde aparece"
            items={meta.locations ?? []}
            onChange={(locations: LocationRef[]) => updateMeta({ locations })}
            newItem={() => ({ name: '', slug: '', screen: '', quantity: '', note: '' })}
            addLabel="Adicionar localização"
            render={(loc, patch) => (
              <div className="field-grid">
                <Field label="Selecionar localização existente"><EntrySelect entries={locationEntries} value={loc.slug} onPick={(picked) => patch({ slug: picked?.slug ?? '', name: picked?.title ?? loc.name })} /></Field>
                <Field label="Local (ou digite)"><input value={loc.name} onChange={(e) => patch({ name: e.target.value })} list="location-names" /></Field>
                <Field label="Tela / área"><input value={loc.screen ?? ''} onChange={(e) => patch({ screen: e.target.value })} placeholder="Ex.: tela 3, perto da ponte" /></Field>
                <Field label="Quantidade (xN)"><input value={loc.quantity ?? ''} onChange={(e) => patch({ quantity: e.target.value })} placeholder="x4" /></Field>
                <Field label="Observação"><input value={loc.note ?? ''} onChange={(e) => patch({ note: e.target.value })} /></Field>
              </div>
            )}
          />
          <Field label="Tags (separadas por vírgula)"><input value={meta.tags ?? ''} onChange={(e) => updateMeta({ tags: e.target.value })} placeholder="boss, evento, drop raro" /></Field>
          {(
            <div className="tag-chips">
              {[...new Set([...allEntries.filter((e) => e.category_slug === 'classes').map((e) => e.title), ...coreTags])].map((tag) => (
                <button type="button" key={tag} className={selectedTags.includes(tag) ? 'chip active' : 'chip'} onClick={() => toggleTag(tag)}>{tag}</button>
              ))}
            </div>
          )}
        </details>

        {type === 'npc' && (
          <details className="form-section" open>
            <summary>NPC — diálogo, botões, quests e loja</summary>
            <div className="field-grid">
              <Field label="Título / cargo do NPC"><input value={meta.npcTitle ?? ''} onChange={(e) => updateMeta({ npcTitle: e.target.value })} placeholder="Ex.: Ferreiro de Mogrown" /></Field>
              <Field label="Facção" hint="Registrada em Dados Core.">
                <select value={meta.faction ?? ''} onChange={(e) => updateMeta({ faction: e.target.value })}>
                  <option value="">— selecionar facção —</option>
                  {factions.map((name) => <option key={name} value={name}>{name}</option>)}
                  {meta.faction && !factions.includes(meta.faction) && <option value={meta.faction}>{meta.faction}</option>}
                </select>
              </Field>
            </div>
            <ListEditor
              title="Diálogo"
              items={meta.dialogue ?? []}
              onChange={(dialogue: DialogueBlock[]) => updateMeta({ dialogue })}
              newItem={() => ({ condition: '', text: '' })}
              addLabel="Adicionar fala"
              render={(block, patch) => (
                <div>
                  <Field label="Condição (opcional)"><input value={block.condition ?? ''} onChange={(e) => patch({ condition: e.target.value })} placeholder="Ex.: Ao falar pela primeira vez / Após completar X" /></Field>
                  <Field label="Fala"><textarea rows={2} value={block.text} onChange={(e) => patch({ text: e.target.value })} /></Field>
                </div>
              )}
            />
            <ListEditor
              title="Botões / opções do NPC"
              items={meta.npcButtons ?? []}
              onChange={(npcButtons: NpcButton[]) => updateMeta({ npcButtons })}
              newItem={() => ({ label: '', action: '', slug: '' })}
              addLabel="Adicionar botão"
              render={(button, patch) => (
                <div className="field-grid-3">
                  <Field label="Rótulo"><input value={button.label} onChange={(e) => patch({ label: e.target.value })} placeholder="Quests, Loja, Conversar..." /></Field>
                  <Field label="O que faz"><input value={button.action ?? ''} onChange={(e) => patch({ action: e.target.value })} /></Field>
                  <Field label="Destino (registro existente)"><EntrySelect entries={allEntries} value={button.slug} onPick={(picked) => patch({ slug: picked?.slug ?? '' })} /></Field>
                </div>
              )}
            />
            <ListEditor
              title="Quests deste NPC (clicáveis na página)"
              hint="Cada quest vira um item expansível na página do NPC, com requisitos, como concluir, itens e recompensas."
              items={meta.quests ?? []}
              onChange={(quests: QuestData[]) => updateMeta({ quests })}
              newItem={() => ({ name: '', items: [], rewardsItems: [] })}
              addLabel="Adicionar quest ao NPC"
              render={(quest, patch) => <QuestFields quest={quest} update={patch} allEntries={allEntries} mapNames={[...new Set([...coreNames('location'), ...locationEntries.map((e) => e.title)])]} npcNames={[...new Set([...coreNames('custom', 'npc-'), ...allEntries.filter((e) => inferType(e) === 'npc').map((e) => e.title)])]} />}
            />
            <div className="field-grid">
              <Field label="Nome da loja (se vende algo)"><input value={meta.shopName ?? ''} onChange={(e) => updateMeta({ shopName: e.target.value })} /></Field>
              <Field label="Vincular loja existente"><EntrySelect entries={allEntries.filter((e) => inferType(e) === 'loja')} value={meta.shopSlug} onPick={(picked) => updateMeta({ shopSlug: picked?.slug ?? '', shopName: meta.shopName || picked?.title || '' })} /></Field>
            </div>
            <LinkedEditor title="Itens que vende" items={meta.shopItems ?? []} onChange={(shopItems) => updateMeta({ shopItems })} quantityLabel="Preço" allEntries={allEntries} />
          </details>
        )}

        {isMob && (
          <details className="form-section" open>
            <summary>{type === 'boss' ? 'Boss' : 'Monstro'} — status, ataques e drops</summary>
            <div className="field-grid-3">
              <Field label="Nível"><input value={meta.level ?? ''} onChange={(e) => updateMeta({ level: e.target.value })} /></Field>
              <Field label="Dificuldade (1-5 estrelas)">
                <select value={meta.difficulty ?? ''} onChange={(e) => updateMeta({ difficulty: e.target.value ? Number(e.target.value) : undefined })}>
                  <option value="">—</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{'★'.repeat(n)} ({n})</option>)}
                </select>
              </Field>
              <Field label="HP (vida)"><input value={meta.hp ?? ''} onChange={(e) => updateMeta({ hp: e.target.value })} placeholder="Ex.: 12.500" /></Field>
              <Field label="Ataque"><input value={meta.attack ?? ''} onChange={(e) => updateMeta({ attack: e.target.value })} /></Field>
              <Field label="Defesa"><input value={meta.defense ?? ''} onChange={(e) => updateMeta({ defense: e.target.value })} /></Field>
              <Field label="XP ao derrotar"><input value={meta.xp ?? ''} onChange={(e) => updateMeta({ xp: e.target.value })} /></Field>
              <Field label="Ouro"><input value={meta.gold ?? ''} onChange={(e) => updateMeta({ gold: e.target.value })} /></Field>
              <Field label="Elemento" hint="Registrado em Dados Core.">
                <select value={meta.element ?? ''} onChange={(e) => updateMeta({ element: e.target.value })}>
                  <option value="">— selecionar elemento —</option>
                  {elements.map((name) => <option key={name} value={name}>{name}</option>)}
                  {meta.element && !elements.includes(meta.element) && <option value={meta.element}>{meta.element}</option>}
                </select>
              </Field>
              <Field label="Respawn"><input value={meta.respawn ?? ''} onChange={(e) => updateMeta({ respawn: e.target.value })} placeholder="Ex.: 30 segundos" /></Field>
              <Field label="Fraquezas"><input value={meta.weaknesses ?? ''} onChange={(e) => updateMeta({ weaknesses: e.target.value })} /></Field>
              <Field label="Resistências"><input value={meta.resistances ?? ''} onChange={(e) => updateMeta({ resistances: e.target.value })} /></Field>
            </div>
            <ListEditor
              title="Ataques"
              items={meta.attacks ?? []}
              onChange={(attacks: AttackData[]) => updateMeta({ attacks })}
              newItem={() => ({ name: '', damageMin: '', damageMax: '', description: '' })}
              addLabel="Adicionar ataque"
              render={(attack, patch) => (
                <div className="field-grid">
                  <Field label="Nome do ataque"><input value={attack.name} onChange={(e) => patch({ name: e.target.value })} /></Field>
                  <Field label="Dano mínimo"><input value={attack.damageMin ?? ''} onChange={(e) => patch({ damageMin: e.target.value })} /></Field>
                  <Field label="Dano máximo"><input value={attack.damageMax ?? ''} onChange={(e) => patch({ damageMax: e.target.value })} /></Field>
                  <Field label="Descrição"><input value={attack.description ?? ''} onChange={(e) => patch({ description: e.target.value })} /></Field>
                </div>
              )}
            />
            <ListEditor
              title="Habilidades / passivas"
              items={meta.skills ?? []}
              onChange={(skills: SkillData[]) => updateMeta({ skills })}
              newItem={() => ({ name: '', cost: '', cooldown: '', description: '' })}
              addLabel="Adicionar habilidade"
              render={(skill, patch) => (
                <div className="field-grid">
                  <Field label="Nome"><input value={skill.name} onChange={(e) => patch({ name: e.target.value })} /></Field>
                  <Field label="Descrição"><input value={skill.description ?? ''} onChange={(e) => patch({ description: e.target.value })} /></Field>
                </div>
              )}
            />
            <ListEditor
              title="Drops"
              hint="Preencha “temporário de quest” para o drop aparecer na seção Drops temporários."
              items={meta.drops ?? []}
              onChange={(drops: DropData[]) => updateMeta({ drops })}
              newItem={() => ({ name: '', slug: '', quantity: '', chance: '', temporaryQuest: '', rare: false })}
              addLabel="Adicionar drop"
              render={(drop, patch) => (
                <div className="field-grid-3">
                  <Field label="Item"><input value={drop.name} onChange={(e) => patch({ name: e.target.value })} /></Field>
                  <Field label="Vincular item existente"><EntrySelect entries={allEntries} value={drop.slug} onPick={(picked) => patch({ slug: picked?.slug ?? '', name: drop.name || picked?.title || '' })} /></Field>
                  <Field label="Quantidade"><input value={drop.quantity ?? ''} onChange={(e) => patch({ quantity: e.target.value })} /></Field>
                  <Field label="Chance"><input value={drop.chance ?? ''} onChange={(e) => patch({ chance: e.target.value })} placeholder="Ex.: 10%, garantido" /></Field>
                  <Field label="Temporário durante a quest"><input value={drop.temporaryQuest ?? ''} onChange={(e) => patch({ temporaryQuest: e.target.value })} /></Field>
                  <label className="checkbox-field"><input type="checkbox" checked={Boolean(drop.rare)} onChange={(e) => patch({ rare: e.target.checked })} /> Drop raro</label>
                </div>
              )}
            />
            <Field label="Comportamento / IA"><textarea rows={2} value={meta.behavior ?? ''} onChange={(e) => updateMeta({ behavior: e.target.value })} placeholder="Agressivo, ataca em grupo, foge com HP baixo..." /></Field>
          </details>
        )}

        {isItemLike && (
          <details className="form-section" open>
            <summary>{typeLabel(type)} — atributos e obtenção</summary>
            <div className="field-grid-3">
              {type === 'montaria' ? (<>
                <Field label="Velocidade"><input value={meta.speed ?? ''} onChange={(e) => updateMeta({ speed: e.target.value })} placeholder="Ex.: +30% de velocidade" /></Field>
                <Field label="Bônus"><input value={meta.bonus ?? ''} onChange={(e) => updateMeta({ bonus: e.target.value })} placeholder="Ex.: bônus que a montaria concede" /></Field>
              </>) : (<>
                <Field label="Dano"><input value={meta.damage ?? ''} onChange={(e) => updateMeta({ damage: e.target.value })} /></Field>
                <Field label="Tipo de arma">
                <select value={meta.weaponType ?? ''} onChange={(e) => updateMeta({ weaponType: e.target.value })}>
                  <option value="">— selecionar tipo de arma —</option>
                  {['Espada','Machado','Arco','Adaga','Manopla','Arma de Fogo','Pistola','Maça','Arma de Haste','Rifle','Cajado','Varinha','Chicote'].map((wt) => <option key={wt} value={wt}>{wt}</option>)}
                  {meta.weaponType && !['Espada','Machado','Arco','Adaga','Manopla','Arma de Fogo','Pistola','Maça','Arma de Haste','Rifle','Cajado','Varinha','Chicote'].includes(meta.weaponType) && <option value={meta.weaponType}>{meta.weaponType}</option>}
                </select>
              </Field>
              <Field label="Dano da arma"><input value={meta.weaponDamage ?? ''} onChange={(e) => updateMeta({ weaponDamage: e.target.value })} placeholder="Ex.: 75%" /></Field>
                <Field label="Defesa"><input value={meta.defense ?? ''} onChange={(e) => updateMeta({ defense: e.target.value })} /></Field>
              </>)}
              <Field label="Nível necessário"><input value={meta.levelRequired ?? ''} onChange={(e) => updateMeta({ levelRequired: e.target.value })} /></Field>
              <Field label="Preço"><input value={meta.price ?? ''} onChange={(e) => updateMeta({ price: e.target.value })} placeholder="Ex.: 850 moedas" /></Field>
              <Field label="Venda (sellback)"><input value={meta.sellback ?? ''} onChange={(e) => updateMeta({ sellback: e.target.value })} /></Field>
              <Field label="Gênero / versão"><input value={meta.gender ?? ''} onChange={(e) => updateMeta({ gender: e.target.value })} placeholder="Masculino e Feminino" /></Field>
            </div>
            <Field label="Atributos"><textarea rows={2} value={meta.attributes ?? ''} onChange={(e) => updateMeta({ attributes: e.target.value })} placeholder="Ex.: +10 Força, +5 Crítico" /></Field>
            <Field label="Como obter"><textarea rows={2} value={meta.howToObtain ?? ''} onChange={(e) => updateMeta({ howToObtain: e.target.value })} placeholder="Drop de quem, loja, quest, fusão..." /></Field>
            <div className="field-grid">
              <Field label="Rank necessário (equipamento de classe)" hint="Igual raridade: selecione o rank no dropdown.">
                <select value={meta.rankRequirement ?? ''} onChange={(e) => updateMeta({ rankRequirement: e.target.value })}>
                  <option value="">— selecionar rank —</option>
                  {Array.from({ length: 15 }, (_, i) => `Rank ${i + 1}`).map((rank) => <option key={rank} value={rank}>{rank}</option>)}
                  {meta.rankRequirement && !/^Rank \d+$/.test(meta.rankRequirement) && <option value={meta.rankRequirement}>{meta.rankRequirement}</option>}
                </select>
              </Field>
            </div>
            <Field label="Requisitos"><textarea rows={2} value={meta.requirements ?? ''} onChange={(e) => updateMeta({ requirements: e.target.value })} placeholder="Ex.: Rank 6 da classe Arcano. Depois fale com o NPC Sapo." /></Field>
            <Field label="Também aparece nestas categorias gerais">
              <div className="checkbox-grid">
                {categories.map((category) => (
                  <label key={category.slug} className="checkbox-field">
                    <input type="checkbox" checked={(meta.extraCategories ?? []).includes(category.slug)}
                      onChange={(e) => updateMeta({ extraCategories: e.target.checked ? [...(meta.extraCategories ?? []), category.slug] : (meta.extraCategories ?? []).filter((slug) => slug !== category.slug) })} />
                    {categoryTitle(category)}
                  </label>
                ))}
              </div>
            </Field>
          </details>
        )}

        {type === 'classe' && (
          <details className="form-section" open>
            <summary>Classe — arma, atributos e habilidades</summary>
            <div className="field-grid">
              <Field label="Arma usada"><input value={meta.weapon ?? ''} onChange={(e) => updateMeta({ weapon: e.target.value })} /></Field>
              <Field label="Dano da arma"><input value={meta.weaponDamage ?? ''} onChange={(e) => updateMeta({ weaponDamage: e.target.value })} placeholder="Ex.: 75%" /></Field>
              <Field label="Preço"><input value={meta.price ?? ''} onChange={(e) => updateMeta({ price: e.target.value })} placeholder="Ex.: 200.000 de ouro" /></Field>
              <Field label="Venda (sellback)"><input value={meta.sellback ?? ''} onChange={(e) => updateMeta({ sellback: e.target.value })} /></Field>
              <Field label="Modelo de atributos"><input value={meta.statModel ?? ''} onChange={(e) => updateMeta({ statModel: e.target.value })} placeholder="Ex.: Conjurador de Poder" /></Field>
            </div>
            <Field label="Efeitos especiais"><textarea rows={3} value={meta.specialEffects ?? ''} onChange={(e) => updateMeta({ specialEffects: e.target.value })} placeholder="Ex.: Recupera mana ao acertar um inimigo..." /></Field>
            <Field label="Atributos"><textarea rows={2} value={meta.attributes ?? ''} onChange={(e) => updateMeta({ attributes: e.target.value })} /></Field>
            <Field label="Como obter"><textarea rows={2} value={meta.howToObtain ?? ''} onChange={(e) => updateMeta({ howToObtain: e.target.value })} /></Field>
            <ListEditor
              title="Habilidades da classe"
              items={meta.skills ?? []}
              onChange={(skills: SkillData[]) => updateMeta({ skills })}
              newItem={() => ({ name: '', cost: '', cooldown: '', description: '' })}
              addLabel="Adicionar habilidade"
              render={(skill, patch) => (
                <div className="field-grid">
                  <Field label="Nome"><input value={skill.name} onChange={(e) => patch({ name: e.target.value })} /></Field>
                  <Field label="Custo (mana/energia)"><input value={skill.cost ?? ''} onChange={(e) => patch({ cost: e.target.value })} /></Field>
                  <Field label="Descrição"><input value={skill.description ?? ''} onChange={(e) => patch({ description: e.target.value })} /></Field>
                </div>
              )}
            />
          </details>
        )}

        {type === 'localizacao' && (
          <details className="form-section" open>
            <summary>Localização — acesso e conteúdo do mapa</summary>
            <div className="field-grid">
              <Field label="Tipo de local">
                <select value={meta.locationType ?? ''} onChange={(e) => updateMeta({ locationType: e.target.value })}>
                  <option value="">—</option><option>Cidade</option><option>Campo</option><option>Dungeon</option><option>Boss</option><option>Guerra</option><option>Evento</option><option>Loja</option>
                </select>
              </Field>
              <Field label="Faixa de nível"><input value={meta.levelRange ?? ''} onChange={(e) => updateMeta({ levelRange: e.target.value })} placeholder="Ex.: 1-10" /></Field>
              <Field label="Nome do mapa / comando de acesso"><input value={meta.accessCommand ?? ''} onChange={(e) => updateMeta({ accessCommand: e.target.value })} placeholder="Ex.: /join mogrown" /></Field>
            </div>
            <Field label="Como chegar"><textarea rows={2} value={meta.howToReach ?? ''} onChange={(e) => updateMeta({ howToReach: e.target.value })} /></Field>
            <LinkedEditor title="Monstros neste local" items={meta.linkedMonsters ?? []} onChange={(linkedMonsters) => updateMeta({ linkedMonsters })} allEntries={allEntries} entryTypes={['mob', 'boss']} />
            <LinkedEditor title="NPCs neste local" items={meta.linkedNpcs ?? []} onChange={(linkedNpcs) => updateMeta({ linkedNpcs })} quantityLabel="Tela / área" allEntries={allEntries} entryTypes={['npc']} />
            <LinkedEditor title="Quests neste local" items={meta.linkedQuests ?? []} onChange={(linkedQuests) => updateMeta({ linkedQuests })} quantityLabel="NPC" allEntries={allEntries} entryTypes={['quest']} />
            <LinkedEditor title="Lojas neste local" items={meta.linkedShops ?? []} onChange={(linkedShops) => updateMeta({ linkedShops })} quantityLabel="NPC" allEntries={allEntries} entryTypes={['loja']} />
          </details>
        )}

        {type === 'quest' && (
          <details className="form-section" open>
            <summary>Quest — requisitos, objetivos e recompensas</summary>
            <div className="field-grid">
              <Field label="NPC que entrega"><input value={meta.questNpc ?? ''} onChange={(e) => updateMeta({ questNpc: e.target.value })} /></Field>
              <Field label="Selecionar NPC existente"><EntrySelect entries={allEntries.filter((e) => inferType(e) === 'npc')} value={meta.questNpcSlug} onPick={(picked) => updateMeta({ questNpcSlug: picked?.slug ?? '', questNpc: picked?.title ?? meta.questNpc ?? '' })} /></Field>
              <Field label="Quest anterior"><input value={meta.previousQuest ?? ''} onChange={(e) => updateMeta({ previousQuest: e.target.value })} /></Field>
              <Field label="Selecionar quest anterior"><EntrySelect entries={allEntries.filter((e) => inferType(e) === 'quest')} value={meta.previousQuestSlug} onPick={(picked) => updateMeta({ previousQuestSlug: picked?.slug ?? '', previousQuest: picked?.title ?? meta.previousQuest ?? '' })} /></Field>
              <Field label="Próxima quest"><input value={meta.nextQuest ?? ''} onChange={(e) => updateMeta({ nextQuest: e.target.value })} /></Field>
              <Field label="Selecionar próxima quest"><EntrySelect entries={allEntries.filter((e) => inferType(e) === 'quest')} value={meta.nextQuestSlug} onPick={(picked) => updateMeta({ nextQuestSlug: picked?.slug ?? '', nextQuest: picked?.title ?? meta.nextQuest ?? '' })} /></Field>
            </div>
            <QuestFields
              quest={meta.quest ?? { name: entry.title }}
              update={(patch) => updateMeta({ quest: { ...(meta.quest ?? { name: entry.title }), ...patch } })}
              allEntries={allEntries}
              mapNames={[...new Set([...coreNames('location'), ...locationEntries.map((e) => e.title)])]}
              npcNames={[...new Set([...coreNames('custom', 'npc-'), ...allEntries.filter((e) => inferType(e) === 'npc').map((e) => e.title)])]}
            />
          </details>
        )}

        {(type === 'loja' || type === 'evento') && (
          <details className="form-section" open>
            <summary>{type === 'loja' ? 'Loja' : 'Evento'} — detalhes</summary>
            <div className="field-grid">
              <Field label="Dono / responsável"><input value={meta.owner ?? ''} onChange={(e) => updateMeta({ owner: e.target.value })} /></Field>
              {type === 'evento' && <Field label="Data / período"><input value={meta.eventDate ?? ''} onChange={(e) => updateMeta({ eventDate: e.target.value })} /></Field>}
            </div>
            <LinkedEditor title="Itens" items={meta.shopItems ?? []} onChange={(shopItems) => updateMeta({ shopItems })} quantityLabel="Preço" allEntries={allEntries} />
          </details>
        )}

        <details className="form-section" open>
          <summary>Conteúdo, notas e vínculos</summary>
          <Field label="Descrição e conteúdo" hint="Use ## para título, - para lista, **negrito** e $Nome para linkar outro registro (ex.: $Mogrown, $[Red Fungo]).">
            <textarea rows={9} value={entry.content} onChange={(e) => update({ content: e.target.value })} placeholder="Escreva o conteúdo do registro..." />
          </Field>
          <Field label="Efeitos especiais"><textarea rows={2} value={meta.specialEffects ?? ''} onChange={(e) => updateMeta({ specialEffects: e.target.value })} /></Field>
          <Field label="Notas"><textarea rows={2} value={meta.notes ?? ''} onChange={(e) => updateMeta({ notes: e.target.value })} /></Field>
          <LinkedEditor title="Notas clicáveis" hint="Cada nota vira um link na seção Notas (ex.: outra versão da classe, loja necessária)." items={meta.notesList ?? []} onChange={(notesList) => updateMeta({ notesList })} quantityLabel="—" allEntries={allEntries} />
          <Field label="Curiosidades"><textarea rows={2} value={meta.curiosities ?? ''} onChange={(e) => updateMeta({ curiosities: e.target.value })} /></Field>
          <LinkedEditor title="Veja também" items={meta.seeAlso ?? []} onChange={(seeAlso) => updateMeta({ seeAlso })} quantityLabel="—" allEntries={allEntries} />
          <ListEditor
            title="Campos personalizados"
            hint="Qualquer campo extra que você quiser mostrar na caixa de status da página."
            items={meta.customFields ?? []}
            onChange={(customFields: CustomField[]) => updateMeta({ customFields })}
            newItem={() => ({ name: '', value: '' })}
            addLabel="Adicionar campo"
            render={(field, patch) => (
              <div className="field-grid">
                <Field label="Nome do campo"><input value={field.name} onChange={(e) => patch({ name: e.target.value })} placeholder="Ex.: Velocidade" /></Field>
                <Field label="Valor"><input value={field.value} onChange={(e) => patch({ value: e.target.value })} /></Field>
              </div>
            )}
          />
        </details>

        <div className="form-actions">
          <button type="button" className="light-button dark" disabled={saving} onClick={() => submit('draft')}>Salvar rascunho</button>
          <button type="button" className="gold-button" disabled={saving} onClick={() => submit('published')}>
            {saving ? 'Publicando…' : 'Publicar na Wiki'}
          </button>
          <button type="button" className="mini-button" onClick={() => setShowPreview((v) => !v)}>{showPreview ? 'Ocultar prévia' : 'Mostrar prévia'}</button>
        </div>
      </form>

      {showPreview && (
        <div className="live-preview">
          <div className="preview-label"><span>PRÉ-VISUALIZAÇÃO AO VIVO</span><i>Infobox, quests e versões como no site</i></div>
          <div className="preview-article">
            <ArticleView entry={{ ...entry, title: entry.title || 'Título do artigo', metadata: { ...meta, type } }} categories={categories} allEntries={allEntries} coreOptions={coreOptions} />
          </div>
        </div>
      )}
    </div>
  )
}
