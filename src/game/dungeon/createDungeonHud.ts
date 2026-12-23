import type { BossAttackType, GameState } from '../simulation/types'
import { getDungeonRoute } from './dungeonRoutes'
import type { DungeonState } from './types'

export interface DungeonHud {
  element: HTMLElement
  update(
    game: GameState,
    dungeon: Readonly<DungeonState>,
    runElapsedSeconds?: number,
    respawnInfo?: { nextSeconds: number; activeAmbient: number; maxAmbient: number },
  ): void
}

const BOSS_HINTS: Record<BossAttackType, string> = {
  groundSlam: '震地冲击 · 闪出圆圈',
  heavyStrike: '裂地重劈 · 迎面弹反',
  dashCleave: '突进重击 · 侧闪或弹反',
  flameWave: '剑气扇 · 闪避或格挡',
  magmaFissure: '熔岩地裂 · 离开火线',
  starBurst: '星芒齐射 · 躲进间隙',
  astralCross: '十字星裁 · 斜向闪避',
}

export function createDungeonHud(container: HTMLElement): DungeonHud {
  const element = document.createElement('section')
  element.className = 'dungeon-hud'
  element.setAttribute('aria-label', 'Dungeon progress')
  element.innerHTML = `
    <div class="dungeon-hud-heading">
      <span data-dungeon-name>幽暗圣所</span>
      <span class="dungeon-hud-level" data-dungeon-level>Lv.1 · 炼气期</span>
      <span class="dungeon-hud-bloodmoon" data-blood-moon-badge hidden>血月降临</span>
      <span class="dungeon-hud-timer" data-dungeon-timer>00:00</span>
      <span class="dungeon-hud-marker" aria-hidden="true"></span>
    </div>
    <strong class="dungeon-hud-room" data-dungeon-room>沉没圣门</strong>
    <span class="dungeon-hud-objective" data-dungeon-objective>前往灰烬庭院</span>
    <span class="dungeon-hud-respawn" data-dungeon-respawn hidden>野外刷新 10s · 0/8</span>
    <div class="expedition-map" data-expedition-map aria-label="秘境进度">
      <span class="exp-node" data-exp-step="0" title="沉没圣门"><i></i><em>圣门</em></span>
      <span class="exp-line"></span>
      <span class="exp-node" data-exp-step="1" title="灰烬庭院"><i></i><em>庭院</em></span>
      <span class="exp-line"></span>
      <span class="exp-node" data-exp-step="2" title="守望者长廊"><i></i><em>精英</em></span>
      <span class="exp-line"></span>
      <span class="exp-node" data-exp-step="3" title="秘境行商"><i></i><em>营地</em></span>
      <span class="exp-line"></span>
      <span class="exp-node" data-exp-step="4" title="守望者圣殿"><i></i><em>首领</em></span>
    </div>
    <div class="dungeon-boss-hud" data-boss-hud hidden>
      <div class="dungeon-boss-heading">
        <span data-boss-name>灰烬守望者</span>
        <strong data-boss-health>520 / 520</strong>
      </div>
      <div class="dungeon-boss-track"><span data-boss-health-fill></span><i class="boss-enrage-notch" aria-hidden="true"></i></div>
      <div class="dungeon-boss-poise-track" title="首领架势条 · 蓄满即触发破煞失衡"><span data-boss-poise-fill></span></div>
      <div class="dungeon-boss-footer">
        <span class="dungeon-boss-callout" data-boss-callout hidden>◆ 裂地重劈 · 可按 [F] 弹反</span>
        <span class="dungeon-boss-enrage" data-boss-enrage hidden>狂暴阶段 · 伤害飙升</span>
      </div>
    </div>
  `
  container.append(element)

  const name = requireElement<HTMLElement>(element, '[data-dungeon-name]')
  const levelBadge = requireElement<HTMLElement>(element, '[data-dungeon-level]')
  const bloodMoonBadge = requireElement<HTMLElement>(element, '[data-blood-moon-badge]')
  const timer = requireElement<HTMLElement>(element, '[data-dungeon-timer]')
  const room = requireElement<HTMLElement>(element, '[data-dungeon-room]')
  const objective = requireElement<HTMLElement>(element, '[data-dungeon-objective]')
  const respawnBadge = requireElement<HTMLElement>(element, '[data-dungeon-respawn]')
  const expNodes = Array.from(element.querySelectorAll<HTMLElement>('[data-exp-step]'))
  const bossHud = requireElement<HTMLElement>(element, '[data-boss-hud]')
  const bossName = requireElement<HTMLElement>(element, '[data-boss-name]')
  const bossHealth = requireElement<HTMLElement>(element, '[data-boss-health]')
  const bossHealthFill = requireElement<HTMLElement>(element, '[data-boss-health-fill]')
  const bossPoiseFill = requireElement<HTMLElement>(element, '[data-boss-poise-fill]')
  const bossCallout = requireElement<HTMLElement>(element, '[data-boss-callout]')
  const bossEnrage = requireElement<HTMLElement>(element, '[data-boss-enrage]')

  return {
    element,
    update(game, dungeon, runElapsedSeconds = 0, respawnInfo) {
      const route = getDungeonRoute(dungeon.id)
      name.textContent = route.zhName
      levelBadge.textContent = `Lv.${route.fixedLevel} · ${route.realmLabel}`
      bloodMoonBadge.hidden = !dungeon.bloodMoon
      element.dataset.bloodMoon = String(dungeon.bloodMoon)
      timer.textContent = formatRunTime(runElapsedSeconds)
      room.textContent = `${route.zhRooms[dungeon.phase]} · ${route.mapSizeLabel}`
      objective.textContent = getObjective(game, dungeon)
      if (respawnInfo) {
        respawnBadge.hidden = false
        respawnBadge.textContent = respawnInfo.activeAmbient >= respawnInfo.maxAmbient
          ? `区域魔物已满 (${respawnInfo.activeAmbient}/${respawnInfo.maxAmbient})`
          : `随机刷怪 ${Math.ceil(respawnInfo.nextSeconds)}s · 野外 ${respawnInfo.activeAmbient}/${respawnInfo.maxAmbient}`
      } else {
        respawnBadge.hidden = true
      }
      const currentStep = phaseToStepIndex(dungeon.phase)
      for (let i = 0; i < expNodes.length; i += 1) {
        expNodes[i].dataset.state = i < currentStep ? 'done' : i === currentStep ? 'active' : 'upcoming'
      }
      const boss = dungeon.bossEntityId === null
        ? null
        : game.entities.get(dungeon.bossEntityId)
      bossHud.hidden = dungeon.phase !== 'boss' || boss?.kind !== 'boss'
      if (boss?.kind === 'boss') {
        bossName.textContent = route.zhBossName
        bossHealth.textContent = `${boss.components.health.current} / ${boss.components.health.maximum}`
        bossHealthFill.style.transform =
          `scaleX(${boss.components.health.current / boss.components.health.maximum})`
        const poise = boss.combat.poise
        const poiseFrac = poise
          ? (poise.staggeredRemaining > 0 ? 1 : Math.min(1, poise.current / Math.max(1, poise.maximum)))
          : 0
        bossPoiseFill.style.transform = `scaleX(${poiseFrac})`
        bossHud.dataset.staggered = String(Boolean(poise && poise.staggeredRemaining > 0))
        const calloutText = poise && poise.staggeredRemaining > 0
          ? '◆ 破煞失衡 · 爆发输出 +45%!'
          : boss.combat.attackPhase === 'windup' && boss.combat.attackType
            ? '◆ ' + BOSS_HINTS[boss.combat.attackType]
            : boss.combat.enraged ? '◆ 追踪法阵 · 远离红圈' : ''
        bossCallout.textContent = calloutText
        bossCallout.hidden = calloutText.length === 0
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
      return dungeon.escortId !== null && dungeon.eliteEnemyId !== null
        && game.entities.get(dungeon.eliteEnemyId)?.components.health.isDead
        ? '击败剩余的黑曜盾卫' : '击败暗蚀精英守卫'
    case 'eliteCleared':
      return `行商可补给 · 前往${route.zhRooms.boss}`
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

function phaseToStepIndex(phase: DungeonState['phase']): number {
  switch (phase) {
    case 'entrance': return 0
    case 'combat':
    case 'combatCleared': return 1
    case 'elite': return 2
    case 'eliteCleared': return 3
    case 'boss': return 4
    case 'complete': return 5
    case 'defeat': return 4
  }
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
