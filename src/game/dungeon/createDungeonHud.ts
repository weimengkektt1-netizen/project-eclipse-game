import type { GameState } from '../simulation/types'
import { getDungeonRoute } from './dungeonRoutes'
import type { DungeonState } from './types'

export interface DungeonHud {
  element: HTMLElement
  update(game: GameState, dungeon: Readonly<DungeonState>, runElapsedSeconds?: number): void
}

export function createDungeonHud(container: HTMLElement): DungeonHud {
  const element = document.createElement('section')
  element.className = 'dungeon-hud'
  element.setAttribute('aria-label', 'Dungeon progress')
  element.innerHTML = `
    <div class="dungeon-hud-heading">
      <span data-dungeon-name>THE GLOAM SANCTUM</span>
      <span class="dungeon-hud-bloodmoon" data-blood-moon-badge hidden>BLOOD MOON</span>
      <span class="dungeon-hud-timer" data-dungeon-timer>00:00</span>
      <span class="dungeon-hud-marker" aria-hidden="true"></span>
    </div>
    <strong class="dungeon-hud-room" data-dungeon-room>THE SUNKEN GATE</strong>
    <span class="dungeon-hud-objective" data-dungeon-objective>MOVE TOWARD THE ASHEN COURT</span>
    <div class="dungeon-boss-hud" data-boss-hud hidden>
      <div class="dungeon-boss-heading">
        <span data-boss-name>ASHEN WARDEN</span>
        <strong data-boss-health>520 / 520</strong>
      </div>
      <div class="dungeon-boss-track"><span data-boss-health-fill></span></div>
      <span class="dungeon-boss-enrage" data-boss-enrage hidden>ENRAGED</span>
    </div>
  `
  container.append(element)

  const name = requireElement<HTMLElement>(element, '[data-dungeon-name]')
  const bloodMoonBadge = requireElement<HTMLElement>(element, '[data-blood-moon-badge]')
  const timer = requireElement<HTMLElement>(element, '[data-dungeon-timer]')
  const room = requireElement<HTMLElement>(element, '[data-dungeon-room]')
  const objective = requireElement<HTMLElement>(element, '[data-dungeon-objective]')
  const bossHud = requireElement<HTMLElement>(element, '[data-boss-hud]')
  const bossName = requireElement<HTMLElement>(element, '[data-boss-name]')
  const bossHealth = requireElement<HTMLElement>(element, '[data-boss-health]')
  const bossHealthFill = requireElement<HTMLElement>(element, '[data-boss-health-fill]')
  const bossEnrage = requireElement<HTMLElement>(element, '[data-boss-enrage]')

  return {
    element,
    update(game, dungeon, runElapsedSeconds = 0) {
      const route = getDungeonRoute(dungeon.id)
      name.textContent = route.name
      bloodMoonBadge.hidden = !dungeon.bloodMoon
      element.dataset.bloodMoon = String(dungeon.bloodMoon)
      timer.textContent = formatRunTime(runElapsedSeconds)
      room.textContent = route.rooms[dungeon.phase]
      objective.textContent = getObjective(game, dungeon)
      const boss = dungeon.bossEntityId === null
        ? null
        : game.entities.get(dungeon.bossEntityId)
      bossHud.hidden = dungeon.phase !== 'boss' || boss?.kind !== 'boss'
      if (boss?.kind === 'boss') {
        bossName.textContent = route.bossName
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
  const route = getDungeonRoute(dungeon.id)
  switch (dungeon.phase) {
    case 'entrance':
      return `MOVE TOWARD ${route.rooms.combat}`
    case 'combat':
      return `${dungeon.normalEnemiesDefeated} / ${dungeon.normalEnemyTotal} ASHEN REAVERS DEFEATED`
    case 'combatCleared':
      return 'PASSAGE OPEN · ENTER THE NEXT AREA'
    case 'elite':
      return 'DEFEAT THE ELITE REAVER'
    case 'eliteCleared':
      return `ELITE DEFEATED · ${route.rooms.boss} OPEN`
    case 'boss':
      return getBossObjective(game, dungeon, route.bossName)
    case 'complete':
      return dungeon.exitReached ? 'EXIT REACHED · DUNGEON CLEARED' : 'DUNGEON CLEARED · EXIT OPEN'
    case 'defeat':
      return 'YOU HAVE FALLEN'
  }
}

function getBossObjective(
  game: GameState,
  dungeon: Readonly<DungeonState>,
  bossLabel: string,
): string {
  const boss = dungeon.bossEntityId === null
    ? null
    : game.entities.get(dungeon.bossEntityId)
  return boss?.kind === 'boss' && boss.combat.enraged
    ? `${bossLabel} · ENRAGED`
    : `DEFEAT THE ${bossLabel}`
}

function formatRunTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

function requireElement<T extends HTMLElement>(parent: ParentNode, selector: string): T {
  const element = parent.querySelector<T>(selector)
  if (!element) throw new Error(`The dungeon HUD is missing "${selector}".`)
  return element
}
