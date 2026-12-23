import { getDungeonRoute } from './dungeonRoutes'
import type { DungeonId } from './types'

export interface ZoneTransferPortalDef {
  readonly id: string
  readonly targetDungeon: DungeonId
  readonly x: number
  readonly z: number
  readonly facingY: number
  readonly primaryHex: number
  readonly secondaryHex: number
  readonly roleTag: string
}

/**
 * Interconnected 6-Zone Xianxia World Portal Graph:
 * Every map exposes permanent 3D Cross-Zone Transfer Portals placed safely on walkable decks
 * (including entrance-accessible portals so players can freely traverse across biomes at any time,
 * plus summit portals connecting upward to higher-level realms).
 */
export const ZONE_TRANSFER_PORTALS: Readonly<Record<DungeonId, readonly ZoneTransferPortalDef[]>> = {
  gloamSanctum: [
    {
      id: 'gloam-to-bamboo',
      targetDungeon: 'bambooMists',
      x: 9.6,
      z: 9.8,
      facingY: -Math.PI * 0.35,
      primaryHex: 0x4ef0b8,
      secondaryHex: 0x0c3d2d,
      roleTag: '东界传送阵',
    },
    {
      id: 'gloam-to-cinder',
      targetDungeon: 'cinderVault',
      x: -9.6,
      z: 6.4,
      facingY: Math.PI * 0.35,
      primaryHex: 0xff823a,
      secondaryHex: 0x4f180b,
      roleTag: '西界裂隙门',
    },
  ],
  bambooMists: [
    {
      id: 'bamboo-to-gloam',
      targetDungeon: 'gloamSanctum',
      x: -14.2,
      z: 14.0,
      facingY: Math.PI * 0.32,
      primaryHex: 0x8cc8ff,
      secondaryHex: 0x162945,
      roleTag: '归返圣堂',
    },
    {
      id: 'bamboo-to-cinder',
      targetDungeon: 'cinderVault',
      x: 14.2,
      z: 14.0,
      facingY: -Math.PI * 0.32,
      primaryHex: 0xff823a,
      secondaryHex: 0x4f180b,
      roleTag: '东境熔岩门',
    },
    {
      id: 'bamboo-to-frost',
      targetDungeon: 'frostAbyss',
      x: 0.0,
      z: -22.2,
      facingY: 0,
      primaryHex: 0x62e2ff,
      secondaryHex: 0x0e3352,
      roleTag: '山巅寒渊门',
    },
  ],
  cinderVault: [
    {
      id: 'cinder-to-bamboo',
      targetDungeon: 'bambooMists',
      x: -11.6,
      z: 13.4,
      facingY: Math.PI * 0.3,
      primaryHex: 0x4ef0b8,
      secondaryHex: 0x0c3d2d,
      roleTag: '归返竹林',
    },
    {
      id: 'cinder-to-frost',
      targetDungeon: 'frostAbyss',
      x: 11.6,
      z: 13.4,
      facingY: -Math.PI * 0.3,
      primaryHex: 0x62e2ff,
      secondaryHex: 0x0e3352,
      roleTag: '东境玄冰门',
    },
    {
      id: 'cinder-to-eclipse',
      targetDungeon: 'eclipseSpire',
      x: 0.0,
      z: -18.2,
      facingY: 0,
      primaryHex: 0xb672ff,
      secondaryHex: 0x2b124d,
      roleTag: '北巅星海门',
    },
  ],
  frostAbyss: [
    {
      id: 'frost-to-cinder',
      targetDungeon: 'cinderVault',
      x: -15.2,
      z: 15.2,
      facingY: Math.PI * 0.3,
      primaryHex: 0xff823a,
      secondaryHex: 0x4f180b,
      roleTag: '归返余烬',
    },
    {
      id: 'frost-to-eclipse',
      targetDungeon: 'eclipseSpire',
      x: 15.2,
      z: 15.2,
      facingY: -Math.PI * 0.3,
      primaryHex: 0xb672ff,
      secondaryHex: 0x2b124d,
      roleTag: '东境尖塔门',
    },
    {
      id: 'frost-to-ancient',
      targetDungeon: 'ancientTomb',
      x: 0.0,
      z: -24.2,
      facingY: 0,
      primaryHex: 0xffd25a,
      secondaryHex: 0x5c360c,
      roleTag: '北极古神门',
    },
  ],
  eclipseSpire: [
    {
      id: 'eclipse-to-frost',
      targetDungeon: 'frostAbyss',
      x: -11.6,
      z: 13.4,
      facingY: Math.PI * 0.3,
      primaryHex: 0x62e2ff,
      secondaryHex: 0x0e3352,
      roleTag: '归返玄冰',
    },
    {
      id: 'eclipse-to-ancient',
      targetDungeon: 'ancientTomb',
      x: 11.6,
      z: 13.4,
      facingY: -Math.PI * 0.3,
      primaryHex: 0xffd25a,
      secondaryHex: 0x5c360c,
      roleTag: '东境古神门',
    },
    {
      id: 'eclipse-to-gloam',
      targetDungeon: 'gloamSanctum',
      x: 0.0,
      z: -18.2,
      facingY: 0,
      primaryHex: 0x8cc8ff,
      secondaryHex: 0x162945,
      roleTag: '星界归墟门',
    },
  ],
  ancientTomb: [
    {
      id: 'ancient-to-eclipse',
      targetDungeon: 'eclipseSpire',
      x: -16.8,
      z: 16.5,
      facingY: Math.PI * 0.3,
      primaryHex: 0xb672ff,
      secondaryHex: 0x2b124d,
      roleTag: '归返尖塔',
    },
    {
      id: 'ancient-to-gloam',
      targetDungeon: 'gloamSanctum',
      x: 16.8,
      z: 16.5,
      facingY: -Math.PI * 0.3,
      primaryHex: 0x8cc8ff,
      secondaryHex: 0x162945,
      roleTag: '归返圣所',
    },
    {
      id: 'ancient-to-bamboo',
      targetDungeon: 'bambooMists',
      x: 0.0,
      z: -26.8,
      facingY: 0,
      primaryHex: 0x4ef0b8,
      secondaryHex: 0x0c3d2d,
      roleTag: '问鼎轮回门',
    },
  ],
}

export function getZoneTransferPortals(dungeonId: DungeonId): readonly ZoneTransferPortalDef[] {
  return ZONE_TRANSFER_PORTALS[dungeonId] ?? []
}

/**
 * Returns the zone transfer portal the player is standing inside, if any.
 */
export function detectZonePortalProximity(
  dungeonId: DungeonId,
  playerX: number,
  playerZ: number,
  radius = 1.65,
): ZoneTransferPortalDef | null {
  const portals = getZoneTransferPortals(dungeonId)
  const rSq = radius * radius
  for (const p of portals) {
    const dx = playerX - p.x
    const dz = playerZ - p.z
    if (dx * dx + dz * dz <= rSq) {
      return p
    }
  }
  return null
}

/**
 * Returns a human-readable difficulty comparison tag between the hero's level and the destination map's fixed level.
 */
export function getZoneLevelDifficultyTag(
  playerLevel: number,
  targetDungeon: DungeonId,
): { label: string; tone: 'easy' | 'matched' | 'danger' } {
  const targetLv = getDungeonRoute(targetDungeon).fixedLevel
  if (targetLv >= playerLevel + 3) return { label: '高危', tone: 'danger' }
  if (targetLv <= playerLevel - 3) return { label: '轻松', tone: 'easy' }
  return { label: '推荐', tone: 'matched' }
}
