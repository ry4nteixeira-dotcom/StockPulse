import {
  BufferAttribute,
  BoxGeometry,
  BufferGeometry,
  Color,
  DirectionalLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  PlaneGeometry,
  ShadowMaterial,
  MeshPhysicalMaterial,
  Vector2,
  Matrix4,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

import type { Crate } from '../lib/crates'
import { pushAir } from '../lib/air'
import { atRest, springStep, type Spring, type SpringFeel } from '../lib/spring'
import { createStage } from './stage'
import { texture } from './studio'

export interface CrateLayout {
  crates: Crate[]
  /** Tampo em que as caixas se apoiam: entra para o fundo a partir desta linha. */
  floors: { left: number; right: number; y: number }[]
  /** Linhas tracejadas do mínimo. */
  marks: { left: number; right: number; y: number }[]
}

interface CrateOptions {
  /** `grow` cresce da linha do zero; `drop` cai do alto e quica. */
  enter: 'grow' | 'drop'
  depth: number
  /** Folga da tela em volta da área medida, para a profundidade aparecer inteira. */
  pad: { left: number; right: number; top: number; bottom: number }
}

const COLORS: Record<Crate['color'], string> = {
  in: '#5b8cff',
  out: '#1fb39c',
  low: '#ff8440',
  ok: '#4f7be0',
}
/** Cor do painel: as caixas fora do dia escolhido recuam em direção a ela. */
const SHEET = new Color('#16213a')
const FEEL: SpringFeel = { response: 0.52, damping: 0.66 }
const SLIDE: SpringFeel = { response: 0.45, damping: 0.9 }
const SOFT: SpringFeel = { response: 0.4, damping: 0.8 }
/** Raio da quina, em pixels. */
const EDGE = 2.5

const spring = (value: number): Spring => ({ value, velocity: 0 })

// Molde de quina arredondada: esticar move os vértices, sem deformar a quina.
const MOLD = new RoundedBoxGeometry(EDGE * 2, EDGE * 2, EDGE * 2, 2, EDGE)
const moldPoints = MOLD.getAttribute('position')

function stretch(geometry: BufferGeometry, width: number, height: number, depth: number) {
  const points = geometry.getAttribute('position') as BufferAttribute
  const size = [width, height, depth]
  for (let index = 0; index < points.count; index++) {
    for (let axis = 0; axis < 3; axis++) {
      const at = moldPoints.getComponent(index, axis)
      const half = size[axis]! / 2
      points.setComponent(
        index,
        axis,
        half > EDGE ? at + Math.sign(at) * (half - EDGE) : (at * half) / EDGE,
      )
    }
  }
  points.needsUpdate = true
}

const crateMaterial = (color: Color | string, size: Vector2) =>
  texture(
    new MeshPhysicalMaterial({
      color,
      roughness: 0.46,
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
    }),
    'tote',
    size,
  )

/**
 * Caixas em projeção oblíqua: a face da frente fica sem perspectiva, então a altura dela é a
 * medida exata em pixels. Só a profundidade se inclina, conforme o ponteiro.
 */
export function createCrates(canvas: HTMLCanvasElement, options: CrateOptions) {
  const { pad } = options
  const camera = new OrthographicCamera()
  const stage = createStage(canvas, { camera, resize, frame, environment: 0.6 })
  const { scene } = stage
  let width = 1
  let height = 1

  const sun = new DirectionalLight('#ffffff', 2.3)
  sun.castShadow = true
  const detail = matchMedia('(pointer: coarse)').matches ? 1024 : 2048
  sun.shadow.mapSize.set(detail, detail)
  sun.shadow.radius = 4
  sun.shadow.normalBias = 0.6
  scene.add(sun, sun.target)
  const wall = new Mesh(new PlaneGeometry(1, 1), new ShadowMaterial({ opacity: 0.42 }))
  wall.receiveShadow = true
  scene.add(wall)
  // Compila o material das caixas antes de elas chegarem, para a queda não engasgar.
  const sample = new Mesh(MOLD.clone(), crateMaterial('#ffffff', new Vector2(1, 1)))
  sample.castShadow = sample.receiveShadow = true
  sample.visible = false
  scene.add(sample)
  const wood = new MeshStandardMaterial({ color: '#33486f', roughness: 0.8 })
  const chalk = new MeshBasicMaterial({ color: '#eef3ff', toneMapped: false })
  const slab = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const dash = new BoxGeometry(1, 1, 1)
  let fixtures: Mesh[] = []

  interface Actor {
    crate: Crate
    mesh: Mesh<BufferGeometry, MeshStandardMaterial>
    /** Frente em pixels, lida pelo relevo da caixa. */
    totem: Vector2
    left: Spring
    width: Spring
    /** Borda apoiada: a linha do zero no gráfico, a caixa de baixo na pilha. */
    base: Spring
    size: Spring
    depth: Spring
    lift: number
    fall: number
    wait: number
    color: Color
    gone: number
    drawn: string
  }
  const actors = new Map<string, Actor>()
  const leaving: Actor[] = []
  const lean = { x: spring(0.5), y: spring(0.5) }
  const aim = { x: 0.5, y: 0.5 }
  let pointer: number | null = null
  let active = -1
  let first = true

  /** Barra fina fica rasa: a profundidade nunca engole a medida. */
  const depthOf = (crate: Crate) => Math.min(options.depth, crate.width * 1.25)
  const baseOf = (crate: Crate) => (crate.hangs ? crate.bottom + crate.height : crate.bottom)

  function resize(nextWidth: number, nextHeight: number) {
    width = nextWidth
    height = nextHeight
    wall.scale.set(width * 2, height * 2, 1)
    wall.position.set(width / 2, height / 2, wall.position.z || -options.depth)
    const light = sun.shadow.camera
    const reach = Math.hypot(width, height) / 2 + 40
    Object.assign(light, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      near: 1,
      far: 4000,
    })
    light.updateProjectionMatrix()
    sun.target.position.set(width / 2, height / 2, 0)
    sun.position.set(width / 2 - 420, height / 2 + 760, 1100)
  }

  const shaded = new Color()
  const shear = new Matrix4()
  function project() {
    Object.assign(camera, {
      left: -pad.left,
      right: width - pad.left,
      bottom: -pad.bottom,
      top: height - pad.bottom,
      near: -2000,
      far: 2000,
    })
    camera.updateProjectionMatrix()
    shear.set(1, 0, -lean.x.value, 0, 0, 1, -lean.y.value, 0, 0, 0, 1, 0, 0, 0, 0, 1)
    camera.projectionMatrix.multiply(shear)
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  }

  function add(crate: Crate, order: number): Actor {
    const totem = new Vector2()
    // Tons levemente diferentes para cada caixa se destacar da vizinha.
    const color = new Color(COLORS[crate.color]).offsetHSL(
      0,
      0,
      options.enter === 'drop' ? ((order * 7) % 5) * 0.012 - 0.024 : 0,
    )
    const mesh = new Mesh(
      MOLD.clone(),
      crateMaterial(color, totem),
    )
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    scene.add(mesh)
    const drop = options.enter === 'drop'
    return {
      crate,
      mesh,
      totem,
      color,
      left: spring(crate.left),
      width: spring(crate.width),
      base: spring(baseOf(crate)),
      size: spring(drop ? crate.height : 0),
      depth: spring(depthOf(crate)),
      lift: drop ? height + 20 : 0,
      fall: 0,
      wait: first ? crate.column * 0.028 + (drop ? order * 0.016 : 0) : order * 0.035,
      gone: 0,
      drawn: '',
    }
  }

  /** A caixa bate no tampo e levanta pó, que entra na fumaça da página. */
  function dust({ crate }: Actor) {
    const box = canvas.getBoundingClientRect()
    pushAir({
      x: box.left + pad.left + crate.left + crate.width / 2,
      y: box.bottom - pad.bottom - crate.bottom,
      dx: 0,
      dy: -120,
      radius: crate.width * 0.5,
      smoke: 0.22,
    })
  }

  function frame(dt: number) {
    let moving = false
    const settle = (item: Spring, target: number, feel: SpringFeel) => {
      if (atRest(item, target)) return
      springStep(item, target, dt, feel)
      moving = true
    }
    settle(lean.x, aim.x, SLIDE)
    settle(lean.y, aim.y, SLIDE)
    project()

    const chosen = active >= 0 && [...actors.values()].some(({ crate }) => crate.column === active)
    for (const actor of actors.values()) {
      const { crate } = actor
      if (actor.wait > 0) {
        actor.wait -= dt
        actor.mesh.visible = false
        moving = true
        continue
      }
      actor.mesh.visible = true
      settle(actor.left, crate.left, SLIDE)
      settle(actor.width, crate.width, SLIDE)
      settle(actor.base, baseOf(crate), SLIDE)
      settle(actor.size, crate.height, FEEL)
      // A fileira se aprofunda em volta do ponteiro, como uma onda.
      const middle = crate.left + crate.width / 2
      const near = pointer === null ? 0 : Math.exp(-(((middle - pointer) / 70) ** 2))
      settle(actor.depth, depthOf(crate) * (1 + near * 0.55), SOFT)
      if (actor.lift > 0 || actor.fall !== 0) {
        actor.fall -= 2600 * dt
        actor.lift += actor.fall * dt
        if (actor.lift <= 0) {
          actor.lift = 0
          if (actor.fall < -500) dust(actor)
          actor.fall = actor.fall < -160 ? -actor.fall * 0.24 : 0
        }
        moving = true
      }
      const faded = chosen && active !== crate.column
      const shade = actor.mesh.material.color
      const before = shade.getHex()
      shade.lerp(
        faded ? shaded.copy(actor.color).lerp(SHEET, 0.55) : actor.color,
        1 - Math.exp(-dt * 14),
      )
      if (shade.getHex() !== before) moving = true
      draw(actor)
    }

    for (let index = leaving.length - 1; index >= 0; index--) {
      const actor = leaving[index]!
      moving = true
      actor.gone += dt
      if (options.enter === 'drop') {
        // Sai por cima e pela frente, na ordem inversa da chegada.
        actor.fall += 2400 * dt
        actor.lift += actor.fall * dt
      } else springStep(actor.size, 0, dt, { response: 0.28, damping: 1 })
      draw(actor)
      if (actor.gone > 0.6) {
        scene.remove(actor.mesh)
        actor.mesh.geometry.dispose()
        actor.mesh.material.dispose()
        leaving.splice(index, 1)
      }
    }
    return moving
  }

  function draw(actor: Actor) {
    const size = Math.max(0.01, actor.size.value)
    const depth = actor.depth.value
    const key = `${actor.width.value.toFixed(2)} ${size.toFixed(2)} ${depth.toFixed(2)}`
    if (key !== actor.drawn) {
      stretch(actor.mesh.geometry, actor.width.value, size, depth)
      actor.totem.set(actor.width.value, size)
      actor.drawn = key
    }
    actor.mesh.position.set(
      actor.left.value + actor.width.value / 2,
      actor.base.value + (actor.crate.hangs ? -size / 2 : size / 2) + actor.lift,
      -depth / 2,
    )
  }

  return {
    update(layout: CrateLayout) {
      const ids = new Set(layout.crates.map((crate) => crate.id))
      for (const [id, actor] of actors) {
        if (ids.has(id)) continue
        actors.delete(id)
        actor.fall = 0
        leaving.push(actor)
      }
      // No gráfico, a linha do zero muda com a escala: as barras vão junto, sem se soltar dela.
      const zero = layout.floors[0]?.y
      if (options.enter === 'grow' && zero !== undefined) {
        for (const actor of [...actors.values(), ...leaving]) {
          actor.base.value = zero
          actor.base.velocity = 0
        }
      }
      let fresh = 0
      layout.crates.forEach((crate) => {
        const actor = actors.get(crate.id)
        if (actor) {
          actor.crate = crate
          actor.color.set(COLORS[crate.color])
        } else actors.set(crate.id, add(crate, fresh++))
      })
      first = false

      for (const mesh of fixtures) scene.remove(mesh)
      fixtures = []
      const depth = Math.max(...layout.crates.map(depthOf), 6) * 1.6
      // Parede logo atrás do tampo: a sombra fica junto da caixa que a faz.
      wall.position.z = -depth - 2
      for (const floor of layout.floors) {
        const mesh = new Mesh(slab, wood)
        mesh.scale.set(floor.right - floor.left, 1, depth)
        mesh.position.set((floor.left + floor.right) / 2, floor.y + 0.2, -depth / 2)
        mesh.receiveShadow = true
        fixtures.push(mesh)
      }
      for (const mark of layout.marks) {
        for (let x = mark.left; x < mark.right; x += 10) {
          const mesh = new Mesh(dash, chalk)
          const length = Math.min(6, mark.right - x)
          mesh.scale.set(length, 2, 1)
          mesh.position.set(x + length / 2, mark.y, 3)
          fixtures.push(mesh)
        }
      }
      if (fixtures.length) scene.add(...fixtures)
      stage.wake()
    },
    /** Ponteiro na área medida, em pixels; `null` quando sai. */
    point(x: number | null, y = 0) {
      pointer = x
      aim.x = x === null ? 0.5 : 0.5 - 0.3 * (x / Math.max(1, width) - 0.5)
      aim.y = x === null ? 0.5 : 0.5 - 0.35 * (y / Math.max(1, height) - 0.5)
      stage.wake()
    },
    highlight(column: number) {
      active = column
      stage.wake()
    },
    start: stage.start,
    dispose() {
      stage.dispose()
      slab.dispose()
      dash.dispose()
    },
  }
}

export type Crates = ReturnType<typeof createCrates>
