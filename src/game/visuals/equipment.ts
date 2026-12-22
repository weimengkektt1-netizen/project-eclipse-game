import { ConeGeometry, Group, Mesh, MeshStandardMaterial, OctahedronGeometry, TorusGeometry } from 'three'
import type { PlayerProxy } from '../createPlayer'
import type { InventoryState } from '../loot/inventory'
import type { ItemRarity } from '../loot/items'
import { getLegendaryPowerForItem } from '../loot/legendaryPowers'
import { hornGeometry, plate } from './armor'

const metal: Record<ItemRarity, number> = {
  common: 0xbda883, magic: 0x8edcff, rare: 0xfdd383, legendary: 0xff9a47,
}

/** Attach once per actor. Changing gear never allocates new geometry, even in the character viewer. */
export function createRegalia({ classId, rig, weapon }: PlayerProxy) {
  const clasps = new Group()
  clasps.name = 'armor-clasps'
  const trim = new MeshStandardMaterial({ metalness: 0.53, roughness: 0.31 })
  const armorCrest = new Group()
  armorCrest.name = 'armor-crest'
  const pendant = new Group()
  pendant.name = 'amulet'
  const jewel = new MeshStandardMaterial({ metalness: 0.35, roughness: 0.25, emissiveIntensity: 1.1 })
  const gem = new Mesh(new OctahedronGeometry(0.057), jewel)
  gem.scale.set(0.87, 1.48, 0.67)
  const chain = new Mesh(new TorusGeometry(0.075, 0.01, 5, 4), trim)
  chain.scale.y = 1.34
  pendant.add(gem, chain)
  pendant.position.set(0, 0.121, classId === 'barbarian' ? 0.302 : 0.254)
  for (const side of [-1, 1]) {
    const pin = new Mesh(new OctahedronGeometry(0.079), trim)
    pin.position.set(0.258 * side, 0.522, classId === 'barbarian' ? 0.246 : 0.174)
    pin.scale.set(0.88, 1.25, 0.55)
    clasps.add(pin)
    const horn = new Mesh(hornGeometry(side), trim)
    horn.position.set(0.22 * side, 0.434, -0.05)
    horn.rotation.z = -0.36 * side
    horn.scale.set(0.76, 0.9, 0.8)
    armorCrest.add(horn)
  }
  const girdle = plate([
    [-0.11, 0.335, 0.281, 0, 0.078, 0xf8d697],
    [-0.09, 0.332, 0.28, 0, 0.078, 0xb18449],
    [-0.072, 0.33, 0.279, 0, 0.08, 0x313344],
    [-0.012, 0.31, 0.27, 0, 0.075, 0x616275],
    [0.01, 0.308, 0.265, 0, 0.072, 0xd09d58],
  ], 0.09, 24)
  clasps.add(girdle)
  rig.torso.add(clasps, armorCrest, pendant)

  const weaponCrest = new Group()
  weaponCrest.name = 'legendary-weapon'
  const glow = rig.weaponGlowMaterial
  const bow = classId === 'demonHunter'
  const mage = classId === 'wizard'
  const height = bow ? 0.028 : mage ? 1.16 : 0.86
  for (const side of [-1, 1]) {
    const talon = new Mesh(new ConeGeometry(bow ? 0.045 : 0.059, bow ? 0.28 : 0.39, 6), glow)
    talon.position.set(side * (bow ? 0.309 : mage ? 0.204 : 0.145), height + (bow ? 0 : 0.144), bow ? 0.418 : 0)
    talon.rotation.set(bow ? Math.PI / 2 : 0, 0, -side * (bow ? 0.32 : 0.51))
    weaponCrest.add(talon)
  }
  const orbit = new Mesh(new TorusGeometry(mage ? 0.262 : bow ? 0.152 : 0.19, 0.014, 6, 24), glow)
  orbit.position.set(0, height, bow ? 0.38 : 0.066)
  weaponCrest.add(orbit)
  weapon.add(weaponCrest)

  weaponCrest.visible = clasps.visible = armorCrest.visible = pendant.visible = false
  const originalFabric = rig.cape.cloth.material.color.clone()
  const update = ({ armor, amulet, weapon: item }: Readonly<InventoryState['equipment']>): void => {
    const storm = getLegendaryPowerForItem(item)?.id === 'stormreaverEdge'
    weaponCrest.visible = item?.rarity === 'legendary'
    weaponCrest.scale.x = storm ? 1.32 : 1
    orbit.scale.y = storm ? 1.45 : 1
    weapon.scale.setScalar(item?.baseId === 'emberAxe' ? 1.075 : 1)
    if (storm) {
      glow.color.setHex(0xb3ebff)
      glow.emissive.setHex(0x478cff)
    }
    const aegis = getLegendaryPowerForItem(armor)?.id === 'aegisReflect'
    clasps.visible = Boolean(armor)
    armorCrest.visible = armor?.rarity === 'legendary'
    trim.color.setHex(armor ? (aegis ? 0xffdb78 : metal[armor.rarity]) : 0xe1bd76)
    trim.emissive.copy(trim.color).multiplyScalar(armorCrest.visible ? 0.24 : 0.06)
    rig.cape.scale.set(armor?.baseId === 'gloamPlate' ? 1.19 : 1, armorCrest.visible ? 1.085 : 1, 1)
    rig.cape.cloth.material.color.copy(originalFabric)
    if (armor) {
      const tint = aegis ? 0xffe397 : armorCrest.visible ? 0xff709b : metal[armor.rarity]
      rig.cape.cloth.material.color.setHex(tint).lerp(originalFabric, armorCrest.visible ? 0.12 : 0.41)
    }
    pendant.visible = Boolean(amulet)
    if (amulet) {
      jewel.color.setHex(metal[amulet.rarity])
      jewel.emissive.setHex(getLegendaryPowerForItem(amulet)?.id === 'eclipseSiphon' ? 0xc25bff : metal[amulet.rarity])
      pendant.scale.setScalar(amulet.rarity === 'legendary' ? 1.3 : 1)
    }
  }
  const animate = (time: number): void => {
    if (weaponCrest.visible) orbit.rotation.y = time * 2.2
    if (pendant.visible) gem.rotation.y = time * 1.9
  }
  return { update, animate }
}
