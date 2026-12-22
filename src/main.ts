import './game.css'
import type { RunningGame } from './game/createGame'
import { registerOfflineServiceWorker } from './game/pwa/registerSw'
import {
  createCloudCharacterRepository,
  createCloudClientFromEnv,
} from './game/cloud/supabaseClient'
import type { CloudCharacterRecord } from './game/cloud/supabaseClient'
import { mountAuthLobby } from './game/ui/authLobby'
import type { AuthLobby } from './game/ui/authLobby'

registerOfflineServiceWorker()

const app = document.querySelector<HTMLElement>('#app')

if (!app) {
  throw new Error('PROJECT ECLIPSE requires an #app root element.')
}

const cloudClient = createCloudClientFromEnv()
let runningGame: RunningGame | null = null
let activeLobby: AuthLobby | null = null
let cancelled = false

function unmountAll(): void {
  runningGame?.dispose()
  runningGame = null
  activeLobby?.dispose()
  activeLobby = null
}

function showLobby(root: HTMLElement): void {
  if (cancelled) return
  unmountAll()
  activeLobby = mountAuthLobby(root, cloudClient, {
    onEnterCloudCharacter(character: CloudCharacterRecord) {
      void enterDungeon(root, character)
    },
    onEnterOffline() {
      void enterDungeon(root)
    },
  })
}

async function loadCharacter(character?: CloudCharacterRecord) {
  if (character) {
    return {
      ...createCloudCharacterRepository(cloudClient, character),
      characterName: character.name,
      saveBackendLabel: 'SUPABASE CLOUD',
    }
  }
  const { openSaveRepository } = await import('./game/persistence/saveRepository')
  const repository = await openSaveRepository()
  return { repository, initialLoad: await repository.load() }
}

async function enterDungeon(root: HTMLElement, character?: CloudCharacterRecord): Promise<void> {
  if (cancelled || !activeLobby) return
  unmountAll()
  const gate = document.createElement('div')
  gate.className = 'dungeon-loading'
  gate.innerHTML = '<span aria-hidden="true"></span><strong role="status">正在开启秘境…</strong>'
  root.replaceChildren(gate)
  try {
    // Fetch the WebGL runtime only after entering, in parallel with the save.
    const [{ createGame }, options] = await Promise.all([
      import('./game/createGame'),
      loadCharacter(character),
    ])
    if (cancelled || !gate.isConnected) return
    runningGame = createGame(root, { ...options, onReturnToLobby: () => showLobby(root) })
    gate.remove()
  } catch (error) {
    if (cancelled) return
    console.error('Dungeon startup failed', error)
    gate.innerHTML = '<strong role="alert">秘境加载失败，请检查网络或浏览器的 3D 加速设置。</strong><button type="button" class="diablo-gold-btn">返回大厅</button>'
    gate.querySelector('button')!.onclick = () => showLobby(root)
    root.replaceChildren(gate)
  }
}

showLobby(app)

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    cancelled = true
    unmountAll()
  })
}
