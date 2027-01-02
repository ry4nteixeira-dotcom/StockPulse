import {
  Body,
  Box,
  ContactMaterial,
  Cylinder,
  Material as Surface,
  Plane as Ground,
  Vec3,
  World,
  type ContactEquation,
} from 'cannon-es'
import {
  DirectionalLight,
  Mesh,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  ShadowMaterial,
  Vector2,
  Vector3,
  type Group,
  type MeshStandardMaterial,
} from 'three'

import { pushAir } from '../lib/air'
import { createProduct, type ProductName } from './products'
import { createStage } from './stage'

const PX = 100
const FOV = 24
const STEP = 1 / 60
const NAMES: ProductName[] = [
  'tape',
  'bolt',
  'cable',
  'gloves',
  'plug',
  'hinge',
  'glasses',
  'tape',
  'bolt',
  'plug',
  'gloves',
  'socket',
  'hinge',
]

/** Monte de produtos que caem, batem uns nos outros e podem ser agarrados e arremessados. */
export function createPit(canvas: HTMLCanvasElement) {
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 200)
  const stage = createStage(canvas, { camera, resize, frame, environment: 0.95 })
  const { scene } = stage
  let width = 1
  let height = 1

  const sun = new DirectionalLight('#fff6ea', 2.6)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.radius = 4
  sun.shadow.normalBias = 0.03
  scene.add(sun, sun.target)
  const floor = new Mesh(new PlaneGeometry(400, 400), new ShadowMaterial({ opacity: 0.35 }))
  floor.rotation.x = -Math.PI / 2
  const back = new Mesh(new PlaneGeometry(400, 400), new ShadowMaterial({ opacity: 0.2 }))
  back.position.z = -1.5
  floor.receiveShadow = back.receiveShadow = true
  scene.add(floor, back)

  const world = new World({ gravity: new Vec3(0, -16, 0), allowSleep: true })
  const surface = new Surface()
  world.addContactMaterial(
    new ContactMaterial(surface, surface, { friction: 0.45, restitution: 0.32 }),
  )
  const wall = (x: number, y: number, z: number, turnX: number, turnY: number) => {
    const body = new Body({ type: Body.STATIC, material: surface, shape: new Ground() })
    body.quaternion.setFromEuler(turnX, turnY, 0)
    body.position.set(x, y, z)
    world.addBody(body)
    return body
  }
  const ground = wall(0, 0, 0, -Math.PI / 2, 0)
  const left = wall(0, 0, 0, 0, Math.PI / 2)
  const right = wall(0, 0, 0, 0, -Math.PI / 2)
  wall(0, 0, -1.5, 0, 0)
  wall(0, 0, 1.5, 0, Math.PI)

  interface Piece {
    object: Group
    body: Body
    before: Vector3
    beforeTurn: Quaternion
  }
  const pieces: Piece[] = []
  let waiting: Piece[] = []
  let clock = 0
  let poured = false

  function resize(nextWidth: number, nextHeight: number) {
    width = nextWidth
    height = nextHeight
    camera.aspect = width / height
    camera.position.z = height / PX / 2 / Math.tan((FOV * Math.PI) / 360)
    camera.updateProjectionMatrix()
    const half = width / PX / 2
    const low = -height / PX / 2 + 0.25
    floor.position.y = low
    ground.position.y = low
    left.position.x = -half
    right.position.x = half
    const reach = Math.max(half, height / PX / 2) + 1
    Object.assign(sun.shadow.camera, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      near: 1,
      far: 60,
    })
    sun.shadow.camera.updateProjectionMatrix()
    sun.position.set(-4, 14, 10)
    for (const piece of pieces) piece.body.wakeUp()
  }

  function make() {
    const small = width < 640
    const unit = small ? 1.05 : 1.75
    const count = small ? 13 : Math.min(26, Math.round(width / 58))
    for (let index = 0; index < count; index++) {
      const product = createProduct(NAMES[index % NAMES.length]!)
      // Luva azul some no bloco azul: aqui ela é branca.
      if (product.name === 'gloves') {
        product.object.traverse((part) => {
          if (part instanceof Mesh) (part.material as MeshStandardMaterial).color.set('#e8eefb')
        })
      }
      // Tamanho próximo do real entre eles: bucha e parafuso são as peças miúdas.
      const scale =
        unit *
        ({ plug: 0.62, bolt: 0.85, cable: 1.25, tape: 0.95, hinge: 0.85 }[product.name as string] ??
          1)
      product.object.scale.setScalar(scale)
      const { x, y, z } = product.size.clone().multiplyScalar(scale / 2)
      const round = product.name === 'tape' || product.name === 'cable'
      const body = new Body({
        mass: 0.4 + x * y * z * 6,
        material: surface,
        shape: round ? new Cylinder(x, x, y * 2, 14) : new Box(new Vec3(x, y, z)),
        linearDamping: 0.08,
        angularDamping: 0.18,
        allowSleep: true,
        sleepSpeedLimit: 0.25,
        sleepTimeLimit: 0.6,
      })
      // Batida forte levanta fumaça no lugar do choque.
      body.addEventListener('collide', (event: { contact: ContactEquation }) => {
        const impact = Math.abs(event.contact.getImpactVelocityAlongNormal())
        if (impact < 2.5) return
        const box = canvas.getBoundingClientRect()
        pushAir({
          x: box.left + box.width / 2 + body.position.x * PX,
          y: box.top + box.height / 2 - body.position.y * PX,
          dx: body.velocity.x * 60,
          dy: -impact * 40,
          radius: 60,
          smoke: Math.min(0.6, impact * 0.06),
        })
      })
      const spread = width / PX / 2 - 1
      body.position.set(
        Math.sin(index * 2.4) * spread,
        height / PX / 2 + 1.6,
        ((index % 3) - 1) * 0.35,
      )
      body.quaternion.setFromEuler(index * 1.3, index * 0.7, index * 2.1)
      body.angularVelocity.set(Math.sin(index) * 4, Math.cos(index) * 3, Math.sin(index * 3) * 4)
      waiting.push({
        object: product.object,
        body,
        before: new Vector3(),
        beforeTurn: new Quaternion(),
      })
    }
  }

  const ray = new Raycaster()
  let held: { piece: Piece; plane: Plane; offset: Vector3; target: Vector3 } | null = null
  const aim = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    ray.setFromCamera(
      new Vector2(
        ((event.clientX - box.left) / box.width) * 2 - 1,
        1 - ((event.clientY - box.top) / box.height) * 2,
      ),
      camera,
    )
  }
  const pick = () => {
    for (const hit of ray.intersectObjects(
      pieces.map((piece) => piece.object),
      true,
    )) {
      const piece = pieces.find(({ object }) => object.getObjectById(hit.object.id))
      if (piece) return piece
    }
    return undefined
  }

  const middle = new Vector3()
  /** Para o cursor basta a esfera de cada peça; o toque continua testando a forma exata. */
  const hovers = () =>
    pieces.some(
      ({ object, body }) =>
        ray.ray.distanceSqToPoint(middle.copy(object.position)) < (body.boundingRadius * 0.7) ** 2,
    )

  let owed = 0
  function frame(dt: number) {
    clock += dt
    while (waiting.length && clock > 0.11) {
      clock -= 0.11
      const piece = waiting.shift()!
      world.addBody(piece.body)
      piece.before.copy(piece.body.position as unknown as Vector3)
      scene.add(piece.object)
      pieces.push(piece)
    }
    owed += dt
    while (owed >= STEP) {
      owed -= STEP
      for (const { body, before, beforeTurn } of pieces) {
        before.copy(body.position as unknown as Vector3)
        beforeTurn.copy(body.quaternion as unknown as Quaternion)
      }
      if (held) {
        const { body } = held.piece
        body.wakeUp()
        // Mola até a mão: ao soltar, a velocidade do gesto continua no objeto.
        for (const axis of ['x', 'y', 'z'] as const) {
          body.velocity[axis] +=
            (260 * (held.target[axis] - body.position[axis]) - 26 * body.velocity[axis]) * STEP
        }
        body.velocity.y += 16 * STEP
        body.angularVelocity.scale(0.94, body.angularVelocity)
      }
      world.step(STEP)
    }
    const blend = owed / STEP
    const turn = new Quaternion()
    let moving = waiting.length > 0 || held !== null
    for (const { object, body, before, beforeTurn } of pieces) {
      object.position.lerpVectors(before, body.position as unknown as Vector3, blend)
      object.quaternion.slerpQuaternions(
        beforeTurn,
        turn.copy(body.quaternion as unknown as Quaternion),
        blend,
      )
      if (body.sleepState !== Body.SLEEPING) moving = true
    }
    return moving
  }

  return {
    pour() {
      if (poured) return
      poured = true
      make()
      stage.wake()
    },
    press(event: PointerEvent) {
      aim(event)
      const piece = pick()
      if (!piece) return false
      const at = new Vector3().copy(piece.body.position as unknown as Vector3)
      const plane = new Plane(new Vector3(0, 0, 1), -at.z)
      const point = ray.ray.intersectPlane(plane, new Vector3())
      if (!point) return false
      held = { piece, plane, offset: at.clone().sub(point), target: at }
      stage.wake()
      return true
    },
    move(event: PointerEvent) {
      aim(event)
      if (!held) return event.pointerType === 'mouse' && hovers()
      const point = ray.ray.intersectPlane(held.plane, new Vector3())
      if (point) held.target.copy(point.add(held.offset))
      return true
    },
    release() {
      held = null
    },
    start: stage.start,
    dispose() {
      waiting = []
      stage.dispose()
    },
  }
}
