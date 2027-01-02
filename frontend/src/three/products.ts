import {
  BoxGeometry,
  BufferGeometry,
  Box3,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Path,
  Shape,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type Material,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

import { texture, type Surface } from './studio'

export type ProductName =
  'gloves' | 'tape' | 'plug' | 'cable' | 'socket' | 'hinge' | 'bolt' | 'glasses'

const steel = (finish: Surface = 'turned') =>
  texture(new MeshStandardMaterial({ color: '#d9dfe8', metalness: 1, roughness: 0.27 }), finish)
const darkSteel = (finish: Surface = 'turned') =>
  texture(new MeshStandardMaterial({ color: '#8f99aa', metalness: 1, roughness: 0.34 }), finish)
const plastic = (color: string, roughness = 0.38, finish: Surface = 'molded') =>
  texture(
    new MeshPhysicalMaterial({ color, roughness, clearcoat: 0.55, clearcoatRoughness: 0.22 }),
    finish,
  )

const mesh = (geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0) => {
  const made = new Mesh(geometry, material)
  made.position.set(x, y, z)
  return made
}

const BUILD: Record<ProductName, () => Group> = {
  tape() {
    const profile = [
      [0.56, -0.24],
      [0.96, -0.24],
      [1, -0.2],
      [1, 0.2],
      [0.96, 0.24],
      [0.56, 0.24],
    ].map(([x, y]) => new Vector2(x, y))
    const core = [
      [0.48, -0.26],
      [0.57, -0.26],
      [0.57, 0.26],
      [0.48, 0.26],
      [0.48, -0.26],
    ].map(([x, y]) => new Vector2(x, y))
    const group = new Group().add(
      mesh(new LatheGeometry(profile, 96), plastic('#f2b90f', 0.26, 'wound')),
      mesh(
        new LatheGeometry(core, 72),
        texture(
          new MeshStandardMaterial({ color: '#b98a55', roughness: 0.92, side: DoubleSide }),
          'card',
        ),
      ),
    )
    const end = mesh(new BoxGeometry(0.34, 0.46, 0.025), plastic('#ffcf3a'), 0.97, 0, 0.14)
    end.rotation.y = 1.2
    return group.add(end)
  },

  bolt() {
    const shaft: Vector2[] = []
    for (let y = -1.1; y < 0.35; y += 0.07) {
      shaft.push(new Vector2(0.25, y), new Vector2(0.31, y + 0.035))
    }
    shaft.unshift(new Vector2(0, -1.16), new Vector2(0.2, -1.16))
    shaft.push(new Vector2(0.29, 0.38), new Vector2(0.29, 0.62))
    const thread = new LatheGeometry(shaft, 64)
    // Rosca de verdade: cada volta sobe um passo. Some perto da ponta e do corpo liso.
    const points = thread.getAttribute('position')
    for (let index = 0; index < points.count; index++) {
      const y = points.getY(index)
      const inside =
        Math.min(1, Math.max(0, (y + 1.1) * 12)) * Math.min(1, Math.max(0, (0.34 - y) * 12))
      const turn = Math.floor(index / shaft.length) / 64
      points.setY(index, y + 0.07 * (turn - 0.5) * inside)
    }
    thread.computeVertexNormals()
    const hexagon = new Shape(
      Array.from({ length: 6 }, (_, side) => {
        const angle = (side * Math.PI) / 3
        return new Vector2(Math.cos(angle) * 0.56, Math.sin(angle) * 0.56)
      }),
    )
    const head = mesh(
      new ExtrudeGeometry(hexagon, {
        depth: 0.3,
        bevelSize: 0.045,
        bevelThickness: 0.045,
        bevelSegments: 4,
      }),
      steel('molded'),
      0,
      0.67,
    )
    head.rotation.x = -Math.PI / 2
    return new Group().add(
      mesh(thread, steel()),
      head,
      mesh(new CylinderGeometry(0.43, 0.5, 0.05, 48), steel(), 0, 1.03),
      mesh(new CylinderGeometry(0.66, 0.66, 0.06, 64), darkSteel(), 0, 0.6),
    )
  },

  plug() {
    const body: Vector2[] = [new Vector2(0, -1), new Vector2(0.17, -1), new Vector2(0.26, -0.9)]
    for (let y = -0.8; y < 0.5; y += 0.2) {
      body.push(new Vector2(0.27, y), new Vector2(0.36, y + 0.13), new Vector2(0.27, y + 0.15))
    }
    body.push(
      new Vector2(0.32, 0.6),
      new Vector2(0.32, 0.9),
      new Vector2(0.44, 0.92),
      new Vector2(0.44, 1),
      new Vector2(0.2, 1),
      new Vector2(0.18, 0.2),
    )
    const red = plastic('#d8453a', 0.45)
    red.side = DoubleSide
    const slot = new MeshStandardMaterial({ color: '#5d150f', roughness: 0.9 })
    // Aleta que impede a bucha de girar no furo.
    const wing = (side: number) => {
      const shape = new Shape()
      shape.moveTo(side * 0.2, 0.55)
      shape.lineTo(side * 0.52, 0.36)
      shape.lineTo(side * 0.44, -0.2)
      shape.lineTo(side * 0.2, -0.45)
      return mesh(
        new ExtrudeGeometry(shape, { depth: 0.07, bevelSize: 0.015, bevelThickness: 0.015 }),
        red,
        0,
        0,
        -0.035,
      )
    }
    return new Group().add(
      mesh(new LatheGeometry(body, 40), red),
      mesh(new BoxGeometry(0.75, 1.15, 0.05), slot, 0, -0.38),
      wing(1),
      wing(-1),
    )
  },

  cable() {
    const turns = 11
    const points = Array.from({ length: turns * 20 }, (_, index) => {
      const angle = (index / 20) * Math.PI * 2
      const turn = index / 20
      // Voltas que se cruzam um pouco, como cabo enrolado à mão.
      const radius = 0.78 + 0.13 * Math.sin(turn * 2.4) + 0.03 * Math.sin(angle * 2 + turn)
      return new Vector3(
        Math.cos(angle) * radius,
        -0.25 + 0.5 * ((turn * 0.37) % 1) * 0.5 + 0.12 * Math.cos(turn * 2.4) + 0.12,
        Math.sin(angle) * radius,
      )
    })
    const smooth = new CatmullRomCurve3(points, false, 'centripetal')
    const group = new Group().add(
      mesh(new TubeGeometry(smooth, turns * 64, 0.085, 10), plastic('#12a586', 0.34)),
    )
    for (const angle of [0.6, 2.7, 4.8]) {
      const tie = mesh(
        new TorusGeometry(0.3, 0.035, 8, 28),
        plastic('#10151f', 0.5),
        Math.cos(angle) * 0.79,
        0,
        Math.sin(angle) * 0.79,
      )
      tie.rotation.y = -angle
      tie.scale.y = 0.85
      group.add(tie)
    }
    return group
  },

  socket() {
    const hole = (path: Shape | Path, x: number, y: number, radius: number) => {
      path.absarc(x, y, radius, 0, Math.PI * 2)
      return path
    }
    // O rebaixo hexagonal do padrão brasileiro, com os três furos.
    const recess = new Path(
      [
        [-0.62, 0],
        [-0.4, 0.3],
        [0.4, 0.3],
        [0.62, 0],
        [0.4, -0.3],
        [-0.4, -0.3],
      ].map(([x, y]) => new Vector2(x, y)),
    )
    const face = new Shape(
      [
        [-0.78, -0.5],
        [0.78, -0.5],
        [0.78, 0.5],
        [-0.78, 0.5],
      ].map(([x, y]) => new Vector2(x, y)),
    )
    face.holes.push(recess)
    const white = plastic('#dfe4ee', 0.4)
    const dark = new MeshStandardMaterial({ color: '#141923', roughness: 0.8 })
    const group = new Group().add(
      mesh(new RoundedBoxGeometry(2, 2, 0.22, 4, 0.1), white),
      mesh(
        new ExtrudeGeometry(face, {
          depth: 0.12,
          bevelSize: 0.03,
          bevelThickness: 0.03,
          bevelSegments: 3,
        }),
        plastic('#e9edf5', 0.35),
        0,
        0,
        0.1,
      ),
      mesh(new BoxGeometry(1.24, 0.6, 0.02), plastic('#c3cbdb'), 0, 0, 0.115),
    )
    for (const [x, y] of [
      [-0.33, 0],
      [0.33, 0],
      [0, -0.1],
    ] as const) {
      const pin = new Shape()
      hole(pin, 0, 0, 0.085)
      group.add(
        mesh(
          new ExtrudeGeometry(pin, { depth: 0.012, bevelEnabled: false, curveSegments: 20 }),
          dark,
          x,
          y,
          0.122,
        ),
      )
    }
    return group
  },

  hinge() {
    const group = new Group()
    for (const side of [-1, 1]) {
      const plate = new Shape()
      const width = 0.78
      plate.moveTo(0.06, -1)
      plate.lineTo(width - 0.12, -1)
      plate.absarc(width - 0.12, -0.88, 0.12, -Math.PI / 2, 0)
      plate.lineTo(width, 0.88)
      plate.absarc(width - 0.12, 0.88, 0.12, 0, Math.PI / 2)
      plate.lineTo(0.06, 1)
      for (const [x, y] of [
        [0.3, 0.68],
        [0.52, 0],
        [0.3, -0.68],
      ] as const) {
        const screw = new Path()
        screw.absarc(x, y, 0.085, 0, Math.PI * 2)
        plate.holes.push(screw)
      }
      const leaf = mesh(
        new ExtrudeGeometry(plate, {
          depth: 0.06,
          bevelSize: 0.015,
          bevelThickness: 0.015,
          bevelSegments: 2,
          curveSegments: 16,
        }),
        steel('brushed'),
      )
      // Meio aberta, para se ler como dobradiça de qualquer lado.
      leaf.rotation.y = side < 0 ? Math.PI + 0.42 : -0.42
      group.add(leaf)
    }
    for (let index = 0; index < 5; index++) {
      group.add(
        mesh(
          new CylinderGeometry(0.13, 0.13, 0.385, 24),
          index % 2 ? darkSteel() : steel(),
          0,
          -0.8 + index * 0.4,
        ),
      )
    }
    return group
  },

  glasses() {
    const lens = (side: number) => {
      const shape = new Shape()
      shape.moveTo(side * 0.1, 0.24)
      shape.bezierCurveTo(side * 0.4, 0.36, side * 0.85, 0.36, side * 1, 0.22)
      shape.bezierCurveTo(side * 1.04, -0.12, side * 0.85, -0.38, side * 0.55, -0.38)
      shape.bezierCurveTo(side * 0.3, -0.38, side * 0.18, -0.2, side * 0.1, 0.24)
      return shape
    }
    const glass = new MeshPhysicalMaterial({
      color: '#a9d4ff',
      roughness: 0.02,
      transparent: true,
      opacity: 0.34,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      iridescence: 0.55,
      iridescenceIOR: 1.35,
      side: DoubleSide,
      depthWrite: false,
    })
    const frame = plastic('#1b2435', 0.3)
    const group = new Group()
    for (const side of [-1, 1]) {
      const shape = lens(side)
      const outline = new CatmullRomCurve3(
        shape
          .getSpacedPoints(48)
          .slice(0, -1)
          .map((point) => new Vector3(point.x, point.y, 0)),
        true,
      )
      const arm = new CatmullRomCurve3([
        new Vector3(side * 1, 0.2, 0),
        new Vector3(side * 1.05, 0.2, -0.2),
        new Vector3(side * 1, 0.18, -1),
        new Vector3(side * 0.94, -0.02, -1.42),
      ])
      group.add(
        mesh(
          new ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false, curveSegments: 24 }),
          glass,
        ),
        mesh(new TubeGeometry(outline, 96, 0.045, 10, true), frame),
        mesh(new TubeGeometry(arm, 40, 0.055, 10), plastic('#b9cdf5', 0.35)),
      )
    }
    const bridge = new CatmullRomCurve3([
      new Vector3(-0.13, 0.16, 0),
      new Vector3(0, 0.25, 0.06),
      new Vector3(0.13, 0.16, 0),
    ])
    return group.add(mesh(new TubeGeometry(bridge, 16, 0.05, 10), frame))
  },

  gloves() {
    return new Group().add(mesh(gloveGeometry(), plastic('#3f7df0', 0.4, 'rubber')))
  },
}

const CAPSULES: [
  from: [number, number, number],
  to: [number, number, number],
  r1: number,
  r2: number,
][] = [
  // Palma e punho, depois os cinco dedos.
  [[-0.14, 0, 0], [-0.16, -0.5, 0], 0.27, 0.27],
  [[0.16, 0, 0], [0.12, -0.5, 0], 0.27, 0.27],
  [[0, -0.5, 0], [0, -1.6, 0], 0.27, 0.36],
  [[-0.31, 0.08, 0], [-0.44, 0.66, 0.05], 0.12, 0.1],
  [[-0.11, 0.14, 0], [-0.14, 0.92, 0.02], 0.125, 0.105],
  [[0.1, 0.14, 0], [0.14, 0.98, 0], 0.125, 0.105],
  [[0.29, 0.08, 0], [0.42, 0.82, 0.04], 0.12, 0.1],
  [[0.28, -0.42, 0.04], [0.74, 0.14, 0.14], 0.16, 0.11],
]

/** Distância até a luva: cápsulas fundidas umas nas outras, achatadas na espessura. */
function gloveDistance(x: number, y: number, z: number) {
  let blend = 0
  for (const [from, to, r1, r2] of CAPSULES) {
    const dx = to[0] - from[0],
      dy = to[1] - from[1],
      dz = to[2] - from[2]
    const px = x - from[0],
      py = y - from[1],
      pz = z - from[2]
    const along = Math.min(
      1,
      Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)),
    )
    const distance =
      Math.hypot(px - dx * along, py - dy * along, pz - dz * along) - (r1 + (r2 - r1) * along)
    blend += Math.exp(-distance * 26)
  }
  // Bainha enrolada, e o punho cortado reto logo abaixo dela.
  const cuff = 0.035 * Math.exp(-(((y + 1.26) / 0.05) ** 2))
  return Math.max(-Math.log(blend) / 26 - cuff, -1.32 - y)
}

/** Superfície da luva por "surface nets": um vértice por célula que a superfície corta. */
function gloveGeometry() {
  const cell = 0.045
  const low = [-0.95, -1.62, -0.5],
    size = [44, 62, 24]
  const at = (i: number, j: number, k: number) => i + size[0]! * (j + size[1]! * k)
  const field = new Float32Array(size[0]! * size[1]! * size[2]!)
  for (let k = 0; k < size[2]!; k++)
    for (let j = 0; j < size[1]!; j++)
      for (let i = 0; i < size[0]!; i++)
        field[at(i, j, k)] = gloveDistance(
          low[0]! + i * cell,
          low[1]! + j * cell,
          low[2]! + k * cell,
        )

  const vertex = new Int32Array(field.length).fill(-1)
  const positions: number[] = [],
    normals: number[] = [],
    faces: number[] = []
  const normal = new Vector3()
  for (let k = 0; k < size[2]! - 1; k++)
    for (let j = 0; j < size[1]! - 1; j++)
      for (let i = 0; i < size[0]! - 1; i++) {
        let crossings = 0,
          x = 0,
          y = 0,
          z = 0
        for (let axis = 0; axis < 3; axis++)
          for (let corner = 0; corner < 4; corner++) {
            const a = [0, 0, 0]
            a[(axis + 1) % 3] = corner & 1
            a[(axis + 2) % 3] = corner >> 1
            const b = [...a]
            b[axis] = 1
            const from = field[at(i + a[0]!, j + a[1]!, k + a[2]!)]!
            const to = field[at(i + b[0]!, j + b[1]!, k + b[2]!)]!
            if (from < 0 === to < 0) continue
            const t = from / (from - to)
            crossings++
            x += a[0]! + (b[0]! - a[0]!) * t
            y += a[1]! + (b[1]! - a[1]!) * t
            z += a[2]! + (b[2]! - a[2]!) * t
          }
        if (!crossings) continue
        x = low[0]! + (i + x / crossings) * cell
        y = low[1]! + (j + y / crossings) * cell
        z = low[2]! + (k + z / crossings) * cell
        vertex[at(i, j, k)] = positions.length / 3
        positions.push(x, y, z)
        const e = 0.01
        normal
          .set(
            gloveDistance(x + e, y, z) - gloveDistance(x - e, y, z),
            gloveDistance(x, y + e, z) - gloveDistance(x, y - e, z),
            gloveDistance(x, y, z + e) - gloveDistance(x, y, z - e),
          )
          .normalize()
        normals.push(normal.x, normal.y, normal.z)
      }
  for (let k = 1; k < size[2]! - 1; k++)
    for (let j = 1; j < size[1]! - 1; j++)
      for (let i = 1; i < size[0]! - 1; i++)
        for (let axis = 0; axis < 3; axis++) {
          const step = [0, 0, 0],
            u = [0, 0, 0],
            v = [0, 0, 0]
          step[axis] = 1
          u[(axis + 1) % 3] = 1
          v[(axis + 2) % 3] = 1
          const inside = field[at(i, j, k)]! < 0
          if (inside === field[at(i + step[0]!, j + step[1]!, k + step[2]!)]! < 0) continue
          const a = vertex[at(i, j, k)]!
          const b = vertex[at(i - u[0]!, j - u[1]!, k - u[2]!)]!
          const c = vertex[at(i - u[0]! - v[0]!, j - u[1]! - v[1]!, k - u[2]! - v[2]!)]!
          const d = vertex[at(i - v[0]!, j - v[1]!, k - v[2]!)]!
          if (inside) faces.push(a, b, c, a, c, d)
          else faces.push(a, c, b, a, d, c)
        }
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(positions, 3))
    .setAttribute('normal', new Float32BufferAttribute(normals, 3))
    .setIndex(faces)
    .scale(1, 1, 0.72)
}

export interface Product {
  name: ProductName
  /** Centrado na origem, com o maior lado medindo 1. */
  object: Group
  size: Vector3
}

/** Como cada produto repousa na prateleira: a face que o identifica para a frente. */
export const REST: Record<ProductName, [number, number, number]> = {
  tape: [1.2, 0.35, 0],
  bolt: [0, 0.4, 0],
  plug: [0, 0.5, 0],
  cable: [1.15, 0, 0.3],
  socket: [-0.06, -0.35, 0],
  hinge: [0, -0.15, 0],
  glasses: [0.12, -0.45, 0],
  gloves: [0, -0.25, 0],
}

export function createProduct(name: ProductName): Product {
  const inner = BUILD[name]()
  const box = new Box3().setFromObject(inner, true)
  const size = box.getSize(new Vector3())
  const scale = 1 / Math.max(size.x, size.y, size.z)
  inner.position.copy(box.getCenter(new Vector3())).multiplyScalar(-scale)
  inner.scale.setScalar(scale)
  inner.traverse((part) => {
    part.castShadow = part.receiveShadow = part instanceof Mesh
  })
  return { name, object: new Group().add(inner), size: size.multiplyScalar(scale) }
}
