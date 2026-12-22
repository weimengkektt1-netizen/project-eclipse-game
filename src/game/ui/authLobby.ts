import { CLASS_DEFINITIONS, PLAYER_CLASS_IDS } from '../simulation/classes'
import type { PlayerClassId } from '../simulation/types'
import { EQUIPMENT_SLOTS } from '../loot/items'
import { MAX_ACCOUNT_CHARACTERS } from '../cloud/supabaseClient'
import type { CloudCharacterRecord, LeaderboardEntry, SupabaseCloudClient } from '../cloud/supabaseClient'
import { isFullscreenActive, subscribeFullscreenChange, toggleFullscreen } from './fullscreen'
import { getHeroPortrait, getSanctumBackdropUrl, getUiIcon } from './icons'

export interface AuthLobbyCallbacks {
  onEnterCloudCharacter(character: CloudCharacterRecord): void
  onEnterOffline(): void
}

export interface AuthLobby {
  dispose(): void
}

const CLASS_CN: Readonly<Record<PlayerClassId, string>> = {
  barbarian: '古神剑尊',
  wizard: '禁幡仙尊',
  demonHunter: '血煞修罗',
}

const CLASS_PLAYSTYLE: Record<PlayerClassId, string> = {
  barbarian: '近身剑弧 · 剑意',
  wizard: '禁制阵法 · 灵力',
  demonHunter: '血刃速射 · 杀意',
}

export function mountAuthLobby(
  root: HTMLElement,
  client: SupabaseCloudClient,
  callbacks: AuthLobbyCallbacks,
): AuthLobby {
  document.title = '暗蚀纪元 · 英雄圣所'

  const shell = document.createElement('main')
  shell.className = 'lobby-shell'
  root.replaceChildren(shell)

  let disposed = false
  let authMode: 'login' | 'register' = 'login'
  let lobbyView: 'list' | 'create' | 'leaderboard' = 'list'
  let selectedCreateClass: PlayerClassId = 'barbarian'
  let characters: CloudCharacterRecord[] = []
  let leaderboard: LeaderboardEntry[] = []
  let busy = false
  let statusMessage: { tone: 'info' | 'error' | 'success'; text: string } | null = null
  let pendingDeleteId: string | null = null
  let savedEmail = ''
  let savedHeroName = ''

  const render = (): void => {
    if (disposed) return
    const session = client.getSession()
    shell.classList.toggle('is-welcome', !session)
    if (!session) renderAuthScreen()
    else renderCharacterLobby(session.user.email)
  }

  const renderFullscreenBtn = (): string => {
    const active = isFullscreenActive()
    return `<button type="button" class="lobby-fullscreen-btn" data-lobby-fullscreen data-active="${active}" aria-label="${active ? '退出全屏' : '开启全屏'}">${getUiIcon(active ? 'exitFullscreen' : 'fullscreen', 14)}<span>${active ? '退出全屏' : '全屏'}</span></button>`
  }

  const renderBackdrop = (): string => `
    <div class="lobby-backdrop" style="background-image:url('${getSanctumBackdropUrl()}')" aria-hidden="true"></div>
    <div class="lobby-vignette" aria-hidden="true"></div>
    <div class="lobby-embers" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span></div>
  `

  const renderAuthScreen = (): void => {
    const configured = client.isConfigured()
    shell.innerHTML = `
      ${renderBackdrop()}
      ${renderFullscreenBtn()}
      <header class="eclipse-title">
        <h1>暗蚀纪元</h1>
        <div aria-hidden="true"><i></i>PROJECT ECLIPSE<i></i></div>
      </header>
      <section class="auth-card diablo-ornate" aria-label="账号登录与注册">
        <div class="auth-crest" aria-hidden="true">
          <svg width="78" height="46" viewBox="0 0 78 46" fill="none" stroke="currentColor">
            <circle cx="39" cy="23" r="15" />
            <circle cx="39" cy="23" r="19" stroke-dasharray="1 3" />
            <path d="M39 0l3.5 22L39 46l-3.5-24zM0 23l25-3-4 3 4 3zm78 0-25-3 4 3-4 3z" fill="currentColor" stroke="none" />
            <path d="M28 12Q14 23 28 34Q21 23 28 12M50 12Q64 23 50 34Q57 23 50 12" fill="currentColor"/>
          </svg>
        </div>
        <div class="auth-tabs" role="tablist">
          <button type="button" class="auth-tab ${authMode === 'login' ? 'is-active' : ''}" data-auth-tab="login" role="tab" aria-selected="${authMode === 'login'}">账号登录</button>
          <button type="button" class="auth-tab ${authMode === 'register' ? 'is-active' : ''}" data-auth-tab="register" role="tab" aria-selected="${authMode === 'register'}">注册账号</button>
        </div>

        ${!configured ? `
          <div class="lobby-alert lobby-alert-info">
            云端服务已指向 <code>${escapeHtml(client.url)}</code>，待配置 <code>VITE_SUPABASE_ANON_KEY</code> 后即可启用在线注册与云端角色；当前可直接点击下方进入离线试玩。
          </div>
        ` : ''}

        ${statusMessage ? `<div class="lobby-alert lobby-alert-${statusMessage.tone}" role="alert">${escapeHtml(statusMessage.text)}</div>` : ''}

        <form class="auth-form" data-auth-form>
          <label class="lobby-field">
            <span>电子邮箱</span>
            <input type="email" name="email" autocomplete="email" required placeholder="hero@eclipse.dark" value="${escapeAttr(savedEmail)}" ${busy ? 'disabled' : ''} />
          </label>
          <label class="lobby-field">
            <span>密码（至少 6 位）</span>
            <input type="password" name="password" autocomplete="${authMode === 'login' ? 'current-password' : 'new-password'}" minlength="6" required placeholder="••••••••" ${busy ? 'disabled' : ''} />
          </label>
          <button class="diablo-gold-btn auth-submit" type="submit" ${busy || !configured ? 'disabled' : ''}>
            ${busy ? '正在进入圣所…' : authMode === 'login' ? '踏入英雄殿堂' : '注册并进入圣所'}
          </button>
        </form>

        <div class="auth-divider"><span>或</span></div>

        <button class="inventory-button inventory-button-quiet auth-offline" type="button" data-offline-play ${busy ? 'disabled' : ''}>
          离线试玩 · 本机存档
        </button>
      </section>
    `
  }

  const renderCharacterLobby = (email: string): void => {
    const canCreateMore = characters.length < MAX_ACCOUNT_CHARACTERS
    shell.innerHTML = `
      ${renderBackdrop()}
      <section class="character-lobby diablo-ornate" aria-label="英雄选择与创建">
        <header class="lobby-header">
          <div class="lobby-brand">
            <div class="brand-mark" aria-hidden="true"><span></span><span></span><span></span></div>
            <div>
              <div class="brand-title">暗蚀纪元 <strong>英雄殿堂</strong></div>
              <div class="brand-subtitle">云端账号 · ${escapeHtml(email)}</div>
            </div>
          </div>
          <div class="lobby-header-actions">
            ${lobbyView !== 'list' ? `
              <button class="inventory-button inventory-button-quiet" type="button" data-back-list ${busy ? 'disabled' : ''}>
                ← 我的英雄 (${characters.length})
              </button>
            ` : `
              <button class="diablo-gold-btn lobby-create-btn" type="button" data-open-create ${!canCreateMore || busy ? 'disabled' : ''}>
                + 创建新英雄 (${characters.length}/${MAX_ACCOUNT_CHARACTERS})
              </button>
            `}
            <button class="inventory-button inventory-button-quiet ${lobbyView === 'leaderboard' ? 'is-tab-active' : ''}" type="button" data-open-leaderboard ${busy ? 'disabled' : ''}>
              荣耀排行榜
            </button>
            <button class="inventory-button inventory-button-quiet" type="button" data-sign-out ${busy ? 'disabled' : ''}>
              退出登录
            </button>
          </div>
        </header>
        ${renderFullscreenBtn()}

        ${statusMessage ? `<div class="lobby-alert lobby-alert-${statusMessage.tone}" role="status">${escapeHtml(statusMessage.text)}</div>` : ''}

        ${lobbyView === 'create'
          ? renderCreateFormHtml()
          : lobbyView === 'leaderboard'
            ? renderLeaderboardHtml()
            : renderCharacterListHtml()}
      </section>
    `
  }

  const renderCharacterListHtml = (): string => {
    if (busy && characters.length === 0) {
      return '<div class="lobby-empty">正在从云端同步你的英雄列表…</div>'
    }
    if (characters.length === 0) {
      return `
        <div class="lobby-empty">
          <h3>还没有英雄角色</h3>
          <p>创建你的第一位修仙秘境道尊，选择古神剑尊、禁幡仙尊或血煞修罗踏上逆仙征程。</p>
          <button class="run-result-button lobby-empty-cta" type="button" data-open-create>+ 创建第一位角色</button>
        </div>
      `
    }

    return `
      <div class="character-grid">
        ${characters.map((char) => {
          const equippedCount = EQUIPMENT_SLOTS.filter((slot) => char.profile.inventory.equipment[slot] !== null).length
          const isDeleteArmed = pendingDeleteId === char.id
          return `
            <article class="character-card" data-class-id="${char.classId}">
              <div class="class-card-hero-head">
                <div class="class-card-portrait">${getHeroPortrait(char.classId, 58)}</div>
                <div class="class-card-head-meta">
                  <div class="class-card-top">
                    <span class="class-card-role">${CLASS_CN[char.classId]}</span>
                    <span class="class-card-level">Lv.${char.level}</span>
                  </div>
                  <h3>${escapeHtml(char.name)}</h3>
                </div>
              </div>
              <dl class="class-card-metrics">
                <div><dt>经验</dt><dd>${char.xp}</dd></div>
                <div><dt>金币</dt><dd>${char.profile.gold}</dd></div>
                <div><dt>通关</dt><dd>${char.profile.dungeon.clears} 次</dd></div>
                <div><dt>装备</dt><dd>${equippedCount} / 3</dd></div>
              </dl>
              <div class="character-card-actions">
                <button class="diablo-gold-btn" type="button" data-enter-char="${escapeAttr(char.id)}" ${busy ? 'disabled' : ''}>
                  踏入地牢
                </button>
                <button class="inventory-button inventory-button-quiet" type="button" data-delete-char="${escapeAttr(char.id)}" ${busy ? 'disabled' : ''}>
                  ${isDeleteArmed ? '确认删除' : '删除'}
                </button>
              </div>
            </article>
          `
        }).join('')}
      </div>
    `
  }

  const renderLeaderboardHtml = (): string => {
    if (busy && leaderboard.length === 0) {
      return '<div class="lobby-empty">正在加载云端英雄排行榜…</div>'
    }
    if (leaderboard.length === 0) {
      return `
        <div class="lobby-empty">
          <h3>排行榜暂无记录</h3>
          <p>进入地牢冒险并升级或通关后，你的英雄战力与最快通关成绩将自动登上云端英雄榜！</p>
        </div>
      `
    }
    return `
      <div class="leaderboard-wrap">
        <table class="leaderboard-table">
          <thead>
            <tr>
              <th>#</th>
              <th>英雄 · HERO</th>
              <th>职业 · CLASS</th>
              <th>等级</th>
              <th>战力 · POWER</th>
              <th>通关 / 最高阶</th>
              <th>最快纪录</th>
            </tr>
          </thead>
          <tbody>
            ${leaderboard.map((entry, idx) => `
              <tr>
                <td class="lb-rank">${idx + 1}</td>
                <td class="lb-name">${escapeHtml(entry.heroName)}</td>
                <td><span class="lb-class" data-class-id="${entry.classId}">${CLASS_CN[entry.classId]}</span></td>
                <td>LVL ${entry.level}</td>
                <td class="lb-power">${entry.powerScore}</td>
                <td>${entry.clears} · TIER ${entry.bestTier}</td>
                <td>${entry.fastestClearSeconds !== null ? `${entry.fastestClearSeconds.toFixed(1)}s` : '—'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `
  }

  const renderCreateFormHtml = (): string => `
    <form class="create-hero-form" data-create-form>
      <div class="create-hero-top">
        <label class="lobby-field create-name-field">
          <span>角色名称（2–24 个字符）</span>
          <input type="text" name="heroName" minlength="2" maxlength="24" required placeholder="例如：灰烬战神 / Ashwalker" value="${escapeAttr(savedHeroName)}" ${busy ? 'disabled' : ''} />
        </label>
      </div>

      <div class="class-cards create-class-cards">
        ${PLAYER_CLASS_IDS.map((classId) => {
          const def = CLASS_DEFINITIONS[classId]
          const selected = selectedCreateClass === classId
          return `
            <button type="button" class="class-card create-class-option ${selected ? 'is-selected' : ''}" data-pick-class="${classId}" data-class-id="${classId}" aria-pressed="${selected}">
              <div class="class-card-hero-head">
                <div class="class-card-portrait">${getHeroPortrait(classId, 50)}</div>
                <div class="class-card-head-meta">
                  <div class="class-card-top">
                    <span class="class-card-role">${CLASS_PLAYSTYLE[classId]}</span>
                    <span class="class-card-level">${def.name.toUpperCase()}</span>
                  </div>
                  <h3>${CLASS_CN[classId]}</h3>
                </div>
              </div>
              <dl class="class-card-metrics">
                <div><dt>生命</dt><dd>${def.health.maximum}</dd></div>
                <div><dt>资源</dt><dd>${def.resource.label}</dd></div>
                <div><dt>移速</dt><dd>${def.movementSpeed.toFixed(2)}</dd></div>
                <div><dt>技能</dt><dd>4 主动</dd></div>
              </dl>
              <div class="class-card-kit">
                <div><strong>BASIC · ${def.basicAttackName}</strong><span>${def.basicAttackSummary}</span></div>
                <div><strong>[1] ${def.skills.skill1.name} · [2] ${def.skills.skill2.name}</strong><span>${def.skills.skill3.shortLabel} / ${def.skills.skill4.shortLabel}</span></div>
              </div>
            </button>
          `
        }).join('')}
      </div>

      <div class="create-hero-footer">
        <button class="run-result-button create-hero-submit" type="submit" ${busy ? 'disabled' : ''}>
          ${busy ? '创建中…' : `创建 ${CLASS_CN[selectedCreateClass]} 并进入地牢`}
        </button>
      </div>
    </form>
  `

  const loadCharacters = async (): Promise<void> => {
    busy = true
    statusMessage = null
    render()
    try {
      characters = await client.listCharacters()
      lobbyView = characters.length === 0 ? 'create' : 'list'
    } catch (error) {
      statusMessage = { tone: 'error', text: (error as Error).message }
      lobbyView = 'list'
    } finally {
      busy = false
      render()
    }
  }

  const handleClick = (event: MouseEvent): void => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('button') : null
    if (!target) return

    if (target.hasAttribute('data-lobby-fullscreen')) {
      void toggleFullscreen(document.documentElement).then(refreshFullscreenButton)
      return
    }
    if (target.dataset.authTab) {
      if (busy || authMode === target.dataset.authTab) return
      savedEmail = shell.querySelector<HTMLInputElement>('input[name="email"]')?.value ?? savedEmail
      authMode = target.dataset.authTab as 'login' | 'register'
      statusMessage = null
      render()
      return
    }
    if (target.hasAttribute('data-offline-play')) {
      callbacks.onEnterOffline()
      return
    }
    if (target.hasAttribute('data-open-create')) {
      lobbyView = 'create'
      pendingDeleteId = null
      statusMessage = null
      render()
      return
    }
    if (target.hasAttribute('data-back-list')) {
      lobbyView = 'list'
      pendingDeleteId = null
      statusMessage = null
      render()
      return
    }
    if (target.hasAttribute('data-open-leaderboard')) {
      lobbyView = 'leaderboard'
      pendingDeleteId = null
      statusMessage = null
      void (async () => {
        busy = true
        render()
        try {
          leaderboard = await client.listLeaderboard(15)
        } finally {
          busy = false
          render()
        }
      })()
      return
    }
    if (target.dataset.pickClass) {
      const nameInput = shell.querySelector<HTMLInputElement>('input[name="heroName"]')
      if (nameInput) savedHeroName = nameInput.value
      const list = shell.querySelector('.character-lobby')
      const scroll = list?.scrollTop ?? 0
      selectedCreateClass = target.dataset.pickClass as PlayerClassId
      render()
      const nextList = shell.querySelector('.character-lobby')
      if (nextList) nextList.scrollTop = scroll
      shell.querySelector<HTMLButtonElement>('.create-class-option.is-selected')?.focus({ preventScroll: true })
      return
    }
    if (target.hasAttribute('data-sign-out')) {
      void (async () => {
        busy = true
        render()
        await client.signOut()
        characters = []
        lobbyView = 'list'
        statusMessage = { tone: 'info', text: '已退出登录。' }
        busy = false
        render()
      })()
      return
    }
    if (target.dataset.enterChar) {
      const found = characters.find((c) => c.id === target.dataset.enterChar)
      if (found) callbacks.onEnterCloudCharacter(found)
      return
    }
    if (target.dataset.deleteChar) {
      const id = target.dataset.deleteChar
      if (pendingDeleteId !== id) {
        pendingDeleteId = id
        render()
        return
      }
      pendingDeleteId = null
      void (async () => {
        busy = true
        statusMessage = null
        render()
        try {
          await client.deleteCharacter(id)
          characters = characters.filter((c) => c.id !== id)
          if (characters.length === 0) lobbyView = 'create'
          statusMessage = { tone: 'info', text: '角色已从云端删除。' }
        } catch (error) {
          statusMessage = { tone: 'error', text: (error as Error).message }
        } finally {
          busy = false
          render()
        }
      })()
    }
  }

  const handleSubmit = (event: SubmitEvent): void => {
    const form = event.target
    if (!(form instanceof HTMLFormElement)) return
    event.preventDefault()

    if (form.hasAttribute('data-auth-form')) {
      const data = new FormData(form)
      const email = String(data.get('email') ?? '').trim()
      const password = String(data.get('password') ?? '')
      savedEmail = email
      void (async () => {
        busy = true
        statusMessage = null
        render()
        try {
          const result = authMode === 'login'
            ? await client.signIn(email, password)
            : await client.signUp(email, password)
          if (!result.ok) {
            statusMessage = { tone: 'error', text: result.error }
            busy = false
            render()
            return
          }
          if (result.needsEmailConfirmation) {
            authMode = 'login'
            statusMessage = {
              tone: 'success',
              text: `注册成功！请前往 ${result.email} 查收验证邮件后再登录。`,
            }
            busy = false
            render()
            return
          }
          await loadCharacters()
        } catch (error) {
          statusMessage = { tone: 'error', text: (error as Error).message || '网络请求失败，请检查连接。' }
          busy = false
          render()
        }
      })()
      return
    }

    if (form.hasAttribute('data-create-form')) {
      const data = new FormData(form)
      const heroName = String(data.get('heroName') ?? '').trim()
      savedHeroName = heroName
      void (async () => {
        busy = true
        statusMessage = null
        render()
        try {
          const created = await client.createCharacter(heroName, selectedCreateClass)
          characters = [created, ...characters]
          savedHeroName = ''
          callbacks.onEnterCloudCharacter(created)
        } catch (error) {
          statusMessage = { tone: 'error', text: (error as Error).message }
          busy = false
          render()
        }
      })()
    }
  }

  shell.addEventListener('click', handleClick)
  shell.addEventListener('submit', handleSubmit)
  // Toggling fullscreen must not replace a form containing unsent credentials.
  function refreshFullscreenButton(): void {
    const button = shell.querySelector('[data-lobby-fullscreen]')
    if (button) button.outerHTML = renderFullscreenBtn()
  }
  const unsubscribeFullscreen = subscribeFullscreenChange(refreshFullscreenButton)

  // Initial boot: restore existing cloud session if present
  void (async () => {
    if (client.isConfigured()) {
      busy = true
      render()
      try {
        const session = await client.restoreSession()
        if (session) {
          await loadCharacters()
          return
        }
      } catch {
        // Fall through to Auth screen
      }
      busy = false
    }
    render()
  })()

  return {
    dispose() {
      disposed = true
      unsubscribeFullscreen()
      shell.removeEventListener('click', handleClick)
      shell.removeEventListener('submit', handleSubmit)
      shell.remove()
    },
  }
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function escapeAttr(text: string): string {
  return escapeHtml(text)
}
