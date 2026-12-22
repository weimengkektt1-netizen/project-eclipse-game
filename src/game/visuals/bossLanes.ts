import { AdditiveBlending, BoxGeometry, Group, Mesh, MeshBasicMaterial } from 'three'
import type { BossEntityState } from '../simulation/types'
import { BOSS_ATTACKS, castAngles } from '../simulation/dungeonBosses'

/** Local +Z is the facing chosen at the start of windup. No mesh allocation per cast. */
export class BossLanes extends Group {
  private readonly floor = new MeshBasicMaterial({
    color: 0xff3e29, transparent: true, opacity: 0.32, depthWrite: false,
  })
  private readonly core = new MeshBasicMaterial({
    color: 0xffbc66, transparent: true, blending: AdditiveBlending, depthWrite: false,
  })
  private readonly lanes: Array<{ pivot: Group; strip: Mesh; pulse: Mesh }> = []

  constructor() {
    super()
    this.name = 'boss-cast-previews'
    this.visible = false
    const box = new BoxGeometry(1, 1, 1)
    box.translate(0, 0.5, 0.5)
    for (let i = 0; i < 8; i++) {
      const pivot = new Group()
      pivot.position.y = 0.039
      const strip = new Mesh(box, this.floor)
      const pulse = new Mesh(box, this.core)
      pulse.position.y = 0.018
      pivot.add(strip, pulse)
      this.add(pivot)
      this.lanes.push({ pivot, strip, pulse })
    }
  }

  sync(boss: BossEntityState): void {
    const { combat } = boss
    const attack = combat.attackType
    this.visible = false
    if (boss.components.health.isDead || !attack || attack === 'heavyStrike'
      || attack === 'groundSlam' || attack === 'dashCleave') return
    const windup = combat.attackPhase === 'windup'
    const instant = attack === 'magmaFissure' || attack === 'astralCross'
    if (!windup && !(instant && combat.attackPhase === 'recovery' && combat.timer < 0.34)) return
    this.visible = true
    const spec = BOSS_ATTACKS[attack]
    const distance = spec.range
    const start = attack === 'starBurst' ? BOSS_ATTACKS.starBurst.originRadius : attack === 'flameWave' ? 1.05 : 0
    const width = 'halfWidth' in spec ? spec.halfWidth * 2 : 0.52
    const angles = castAngles(attack, combat.empoweredCast)
    const t = Math.min(1, combat.timer / (windup ? spec.windup : 0.34))
    const fire = attack === 'magmaFissure' || attack === 'flameWave'
    this.floor.color.setHex(fire ? 0xf32e12 : 0xbe49ff)
    this.core.color.setHex(fire ? 0xffb133 : 0x9de8ff)
    this.floor.opacity = windup ? 0.21 + 0.33 * t : 0.61 * (1 - t)
    this.core.opacity = windup ? 0.5 + 0.36 * t : 1 - t
    for (const [i, lane] of this.lanes.entries()) {
      lane.pivot.visible = i < angles.length
      if (!lane.pivot.visible) continue
      lane.pivot.rotation.y = angles[i]
      lane.strip.position.z = lane.pulse.position.z = start
      lane.strip.scale.set(width, 0.012, distance - start)
      lane.pulse.scale.set(windup ? 0.067 : width * 0.48,
        windup ? 0.022 : 0.12 + 0.82 * Math.sin(Math.PI * t),
        (distance - start) * (windup ? Math.max(t, 0.01) : 1))
    }
  }
}

