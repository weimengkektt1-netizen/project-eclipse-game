import './game.css'
import { createGame } from './game/createGame'

const app = document.querySelector<HTMLElement>('#app')

if (!app) {
  throw new Error('PROJECT ECLIPSE requires an #app root element.')
}

const game = createGame(app)

if (import.meta.hot) {
  import.meta.hot.dispose(game.dispose)
}
