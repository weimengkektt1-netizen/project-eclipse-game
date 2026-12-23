import { DUNGEON_IDS, getDungeonRoute } from '../dungeon/dungeonRoutes'
import { getZoneTransferPortals } from '../dungeon/zonePortals'
import type { DungeonId } from '../dungeon/types'

export interface WorldMapView {
  currentDungeon: DungeonId
  heroLevel: number
  combatRating: number
  activeEventText?: string | null
}

export interface WorldMapOverlay {
  readonly isOpen: boolean
  open(view: WorldMapView): void
  close(): void
  dispose(): void
}

interface MapNodeCoord {
  x: number
  y: number
  accent: string
  biomeBadge: string
}

const NODE_COORDS: Readonly<Record<DungeonId, MapNodeCoord>> = {
  gloamSanctum: { x: 18, y: 74, accent: '#e8c47a', biomeBadge: '哥特圣堂' },
  bambooMists: { x: 38, y: 36, accent: '#4ef0b8', biomeBadge: '幽冥竹海' },
  cinderVault: { x: 52, y: 76, accent: '#ff8a42', biomeBadge: '熔岩裂谷' },
  frostAbyss: { x: 64, y: 28, accent: '#62e2ff', biomeBadge: '极寒冰渊' },
  eclipseSpire: { x: 78, y: 66, accent: '#b680ff', biomeBadge: '星蚀浮台' },
  ancientTomb: { x: 88, y: 24, accent: '#ffcf6e', biomeBadge: '古神遗迹' },
}

export function createWorldMapOverlay(
  container: HTMLElement,
  callbacks: {
    onTeleport: (dungeonId: DungeonId) => void
    onClose?: () => void
  },
): WorldMapOverlay {
  const root = document.createElement('div')
  root.className = 'world-map-overlay'
  root.hidden = true
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-modal', 'true')
  root.setAttribute('aria-label', '庇护所世界地图与传送点')

  // Build SVG connecting travel roads across the 6-map portal graph
  const drawnEdges = new Set<string>()
  const roadLines: string[] = []
  for (const id of DUNGEON_IDS) {
    const a = NODE_COORDS[id]
    for (const portal of getZoneTransferPortals(id)) {
      const key = [id, portal.targetDungeon].sort().join('--')
      if (drawnEdges.has(key)) continue
      drawnEdges.add(key)
      const b = NODE_COORDS[portal.targetDungeon]
      roadLines.push(
        `<line x1="${a.x}%" y1="${a.y}%" x2="${b.x}%" y2="${b.y}%" stroke="rgba(232,188,108,0.52)" stroke-width="1.8" stroke-dasharray="6 6" vector-effect="non-scaling-stroke" />`,
      )
    }
  }

  root.innerHTML = `
    <section class="world-map-panel diablo-ornate">
      <header class="world-map-header">
        <div>
          <span class="world-map-kicker">SANCTUARY WORLD MAP · 庇护所大地图</span>
          <h2>六界传送点与固定等级区域</h2>
        </div>
        <div class="world-map-meta">
          <span class="world-map-cr" data-wm-hero>Lv.1 · 战力 100</span>
          <button class="world-map-close" type="button" data-wm-close aria-label="关闭世界地图">✕</button>
        </div>
      </header>
      <div class="world-map-event-bar" data-wm-event hidden></div>
      <div class="world-map-canvas">
        <svg class="world-map-roads" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          ${roadLines.join('')}
        </svg>
        <div class="world-map-nodes" data-wm-nodes></div>
      </div>
      <footer class="world-map-footer">
        <span>点击任意区域传送点即可瞬间跃迁 · 也可在地图中直接步入 3D 跨图传送门</span>
        <span>快捷键：<kbd>M</kbd> 打开/关闭世界地图</span>
      </footer>
    </section>
  `
  container.append(root)

  const nodesHost = root.querySelector<HTMLElement>('[data-wm-nodes]')!
  const heroLabel = root.querySelector<HTMLElement>('[data-wm-hero]')!
  const eventBar = root.querySelector<HTMLElement>('[data-wm-event]')!
  const closeBtn = root.querySelector<HTMLButtonElement>('[data-wm-close]')!

  let openState = false

  const close = (): void => {
    if (!openState) return
    openState = false
    root.hidden = true
    callbacks.onClose?.()
  }

  const handleClose = (): void => close()
  const handleBackdrop = (ev: MouseEvent): void => {
    if (ev.target === root) close()
  }
  const handleNodeClick = (ev: MouseEvent): void => {
    const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-wm-warp]')
    if (!btn) return
    const target = btn.dataset.wmWarp as DungeonId | undefined
    if (!target) return
    close()
    callbacks.onTeleport(target)
  }

  closeBtn.addEventListener('click', handleClose)
  root.addEventListener('click', handleBackdrop)
  nodesHost.addEventListener('click', handleNodeClick)

  return {
    get isOpen() {
      return openState
    },
    open(view) {
      heroLabel.textContent = `Lv.${view.heroLevel} · 战力 CR ${view.combatRating}`
      if (view.activeEventText) {
        eventBar.hidden = false
        eventBar.textContent = `✦ 当前世界事件：${view.activeEventText}`
      } else {
        eventBar.hidden = true
      }

      nodesHost.innerHTML = DUNGEON_IDS.map((id) => {
        const route = getDungeonRoute(id)
        const coord = NODE_COORDS[id]
        const isCurrent = id === view.currentDungeon
        const diff = route.fixedLevel - view.heroLevel
        const diffTag = isCurrent
          ? '当前所在'
          : diff >= 3
            ? '高危区域'
            : diff <= -2
              ? '轻松碾压'
              : '推荐历练'
        const diffClass = isCurrent ? 'is-here' : diff >= 3 ? 'is-danger' : diff <= -2 ? 'is-easy' : 'is-rec'
        return `
          <button
            class="world-map-node ${isCurrent ? 'is-current' : ''}"
            type="button"
            data-wm-warp="${id}"
            style="left:${coord.x}%;top:${coord.y}%;--wm-accent:${coord.accent}"
          >
            <span class="wm-waypoint-sigil" aria-hidden="true">${isCurrent ? '◆' : '✦'}</span>
            <strong class="wm-node-title">${route.zhName}</strong>
            <span class="wm-node-level">Lv.${route.fixedLevel} · ${route.realmLabel}</span>
            <span class="wm-node-sub">${coord.biomeBadge} · 首领：${route.zhBossName}</span>
            <em class="wm-node-badge ${diffClass}">${diffTag}</em>
          </button>
        `
      }).join('')

      openState = true
      root.hidden = false
    },
    close,
    dispose() {
      closeBtn.removeEventListener('click', handleClose)
      root.removeEventListener('click', handleBackdrop)
      nodesHost.removeEventListener('click', handleNodeClick)
      root.remove()
    },
  }
}
