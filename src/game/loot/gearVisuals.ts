import type { EquipmentSlot, ItemInstance, ItemRarity } from './items'

export type GearVisualId =
  // 10 Unique Weapons (6 Base + 4 Legendary)
  | 'notchedCleaver'
  | 'emberAxe'
  | 'jadeBambooSword'
  | 'frostFangBlade'
  | 'soulReaperHalberd'
  | 'starlightGreatsword'
  | 'leg_godslayer'
  | 'leg_heavenDefying'
  | 'leg_ancientRift'
  | 'leg_starEclipse'
  // 8 Unique Armors (4 Base + 4 Legendary)
  | 'ashenHauberk'
  | 'gloamPlate'
  | 'bambooCloudRobe'
  | 'frostCrystalMail'
  | 'leg_taixuRobe'
  | 'leg_xuanqiongPlate'
  | 'leg_huashenGarb'
  | 'leg_eclipseEmperor'
  // 8 Unique Amulets (4 Base + 4 Legendary)
  | 'cinderCharm'
  | 'sanctumSigil'
  | 'bambooSpiritBell'
  | 'frostLotusTalisman'
  | 'leg_ancientThreeStar'
  | 'leg_heavenBead'
  | 'leg_bloodAsura'
  | 'leg_astralCore'

export interface GearVisualSpec {
  readonly id: GearVisualId
  readonly slot: EquipmentSlot
  readonly zhStyleLabel: string
  readonly accentHex: number
  /** Optional subtle robe tint applied to WangLin.glb when this armor is equipped. */
  readonly armorRobeTintHex?: number
  readonly armorEmissiveHex?: number
  readonly dropScale: number
  readonly handScale: number
}

export const GEAR_VISUAL_SPECS: Readonly<Record<GearVisualId, GearVisualSpec>> = {
  // Weapons
  notchedCleaver: { id: 'notchedCleaver', slot: 'weapon', zhStyleLabel: '玄铁重锋 · 古剑造型', accentHex: 0x8cb8e8, dropScale: 0.72, handScale: 1.08 },
  emberAxe: { id: 'emberAxe', slot: 'weapon', zhStyleLabel: '赤炎裂纹 · 重剑造型', accentHex: 0xff782c, dropScale: 0.72, handScale: 1.12 },
  jadeBambooSword: { id: 'jadeBambooSword', slot: 'weapon', zhStyleLabel: '翠岚竹节 · 灵剑造型', accentHex: 0x4ef0b8, dropScale: 0.74, handScale: 1.08 },
  frostFangBlade: { id: 'frostFangBlade', slot: 'weapon', zhStyleLabel: '寒髓冰晶 · 弯刀造型', accentHex: 0x6ce4ff, dropScale: 0.72, handScale: 1.08 },
  soulReaperHalberd: { id: 'soulReaperHalberd', slot: 'weapon', zhStyleLabel: '幽冥月牙 · 镇魂长戟', accentHex: 0xb672ff, dropScale: 0.68, handScale: 1.04 },
  starlightGreatsword: { id: 'starlightGreatsword', slot: 'weapon', zhStyleLabel: '星陨双刃 · 悬浮重剑', accentHex: 0xc28cff, dropScale: 0.72, handScale: 1.1 },
  leg_godslayer: { id: 'leg_godslayer', slot: 'weapon', zhStyleLabel: '传奇神兵 · 斩神翼剑', accentHex: 0xffc848, dropScale: 0.8, handScale: 1.16 },
  leg_heavenDefying: { id: 'leg_heavenDefying', slot: 'weapon', zhStyleLabel: '传奇神兵 · 天逆环剑', accentHex: 0x62e8ff, dropScale: 0.8, handScale: 1.14 },
  leg_ancientRift: { id: 'leg_ancientRift', slot: 'weapon', zhStyleLabel: '传奇神兵 · 古神三星刃', accentHex: 0xff5238, dropScale: 0.8, handScale: 1.16 },
  leg_starEclipse: { id: 'leg_starEclipse', slot: 'weapon', zhStyleLabel: '传奇神兵 · 星蚀星盘剑', accentHex: 0xd072ff, dropScale: 0.8, handScale: 1.15 },

  // Armors
  ashenHauberk: { id: 'ashenHauberk', slot: 'armor', zhStyleLabel: '玄墨云肩 · 仙袍外观', accentHex: 0x8cc0d8, armorRobeTintHex: 0x262e3e, armorEmissiveHex: 0x101828, dropScale: 0.82, handScale: 1 },
  gloamPlate: { id: 'gloamPlate', slot: 'armor', zhStyleLabel: '黑曜铜角 · 战甲外观', accentHex: 0xdba058, armorRobeTintHex: 0x3b2c22, armorEmissiveHex: 0x22140a, dropScale: 0.82, handScale: 1 },
  bambooCloudRobe: { id: 'bambooCloudRobe', slot: 'armor', zhStyleLabel: '翠岚织金 · 道袍外观', accentHex: 0x4ef0b8, armorRobeTintHex: 0x1e5c45, armorEmissiveHex: 0x0b2a1e, dropScale: 0.82, handScale: 1 },
  frostCrystalMail: { id: 'frostCrystalMail', slot: 'armor', zhStyleLabel: '玄冰晶鳞 · 霜甲外观', accentHex: 0x6ce4ff, armorRobeTintHex: 0x386694, armorEmissiveHex: 0x143252, dropScale: 0.82, handScale: 1 },
  leg_taixuRobe: { id: 'leg_taixuRobe', slot: 'armor', zhStyleLabel: '传奇圣衣 · 太虚金轮袍', accentHex: 0xffd25a, armorRobeTintHex: 0xc2923c, armorEmissiveHex: 0x3e2808, dropScale: 0.88, handScale: 1 },
  leg_xuanqiongPlate: { id: 'leg_xuanqiongPlate', slot: 'armor', zhStyleLabel: '传奇圣甲 · 玄穹炎魔甲', accentHex: 0xff6a2c, armorRobeTintHex: 0x6e2418, armorEmissiveHex: 0x3a1008, dropScale: 0.88, handScale: 1 },
  leg_huashenGarb: { id: 'leg_huashenGarb', slot: 'armor', zhStyleLabel: '传奇仙衣 · 化神飞天袍', accentHex: 0x76d6ff, armorRobeTintHex: 0xc8deff, armorEmissiveHex: 0x1c345e, dropScale: 0.88, handScale: 1 },
  leg_eclipseEmperor: { id: 'leg_eclipseEmperor', slot: 'armor', zhStyleLabel: '传奇帝袍 · 暗蚀猩红甲', accentHex: 0xff4c72, armorRobeTintHex: 0x7a1628, armorEmissiveHex: 0x3d0a16, dropScale: 0.88, handScale: 1 },

  // Amulets
  cinderCharm: { id: 'cinderCharm', slot: 'amulet', zhStyleLabel: '聚灵金丝 · 古玉璧', accentHex: 0x52d8a8, dropScale: 0.92, handScale: 0.45 },
  sanctumSigil: { id: 'sanctumSigil', slot: 'amulet', zhStyleLabel: '青铜龙钮 · 天逆法印', accentHex: 0xffc858, dropScale: 0.92, handScale: 0.45 },
  bambooSpiritBell: { id: 'bambooSpiritBell', slot: 'amulet', zhStyleLabel: '青铜碧玉 · 摄魂灵铃', accentHex: 0x4ef0b8, dropScale: 0.92, handScale: 0.45 },
  frostLotusTalisman: { id: 'frostLotusTalisman', slot: 'amulet', zhStyleLabel: '八瓣霜晶 · 寒髓冰莲', accentHex: 0x70e8ff, dropScale: 0.92, handScale: 0.45 },
  leg_ancientThreeStar: { id: 'leg_ancientThreeStar', slot: 'amulet', zhStyleLabel: '传奇法宝 · 古神三星印', accentHex: 0xffd24d, dropScale: 1.0, handScale: 0.52 },
  leg_heavenBead: { id: 'leg_heavenBead', slot: 'amulet', zhStyleLabel: '传奇法宝 · 天逆聚灵珠', accentHex: 0x5ef6d4, dropScale: 1.0, handScale: 0.52 },
  leg_bloodAsura: { id: 'leg_bloodAsura', slot: 'amulet', zhStyleLabel: '传奇法宝 · 血月修罗佩', accentHex: 0xff3b58, dropScale: 1.0, handScale: 0.52 },
  leg_astralCore: { id: 'leg_astralCore', slot: 'amulet', zhStyleLabel: '传奇法宝 · 星穹浑天玺', accentHex: 0xc878ff, dropScale: 1.0, handScale: 0.52 },
}

export const ALL_GEAR_VISUAL_IDS: readonly GearVisualId[] = Object.keys(GEAR_VISUAL_SPECS) as GearVisualId[]

const LEGENDARY_NAME_TO_VISUAL: Readonly<Record<string, GearVisualId>> = {
  '斩神古剑': 'leg_godslayer',
  '天逆青锋': 'leg_heavenDefying',
  '古神裂天刃': 'leg_ancientRift',
  '星蚀无双剑': 'leg_starEclipse',
  '太虚古神袍': 'leg_taixuRobe',
  '玄穹镇狱甲': 'leg_xuanqiongPlate',
  '化神云纹衣': 'leg_huashenGarb',
  '暗蚀帝君袍': 'leg_eclipseEmperor',
  '古神三星印': 'leg_ancientThreeStar',
  '天逆聚灵珠': 'leg_heavenBead',
  '血月修罗佩': 'leg_bloodAsura',
  '星穹本源玺': 'leg_astralCore',
}

const SLOT_FALLBACK_VISUAL: Readonly<Record<EquipmentSlot, GearVisualId>> = {
  weapon: 'notchedCleaver',
  armor: 'ashenHauberk',
  amulet: 'cinderCharm',
}

/**
 * Resolves any dropped or equipped ItemInstance to its unique Blender-crafted 3D visual & icon ID.
 * Legendary items map 1-to-1 by curated Legendary name; Common/Magic/Rare items map 1-to-1 by baseId.
 */
export function resolveItemVisualId(
  item: Pick<ItemInstance, 'baseId' | 'slot' | 'rarity' | 'name'>,
): GearVisualId {
  if (item.rarity === 'legendary') {
    const cleanName = item.name.replace(/\s*\+\d+$/, '').trim()
    const mapped = LEGENDARY_NAME_TO_VISUAL[cleanName]
    if (mapped) return mapped
  }
  if (item.baseId in GEAR_VISUAL_SPECS) {
    return item.baseId as GearVisualId
  }
  return SLOT_FALLBACK_VISUAL[item.slot]
}

export function getGearVisualSpec(visualId: GearVisualId): Readonly<GearVisualSpec> {
  return GEAR_VISUAL_SPECS[visualId]
}

export function getGearRarityTintHex(rarity: ItemRarity): number {
  switch (rarity) {
    case 'legendary': return 0xff9438
    case 'rare': return 0xffd25a
    case 'magic': return 0x6cb8ff
    default: return 0xd2cbc0
  }
}
