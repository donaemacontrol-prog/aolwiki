export type EntryType = 'npc' | 'mob' | 'boss' | 'item' | 'arma' | 'armadura' | 'classe' | 'localizacao' | 'quest' | 'loja' | 'pet' | 'montaria' | 'evento' | 'pagina'

export const ENTRY_TYPES: { value: EntryType; label: string }[] = [
  { value: 'npc', label: 'NPC' },
  { value: 'mob', label: 'Monstro / Mob' },
  { value: 'boss', label: 'Boss / Chefe' },
  { value: 'item', label: 'Item' },
  { value: 'arma', label: 'Arma' },
  { value: 'armadura', label: 'Armadura' },
  { value: 'classe', label: 'Classe' },
  { value: 'localizacao', label: 'Localização / Mapa' },
  { value: 'quest', label: 'Quest / Missão' },
  { value: 'loja', label: 'Loja' },
  { value: 'pet', label: 'Pet' },
  { value: 'montaria', label: 'Montaria' },
  { value: 'evento', label: 'Evento' },
  { value: 'pagina', label: 'Página genérica' },
]

export type EntryVariation = { label: string; image: string; alt?: string }
export type DialogueBlock = { condition?: string; text: string }
export type LocationRef = { name: string; slug?: string; screen?: string; quantity?: string; note?: string }
export type LinkedRef = { name: string; slug?: string; quantity?: string; note?: string }
export type QuestItem = { name: string; slug?: string; quantity?: string; source?: string }
export type QuestRewardItem = { name: string; slug?: string; quantity?: string }
export type QuestStep = {
  title: string
  image?: string
  description?: string
  map?: string
  npc?: string
  rewards?: string
  expandables?: { title: string; description?: string }[]
}
export type QuestData = {
  steps?: QuestStep[]
  name: string
  slug?: string
  requirements?: string
  description?: string
  howTo?: string
  items?: QuestItem[]
  rewardsGold?: string
  rewardsXp?: string
  rewardsReputation?: string
  rewardsFaction?: string
  rewardsItems?: QuestRewardItem[]
  repeatable?: string
  location?: string
  npc?: string
}
export type DropData = { name: string; slug?: string; quantity?: string; chance?: string; temporaryQuest?: string; rare?: boolean }
export type AttackData = { name: string; damageMin?: string; damageMax?: string; description?: string }
export type SkillData = { name: string; cost?: string; cooldown?: string; description?: string }
export type CustomField = { name: string; value: string }
export type NpcButton = { label: string; action?: string; slug?: string }

export type MenuItem = { label: string; url: string; visible?: boolean; font?: string; color?: string; hoverColor?: string; bg?: string; discord?: boolean }
export type SiteTexts = {
  menuItems?: MenuItem[]
  itemSubgroups?: { title: string; slugs: string[]; icon?: string }[]
  groupIcons?: Record<string, string>
  menuFont?: string
  menuColor?: string
  menuBg?: string
  menuHoverColor?: string
  discordLabel?: string
  discordUrl?: string
  discordVisible?: boolean
  langVisible?: boolean
  heroEyebrow?: string
  heroTitle?: string
  heroSubtitle?: string
  heroButton1?: string
  heroButton2?: string
  sidebarNoteTitle?: string
  sidebarNote?: string
  footerLeft?: string
  footerRight?: string
  homeNewsTitle?: string
  homeNewsText?: string
  mainSiteUrl?: string
  mainSiteLabel?: string
}

export type EntryMetadata = {
  type?: EntryType
  images?: string[]
  imageAlts?: string[]
  variations?: EntryVariation[]
  location?: string
  locationSlug?: string
  npcName?: string
  npcSlug?: string
  locations?: LocationRef[]
  mapName?: string
  price?: string
  sellback?: string
  rarity?: string
  tags?: string
  gender?: string
  notes?: string
  notesList?: LinkedRef[]
  specialEffects?: string
  statModel?: string
  weaponDamage?: string
  weaponType?: string
  curiosities?: string
  seeAlso?: LinkedRef[]
  customFields?: CustomField[]
  // NPC
  npcTitle?: string
  faction?: string
  dialogue?: DialogueBlock[]
  npcButtons?: NpcButton[]
  quests?: QuestData[]
  shopName?: string
  shopSlug?: string
  shopItems?: LinkedRef[]
  // Mob / Boss
  level?: string
  difficulty?: number
  hp?: string
  attack?: string
  defense?: string
  xp?: string
  gold?: string
  element?: string
  weaknesses?: string
  resistances?: string
  attacks?: AttackData[]
  skills?: SkillData[]
  drops?: DropData[]
  respawn?: string
  behavior?: string
  // Item / arma / armadura / pet / montaria
  damage?: string
  attributes?: string
  levelRequired?: string
  rankRequirement?: string
  requirements?: string
  extraCategories?: string[]
  howToObtain?: string
  // Montaria
  speed?: string
  bonus?: string
  // Classe
  weapon?: string
  // Localização
  locationType?: string
  levelRange?: string
  accessCommand?: string
  howToReach?: string
  linkedMonsters?: LinkedRef[]
  linkedNpcs?: LinkedRef[]
  linkedQuests?: LinkedRef[]
  linkedShops?: LinkedRef[]
  // Quest (artigo)
  quest?: QuestData
  questNpc?: string
  questNpcSlug?: string
  previousQuest?: string
  previousQuestSlug?: string
  nextQuest?: string
  nextQuestSlug?: string
  // Loja / evento
  owner?: string
  eventDate?: string
  // Registro especial de textos do site
  siteTexts?: SiteTexts
  [key: string]: unknown
}

export type WikiEntry = {
  id?: string
  title: string
  slug: string
  category_slug: string
  summary: string
  content: string
  status: 'draft' | 'published'
  metadata?: EntryMetadata
  cover_image_url?: string | null
  updated_at?: string
  created_at?: string
}

export type WikiCategory = { id?: string; title: string; slug: string; group: string; description: string; sort_order: number; icon_url?: string | null }
export type CoreOption = { id?: string; kind: 'location' | 'rarity' | 'tag' | 'custom'; name: string; slug: string; active: boolean; sort_order: number; color?: string | null; description?: string | null }
export type WikiMedia = { id?: string; name: string; url: string; alt_text: string; folder: string; created_at?: string }
export type WikiSettings = { id: string; site_title: string; site_description: string; logo_url: string | null; accent_color: string }

export type WikiPermissions = {
  articles: boolean
  categories: boolean
  media: boolean
  core: boolean
  appearance: boolean
  team: boolean
}
export const NO_PERMISSIONS: WikiPermissions = { articles: false, categories: false, media: false, core: false, appearance: false, team: false }
export const ALL_PERMISSIONS: WikiPermissions = { articles: true, categories: true, media: true, core: true, appearance: true, team: true }

export type TeamProfile = {
  user_id: string
  username: string
  role_name: string
  permissions: Record<string, unknown>
  active: boolean
}

export function permissionsFromProfile(raw: Record<string, unknown> | null | undefined): WikiPermissions {
  if (!raw) return { ...NO_PERMISSIONS }
  const bool = (key: string) => raw[key] === true
  return {
    articles: bool('articles') || bool('wiki'),
    categories: bool('categories'),
    media: bool('media') || bool('wiki') || bool('articles'),
    core: bool('core'),
    appearance: bool('appearance'),
    team: bool('team'),
  }
}

export function permissionsToProfile(p: WikiPermissions): Record<string, boolean> {
  // Mantém as chaves legadas sincronizadas para compatibilidade.
  return { ...p, wiki: p.articles }
}
