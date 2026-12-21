import './game.css'
import { createGame } from './game/createGame'
import type { RunningGame } from './game/createGame'
import { openSaveRepository } from './game/persistence/saveRepository'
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
      startCloudCharacter(root, character)
    },
    onEnterOffline() {
      void startOfflineGame(root)
    },
  })
}

function startCloudCharacter(root: HTMLElement, character: CloudCharacterRecord): void {
  if (cancelled) return
  unmountAll()
  const { repository, initialLoad } = createCloudCharacterRepository(cloudClient, character)
  runningGame = createGame(root, {
    repository,
    initialLoad,
    characterName: character.name,
    saveBackendLabel: 'SUPABASE CLOUD',
    onReturnToLobby: () => showLobby(root),
  })
}

async function startOfflineGame(root: HTMLElement): Promise<void> {
  if (cancelled) return
  unmountAll()
  const repository = await openSaveRepository()
  const initialLoad = await repository.load()
  if (cancelled) return
  runningGame = createGame(root, {
    repository,
    initialLoad,
    onReturnToLobby: () => showLobby(root),
  })
}

showLobby(app)

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    cancelled = true
    unmountAll()
  })
}
