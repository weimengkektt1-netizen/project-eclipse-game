import { getDungeonRoute } from '../dungeon/dungeonRoutes'
import { DECKS } from '../dungeon/terrain'
import type { ZoneTransferPortalDef } from '../dungeon/zonePortals'
import { beamReach, VENT_RADIUS } from '../dungeon/roomHazard'
import type { RoomHazard } from '../dungeon/roomHazard'
import { SANCTUM_CAMP_SPOTS } from '../visuals/sanctumCamp'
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
  roomHazard?: Readonly<RoomHazard>
  zonePortals?: readonly ZoneTransferPortalDef[]
  showMerchant?: boolean
  showCamp?: boolean
  endlessRiftActive?: boolean
  goblinPos?: { x: number; z: number } | null
  cursedChestPos?: { x: number; z: number; triggered: boolean } | null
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
export function createTacticalMinimap(
  container: HTMLElement,
  world: ArenaWorld,
  onOpenWorldMap?: () => void,
): TacticalMinimap {
  const panel = document.createElement('section')
  panel.className = 'minimap-panel'
  panel.setAttribute('aria-label', '秘境战术小地图')
  panel.innerHTML = `
    <div class="minimap-header"><span data-minimap-title>秘境雷达</span><em data-minimap-foes>0 敌</em></div>
    <canvas class="minimap-canvas" width="${CANVAS_W}" height="${CANVAS_H}" title="点击打开世界大地图 [M]"></canvas>
    <button class="minimap-world-btn" type="button" data-open-world-map>✦ 世界地图 <kbd>M</kbd></button>
  `
  container.append(panel)

  const canvas = panel.querySelector<HTMLCanvasElement>('.minimap-canvas')!
  const titleLabel = panel.querySelector<HTMLElement>('[data-minimap-title]')!
  const foesLabel = panel.querySelector<HTMLElement>('[data-minimap-foes]')!
  const worldMapBtn = panel.querySelector<HTMLButtonElement>('[data-open-world-map]')!
  const handleWorldMapClick = (): void => { onOpenWorldMap?.() }
  worldMapBtn.hidden = !onOpenWorldMap
  if (onOpenWorldMap) {
    worldMapBtn.addEventListener('click', handleWorldMapClick)
    canvas.addEventListener('click', handleWorldMapClick)
    canvas.style.cursor = 'pointer'
  }
  const ctx = canvas.getContext('2d')

  const pad = 8

  return {
    element: panel,
    update(game, dungeon, drops, extras) {
      if (!ctx) return
      const minX = world.bounds.minX
      const maxX = world.bounds.maxX
      const minZ = world.bounds.minZ
      const maxZ = world.bounds.maxZ
      const spanX = Math.max(1, maxX - minX)
      const spanZ = Math.max(1, maxZ - minZ)
      const mapX = (x: number) => pad + ((x - minX) / spanX) * (CANVAS_W - pad * 2)
      const mapZ = (z: number) => pad + ((z - minZ) / spanZ) * (CANVAS_H - pad * 2)

      const route = getDungeonRoute(dungeon.id)
      titleLabel.textContent = `Lv.${route.fixedLevel} ${route.zhName}`

      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H)

      // Chamber background tinted to current biome
      ctx.fillStyle = extras?.endlessRiftActive
        ? 'rgba(26, 12, 34, 0.94)'
        : dungeon.bloodMoon
          ? 'rgba(32, 10, 16, 0.92)'
          : dungeon.id === 'bambooMists'
            ? 'rgba(8, 24, 20, 0.92)'
            : dungeon.id === 'frostAbyss'
              ? 'rgba(8, 18, 34, 0.92)'
              : dungeon.id === 'ancientTomb'
                ? 'rgba(28, 18, 10, 0.92)'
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
        ctx.fillStyle = dungeon.id === 'bambooMists'
          ? '#2e7c6077'
          : dungeon.id === 'frostAbyss'
            ? '#3c84b877'
            : dungeon.id === 'ancientTomb'
              ? '#a87d3877'
              : dungeon.id === 'cinderVault'
                ? '#89463577'
                : '#694da28c'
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

      // Active Room Hazard (Magma Vent circle or Sweeping Astral Beam)
      if (extras?.roomHazard && extras.roomHazard.kind !== 'none' && extras.roomHazard.stage !== 'rest') {
        const hz = extras.roomHazard
        const hx = mapX(hz.x)
        const hy = mapZ(hz.z)
        const isLive = hz.stage === 'live'
        if (hz.kind === 'vent') {
          const radPx = (VENT_RADIUS / (maxX - minX)) * (CANVAS_W - pad * 2)
          ctx.fillStyle = isLive ? 'rgba(255, 96, 36, 0.55)' : 'rgba(255, 168, 56, 0.28)'
          ctx.strokeStyle = isLive ? '#ff6228' : '#ffc85a'
          ctx.lineWidth = isLive ? 1.6 : 1
          ctx.beginPath()
          ctx.arc(hx, hy, Math.max(3, radPx), 0, Math.PI * 2)
          ctx.fill()
          ctx.stroke()
        } else if (hz.kind === 'beam') {
          const reach = beamReach(hz)
          const dx = Math.cos(hz.angle) * reach
          const dz = -Math.sin(hz.angle) * reach
          ctx.strokeStyle = isLive ? '#c280ff' : 'rgba(194, 128, 255, 0.55)'
          ctx.lineWidth = isLive ? 2.4 : 1.2
          ctx.beginPath()
          ctx.moveTo(mapX(hz.x - dx), mapZ(hz.z - dz))
          ctx.lineTo(mapX(hz.x + dx), mapZ(hz.z + dz))
          ctx.stroke()
        }
      }

      // Cross-Zone 3D World Transfer Portals (glowing vortex ring markers!)
      if (extras?.zonePortals) {
        for (const zp of extras.zonePortals) {
          const zx = mapX(zp.x)
          const zy = mapZ(zp.z)
          const hex = `#${zp.primaryHex.toString(16).padStart(6, '0')}`
          ctx.strokeStyle = hex
          ctx.lineWidth = 1.6
          ctx.beginPath()
          ctx.arc(zx, zy, 4.2, 0, Math.PI * 2)
          ctx.stroke()
          ctx.fillStyle = '#ffffff'
          ctx.beginPath()
          ctx.arc(zx, zy, 1.5, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      // Entrance Sanctuary Camp (Reliquary Chest gold dot + Waystone cyan dot)
      if (extras?.showCamp) {
        const rx = mapX(SANCTUM_CAMP_SPOTS.reliquary.x)
        const ry = mapZ(SANCTUM_CAMP_SPOTS.reliquary.z)
        ctx.fillStyle = '#ffd25a'
        ctx.fillRect(rx - 2.5, ry - 2.5, 5, 5)

        const wx = mapX(SANCTUM_CAMP_SPOTS.waystone.x)
        const wy = mapZ(SANCTUM_CAMP_SPOTS.waystone.z)
        ctx.fillStyle = '#70e2ff'
        ctx.beginPath()
        ctx.arc(wx, wy, 2.8, 0, Math.PI * 2)
        ctx.fill()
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

      // Ground loot drops (Diablo Immortal golden ★ star for Legendary drops!)
      for (const drop of drops) {
        const x = mapX(drop.x)
        const y = mapZ(drop.z)
        if (drop.item.rarity === 'legendary') {
          ctx.fillStyle = '#ff9824'
          ctx.strokeStyle = '#fff3c4'
          ctx.lineWidth = 0.8
          ctx.beginPath()
          for (let k = 0; k < 5; k += 1) {
            const aOut = (k / 5) * Math.PI * 2 - Math.PI / 2
            const aIn = aOut + Math.PI / 5
            const ox = x + Math.cos(aOut) * 5.2
            const oy = y + Math.sin(aOut) * 5.2
            const ix = x + Math.cos(aIn) * 2.2
            const iy = y + Math.sin(aIn) * 2.2
            if (k === 0) ctx.moveTo(ox, oy)
            else ctx.lineTo(ox, oy)
            ctx.lineTo(ix, iy)
          }
          ctx.closePath()
          ctx.fill()
          ctx.stroke()
        } else {
          ctx.fillStyle = drop.item.rarity === 'rare'
            ? '#f5c75c'
            : drop.item.rarity === 'magic'
              ? '#6fa6e0'
              : '#cfc8bb'
          ctx.beginPath()
          ctx.arc(x, y, 2.2, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      // Dynamic World Event markers (Treasure Goblin gold coin / Cursed Chest crimson diamond)
      if (extras?.goblinPos) {
        const gx = mapX(extras.goblinPos.x)
        const gy = mapZ(extras.goblinPos.z)
        ctx.fillStyle = '#ffe052'
        ctx.strokeStyle = '#ff6a18'
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.arc(gx, gy, 4.6, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      }
      if (extras?.cursedChestPos) {
        const cx = mapX(extras.cursedChestPos.x)
        const cy = mapZ(extras.cursedChestPos.z)
        ctx.fillStyle = extras.cursedChestPos.triggered ? '#ff3848' : '#d84cff'
        ctx.strokeStyle = '#ffe6a0'
        ctx.lineWidth = 1.1
        ctx.beginPath()
        ctx.rect(cx - 3.6, cy - 3.6, 7.2, 7.2)
        ctx.fill()
        ctx.stroke()
      }

      // Live hostiles
      let aliveHostiles = 0
      for (const entity of game.entities.values()) {
        if (entity.kind === 'player' || entity.components.health.isDead) continue
        aliveHostiles += 1
        const x = mapX(entity.components.transform.position.x)
        const y = mapZ(entity.components.transform.position.z)
        if (entity.kind === 'boss') {
          ctx.fillStyle = entity.bossType === 'astralHierophant'
            ? '#b670ff'
            : entity.bossType === 'moltenColossus'
              ? '#ff7a28'
              : '#ff4b3a'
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
      worldMapBtn.removeEventListener('click', handleWorldMapClick)
      canvas.removeEventListener('click', handleWorldMapClick)
      panel.remove()
    },
  }
}
