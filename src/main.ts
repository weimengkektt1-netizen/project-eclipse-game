import './game.css'
import { createGame } from './game/createGame'
import type { RunningGame } from './game/createGame'
import { openSaveRepository } from './game/persistence/saveRepository'
import { registerOfflineServiceWorker } from './game/pwa/registerSw'

registerOfflineServiceWorker()

const app = document.querySelector<HTMLElement>('#app')

if (!app) {
  throw new Error('PROJECT ECLIPSE requires an #app root element.')
}

let runningGame: RunningGame | null = null
let cancelled = false

async function boot(root: HTMLElement): Promise<void> {
  const repository = await openSaveRepository()
  const initialLoad = await repository.load()
  if (cancelled) return
  runningGame = createGame(root, { repository, initialLoad })
}

void boot(app)

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    cancelled = true
    runningGame?.dispose()
    runningGame = null
  })
}
