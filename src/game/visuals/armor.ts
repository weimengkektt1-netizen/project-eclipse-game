import {
  BufferGeometry, CatmullRomCurve3, Color, DoubleSide, ExtrudeGeometry, Float32BufferAttribute,
  Group, Mesh, MeshStandardMaterial, Shape, Vector2, Vector3,
} from 'three'
import { getArmorMetalTextures } from './proceduralTextures'

// Rings from bottom to top. The front dip cuts a V into the +Z face.
type Ring = [height: number, width: number, depth: number, z?: number, dip?: number, color?: number]
const steel = 0x728598
const obsidian = 0x333946
const edge = 0xefbc69

export function plate(rings: Ring[], flutes = 0, segments = 32): Mesh<BufferGeometry, MeshStandardMaterial> {
  const geometry = new BufferGeometry()
  const pos: number[] = [], uv: number[] = [], colors: number[] = [], idx: number[] = []
  const row = segments + 1
  rings.forEach(([y, w, d, offset = 0, dip = 0, hex = steel], j) => {
    const color = new Color(hex)
    for (let i = 0; i <= segments; i++) {
      const a = i / segments * 2 * Math.PI - Math.PI
      const x = Math.sin(a), z = Math.cos(a)
      const ridge = 1 + flutes * (Math.cos(8 * a) * 0.54 + Math.cos(4 * a) * 0.46)
      const v = Math.max(0, z) * (1 - Math.abs(x))
      pos.push(w * x * ridge, y - dip * v, offset + d * z * ridge)
      uv.push(i / segments, j / (rings.length - 1))
      colors.push(color.r, color.g, color.b)
      if (j && i) {
        const b = j * row + i
        idx.push(b - row - 1, b - row, b, b - row - 1, b, b - 1)
      }
    }
  })
  geometry.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(idx)
  geometry.computeVertexNormals()
  // The UV seam shares normals so it stays invisible on the back of the model.
  const n = geometry.getAttribute('normal')
  const average = new Vector3()
  for (let j = 0; j < rings.length; j++) {
    const a = j * row, b = a + segments
    average.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize()
    n.setXYZ(a, average.x, average.y, average.z)
    n.setXYZ(b, average.x, average.y, average.z)
  }
  const material = new MeshStandardMaterial({
    vertexColors: true, metalness: 0.52, roughness: 0.38, side: DoubleSide,
    normalMap: getArmorMetalTextures()?.metalNormal ?? null, normalScale: new Vector2(0.33, 0.33),
  })
  return new Mesh(geometry, material)
}

export function cuirass(trim = edge): Mesh {
  return plate([
    [0.02, 0.235, 0.19, 0, 0, obsidian],
    [0.18, 0.28, 0.225, 0, 0.07, obsidian],
    [0.185, 0.291, 0.234, 0, 0.07, trim],
    [0.202, 0.294, 0.239, 0, 0.07, trim],
    [0.21, 0.288, 0.23, 0, 0.07, obsidian],
    [0.305, 0.35, 0.269, 0, 0.085, steel],
    [0.314, 0.35, 0.269, 0, 0.085, obsidian],
    [0.324, 0.354, 0.271, 0, 0.085, trim],
    [0.337, 0.358, 0.276, 0, 0.085, trim],
    [0.345, 0.35, 0.27, 0, 0.085, obsidian],
    [0.49, 0.408, 0.302, 0, 0.09, steel],
    [0.565, 0.406, 0.29, 0, 0.105, 0x51677c],
    [0.58, 0.407, 0.292, 0, 0.105, trim],
    [0.607, 0.389, 0.286, 0, 0.105, trim],
    [0.618, 0.378, 0.275, 0, 0.105, obsidian],
    [0.665, 0.26, 0.202, 0, 0.06, obsidian],
    [0.685, 0.16, 0.15, 0, 0, trim],
  ], 0.082)
}

export function pauldron(side: number, trim = edge): Mesh<BufferGeometry, MeshStandardMaterial> {
  const shoulder = plate([
    [-0.16, 0.15, 0.163, 0, 0.034, obsidian],
    [-0.14, 0.202, 0.199, 0, 0.03, trim],
    [-0.122, 0.202, 0.20, 0, 0.03, trim],
    [-0.112, 0.19, 0.18, 0, 0.03, obsidian],
    [-0.05, 0.218, 0.221, 0, 0.04, steel],
    [-0.044, 0.23, 0.233, 0, 0.045, trim],
    [-0.018, 0.24, 0.24, 0, 0.045, trim],
    [-0.007, 0.231, 0.234, 0, 0.044, obsidian],
    [0.075, 0.225, 0.22, 0, 0.035, 0x53657b],
    [0.123, 0.204, 0.188, 0, 0.02, steel],
    [0.164, 0.13, 0.12, 0, 0, obsidian],
    [0.174, 0.114, 0.105, 0, 0, trim],
    [0.202, 0.003, 0.003, 0, 0, trim],
  ], 0.09, 24)
  shoulder.rotation.z = -side * 0.31
  shoulder.position.set(side * 0.042, 0.023, 0)
  return shoulder
}

/** A tapered, fluted horn following a cubic spine. */
export function hornGeometry(side: number): BufferGeometry {
  const spine = new CatmullRomCurve3([
    new Vector3(side * 0.157, 0.22, 0),
    new Vector3(side * 0.264, 0.25, -0.035),
    new Vector3(side * 0.35, 0.33, -0.115),
    new Vector3(side * 0.36, 0.415, -0.11),
    new Vector3(side * 0.325, 0.545, -0.02),
  ])
  const steps = 20, radial = 10
  const frame = spine.computeFrenetFrames(steps, false)
  const positions: number[] = [], indices: number[] = [], uvs: number[] = []
  for (let j = 0; j <= steps; j++) {
    const t = j / steps, p = spine.getPointAt(t)
    const r = 0.083 * (1 - t) * (1 + 0.065 * Math.cos(10 * Math.PI * t)) + 0.001
    for (let i = 0; i < radial; i++) {
      const a = i * 2 * Math.PI / radial
      const pt = p.clone().addScaledVector(frame.normals[j], r * Math.cos(a))
        .addScaledVector(frame.binormals[j], r * Math.sin(a))
      positions.push(pt.x, pt.y, pt.z)
      uvs.push(i / radial, t)
      if (j) {
        const k = j * radial + i, next = j * radial + (i + 1) % radial
        indices.push(k - radial, next - radial, next, k - radial, next, k)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function addWarHelm(head: Group, bronze: MeshStandardMaterial, glow: MeshStandardMaterial): void {
  const iron = plate([
    [-0.04, 0.126, 0.15, 0.035, 0.052, edge],
    [-0.018, 0.163, 0.177, 0.023, 0.04, 0x312e32],
    [0.10, 0.205, 0.202, 0.012, 0.035, steel],
    [0.117, 0.205, 0.203, 0.012, 0.03, obsidian],
    [0.123, 0.193, 0.185, 0, 0.02, 0x10121a],
    [0.171, 0.198, 0.19, 0, 0.024, 0x090b14],
    [0.182, 0.222, 0.223, 0, 0.041, edge],
    [0.208, 0.216, 0.221, 0, 0.042, edge],
    [0.214, 0.213, 0.209, 0, 0.04, obsidian],
    [0.31, 0.17, 0.171, -0.012, 0.018, steel],
    [0.364, 0.095, 0.102, -0.016, 0, obsidian],
    [0.381, 0.012, 0.012, -0.016, 0, edge],
  ], 0.045)
  head.add(iron)
  for (const side of [-1, 1]) {
    head.add(new Mesh(hornGeometry(side), bronze))
    const slit = new Mesh(new ExtrudeGeometry(new Shape([
      new Vector2(0.02, 0.125), new Vector2(0.148, 0.164), new Vector2(0.114, 0.13), new Vector2(0.035, 0.113),
    ]), { depth: 0.009, bevelEnabled: false }), glow)
    slit.scale.x = side
    slit.rotation.y = side * 0.42
    slit.position.z = 0.224
    head.add(slit)
  }
  const ridge = plate([
    [-0.016, 0.004, 0.005, 0.233, 0, edge],
    [0.15, 0.025, 0.034, 0.217, 0, edge],
    [0.22, 0.045, 0.035, 0.205, 0, edge],
    [0.37, 0.025, 0.07, 0.037, 0, edge],
    [0.419, 0.002, 0.01, -0.023, 0, edge],
  ], 0, 8)
  head.add(ridge)
}

export function axeBlade(): BufferGeometry {
  const blade = new Shape()
  blade.moveTo(-0.03, -0.074)
  blade.quadraticCurveTo(0.22, -0.055, 0.236, -0.348)
  blade.bezierCurveTo(0.454, -0.2, 0.483, 0.112, 0.28, 0.334)
  blade.quadraticCurveTo(0.225, 0.085, -0.03, 0.074)
  blade.closePath()
  return new ExtrudeGeometry(blade, {
    depth: 0.042, curveSegments: 10, bevelThickness: 0.021, bevelSize: 0.023, bevelSegments: 2,
  }).translate(0, 0, -0.021)
}

// Articulated knees keep the foot on the trailing leg from swinging like a rigid pendulum.
export class ArmoredLeg extends Group {
  readonly knee = new Group()

  constructor(x: number, scale: number, trim: number) {
    super()
    this.position.set(x, 0.78, 0)
    this.scale.set(scale, 1, scale)
    this.add(plate([
      [-0.40, 0.094, 0.096, 0.02, 0, obsidian],
      [-0.27, 0.112, 0.123, 0, 0, 0x493539],
      [-0.25, 0.121, 0.132, 0, 0, trim],
      [-0.23, 0.123, 0.139, 0, 0, trim],
      [-0.218, 0.123, 0.138, 0, 0, obsidian],
      [-0.16, 0.134, 0.15, 0, 0, 0x484756],
      [0.02, 0.128, 0.134, 0, 0, obsidian],
    ], 0.035, 16))
    this.knee.position.set(0, -0.386, 0.014)
    this.add(this.knee)
    this.knee.add(plate([
      [-0.397, 0.109, 0.162, 0.059, 0, 0x141720],
      [-0.364, 0.116, 0.17, 0.063, 0, obsidian],
      [-0.345, 0.114, 0.166, 0.061, 0, trim],
      [-0.336, 0.114, 0.163, 0.06, 0, 0x303542],
      [-0.299, 0.1, 0.151, 0.048, 0, steel],
      [-0.263, 0.085, 0.088, -0.003, 0.014, obsidian],
      [-0.241, 0.09, 0.1, -0.005, 0.021, trim],
      [-0.222, 0.089, 0.1, -0.005, 0.021, obsidian],
      [-0.104, 0.12, 0.134, -0.015, 0.016, steel],
      [-0.067, 0.113, 0.11, 0.01, 0.02, obsidian],
      [-0.063, 0.124, 0.136, 0.026, 0.025, trim],
      [-0.04, 0.125, 0.139, 0.026, 0.025, trim],
      [-0.034, 0.12, 0.137, 0.026, 0.025, obsidian],
      [0.018, 0.114, 0.14, 0.026, 0.004, steel],
      [0.064, 0.08, 0.096, 0.022, -0.025, obsidian],
    ], 0.06, 16))
  }
}

export function sleeve(arcane: boolean, trim: number): Mesh {
  const cuff = arcane ? 0.144 : 0.098
  return plate([
    [-0.50, 0.042, 0.06, 0.12, 0, obsidian],
    [-0.477, 0.079, 0.09, 0.114, 0, 0x3b3032],
    [-0.423, 0.086, 0.094, 0.109, 0, 0x573c32],
    [-0.394, 0.071, 0.083, 0.089, 0, 0x281d22],
    [-0.39, cuff, cuff, 0.079, 0, trim],
    [-0.363, cuff, cuff, 0.072, 0, trim],
    [-0.355, cuff * 0.97, cuff * 0.98, 0.07, 0, obsidian],
    [-0.251, 0.114, 0.116, 0.018, 0.02, arcane ? 0x564697 : steel],
    [-0.231, 0.111, 0.111, 0.015, 0.025, trim],
    [-0.222, 0.099, 0.1, 0.012, 0.025, obsidian],
    [-0.158, 0.102, 0.102, 0.004, 0.009, arcane ? 0x403467 : 0x51322d],
    [-0.048, 0.115, 0.115, 0, 0, arcane ? 0x4c4275 : 0x49353a],
    [0.063, 0.09, 0.09, 0, 0, obsidian],
  ], 0.05, 16)
}

export function wizardRobe(): Mesh {
  const indigo = 0x3d3179
  const dusk = 0x211945
  const robe = plate([
    [-0.647, 0.479, 0.405, 0, 0.012, edge],
    [-0.626, 0.472, 0.401, 0, 0.012, edge],
    [-0.615, 0.466, 0.392, 0, 0.012, dusk],
    [-0.579, 0.46, 0.383, 0, 0.008, dusk],
    [-0.567, 0.455, 0.381, 0, 0.008, edge],
    [-0.55, 0.452, 0.38, 0, 0.008, dusk],
    [-0.26, 0.36, 0.321, 0, 0.045, indigo],
    [0.01, 0.248, 0.22, 0, 0.025, dusk],
    [0.042, 0.245, 0.218, 0, 0.02, edge],
    [0.11, 0.234, 0.201, 0, 0.026, dusk],
    [0.298, 0.281, 0.234, 0, 0.038, indigo],
    [0.44, 0.325, 0.249, 0, 0.152, edge],
    [0.46, 0.326, 0.25, 0, 0.151, edge],
    [0.47, 0.327, 0.252, 0, 0.152, dusk],
    [0.563, 0.35, 0.24, 0, 0.132, 0x635799],
    [0.578, 0.35, 0.238, 0, 0.125, edge],
    [0.589, 0.348, 0.235, 0, 0.126, edge],
    [0.6, 0.341, 0.235, 0, 0.12, dusk],
    [0.735, 0.181, 0.17, 0, 0, 0x403170],
  ], 0.071, 40)
  robe.material.metalness = 0.22
  robe.material.roughness = 0.61
  return robe
}
