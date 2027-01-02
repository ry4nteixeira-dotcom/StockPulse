import {
  Body,
  ContactMaterial,
  Material as Surface,
  Quaternion as Turn,
  Sphere,
  Vec3,
  World,
} from 'cannon-es'
import {
  Box3,
  BoxGeometry,
  DirectionalLight,
  EdgesGeometry,
  Euler,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  ShadowMaterial,
  Vector2,
  Vector3,
} from 'three'

import { pushAir } from '../lib/air'
import { createProduct, REST, type ProductName } from './products'
import { createStage } from './stage'

/** Posição solta: centro em fração da tela, maior lado em fração do menor lado dela. */
export interface Float {
  x: number
  y: number
  size: number
  depth: number
}

export interface HeroItem {
  name: ProductName
  wide: Float
  tall: Float
}

/** Vão da prateleira medido no HTML, em pixels a partir do canto da tela. */
export interface Slot {
  x: number
  bottom: number
  width: number
  height: number
}

export interface BoardRect {
  left: number
  right: number
  top: number
  height: number
}

/** O que o roteiro da rolagem controla, de 0 a 1. */
export interface HeroState {
  docked: number[]
  fall: number
  boards: number
}

const PX = 100
const FOV = 28
/** Peças miúdas que só existem na abertura: caem quando a prateleira chega. */
const PARTS: [ProductName, Float, Float][] = [
  ['bolt', { x: 0.42, y: 0.07, size: 0.05, depth: -3 }, { x: 0.3, y: 0.12, size: 0.07, depth: -3 }],
  [
    'plug',
    { x: 0.2, y: 0.55, size: 0.055, depth: -3.5 },
    { x: 0.05, y: 0.28, size: 0.07, depth: -3 },
  ],
  [
    'bolt',
    { x: 0.8, y: 0.5, size: 0.055, depth: -2.5 },
    { x: 0.62, y: 0.1, size: 0.06, depth: -4 },
  ],
  ['plug', { x: 0.6, y: 0.94, size: 0.06, depth: -2 }, { x: 0.56, y: 0.96, size: 0.08, depth: -2 }],
  [
    'bolt',
    { x: 0.17, y: 0.07, size: 0.055, depth: -4 },
    { x: 0.06, y: 0.76, size: 0.07, depth: -3 },
  ],
  [
    'plug',
    { x: 0.93, y: 0.07, size: 0.05, depth: -4 },
    { x: 0.96, y: 0.84, size: 0.07, depth: -3 },
  ],
  ['bolt', { x: 0.47, y: 0.96, size: 0.05, depth: -3 }, { x: 0.16, y: 0.79, size: 0.06, depth: -3 }],
]

const UPRIGHT = new Quaternion()
const mix = (a: number, b: number, t: number) => a + (b - a) * t

export function createHero(canvas: HTMLCanvasElement, items: HeroItem[], state: HeroState) {
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 120)
  let width = 1
  let height = 1
  let slots: Slot[] = []
  let boards: BoardRect[] = []
  let time = 0
  let born = -1
  let paused = false

  const coarse = matchMedia('(pointer: coarse)').matches

  const stage = createStage(canvas, { camera, resize, frame, environment: 0.85 })
  const { scene } = stage

  const sun = new DirectionalLight('#fff6ea', 2.6)
  sun.castShadow = true
  sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048)
  sun.shadow.radius = 5
  sun.shadow.normalBias = 0.03
  const rim = new DirectionalLight('#7ea6ff', 3)
  rim.position.set(6, -2, -5)
  scene.add(sun, sun.target, rim)

  // A parede do fundo só aparece pela sombra que recebe.
  const wall = new Mesh(new PlaneGeometry(200, 200), new ShadowMaterial({ opacity: 0 }))
  wall.position.z = -0.72
  wall.receiveShadow = true
  scene.add(wall)
  // Prateleira de vidro: a fumaça aparece através dela e a borda acende.
  const glass = new MeshPhysicalMaterial({
    color: '#8fb2f5',
    roughness: 0.08,
    transparent: true,
    opacity: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
  })
  const edges = new EdgesGeometry(new BoxGeometry(1, 1, 1))
  const lit = new LineBasicMaterial({ color: '#dce8ff', transparent: true, opacity: 0.6 })
  const planks: Mesh[] = []

  const world = new World({ gravity: new Vec3(0, 0, 0), allowSleep: false })
  const surface = new Surface()
  world.addContactMaterial(
    new ContactMaterial(surface, surface, { friction: 0.35, restitution: 0.55 }),
  )

  const actors = [
    ...items.map((item, index) => ({ name: item.name, wide: item.wide, tall: item.tall, index })),
    ...PARTS.map(([name, wide, tall]) => ({ name, wide, tall, index: -1 })),
  ].map((entry, order) => {
    const product = createProduct(entry.name)
    const rest = new Quaternion().setFromEuler(new Euler(...REST[entry.name]))
    // Caixa do produto já na pose de descanso, para apoiá-lo na tábua.
    product.object.quaternion.copy(rest)
    const bounds = new Box3().setFromObject(product.object, true)
    const holder = new Group().add(product.object)
    product.object.quaternion.identity()
    scene.add(holder)
    const sphere = new Sphere(0.4)
    const body = new Body({ mass: 1, material: surface, linearDamping: 0.05, angularDamping: 0.1 })
    body.addShape(sphere)
    world.addBody(body)
    return {
      ...entry,
      order,
      holder,
      object: product.object,
      body,
      sphere,
      rest,
      extent: bounds.getSize(new Vector3()),
      middle: bounds.getCenter(new Vector3()),
      tilt: new Quaternion().setFromEuler(
        new Euler(
          0.5 * Math.sin(order * 7),
          0.7 * Math.sin(order * 3 + 1),
          0.55 * Math.sin(order * 5 + 2),
        ),
      ),
      home: new Vector3(),
      dock: new Vector3(),
      looseScale: 1,
      dockScale: 1,
      before: new Vector3(),
      beforeTurn: new Quaternion(),
      landed: false,
    }
  })
  type Actor = (typeof actors)[number]

  const toWorld = (x: number, y: number) =>
    new Vector3((x - width / 2) / PX, (height / 2 - y) / PX, 0)

  function layout() {
    const distance = height / PX / 2 / Math.tan((FOV * Math.PI) / 360)
    const tall = width < height
    // Em celular baixo o título ocupa quase tudo: os produtos encolhem para não cobri-lo.
    const fit = tall ? Math.min(1, height / 844) : 1
    for (const actor of actors) {
      const float = tall ? actor.tall : actor.wide
      const shrink = (distance - float.depth) / distance
      actor.home
        .copy(toWorld(float.x * width, float.y * height))
        .multiplyScalar(shrink)
        .setZ(float.depth)
      actor.looseScale = (fit * float.size * Math.min(width, height) * shrink) / PX
      const slot = slots[actor.index]
      if (slot) {
        actor.dockScale =
          Math.min(slot.height / actor.extent.y, (slot.width * 0.92) / actor.extent.x) / PX
        actor.dock
          .copy(toWorld(slot.x, slot.bottom))
          .add(
            new Vector3(
              -actor.middle.x,
              actor.extent.y / 2 - actor.middle.y,
              -actor.middle.z,
            ).multiplyScalar(actor.dockScale),
          )
      }
      actor.sphere.radius = actor.looseScale * 0.43
      actor.body.updateBoundingRadius()
    }
    boards.forEach((rect, index) => {
      const plank = (planks[index] ??= new Mesh(new BoxGeometry(1, 1, 1), glass))
      if (!plank.parent) {
        plank.receiveShadow = plank.castShadow = true
        plank.add(new LineSegments(edges, lit))
        scene.add(plank)
      }
      plank.scale.set((rect.right - rect.left) / PX, rect.height / PX, 1.1)
      plank.userData.home = toWorld((rect.left + rect.right) / 2, rect.top + rect.height / 2).setZ(
        -0.15,
      )
    })
    const reach = Math.max(width, height) / PX / 2 + 1
    Object.assign(sun.shadow.camera, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      near: 1,
      far: 40,
    })
    sun.shadow.camera.updateProjectionMatrix()
    sun.position.set(-3, 6, 14)
  }

  function resize(nextWidth: number, nextHeight: number) {
    width = nextWidth
    height = nextHeight
    camera.aspect = width / height
    camera.position.z = height / PX / 2 / Math.tan((FOV * Math.PI) / 360)
    camera.updateProjectionMatrix()
    layout()
  }

  // Ponteiro: vento que empurra, mão que agarra.
  const ray = new Raycaster()
  const pointer = { at: new Vector2(9, 9), speed: new Vector2(), stamp: 0 }
  let held: { actor: Actor; plane: Plane; offset: Vector3; target: Vector3 } | null = null
  let scrollKick = 0

  const aim = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    const next = new Vector2(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      1 - ((event.clientY - box.top) / box.height) * 2,
    )
    const elapsed = Math.max(8, event.timeStamp - pointer.stamp) / 1000
    if (pointer.at.x < 2) {
      const moved = next.clone().sub(pointer.at).divideScalar(elapsed)
      pointer.speed.lerp(moved.set(moved.x * width, moved.y * height).divideScalar(2 * PX), 0.5)
    }
    pointer.at.copy(next)
    pointer.stamp = event.timeStamp
    ray.setFromCamera(next, camera)
  }

  const pick = () => {
    const hit = ray.intersectObjects(
      actors.map((actor) => actor.holder),
      true,
    )[0]
    return (
      hit &&
      actors.find((actor) => {
        let node = hit.object as { parent: unknown } | null
        while (node && node !== actor.holder) node = node.parent as { parent: unknown } | null
        return node === actor.holder
      })
    )
  }

  const middle = new Vector3()
  /** Basta a esfera de cada produto: testar todos os triângulos a cada movimento custa caro. */
  const hovers = () =>
    actors.some(({ holder, extent }) => {
      const reach = (Math.max(extent.x, extent.y) / 2) * holder.scale.x
      return holder.visible && ray.ray.distanceSqToPoint(middle.copy(holder.position)) < reach ** 2
    })

  function press(event: PointerEvent) {
    aim(event)
    pointer.speed.set(0, 0)
    const actor = pick()
    if (!actor) return false
    const at = new Vector3().copy(actor.body.position as unknown as Vector3)
    const plane = new Plane(new Vector3(0, 0, 1), -at.z)
    const point = ray.ray.intersectPlane(plane, new Vector3())
    if (!point) return false
    held = { actor, plane, offset: at.clone().sub(point), target: at }
    stage.wake()
    return true
  }

  function move(event: PointerEvent) {
    aim(event)
    if (held) {
      const point = ray.ray.intersectPlane(held.plane, new Vector3())
      if (point) held.target.copy(point.add(held.offset))
    }
    stage.wake()
    return held !== null || (event.pointerType === 'mouse' && hovers())
  }

  function release() {
    held = null
  }

  const goal = new Vector3()
  const facing = new Quaternion()
  const error = new Quaternion()
  const euler = new Euler()

  function steer(actor: Actor, dt: number) {
    const { body } = actor
    const docked = actor.index < 0 ? 0 : (state.docked[actor.index] ?? 0)
    const falling = actor.index < 0 ? state.fall : 0
    const grabbed = held?.actor === actor

    const sway = paused ? 0 : 1 - docked
    const phase = actor.order * 1.7
    goal.copy(actor.home)
    goal.x += sway * 0.22 * Math.sin(time * 0.55 + phase)
    goal.y += sway * 0.3 * Math.sin(time * 0.72 + phase * 1.3)
    goal.lerp(actor.dock, docked)
    // O caminho até o vão faz um arco em direção a quem olha.
    goal.z += Math.sin(docked * Math.PI) * 1.6

    let stiffness = mix(5, 130, docked * docked)
    let drag = 2 * Math.sqrt(stiffness) * mix(0.42, 0.78, docked)
    if (falling > 0) {
      stiffness *= 1 - Math.min(1, falling * 4)
      body.velocity.y -= 16 * falling * dt
      if (body.position.y < -height / PX) {
        body.position.y = -height / PX
        body.velocity.setZero()
      }
      drag *= 1 - Math.min(0.95, falling * 4)
    }
    if (grabbed) {
      goal.copy(held!.target)
      stiffness = 320
      drag = 30
    }
    body.velocity.x += (stiffness * (goal.x - body.position.x) - drag * body.velocity.x) * dt
    body.velocity.y += (stiffness * (goal.y - body.position.y) - drag * body.velocity.y) * dt
    body.velocity.z += (stiffness * (goal.z - body.position.z) - drag * body.velocity.z) * dt

    // A rotação também é uma mola: quem leva um empurrão gira e volta a se mostrar.
    euler.set(
      sway * 0.4 * Math.sin(time * 0.43 + phase),
      sway * 0.6 * Math.sin(time * 0.36 + phase * 2),
      sway * 0.22 * Math.sin(time * 0.5 + phase),
    )
    facing.setFromEuler(euler).multiply(actor.rest)
    facing.multiply(error.copy(actor.tilt).slerp(UPRIGHT, docked))
    error
      .copy(body.quaternion as unknown as Quaternion)
      .invert()
      .premultiply(facing)
    if (error.w < 0) error.set(-error.x, -error.y, -error.z, -error.w)
    const twist = mix(3.2, 110, docked * docked) * (1 - Math.min(1, falling * 4))
    const brake = 2 * Math.sqrt(twist) * mix(0.3, 0.7, docked)
    body.angularVelocity.x += (twist * 2 * error.x - brake * body.angularVelocity.x) * dt
    body.angularVelocity.y += (twist * 2 * error.y - brake * body.angularVelocity.y) * dt
    body.angularVelocity.z += (twist * 2 * error.z - brake * body.angularVelocity.z) * dt

    // Encaixados não se batem mais: só os soltos colidem.
    body.collisionFilterMask = docked > 0.04 || falling > 0.02 ? 0 : 1
  }

  const near = new Vector3()
  function blow(actor: Actor, dt: number) {
    if (held || pointer.at.x > 2 || pointer.speed.lengthSq() < 0.01) return
    near.copy(actor.body.position as unknown as Vector3)
    const reach = actor.sphere.radius + 0.9
    const distance = Math.sqrt(ray.ray.distanceSqToPoint(near))
    if (distance > reach) return
    const docked = actor.index < 0 ? 0 : (state.docked[actor.index] ?? 0)
    const force = (1 - distance / reach) * 9 * (1 - docked * 0.6) * dt
    const vx = Math.max(-14, Math.min(14, pointer.speed.x))
    const vy = Math.max(-14, Math.min(14, pointer.speed.y))
    actor.body.velocity.x += vx * force
    actor.body.velocity.y += vy * force
    actor.body.angularVelocity.x -= vy * force * 0.9
    actor.body.angularVelocity.y += vx * force * 0.9
    actor.body.angularVelocity.z -= vx * force * 0.3
  }

  const seen = new Vector3()
  /** Quem passa arrasta a fumaça; quem chega à tábua levanta pó. */
  function stir(actor: Actor, box: DOMRect) {
    const docked = actor.index < 0 ? 0 : (state.docked[actor.index] ?? 0)
    const { x, y } = actor.body.velocity
    const speed = Math.hypot(x, y)
    const landed = docked > 0.97
    const puff = landed && !actor.landed
    actor.landed = landed
    if (!puff && (landed || speed < 0.5)) return
    seen.copy(actor.holder.position).project(camera)
    const size = actor.holder.scale.x * PX
    pushAir({
      x: box.left + ((seen.x + 1) / 2) * box.width,
      y: box.top + ((1 - seen.y) / 2) * box.height + (puff ? size * 0.45 : 0),
      dx: puff ? 0 : x * PX * 0.9,
      dy: puff ? -160 : -y * PX * 0.9,
      radius: size * (puff ? 0.7 : 0.42),
      smoke: puff ? 0.7 : Math.min(0.06, speed * 0.008),
    })
  }

  /** Solto, flutua sempre; encaixado e parado, não precisa de novo quadro. */
  function restless(actor: Actor) {
    if (!actor.holder.visible) return false
    const docked = actor.index < 0 ? 0 : (state.docked[actor.index] ?? 0)
    const { velocity, angularVelocity } = actor.body
    return (
      held !== null ||
      (docked < 1 && !paused) ||
      velocity.lengthSquared() > 1e-5 ||
      angularVelocity.lengthSquared() > 1e-5
    )
  }

  const STEP = 1 / 60
  let owed = 0

  function frame(dt: number) {
    if (born < 0) {
      if (dt === 0) {
        // Antes do primeiro quadro: todos fora da tela, de onde vão chegar.
        for (const actor of actors) {
          const out = actor.home.clone().setZ(0).normalize().multiplyScalar(4)
          actor.body.position.set(
            actor.home.x * 1.9 + out.x,
            actor.home.y * 1.9 + out.y,
            actor.home.z + 3,
          )
          actor.body.quaternion.copy(new Turn().setFromEuler(actor.order, actor.order * 2, 0))
          actor.before.copy(actor.body.position as unknown as Vector3)
        }
      } else born = 0
    }
    time += dt
    owed += dt
    while (owed >= STEP) {
      owed -= STEP
      for (const actor of actors) {
        actor.before.copy(actor.body.position as unknown as Vector3)
        actor.beforeTurn.copy(actor.body.quaternion as unknown as Quaternion)
        steer(actor, STEP)
        blow(actor, STEP)
        const docked = actor.index < 0 ? 0 : (state.docked[actor.index] ?? 0)
        // A rolagem arrasta os soltos, cada um conforme a distância.
        actor.body.velocity.y += scrollKick * (1 - docked) * (1 + actor.home.z * 0.12)
        actor.body.angularVelocity.x += scrollKick * (1 - docked) * 0.5
      }
      scrollKick = 0
      pointer.speed.multiplyScalar(0.88)
      world.step(STEP)
    }
    const blend = owed / STEP
    for (const actor of actors) {
      actor.holder.position.lerpVectors(
        actor.before,
        actor.body.position as unknown as Vector3,
        blend,
      )
      // `slerp` lê campos internos do Quaternion do three: o do cannon precisa ser copiado antes.
      error.copy(actor.body.quaternion as unknown as Quaternion)
      actor.holder.quaternion.slerpQuaternions(actor.beforeTurn, error, blend)
      const docked = actor.index < 0 ? 0 : (state.docked[actor.index] ?? 0)
      actor.holder.scale.setScalar(mix(actor.looseScale, actor.dockScale, docked))
    }
    if (dt > 0) {
      const box = canvas.getBoundingClientRect()
      for (const actor of actors) stir(actor, box)
    }
    const bottom = -height / PX
    for (const actor of actors) {
      actor.holder.visible = actor.index >= 0 || state.fall === 0 || actor.body.position.y > bottom
    }
    planks.forEach((plank, index) => {
      const home = plank.userData.home as Vector3
      const late = Math.min(1, Math.max(0, state.boards * 1.5 - index * (0.5 / planks.length)))
      plank.position.copy(home)
      plank.position.x += (1 - late) * (index % 2 ? 1 : -1) * ((width / PX) * 1.1)
      plank.visible = late > 0
    })
    wall.material.opacity = 0.34 * state.boards
    // Sem prateleira onde a sombra cair, poupa a segunda passada de desenho.
    sun.shadow.autoUpdate = state.boards > 0
    return actors.some(restless)
  }

  return {
    press,
    move,
    release,
    leave: () => pointer.at.set(9, 9),
    /** Velocidade da rolagem, em telas por segundo. */
    scrolled: (speed: number) => {
      scrollKick = Math.max(-2.5, Math.min(2.5, speed * 0.5))
    },
    /** A rolagem mudou o roteiro. */
    wake: stage.wake,
    pause: (value: boolean) => {
      paused = value
      stage.wake()
    },
    place(nextSlots: Slot[], nextBoards: BoardRect[]) {
      slots = nextSlots
      boards = nextBoards
      layout()
    },
    start: stage.start,
    dispose: stage.dispose,
  }
}
