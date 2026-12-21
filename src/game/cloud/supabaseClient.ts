import type { DungeonId } from '../dungeon/types'
import { DUNGEON_IDS } from '../dungeon/dungeonRoutes'
import { validateProfile } from '../persistence/saveSchema'
import {
  createCharacterProfile,
  createRosterState,
  getActiveCharacter,
} from '../profile/profile'
import type { CharacterProfile, RosterState } from '../profile/profile'
import type { LoadResult, SaveRepository } from '../persistence/saveRepository'
import { computeHeroPowerScore } from '../progression/forge'
import type { PlayerClassId } from '../simulation/types'

export const DEFAULT_SUPABASE_URL = 'https://plkjtvkrutnivlhtvbre.supabase.co'
export const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_kw8t8gm0VGs6yHxPsYUsBw_veY2Zgnh'
const SESSION_STORAGE_KEY = 'project-eclipse.supabase.session.v1'
export const MAX_ACCOUNT_CHARACTERS = 6

export interface AuthUser {
  id: string
  email: string
}

export interface AuthSession {
  accessToken: string
  refreshToken: string
  expiresAt: number
  user: AuthUser
}

export interface CloudCharacterRecord {
  id: string
  userId: string
  name: string
  classId: PlayerClassId
  level: number
  xp: number
  selectedDungeon: DungeonId
  profile: CharacterProfile
  createdAt: string
  updatedAt: string
}

export interface LeaderboardEntry {
  characterId: string
  heroName: string
  classId: PlayerClassId
  level: number
  clears: number
  bestTier: number
  fastestClearSeconds: number | null
  powerScore: number
  updatedAt: string
}

export type AuthActionResult =
  | { ok: true; session: AuthSession; needsEmailConfirmation: false }
  | { ok: true; session: null; needsEmailConfirmation: true; email: string }
  | { ok: false; error: string }

export interface SupabaseConfig {
  url: string
  anonKey: string
  fetchImpl?: typeof fetch
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
}

export class SupabaseCloudClient {
  readonly url: string
  readonly anonKey: string
  private readonly fetchFn: typeof fetch
  private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
  private session: AuthSession | null = null

  constructor(config: SupabaseConfig) {
    this.url = config.url.replace(/\/+$/, '')
    this.anonKey = config.anonKey.trim()
    this.fetchFn = config.fetchImpl ?? globalThis.fetch.bind(globalThis)
    this.storage = config.storage !== undefined
      ? config.storage
      : (typeof window !== 'undefined' ? window.localStorage : null)
  }

  isConfigured(): boolean {
    return this.url.length > 0 && this.anonKey.length > 0
  }

  getSession(): AuthSession | null {
    return this.session
  }

  async restoreSession(): Promise<AuthSession | null> {
    if (!this.isConfigured() || !this.storage) return null
    const raw = this.storage.getItem(SESSION_STORAGE_KEY)
    if (!raw) return null
    let stored: AuthSession
    try {
      stored = JSON.parse(raw) as AuthSession
    } catch {
      this.clearSession()
      return null
    }
    if (!stored?.accessToken || !stored?.refreshToken || !stored?.user?.id) {
      this.clearSession()
      return null
    }
    this.session = stored

    const nowSec = Math.floor(Date.now() / 1000)
    if (stored.expiresAt <= nowSec + 60) {
      const refreshed = await this.refreshSession()
      return refreshed ? this.session : null
    }

    // Verify token is still valid
    const response = await this.fetchFn(`${this.url}/auth/v1/user`, {
      headers: this.authHeaders(stored.accessToken),
    })
    if (response.ok) return this.session
    if (response.status === 401) {
      const refreshed = await this.refreshSession()
      return refreshed ? this.session : null
    }
    this.clearSession()
    return null
  }

  async signUp(email: string, password: string): Promise<AuthActionResult> {
    if (!this.isConfigured()) {
      return { ok: false, error: 'Supabase 公钥尚未配置，请先在环境变量中填入 VITE_SUPABASE_ANON_KEY。' }
    }
    const cleanEmail = email.trim()
    const response = await this.fetchFn(`${this.url}/auth/v1/signup`, {
      method: 'POST',
      headers: this.baseHeaders(),
      body: JSON.stringify({ email: cleanEmail, password }),
    })
    const payload = await safeJson(response)
    if (!response.ok) {
      return { ok: false, error: extractError(payload, `注册失败 (${response.status})`) }
    }

    const session = parseSession(payload)
    if (session) {
      this.saveSession(session)
      return { ok: true, session, needsEmailConfirmation: false }
    }
    return { ok: true, session: null, needsEmailConfirmation: true, email: cleanEmail }
  }

  async signIn(email: string, password: string): Promise<AuthActionResult> {
    if (!this.isConfigured()) {
      return { ok: false, error: 'Supabase 公钥尚未配置，请先在环境变量中填入 VITE_SUPABASE_ANON_KEY。' }
    }
    const response = await this.fetchFn(`${this.url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: this.baseHeaders(),
      body: JSON.stringify({ email: email.trim(), password }),
    })
    const payload = await safeJson(response)
    if (!response.ok) {
      return { ok: false, error: extractError(payload, `登录失败 (${response.status})`) }
    }
    const session = parseSession(payload)
    if (!session) return { ok: false, error: '登录响应缺少有效会话信息。' }
    this.saveSession(session)
    return { ok: true, session, needsEmailConfirmation: false }
  }

  async signOut(): Promise<void> {
    const token = this.session?.accessToken
    this.clearSession()
    if (!token || !this.isConfigured()) return
    try {
      await this.fetchFn(`${this.url}/auth/v1/logout`, {
        method: 'POST',
        headers: this.authHeaders(token),
      })
    } catch {
      // Local session is already cleared.
    }
  }

  async listCharacters(): Promise<CloudCharacterRecord[]> {
    const response = await this.authedFetch(
      `${this.url}/rest/v1/characters?select=*&order=updated_at.desc`,
      { method: 'GET' },
    )
    const payload = await safeJson(response)
    if (!response.ok) {
      throw new Error(extractError(payload, `加载角色列表失败 (${response.status})`))
    }
    if (!Array.isArray(payload)) return []
    return payload.map(parseCharacterRow).filter((row): row is CloudCharacterRecord => row !== null)
  }

  async createCharacter(name: string, classId: PlayerClassId): Promise<CloudCharacterRecord> {
    const session = this.requireSession()
    const trimmed = name.trim()
    if (trimmed.length < 2 || trimmed.length > 24) {
      throw new Error('角色名称长度需在 2 到 24 个字符之间。')
    }
    const profile = createCharacterProfile(classId)
    const response = await this.authedFetch(`${this.url}/rest/v1/characters`, {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        user_id: session.user.id,
        name: trimmed,
        class_id: classId,
        level: profile.progression.level,
        xp: profile.progression.xp,
        selected_dungeon: 'gloamSanctum',
        profile,
      }),
    })
    const payload = await safeJson(response)
    if (!response.ok) {
      throw new Error(extractError(payload, `创建角色失败 (${response.status})`))
    }
    const rows = Array.isArray(payload) ? payload : [payload]
    const parsed = parseCharacterRow(rows[0])
    if (!parsed) throw new Error('服务器返回的角色数据格式无效。')
    return parsed
  }

  async saveCharacter(
    characterId: string,
    profile: CharacterProfile,
    selectedDungeon: DungeonId,
  ): Promise<void> {
    const response = await this.authedFetch(
      `${this.url}/rest/v1/characters?id=eq.${encodeURIComponent(characterId)}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          class_id: profile.classId,
          level: profile.progression.level,
          xp: profile.progression.xp,
          selected_dungeon: selectedDungeon,
          profile,
        }),
      },
    )
    if (!response.ok) {
      const payload = await safeJson(response)
      throw new Error(extractError(payload, `云端保存失败 (${response.status})`))
    }
  }

  async deleteCharacter(characterId: string): Promise<void> {
    const response = await this.authedFetch(
      `${this.url}/rest/v1/characters?id=eq.${encodeURIComponent(characterId)}`,
      { method: 'DELETE' },
    )
    if (!response.ok) {
      const payload = await safeJson(response)
      throw new Error(extractError(payload, `删除角色失败 (${response.status})`))
    }
  }

  async listLeaderboard(limit = 10): Promise<LeaderboardEntry[]> {
    if (!this.isConfigured()) return []
    const clamped = Math.max(1, Math.min(50, Math.floor(limit)))
    const response = await this.fetchFn(
      `${this.url}/rest/v1/leaderboard?select=character_id,hero_name,class_id,level,clears,best_tier,fastest_clear_seconds,power_score,updated_at&order=best_tier.desc,power_score.desc,fastest_clear_seconds.asc.nullslast&limit=${clamped}`,
      { method: 'GET', headers: this.baseHeaders() },
    )
    if (!response.ok) return []
    const payload = await safeJson(response)
    if (!Array.isArray(payload)) return []
    return payload.map(parseLeaderboardRow).filter((row): row is LeaderboardEntry => row !== null)
  }

  async upsertLeaderboardEntry(
    characterId: string,
    heroName: string,
    profile: CharacterProfile,
    bestTier: number,
  ): Promise<void> {
    const session = this.session
    if (!session || !this.isConfigured()) return
    const response = await this.authedFetch(
      `${this.url}/rest/v1/leaderboard?on_conflict=character_id`,
      {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({
          character_id: characterId,
          user_id: session.user.id,
          hero_name: heroName,
          class_id: profile.classId,
          level: profile.progression.level,
          clears: profile.dungeon.clears,
          best_tier: bestTier,
          fastest_clear_seconds: profile.dungeon.fastestClearSeconds,
          power_score: computeHeroPowerScore(profile),
        }),
      },
    )
    if (!response.ok) {
      // Non-fatal: leaderboard update should never block saving character progress.
    }
  }

  private async refreshSession(): Promise<boolean> {
    if (!this.session?.refreshToken) return false
    const response = await this.fetchFn(`${this.url}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: this.baseHeaders(),
      body: JSON.stringify({ refresh_token: this.session.refreshToken }),
    })
    if (!response.ok) {
      this.clearSession()
      return false
    }
    const payload = await safeJson(response)
    const next = parseSession(payload)
    if (!next) {
      this.clearSession()
      return false
    }
    this.saveSession(next)
    return true
  }

  private async authedFetch(url: string, init: RequestInit): Promise<Response> {
    const session = this.requireSession()
    const headers = {
      ...this.authHeaders(session.accessToken),
      ...(init.headers as Record<string, string> | undefined),
    }
    let response = await this.fetchFn(url, { ...init, headers })
    if (response.status === 401 && await this.refreshSession()) {
      const retryHeaders = {
        ...this.authHeaders(this.session!.accessToken),
        ...(init.headers as Record<string, string> | undefined),
      }
      response = await this.fetchFn(url, { ...init, headers: retryHeaders })
    }
    return response
  }

  private requireSession(): AuthSession {
    if (!this.session) throw new Error('尚未登录，请先登录账号。')
    return this.session
  }

  private baseHeaders(): Record<string, string> {
    return {
      apikey: this.anonKey,
      'Content-Type': 'application/json',
    }
  }

  private authHeaders(accessToken: string): Record<string, string> {
    return {
      apikey: this.anonKey,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    }
  }

  private saveSession(session: AuthSession): void {
    this.session = session
    try {
      this.storage?.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
    } catch {
      // Ignore storage quota errors
    }
  }

  private clearSession(): void {
    this.session = null
    try {
      this.storage?.removeItem(SESSION_STORAGE_KEY)
    } catch {
      // Ignore
    }
  }
}

export function createCloudClientFromEnv(): SupabaseCloudClient {
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || DEFAULT_SUPABASE_URL
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)
    || DEFAULT_SUPABASE_PUBLISHABLE_KEY
  return new SupabaseCloudClient({ url, anonKey })
}

/**
 * Adapts a single Supabase cloud character to the existing SaveRepository contract
 * so `createGame` and `SaveScheduler` persist directly to Postgres without per-frame writes.
 */
export function createCloudCharacterRepository(
  client: SupabaseCloudClient,
  character: CloudCharacterRecord,
): { repository: SaveRepository; initialLoad: LoadResult } {
  const roster = createRosterState(character.classId, character.selectedDungeon)
  roster.characters[character.classId] = structuredClone(character.profile)
  roster.settings = structuredClone(character.profile.settings)

  const initialLoad: LoadResult = {
    status: 'loaded',
    roster,
    profile: getActiveCharacter(roster),
  }

  const repository: SaveRepository = {
    kind: 'indexedDB',
    unavailableReason: null,
    async load() {
      return initialLoad
    },
    async save(nextRoster: RosterState) {
      const active = nextRoster.characters[character.classId] ?? getActiveCharacter(nextRoster)
      active.settings = structuredClone(nextRoster.settings)
      await client.saveCharacter(character.id, active, nextRoster.selectedDungeon)
      const baseTier = active.dungeon.clears > 0
        ? (nextRoster.selectedDungeon === 'eclipseSpire' ? 3 : nextRoster.selectedDungeon === 'cinderVault' ? 2 : 1)
        : 1
      const bestTier = baseTier + (nextRoster.bloodMoon && active.dungeon.clears > 0 ? 1 : 0)
      await client.upsertLeaderboardEntry(character.id, character.name, active, bestTier)
    },
    async clear() {
      const fresh = createCharacterProfile(character.classId)
      await client.saveCharacter(character.id, fresh, 'gloamSanctum')
    },
  }

  return { repository, initialLoad }
}

function parseSession(payload: unknown): AuthSession | null {
  if (!isRecord(payload)) return null
  const accessToken = typeof payload.access_token === 'string' ? payload.access_token : null
  const refreshToken = typeof payload.refresh_token === 'string' ? payload.refresh_token : null
  const user = isRecord(payload.user) ? payload.user : null
  const userId = typeof user?.id === 'string' ? user.id : null
  const email = typeof user?.email === 'string' ? user.email : ''
  if (!accessToken || !refreshToken || !userId) return null
  const expiresAt = typeof payload.expires_at === 'number'
    ? payload.expires_at
    : Math.floor(Date.now() / 1000) + (typeof payload.expires_in === 'number' ? payload.expires_in : 3600)
  return {
    accessToken,
    refreshToken,
    expiresAt,
    user: { id: userId, email },
  }
}

function parseCharacterRow(raw: unknown): CloudCharacterRecord | null {
  if (!isRecord(raw)) return null
  if (typeof raw.id !== 'string' || typeof raw.user_id !== 'string' || typeof raw.name !== 'string') {
    return null
  }
  const classId = raw.class_id
  if (classId !== 'barbarian' && classId !== 'wizard' && classId !== 'demonHunter') return null
  const selectedDungeon: DungeonId = DUNGEON_IDS.includes(raw.selected_dungeon as DungeonId)
    ? raw.selected_dungeon as DungeonId
    : 'gloamSanctum'
  const validated = validateProfile(raw.profile, classId)
  const profile = typeof validated === 'string' ? createCharacterProfile(classId) : validated

  return {
    id: raw.id,
    userId: raw.user_id,
    name: raw.name,
    classId,
    level: profile.progression.level,
    xp: profile.progression.xp,
    selectedDungeon,
    profile,
    createdAt: typeof raw.created_at === 'string' ? raw.created_at : '',
    updatedAt: typeof raw.updated_at === 'string' ? raw.updated_at : '',
  }
}

function parseLeaderboardRow(raw: unknown): LeaderboardEntry | null {
  if (!isRecord(raw)) return null
  if (typeof raw.character_id !== 'string' || typeof raw.hero_name !== 'string') return null
  const classId = raw.class_id
  if (classId !== 'barbarian' && classId !== 'wizard' && classId !== 'demonHunter') return null
  return {
    characterId: raw.character_id,
    heroName: raw.hero_name,
    classId,
    level: typeof raw.level === 'number' ? raw.level : 1,
    clears: typeof raw.clears === 'number' ? raw.clears : 0,
    bestTier: typeof raw.best_tier === 'number' && raw.best_tier >= 1 ? Math.floor(raw.best_tier) : 1,
    fastestClearSeconds: typeof raw.fastest_clear_seconds === 'number'
      ? raw.fastest_clear_seconds
      : typeof raw.fastest_clear_seconds === 'string' && Number.isFinite(Number(raw.fastest_clear_seconds))
        ? Number(raw.fastest_clear_seconds)
        : null,
    powerScore: typeof raw.power_score === 'number' ? raw.power_score : 0,
    updatedAt: typeof raw.updated_at === 'string' ? raw.updated_at : '',
  }
}

async function safeJson(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return { message: text }
  }
}

function extractError(payload: unknown, fallback: string): string {
  if (!isRecord(payload)) return fallback
  const msg = payload.msg ?? payload.error_description ?? payload.message ?? payload.error
  return typeof msg === 'string' && msg.length > 0 ? msg : fallback
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
