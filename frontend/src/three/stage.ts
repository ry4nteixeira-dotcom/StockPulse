import {
  NeutralToneMapping,
  PMREMGenerator,
  Scene,
  WebGLRenderer,
  type Camera,
  type Material,
  type Mesh,
  type Texture,
} from 'three'

import { requireGraphics } from '../lib/graphics'
import { createStudio } from './studio'

export interface StageOptions {
  /** Recebe o tamanho em pixels a cada mudança. */
  resize: (width: number, height: number) => void
  /** Avança `dt` segundos e diz se ainda há movimento; parado, nada é desenhado. */
  frame: (dt: number) => boolean
  camera: Camera
  environment?: number
}

/**
 * Tela 3D transparente que só trabalha quando está visível e algo se move.
 * Lança erro sem WebGL ou sem placa de vídeo; quem chama mostra a versão em HTML.
 */
export function createStage(canvas: HTMLCanvasElement, options: StageOptions) {
  requireGraphics()
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.75 : 2),
  )
  renderer.toneMapping = NeutralToneMapping
  renderer.shadowMap.enabled = true

  const scene = new Scene()
  const generator = new PMREMGenerator(renderer)
  const studio = createStudio()
  const environment = generator.fromScene(studio.scene, 0.015)
  scene.environment = environment.texture
  scene.environmentIntensity = options.environment ?? 0.55
  studio.dispose()
  generator.dispose()

  let visible = false
  let running = false
  let last = 0

  const loop = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.1)
    last = now
    const moving = options.frame(dt)
    renderer.render(scene, options.camera)
    if (!moving) stop()
  }
  const stop = () => {
    running = false
    renderer.setAnimationLoop(null)
  }
  /** Volta a desenhar: chame sempre que algo mudar. */
  const wake = () => {
    if (running || !visible) return
    running = true
    last = performance.now()
    renderer.setAnimationLoop(loop)
  }

  const sizes = new ResizeObserver(() => {
    const { clientWidth, clientHeight } = canvas
    if (!clientWidth || !clientHeight) return
    renderer.setSize(clientWidth, clientHeight, false)
    options.resize(clientWidth, clientHeight)
    // O redimensionamento limpa a tela; redesenha já, sem piscar.
    options.frame(0)
    renderer.render(scene, options.camera)
    wake()
  })
  const views = new IntersectionObserver(
    ([entry]) => {
      visible = entry!.isIntersecting
      if (visible) wake()
      else stop()
    },
    { rootMargin: '80px' },
  )

  return {
    scene,
    wake,
    start() {
      sizes.observe(canvas)
      views.observe(canvas)
    },
    dispose() {
      stop()
      sizes.disconnect()
      views.disconnect()
      scene.traverse((object) => {
        const mesh = object as Mesh
        mesh.geometry?.dispose()
        for (const material of [mesh.material ?? []].flat() as Material[]) {
          ;(material as Material & { map?: Texture | null }).map?.dispose()
          material.dispose()
        }
      })
      environment.dispose()
      renderer.dispose()
    },
  }
}

export type Stage = ReturnType<typeof createStage>
