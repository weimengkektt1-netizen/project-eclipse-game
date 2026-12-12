import type { GameState } from '../simulation/types'
import type { DungeonPhase, DungeonState } from './types'

export interface DungeonHud {
  element: HTMLElement
  update(game: GameState, dungeon: Readonly<DungeonState>): void
}

const ROOM_BY_PHASE: Readonly<Record<DungeonPhase, string>> = {
  entrance: 'THE SUNKEN GATE',
  combat: 'ASHEN COURT',
  combatCleared: 'ASHEN COURT',
  elite: 'THE WARDEN\'S APPROACH',
  eliteCleared: 'THE WARDEN\'S APPROACH',
  boss: 'WARDEN SANCTUM',
  complete: 'SANCTUM EXIT',
  defeat: 'THE GLOAM SANCTUM',
}

export function createDungeonHud(container: HTMLElement): DungeonHud {
  const element = document.createElement('section')
  element.className = 'dungeon-hud'
  element.setAttribute('aria-label', 'Dungeon progress')
  element.innerHTML = `
    <div class="dungeon-hud-heading">
      <span data-dungeon-name>THE GLOAM SANCTUM</span>
      <span class="dungeon-hud-marker" aria-hidden="true"></span>
    </div>
    <strong class="dungeon-hud-room" data-dungeon-room>THE SUNKEN GATE</strong>
    <span class="dungeon-hud-objective" data-dungeon-objective>MOVE TOWARD THE ASHEN COURT</span>
    <div class="dungeon-boss-hud" data-boss-hud hidden>
      <div class="dungeon-boss-heading">
        <span>ASHEN WARDEN</span>
        <strong data-boss-health>520 / 520</strong>
      </div>
      <div class="dungeon-boss-track"><span data-boss-health-fill></span></div>
      <span class="dungeon-boss-enrage" data-boss-enrage hidden>ENRAGED</span>
    </div>
  `
  container.append(element)

  const name = requireElement<HTMLElement>(element, '[data-dungeon-name]')
  const room = requireElement<HTMLElement>(element, '[data-dungeon-room]')
  const objective = requireElement<HTMLElement>(element, '[data-dungeon-objective]')
  const bossHud = requireElement<HTMLElement>(element, '[data-boss-hud]')
  const bossHealth = requireElement<HTMLElement>(element, '[data-boss-health]')
  const bossHealthFill = requireElement<HTMLElement>(element, '[data-boss-health-fill]')
  const bossEnrage = requireElement<HTMLElement>(element, '[data-boss-enrage]')

  return {
    element,
    update(game, dungeon) {
      name.textContent = dungeon.name
      room.textContent = ROOM_BY_PHASE[dungeon.phase]
      objective.textContent = getObjective(game, dungeon)
      const boss = dungeon.bossEntityId === null
        ? null
        : game.entities.get(dungeon.bossEntityId)
      bossHud.hidden = dungeon.phase !== 'boss' || boss?.kind !== 'boss'
      if (boss?.kind === 'boss') {
        bossHealth.textContent = `${boss.components.health.current} / ${boss.components.health.maximum}`
        bossHealthFill.style.transform =
          `scaleX(${boss.components.health.current / boss.components.health.maximum})`
        bossEnrage.hidden = !boss.combat.enraged
        bossHud.dataset.enraged = String(boss.combat.enraged)
      }
    },
  }
}

function getObjective(game: GameState, dungeon: Readonly<DungeonState>): string {
  switch (dungeon.phase) {
    case 'entrance':
      return 'MOVE TOWARD THE ASHEN COURT'
    case 'combat':
      return `${dungeon.normalEnemiesDefeated} / ${dungeon.normalEnemyTotal} ASHEN REAVERS DEFEATED`
    case 'combatCleared':
      return 'PASSAGE OPEN · ENTER THE NEXT AREA'
    case 'elite':
      return 'DEFEAT THE ELITE REAVER'
    case 'eliteCleared':
      return 'ELITE DEFEATED · WARDEN SANCTUM OPEN'
    case 'boss':
      return getBossObjective(game, dungeon)
    case 'complete':
      return dungeon.exitReached ? 'EXIT REACHED · DUNGEON CLEARED' : 'DUNGEON CLEARED · EXIT OPEN'
    case 'defeat':
      return 'YOU HAVE FALLEN'
  }
}

function getBossObjective(game: GameState, dungeon: Readonly<DungeonState>): string {
  const boss = dungeon.bossEntityId === null
    ? null
    : game.entities.get(dungeon.bossEntityId)
  return boss?.kind === 'boss' && boss.combat.enraged
    ? 'ASHEN WARDEN · ENRAGED'
    : 'DEFEAT THE ASHEN WARDEN'
}

function requireElement<T extends HTMLElement>(parent: ParentNode, selector: string): T {
  const element = parent.querySelector<T>(selector)
  if (!element) throw new Error(`The dungeon HUD is missing "${selector}".`)
  return element
}
