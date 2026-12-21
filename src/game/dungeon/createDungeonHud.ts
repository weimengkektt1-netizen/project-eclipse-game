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
      <span data-dungeon-name>幽暗圣所</span>
      <span class="dungeon-hud-bloodmoon" data-blood-moon-badge hidden>血月降临</span>
      <span class="dungeon-hud-timer" data-dungeon-timer>00:00</span>
      <span class="dungeon-hud-marker" aria-hidden="true"></span>
    </div>
    <strong class="dungeon-hud-room" data-dungeon-room>沉没圣门</strong>
    <span class="dungeon-hud-objective" data-dungeon-objective>前往灰烬庭院</span>
    <div class="dungeon-boss-hud" data-boss-hud hidden>
      <div class="dungeon-boss-heading">
        <span data-boss-name>灰烬守望者</span>
        <strong data-boss-health>520 / 520</strong>
      </div>
      <div class="dungeon-boss-track"><span data-boss-health-fill></span><i class="boss-enrage-notch" aria-hidden="true"></i></div>
      <span class="dungeon-boss-enrage" data-boss-enrage hidden>狂暴阶段 · 伤害飙升</span>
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
      name.textContent = route.zhName
      bloodMoonBadge.hidden = !dungeon.bloodMoon
      element.dataset.bloodMoon = String(dungeon.bloodMoon)
      timer.textContent = formatRunTime(runElapsedSeconds)
      room.textContent = route.zhRooms[dungeon.phase]
      objective.textContent = getObjective(game, dungeon)
      const boss = dungeon.bossEntityId === null
        ? null
        : game.entities.get(dungeon.bossEntityId)
      bossHud.hidden = dungeon.phase !== 'boss' || boss?.kind !== 'boss'
      if (boss?.kind === 'boss') {
        bossName.textContent = route.zhBossName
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
      return `前往 ${route.zhRooms.combat}`
    case 'combat':
      return `肃清敌群 · ${dungeon.normalEnemiesDefeated} / ${dungeon.normalEnemyTotal}`
    case 'combatCleared':
      return '封门已开启 · 深入下一区域'
    case 'elite':
      return '击败暗蚀精英守卫'
    case 'eliteCleared':
      return `精英已伏诛 · ${route.zhRooms.boss}已开启`
    case 'boss':
      return getBossObjective(game, dungeon, route.zhBossName)
    case 'complete':
      return dungeon.exitReached ? '秘境通关 · 荣耀凯旋' : '首领伏诛 · 传送门已开启'
    case 'defeat':
      return '英雄陨落'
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
    ? `${bossLabel} · 狂暴形态`
    : `讨伐首领 · ${bossLabel}`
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
