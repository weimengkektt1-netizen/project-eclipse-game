import {
  AdditiveBlending,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
  Scene,
  SphereGeometry,
} from 'three'
import type { RandomSource } from '../loot/random'

export type CombatOrbKind = 'healthGlobe' | 'riftProgress' | 'goblinCoin'

export interface CombatOrb {
  id: number
  kind: CombatOrbKind
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  value: number
  age: number
  maxAge: number
}

export interface CombatOrbPickupEvent {
  kind: CombatOrbKind
  value: number
  x: number
  z: number
}

export interface CombatOrbState {
  nextId: number
  orbs: CombatOrb[]
}

export function createCombatOrbState(): CombatOrbState {
  return { nextId: 1, orbs: [] }
}

export function clearCombatOrbs(state: CombatOrbState): void {
  state.orbs.length = 0
}

export function spawnCombatOrb(
  state: CombatOrbState,
  kind: CombatOrbKind,
  x: number,
  z: number,
  value: number,
  random: RandomSource,
): CombatOrb {
  const angle = random.next() * Math.PI * 2
  const speed = 1.6 + random.next() * 1.9
  const orb: CombatOrb = {
    id: state.nextId++,
    kind,
    x,
    y: 0.45,
    z,
    vx: Math.cos(angle) * speed,
    vy: 3.4 + random.next() * 1.4,
    vz: Math.sin(angle) * speed,
    value,
    age: 0,
    maxAge: kind === 'goblinCoin' ? 14 : 24,
  }
  state.orbs.push(orb)
  return orb
}

/**
 * Pure simulation step: parabolic pop + floor bounce + Diablo Immortal magnetic pickup!
 */
export function updateCombatOrbs(
  state: CombatOrbState,
  playerX: number,
  playerZ: number,
  deltaSeconds: number,
): CombatOrbPickupEvent[] {
  const picked: CombatOrbPickupEvent[] = []
  const dt = Math.max(0, Math.min(0.1, deltaSeconds))
  const magnetRadius = 3.6
  const pickupRadius = 0.85

  for (let i = state.orbs.length - 1; i >= 0; i -= 1) {
    const orb = state.orbs[i]
    orb.age += dt
    if (orb.age >= orb.maxAge) {
      state.orbs.splice(i, 1)
      continue
    }

    // Parabolic bounce physics
    if (orb.y > 0.28 || orb.vy > 0) {
      orb.vy -= 11.5 * dt
      orb.y += orb.vy * dt
      orb.x += orb.vx * dt
      orb.z += orb.vz * dt
      if (orb.y <= 0.28) {
        orb.y = 0.28
        orb.vy = Math.abs(orb.vy) > 1.1 ? Math.abs(orb.vy) * 0.34 : 0
        orb.vx *= 0.45
        orb.vz *= 0.45
      }
    }

    // Magnetic suction toward hero once settled (or after 0.22s)
    if (orb.age >= 0.22) {
      const dx = playerX - orb.x
      const dz = playerZ - orb.z
      const dist = Math.hypot(dx, dz)
      if (dist <= pickupRadius) {
        picked.push({ kind: orb.kind, value: orb.value, x: orb.x, z: orb.z })
        state.orbs.splice(i, 1)
        continue
      }
      if (dist <= magnetRadius && dist > 0.01) {
        const pull = (8.4 + (1 - dist / magnetRadius) * 4.5) * dt
        orb.x += (dx / dist) * pull
        orb.z += (dz / dist) * pull
      }
    }
  }
  return picked
}

export interface CombatOrbPresentation {
  sync(orbs: readonly CombatOrb[], elapsedSeconds: number): void
  dispose(): void
}

export function createCombatOrbPresentation(scene: Scene): CombatOrbPresentation {
  const root = new Group()
  root.name = 'diablo-combat-orbs'
  scene.add(root)

  const healthGeo = new SphereGeometry(0.24, 14, 10)
  const riftGeo = new IcosahedronGeometry(0.25, 1)
  const coinGeo = new SphereGeometry(0.14, 10, 8)
  const ringGeo = new RingGeometry(0.26, 0.44, 18)
  ringGeo.rotateX(-Math.PI / 2)

  const healthMat = new MeshStandardMaterial({
    color: 0xff2838,
    emissive: 0xd81424,
    emissiveIntensity: 1.55,
    roughness: 0.14,
    metalness: 0.15,
  })
  const riftMat = new MeshStandardMaterial({
    color: 0xb968ff,
    emissive: 0x8a34f5,
    emissiveIntensity: 1.85,
    roughness: 0.12,
    metalness: 0.3,
  })
  const coinMat = new MeshStandardMaterial({
    color: 0xffd24a,
    emissive: 0xd48e12,
    emissiveIntensity: 1.2,
    roughness: 0.2,
    metalness: 0.92,
  })
  const ringHealthMat = new MeshBasicMaterial({
    color: 0xff3b48,
    transparent: true,
    opacity: 0.55,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  })
  const ringRiftMat = new MeshBasicMaterial({
    color: 0xc272ff,
    transparent: true,
    opacity: 0.65,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  })
  const ringCoinMat = new MeshBasicMaterial({
    color: 0xffcf48,
    transparent: true,
    opacity: 0.48,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  })

  const nodes = new Map<number, { group: Group; core: Mesh; ring: Mesh }>()

  return {
    sync(orbs, elapsedSeconds) {
      const aliveIds = new Set<number>()
      for (const orb of orbs) {
        aliveIds.add(orb.id)
        let entry = nodes.get(orb.id)
        if (!entry) {
          const group = new Group()
          const geo = orb.kind === 'healthGlobe' ? healthGeo : orb.kind === 'riftProgress' ? riftGeo : coinGeo
          const mat = orb.kind === 'healthGlobe' ? healthMat : orb.kind === 'riftProgress' ? riftMat : coinMat
          const rMat = orb.kind === 'healthGlobe' ? ringHealthMat : orb.kind === 'riftProgress' ? ringRiftMat : ringCoinMat
          const core = new Mesh(geo, mat)
          const ring = new Mesh(ringGeo, rMat)
          ring.position.y = 0.04
          group.add(core, ring)
          root.add(group)
          entry = { group, core, ring }
          nodes.set(orb.id, entry)
        }
        const bob = Math.sin(elapsedSeconds * 5.2 + orb.id * 1.3) * 0.06
        entry.group.position.set(orb.x, 0, orb.z)
        entry.core.position.y = orb.y + bob
        entry.core.rotation.y = elapsedSeconds * 2.4 + orb.id
        const pulse = 0.92 + Math.sin(elapsedSeconds * 6.5 + orb.id) * 0.14
        entry.ring.scale.setScalar(pulse)
      }

      for (const [id, entry] of nodes.entries()) {
        if (!aliveIds.has(id)) {
          root.remove(entry.group)
          nodes.delete(id)
        }
      }
    },
    dispose() {
      scene.remove(root)
      healthGeo.dispose()
      riftGeo.dispose()
      coinGeo.dispose()
      ringGeo.dispose()
      healthMat.dispose()
      riftMat.dispose()
      coinMat.dispose()
      ringHealthMat.dispose()
      ringRiftMat.dispose()
      ringCoinMat.dispose()
    },
  }
}
