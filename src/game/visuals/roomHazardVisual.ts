import {
  AdditiveBlending, BoxGeometry, CircleGeometry, CylinderGeometry, DoubleSide, Group,
  Mesh, MeshBasicMaterial, OctahedronGeometry, RingGeometry,
} from 'three'
import { BEAM_HALF_WIDTH, VENT_RADIUS, beamReach } from '../dungeon/roomHazard'
import type { RoomHazard } from '../dungeon/roomHazard'

function glow(color: number, additive = true): MeshBasicMaterial {
  const material = new MeshBasicMaterial({
    color, transparent: true, depthWrite: false, side: DoubleSide, opacity: 0.8,
  })
  if (additive) material.blending = AdditiveBlending
  return material
}

export class RoomHazardVisual extends Group {
  private readonly vent = new Group()
  private readonly sweep = new Group()
  private readonly orange = glow(0xff8929)
  private readonly red = glow(0xff3114, false)
  private readonly ice = glow(0xc6eeff)
  private readonly violet = glow(0x9947ff, false)
  private readonly countdown = new Mesh(new RingGeometry(0.947, 1, 48), this.orange)
  private readonly flares = new Group()
  private readonly lance = new Mesh(new BoxGeometry(1, 1, 1), this.ice)
  private readonly trail = new Mesh(new BoxGeometry(1, 1, 1), this.violet)
  private readonly anchor = new Mesh(new OctahedronGeometry(0.34), this.ice)
  private readonly edge = new Mesh(new RingGeometry(0.56, 0.61, 40), this.ice)

  constructor() {
    super()
    this.name = 'room-hazard'
    this.visible = false
    this.add(this.vent, this.sweep)
    const fill = new Mesh(new CircleGeometry(VENT_RADIUS, 48), this.red)
    const boundary = new Mesh(new RingGeometry(VENT_RADIUS - 0.084, VENT_RADIUS, 48), this.orange)
    fill.rotation.x = boundary.rotation.x = this.countdown.rotation.x = -Math.PI / 2
    boundary.position.y = this.countdown.position.y = 0.018
    this.vent.add(boundary, fill, this.countdown, this.flares)
    const eruption = new CylinderGeometry(0.04, 0.25, 1, 6)
    eruption.translate(0, 0.5, 0)
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI / 4
      const jet = new Mesh(eruption, i % 2 ? this.red : this.orange)
      if (i < 8) {
        jet.position.set(Math.sin(a) * 0.98, 0, Math.cos(a) * 0.98)
        jet.scale.y = 0.6 + 0.32 * (i % 3)
      } else jet.scale.set(1.7, 1.92, 1.7)
      this.flares.add(jet)
    }
    this.edge.rotation.x = -Math.PI / 2
    this.anchor.scale.set(0.66, 1.58, 0.66)
    this.sweep.add(this.anchor, this.edge, this.trail, this.lance)
  }

  sync(zone: RoomHazard): void {
    this.visible = zone.kind !== 'none' && zone.stage !== 'rest'
    if (!this.visible) return
    this.position.set(zone.x, 0.079, zone.z)
    const t = zone.progress
    const live = zone.stage === 'live'
    this.vent.visible = zone.kind === 'vent'
    this.sweep.visible = zone.kind === 'beam'
    if (this.vent.visible) {
      this.red.opacity = live ? 0.74 * (1 - t) : 0.17 + t * 0.48
      this.orange.opacity = live ? 1 - t : 0.72 + 0.25 * Math.sin(23 * t)
      this.countdown.visible = !live
      this.countdown.scale.setScalar(Math.max(0.02, (1 - t) * VENT_RADIUS))
      this.flares.visible = live
      this.flares.scale.y = 0.25 + Math.sin(t * Math.PI)
      this.flares.rotation.y = t * 0.27
    } else {
      this.sweep.rotation.y = zone.angle
      const reach = beamReach(zone)
      this.trail.scale.set(2 * reach, live ? 0.42 : 0.02, 2 * BEAM_HALF_WIDTH)
      this.trail.position.y = live ? 0.2 : 0.01
      this.lance.position.y = live ? 0.35 : 0.04
      this.lance.scale.set(2 * reach * (live ? 1 : Math.max(0.02, t)), live ? 0.12 : 0.04, 0.095)
      this.anchor.position.y = 0.57 + Math.sin(t * Math.PI * 4) * 0.08
      this.anchor.rotation.y = zone.direction * t * Math.PI * 2
      this.edge.scale.setScalar(live ? 1 : 2 - t)
      this.ice.opacity = live ? 1 : 0.69 + 0.21 * Math.sin(t * 23)
      this.violet.opacity = live ? 0.66 : 0.36
    }
  }
}
