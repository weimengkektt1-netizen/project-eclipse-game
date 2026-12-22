import { DECKS } from '../dungeon/terrain'
import { getEliteAffixDef } from '../combat/eliteAffixes'
import { DUNGEON_GATES } from '../dungeon/dungeonRoom'
import type { RitualBeaconState } from '../dungeon/ritualBeacon'
import type { DungeonShrineState } from '../dungeon/shrineSystem'
import type { DungeonState } from '../dungeon/types'
import type { WorldDrop } from '../progression/rewardSystem'
import { getPlayerEntity } from '../simulation/gameState'
import type { GameState } from '../simulation/types'
import type { ArenaWorld } from '../world'

export interface MinimapExtras {
  shrines?: readonly DungeonShrineState[]
  ritualBeacon?: Readonly<RitualBeaconState>
  showMerchant?: boolean
  endlessRiftActive?: boolean
}

export interface TacticalMinimap {
  element: HTMLElement
  update(
    game: Readonly<GameState>,
    dungeon: Readonly<DungeonState>,
    drops: readonly WorldDrop[],
    extras?: MinimapExtras,
  ): void
  dispose(): void
}

const CANVAS_W = 112
const CANVAS_H = 128

/**
 * Diablo Immortal style tactical corner minimap rendered on a lightweight 2D canvas
 * (zero extra WebGL draw calls) with Shrines, Ritual Beacon, Merchant Camp, and Elite Affix pings.
 */
export function createTacticalMinimap(container: HTMLElement, world: ArenaWorld): TacticalMinimap {
  const panel = document.createElement('section')
  panel.className = 'minimap-panel'
  panel.setAttribute('aria-label', '秘境战术小地图')
  panel.innerHTML = `
    <div class="minimap-header"><span>秘境雷达</span><em data-minimap-foes>0 敌</em></div>
    <canvas class="minimap-canvas" width="${CANVAS_W}" height="${CANVAS_H}"></canvas>
  `
  container.append(panel)

  const canvas = panel.querySelector<HTMLCanvasElement>('.minimap-canvas')!
  const foesLabel = panel.querySelector<HTMLElement>('[data-minimap-foes]')!
  const ctx = canvas.getContext('2d')

  const minX = world.bounds.minX
  const maxX = world.bounds.maxX
  const minZ = world.bounds.minZ
  const maxZ = world.bounds.maxZ
  const pad = 8
  const mapX = (x: number) => pad + ((x - minX) / (maxX - minX)) * (CANVAS_W - pad * 2)
  const mapZ = (z: number) => pad + ((z - minZ) / (maxZ - minZ)) * (CANVAS_H - pad * 2)

  return {
    element: panel,
    update(game, dungeon, drops, extras) {
      if (!ctx) return
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H)

      // Chamber background
      ctx.fillStyle = extras?.endlessRiftActive
        ? 'rgba(26, 12, 34, 0.94)'
        : dungeon.bloodMoon
          ? 'rgba(32, 10, 16, 0.92)'
          : dungeon.id === 'eclipseSpire'
            ? 'rgba(18, 12, 32, 0.92)'
            : 'rgba(10, 14, 22, 0.92)'
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)

      // Arena boundary frame
      ctx.strokeStyle = extras?.endlessRiftActive
        ? 'rgba(255, 200, 96, 0.5)'
        : 'rgba(206, 186, 156, 0.34)'
      ctx.lineWidth = 1
      ctx.strokeRect(pad, pad, CANVAS_W - pad * 2, CANVAS_H - pad * 2)

      if (dungeon.id !== 'gloamSanctum') {
        ctx.fillStyle = dungeon.id === 'cinderVault' ? '#89463577' : '#694da28c'
        for (const [start, end, left, right] of DECKS[dungeon.id]) {
          ctx.fillRect(mapX(left), mapZ(start), mapX(right) - mapX(left), mapZ(end) - mapZ(start))
        }
      }

      // Gates (solid crimson when locked, dashed emerald when open)
      for (const gate of DUNGEON_GATES) {
        const y = mapZ(gate.z)
        const open = extras?.endlessRiftActive || dungeon.openedGates[gate.id]
        ctx.beginPath()
        ctx.strokeStyle = open ? 'rgba(94, 227, 154, 0.42)' : 'rgba(235, 92, 74, 0.88)'
        ctx.lineWidth = open ? 1 : 2
        ctx.setLineDash(open ? [3, 3] : [])
        ctx.moveTo(pad + 1, y)
        ctx.lineTo(CANVAS_W - pad - 1, y)
        ctx.stroke()
      }
      ctx.setLineDash([])

      // Unconsumed Shrines (glowing cyan/gold 4-point star markers)
      if (extras?.shrines) {
        for (const shrine of extras.shrines) {
          if (shrine.consumed) continue
          const sx = mapX(shrine.x)
          const sy = mapZ(shrine.z)
          ctx.fillStyle = shrine.kind === 'greed' ? '#ffd25a' : '#56f2dc'
          ctx.beginPath()
          ctx.moveTo(sx, sy - 4)
          ctx.lineTo(sx + 1.5, sy - 1.5)
          ctx.lineTo(sx + 4, sy)
          ctx.lineTo(sx + 1.5, sy + 1.5)
          ctx.lineTo(sx, sy + 4)
          ctx.lineTo(sx - 1.5, sy + 1.5)
          ctx.lineTo(sx - 4, sy)
          ctx.lineTo(sx - 1.5, sy - 1.5)
          ctx.closePath()
          ctx.fill()
        }
      }

      // Active Ritual Beacon Capture Ring
      if (extras?.ritualBeacon && extras.ritualBeacon.active && !extras.ritualBeacon.completed) {
        const bx = mapX(extras.ritualBeacon.x)
        const by = mapZ(extras.ritualBeacon.z)
        ctx.strokeStyle = '#ffd25a'
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.arc(bx, by, 5.5, 0, Math.PI * 2)
        ctx.stroke()
      }

      // Pre-Boss Sanctum Merchant Camp marker
      if (extras?.showMerchant) {
        const mx = mapX(0)
        const my = mapZ(-5.2)
        ctx.fillStyle = '#4be396'
        ctx.beginPath()
        ctx.moveTo(mx, my - 4.2)
        ctx.lineTo(mx + 4.2, my)
        ctx.lineTo(mx, my + 4.2)
        ctx.lineTo(mx - 4.2, my)
        ctx.closePath()
        ctx.fill()
      }

      // Ground loot drops
      for (const drop of drops) {
        const x = mapX(drop.x)
        const y = mapZ(drop.z)
        ctx.fillStyle = drop.item.rarity === 'legendary'
          ? '#ff9338'
          : drop.item.rarity === 'rare'
            ? '#f5c75c'
            : drop.item.rarity === 'magic'
              ? '#6fa6e0'
              : '#cfc8bb'
        ctx.beginPath()
        ctx.arc(x, y, drop.item.rarity === 'legendary' ? 3.4 : 2.1, 0, Math.PI * 2)
        ctx.fill()
      }

      // Live hostiles
      let aliveHostiles = 0
      for (const entity of game.entities.values()) {
        if (entity.kind === 'player' || entity.components.health.isDead) continue
        aliveHostiles += 1
        const x = mapX(entity.components.transform.position.x)
        const y = mapZ(entity.components.transform.position.z)
        if (entity.kind === 'boss') {
          ctx.fillStyle = '#ff4b3a'
          ctx.beginPath()
          ctx.moveTo(x, y - 5.5)
          ctx.lineTo(x + 5.5, y)
          ctx.lineTo(x, y + 5.5)
          ctx.lineTo(x - 5.5, y)
          ctx.closePath()
          ctx.fill()
          ctx.strokeStyle = '#ffd25a'
          ctx.lineWidth = 1
          ctx.stroke()
        } else if (entity.enemyType === 'ashenReaverElite') {
          const affix = getEliteAffixDef(entity)
          ctx.fillStyle = affix?.cssColor ?? '#ff983d'
          ctx.beginPath()
          ctx.arc(x, y, 3.8, 0, Math.PI * 2)
          ctx.fill()
          ctx.strokeStyle = '#fff1c8'
          ctx.lineWidth = 0.8
          ctx.stroke()
        } else {
          ctx.fillStyle = '#e05a4f'
          ctx.beginPath()
          ctx.arc(x, y, 2.4, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      foesLabel.textContent = `${aliveHostiles} 敌`

      // Player heading arrow
      const player = getPlayerEntity(game)
      const px = mapX(player.components.transform.position.x)
      const py = mapZ(player.components.transform.position.z)
      const rot = player.components.transform.rotationY
      const fx = Math.sin(rot)
      const fz = Math.cos(rot)
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(Math.atan2(fx, -fz))
      ctx.fillStyle = player.combat.ultimate.activeRemaining > 0 ? '#ffd55c' : '#7ef0e4'
      ctx.beginPath()
      ctx.moveTo(0, -5)
      ctx.lineTo(3.8, 4)
      ctx.lineTo(0, 2)
      ctx.lineTo(-3.8, 4)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    },
    dispose() {
      panel.remove()
    },
  }
}
