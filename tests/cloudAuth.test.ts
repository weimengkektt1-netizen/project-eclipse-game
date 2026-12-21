import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import {
  SupabaseCloudClient,
  createCloudCharacterRepository,
} from '../src/game/cloud/supabaseClient'
import { grantXp } from '../src/game/progression/progression'

function createMemoryWebStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v) },
    removeItem: (k: string) => { map.delete(k) },
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('Supabase Auth & Cloud Characters Client', () => {
  it('handles sign-up (immediate and email-confirm), sign-in, character CRUD, and cloud save adapter', async () => {
    const calls: Array<{ url: string; method: string; body?: string }> = []
    const storedRows: Array<Record<string, unknown>> = []

    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      const body = typeof init?.body === 'string' ? init.body : undefined
      calls.push({ url, method, body })

      if (url.endsWith('/auth/v1/signup')) {
        const parsed = JSON.parse(body ?? '{}') as { email: string }
        if (parsed.email === 'confirm@test.com') {
          return jsonResponse({ id: 'u-confirm', email: parsed.email })
        }
        return jsonResponse({
          access_token: 'tok-1',
          refresh_token: 'ref-1',
          expires_in: 3600,
          user: { id: 'u-1', email: parsed.email },
        })
      }

      if (url.includes('/auth/v1/token?grant_type=password')) {
        const parsed = JSON.parse(body ?? '{}') as { email: string; password: string }
        if (parsed.password === 'wrongpass') {
          return jsonResponse({ error_description: 'Invalid login credentials' }, 400)
        }
        return jsonResponse({
          access_token: 'tok-2',
          refresh_token: 'ref-2',
          expires_in: 3600,
          user: { id: 'u-1', email: parsed.email },
        })
      }

      if (url.includes('/rest/v1/characters') && method === 'POST') {
        const parsed = JSON.parse(body ?? '{}') as Record<string, unknown>
        const row = {
          id: `char-${storedRows.length + 1}`,
          ...parsed,
          created_at: '2026-12-21T00:00:00Z',
          updated_at: '2026-12-21T00:00:00Z',
        }
        storedRows.push(row)
        return jsonResponse([row], 201)
      }

      if (url.includes('/rest/v1/characters') && method === 'GET') {
        return jsonResponse(storedRows)
      }

      if (url.includes('/rest/v1/characters') && method === 'PATCH') {
        const parsed = JSON.parse(body ?? '{}') as Record<string, unknown>
        if (storedRows[0]) Object.assign(storedRows[0], parsed)
        return new Response(null, { status: 204 })
      }

      if (url.includes('/rest/v1/characters') && method === 'DELETE') {
        storedRows.length = 0
        return new Response(null, { status: 204 })
      }

      if (url.endsWith('/auth/v1/logout')) {
        return new Response(null, { status: 204 })
      }

      return jsonResponse({ message: 'Not found' }, 404)
    }

    const storage = createMemoryWebStorage()
    const client = new SupabaseCloudClient({
      url: 'https://plkjtvkrutnivlhtvbre.supabase.co',
      anonKey: 'test-public-key',
      fetchImpl: mockFetch,
      storage,
    })

    // Email confirmation signup flow
    const confirmRes = await client.signUp('confirm@test.com', 'secret123')
    assert.equal(confirmRes.ok, true)
    assert.equal(confirmRes.needsEmailConfirmation, true)

    // Invalid password sign-in
    const badLogin = await client.signIn('hero@test.com', 'wrongpass')
    assert.equal(badLogin.ok, false)

    // Successful sign-in
    const goodLogin = await client.signIn('hero@test.com', 'secret123')
    assert.equal(goodLogin.ok, true)
    assert.equal(goodLogin.session?.user.email, 'hero@test.com')

    // Create a Wizard character
    const created = await client.createCharacter('灰烬法师', 'wizard')
    assert.equal(created.name, '灰烬法师')
    assert.equal(created.classId, 'wizard')
    assert.equal(created.level, 1)

    // List characters
    const list = await client.listCharacters()
    assert.equal(list.length, 1)
    assert.equal(list[0].name, '灰烬法师')

    // Cloud repository adapter saves updated XP & dungeon route back to Postgres
    const { repository, initialLoad } = createCloudCharacterRepository(client, created)
    grantXp(initialLoad.roster.characters.wizard.progression, 140)
    initialLoad.roster.selectedDungeon = 'cinderVault'
    await repository.save(initialLoad.roster)
    assert.equal(storedRows[0].level, 2)
    assert.equal(storedRows[0].xp, 140)
    assert.equal(storedRows[0].selected_dungeon, 'cinderVault')

    // Delete & sign out
    await client.deleteCharacter(created.id)
    assert.equal((await client.listCharacters()).length, 0)
    await client.signOut()
    assert.equal(client.getSession(), null)
  })
})
