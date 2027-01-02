import { drainAir, MAX_GUSTS, pushAir, readAir, watchAir, type Gust } from '../lib/air'
import { requireGraphics } from '../lib/graphics'

/*
 * Fumaça por simulação de fluido na placa de vídeo: um campo de velocidade sem divergência
 * carrega a densidade, com redemoinhos reforçados. WebGL 2 puro, sem o Three.js.
 */

const QUAD = `#version 300 es
in vec2 corner; out vec2 uv;
void main() { uv = corner * .5 + .5; gl_Position = vec4(corner, 0., 1.); }`

const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 uv; out vec4 result;
uniform vec2 texel; uniform float aspect, dt;
`

const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(127.34, 311.7)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float fbm(vec2 p) {
  float sum = 0., size = .5;
  for (int i = 0; i < 5; i++) { sum += size * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; size *= .5; }
  return sum;
}
`

const SHADERS = {
  /** Estado inicial já com volutas, para a tela não nascer vazia. */
  seed: `${NOISE}
uniform float wantsFlow;
float potential(vec2 p) { return fbm(p * 2.2 + 7.) ; }
void main() {
  vec2 p = vec2(uv.x * aspect, uv.y);
  if (wantsFlow > .5) {
    float e = .01;
    result = vec4(potential(p + vec2(0, e)) - potential(p - vec2(0, e)), potential(p - vec2(e, 0)) - potential(p + vec2(e, 0)), 0, 1) / (2. * e) * .09;
    return;
  }
  vec2 warp = vec2(fbm(p * 1.7), fbm(p * 1.7 + 9.));
  float body = fbm(p * 1.5 + warp * 2.4);
  result = vec4(smoothstep(.42, .78, body) * mix(1.1, .35, uv.y), 0, 0, 1);
}`,
  advect: `
uniform sampler2D flow, source; uniform float keep;
void main() { result = texture(source, uv - dt * texture(flow, uv).xy * vec2(1. / aspect, 1.)) * keep; }`,
  /** Correção de MacCormack: devolve os detalhes finos que a advecção simples borra. */
  sharpen: `
uniform sampler2D flow, source, ahead; uniform float keep; uniform vec2 grain;
void main() {
  vec2 step = dt * texture(flow, uv).xy * vec2(1. / aspect, 1.);
  vec2 from = uv - step;
  float value = texture(ahead, uv).x + .5 * (texture(source, uv).x - texture(ahead, uv + step).x);
  vec2 base = (floor(from / grain - .5) + .5) * grain;
  float a = texture(source, base).x, b = texture(source, base + vec2(grain.x, 0)).x;
  float c = texture(source, base + vec2(0, grain.y)).x, d = texture(source, base + grain).x;
  result = vec4(clamp(value, min(min(a, b), min(c, d)), max(max(a, b), max(c, d))) * keep, 0, 0, 1);
}`,
  splat: `
uniform sampler2D source; uniform vec4 gusts[${MAX_GUSTS}]; uniform vec2 shapes[${MAX_GUSTS}]; uniform int count; uniform float wantsFlow;
void main() {
  vec4 value = texture(source, uv);
  for (int i = 0; i < count; i++) {
    vec2 away = (uv - gusts[i].xy) * vec2(aspect, 1.);
    float weight = exp(-dot(away, away) / (shapes[i].x * shapes[i].x));
    if (wantsFlow > .5) value.xy = mix(value.xy, gusts[i].zw, weight * min(1., length(gusts[i].zw) * 4.));
    else value.x += weight * shapes[i].y;
  }
  result = value;
}`,
  curl: `
uniform sampler2D flow;
void main() {
  float l = texture(flow, uv - vec2(texel.x, 0)).y, r = texture(flow, uv + vec2(texel.x, 0)).y;
  float b = texture(flow, uv - vec2(0, texel.y)).x, t = texture(flow, uv + vec2(0, texel.y)).x;
  result = vec4(.5 * (r - l - t + b), 0, 0, 1);
}`,
  /** Redemoinhos reforçados e fumaça densa subindo. */
  force: `
uniform sampler2D flow, curl, smoke; uniform float swirl, lift, drift;
void main() {
  float l = abs(texture(curl, uv - vec2(texel.x, 0)).x), r = abs(texture(curl, uv + vec2(texel.x, 0)).x);
  float b = abs(texture(curl, uv - vec2(0, texel.y)).x), t = abs(texture(curl, uv + vec2(0, texel.y)).x);
  vec2 slope = vec2(r - l, t - b); slope /= length(slope) + 1e-5;
  float spin = texture(curl, uv).x;
  vec2 speed = texture(flow, uv).xy;
  speed += swirl * spin * vec2(slope.y, -slope.x) * dt;
  speed.y += (lift * min(texture(smoke, uv).x, 1.5) + drift) * dt;
  result = vec4(clamp(speed, -2.5, 2.5) * exp(-.35 * dt), 0, 1);
}`,
  divergence: `
uniform sampler2D flow;
void main() {
  vec2 c = texture(flow, uv).xy;
  float l = texture(flow, uv - vec2(texel.x, 0)).x, r = texture(flow, uv + vec2(texel.x, 0)).x;
  float b = texture(flow, uv - vec2(0, texel.y)).y, t = texture(flow, uv + vec2(0, texel.y)).y;
  if (uv.x < texel.x) l = -c.x; if (uv.x > 1. - texel.x) r = -c.x;
  result = vec4(.5 * (r - l + t - b), 0, 0, 1);
}`,
  pressure: `
uniform sampler2D pressure, divergence;
void main() {
  float sum = texture(pressure, uv - vec2(texel.x, 0)).x + texture(pressure, uv + vec2(texel.x, 0)).x
    + texture(pressure, uv - vec2(0, texel.y)).x + texture(pressure, uv + vec2(0, texel.y)).x;
  result = vec4((sum - texture(divergence, uv).x) * .25, 0, 0, 1);
}`,
  project: `
uniform sampler2D pressure, flow;
void main() {
  float l = texture(pressure, uv - vec2(texel.x, 0)).x, r = texture(pressure, uv + vec2(texel.x, 0)).x;
  float b = texture(pressure, uv - vec2(0, texel.y)).x, t = texture(pressure, uv + vec2(0, texel.y)).x;
  result = vec4(texture(flow, uv).xy - .5 * vec2(r - l, t - b), 0, 1);
}`,
  /** Volume iluminado: a fumaça faz sombra em si mesma na direção da luz. */
  show: `${NOISE}
uniform sampler2D flow, smoke; uniform float time, strength;
float eroded(vec2 at, vec2 speed) {
  // O grão fino viaja com o ar em duas fases que se revezam, sem nunca esticar demais.
  vec2 p = at * vec2(aspect, 1.) * 5.5;
  float a = fract(time * .22), b = fract(time * .22 + .5);
  float fine = mix(fbm(p - speed * (a - .5) * 16.), fbm(p + 5.2 - speed * (b - .5) * 16.), abs(a * 2. - 1.));
  return max(0., texture(smoke, at).x * (.55 + .95 * fine) - .05 * (1. - fine));
}
void main() {
  vec2 speed = texture(flow, uv).xy;
  float body = eroded(uv, speed);
  vec2 toLight = normalize(vec2(-.45, 1.)) * vec2(1. / aspect, 1.) * .022;
  float shade = 0.;
  for (int i = 1; i <= 7; i++) shade += texture(smoke, uv + toLight * float(i) * 1.25).x;
  float light = exp(-shade * .2);
  // Borda fina voltada para a luz brilha mais que o miolo.
  float edge = clamp((body - eroded(uv + toLight * .9, speed)) * .9, 0., 1.);
  float cover = 1. - exp(-body * body * 2.2 - body * .35);
  vec3 color = mix(vec3(.21, .29, .50), vec3(.64, .74, .95), light) + vec3(.16, .2, .28) * edge * light;
  float alpha = cover * strength * (.7 + .3 * light);
  alpha += (hash(uv * 913. + fract(time)) - .5) / 255.;
  result = vec4(min(color, 1.) * alpha, alpha);
}`,
}

type Name = keyof typeof SHADERS
interface Target {
  texture: WebGLTexture
  buffer: WebGLFramebuffer
  width: number
  height: number
}
interface Pair {
  read: Target
  write: Target
}

const STEP = 1 / 60
/** Segundos sem ninguém mexer até a fumaça assentar dentro do sistema. */
const REST = 4

export function createSmoke(canvas: HTMLCanvasElement, still: boolean) {
  requireGraphics()
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    powerPreference: 'low-power',
  })!
  if (!gl?.getExtension('EXT_color_buffer_float')) throw new Error('smoke needs float textures')

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    return shader
  }
  const vertex = compile(gl.VERTEX_SHADER, QUAD)
  const programs = Object.fromEntries(
    Object.entries(SHADERS).map(([name, source]) => {
      const program = gl.createProgram()
      gl.attachShader(program, vertex)
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, HEAD + source))
      gl.bindAttribLocation(program, 0, 'corner')
      gl.linkProgram(program)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(`${name}: ${gl.getProgramInfoLog(program)}`)
      }
      const places = new Map<string, WebGLUniformLocation | null>()
      return [name, { program, places }]
    }),
  ) as Record<Name, { program: WebGLProgram; places: Map<string, WebGLUniformLocation | null> }>

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

  const target = (width: number, height: number): Target => {
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null)
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) {
      gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR)
    }
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
      gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE)
    }
    const buffer = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    return { texture, buffer, width, height }
  }
  const pair = (width: number, height: number): Pair => ({
    read: target(width, height),
    write: target(width, height),
  })

  let flow: Pair, smoke: Pair, pressure: Pair, curl: Target, divergence: Target, ahead: Target
  let made: Target[] = []
  let aspect = 1
  let time = 20

  type Value = number | number[] | Float32Array | Target
  function run(name: Name, into: Target | null, values: Record<string, Value>, dt = 0) {
    const { program, places } = programs[name]
    gl.useProgram(program)
    gl.bindFramebuffer(gl.FRAMEBUFFER, into?.buffer ?? null)
    const width = into?.width ?? canvas.width
    const height = into?.height ?? canvas.height
    gl.viewport(0, 0, width, height)
    const at = (key: string) => {
      if (!places.has(key)) places.set(key, gl.getUniformLocation(program, key))
      return places.get(key)!
    }
    let unit = 0
    gl.uniform1f(at('aspect'), aspect)
    gl.uniform1f(at('dt'), dt)
    gl.uniform2f(at('texel'), 1 / width, 1 / height)
    for (const [key, value] of Object.entries(values)) {
      if (typeof value === 'number') {
        if (key === 'count') gl.uniform1i(at(key), value)
        else gl.uniform1f(at(key), value)
      } else if (value instanceof Float32Array) {
        if (key === 'gusts') gl.uniform4fv(at(key), value)
        else gl.uniform2fv(at(key), value)
      } else if (Array.isArray(value)) gl.uniform2f(at(key), value[0]!, value[1]!)
      else {
        gl.activeTexture(gl.TEXTURE0 + unit)
        gl.bindTexture(gl.TEXTURE_2D, value.texture)
        gl.uniform1i(at(key), unit++)
      }
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  const swap = (both: Pair) => {
    ;[both.read, both.write] = [both.write, both.read]
  }

  const coarse = matchMedia('(pointer: coarse)').matches
  let quality = coarse ? 0.7 : 1

  function build() {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!width || !height) return
    for (const { texture, buffer } of made) {
      gl.deleteTexture(texture)
      gl.deleteFramebuffer(buffer)
    }
    aspect = width / height
    const shape = (short: number) => {
      const size = Math.round(short * quality)
      return aspect > 1
        ? ([Math.round(size * aspect), size] as const)
        : ([size, Math.round(size / aspect)] as const)
    }
    const [w, h] = shape(128)
    const [W, H] = shape(448)
    flow = pair(w, h)
    pressure = pair(w, h)
    curl = target(w, h)
    divergence = target(w, h)
    smoke = pair(W, H)
    ahead = target(W, H)
    made = [flow, pressure, smoke].flatMap((both) => [both.read, both.write])
    made.push(curl, divergence, ahead)
    // A fumaça é macia: metade da resolução da tela basta e custa um quarto.
    canvas.width = Math.round(width * 0.6 * quality)
    canvas.height = Math.round(height * 0.6 * quality)
    run('seed', flow.read, { wantsFlow: 1 })
    run('seed', smoke.read, { wantsFlow: 0 })
  }

  /** Nascentes que passeiam pela base e pelos lados da tela. */
  function springs(): Gust[] {
    const { clientWidth: w, clientHeight: h } = canvas
    return [0, 1, 2].map((index) => {
      const turn = time * (0.13 + index * 0.05) + index * 2.1
      const breath = 0.5 + 0.5 * Math.sin(time * (0.7 + index * 0.23) + index)
      const away = index === 2 ? 0.5 + 0.42 * Math.sin(turn) : index ? 0.9 : 0.1
      return {
        x: w * (away + 0.08 * Math.sin(turn * 2.3)),
        y: h * (index === 2 ? 1.02 : 0.86 + 0.1 * Math.cos(turn)),
        dx:
          h * 0.16 * Math.sin(turn * 1.7 + index) - (index === 1 ? h * 0.1 : index ? 0 : -h * 0.1),
        dy: -h * (0.16 + 0.14 * breath),
        radius: h * 0.11,
        smoke: 0.02 + 0.03 * breath,
      }
    })
  }

  const places = new Float32Array(MAX_GUSTS * 4)
  const shapes = new Float32Array(MAX_GUSTS * 2)

  function blow(list: Gust[]) {
    const { clientWidth: w, clientHeight: h } = canvas
    for (let from = 0; from < list.length; from += MAX_GUSTS) {
      const batch = list.slice(from, from + MAX_GUSTS)
      batch.forEach((gust, index) => {
        places.set([gust.x / w, 1 - gust.y / h, gust.dx / h, -gust.dy / h], index * 4)
        shapes.set([Math.max(0.012, gust.radius / h), gust.smoke], index * 2)
      })
      const values = { gusts: places, shapes, count: batch.length }
      run('splat', flow.write, { ...values, source: flow.read, wantsFlow: 1 })
      swap(flow)
      run('splat', smoke.write, { ...values, source: smoke.read, wantsFlow: 0 })
      swap(smoke)
    }
  }

  function advance(dt: number, gusts: Gust[], drift: number) {
    time += dt
    blow(gusts)
    run('curl', curl, { flow: flow.read })
    run(
      'force',
      flow.write,
      { flow: flow.read, curl, smoke: smoke.read, swirl: 11, lift: 0.06, drift },
      dt,
    )
    swap(flow)
    run('divergence', divergence, { flow: flow.read })
    for (let index = 0; index < 16; index++) {
      run('pressure', pressure.write, { pressure: pressure.read, divergence })
      swap(pressure)
    }
    run('project', flow.write, { pressure: pressure.read, flow: flow.read })
    swap(flow)
    run('advect', flow.write, { flow: flow.read, source: flow.read, keep: 1 }, dt)
    swap(flow)
    run('advect', ahead, { flow: flow.read, source: smoke.read, keep: 1 }, dt)
    run(
      'sharpen',
      smoke.write,
      {
        flow: flow.read,
        source: smoke.read,
        ahead,
        keep: Math.exp(-0.3 * dt),
        grain: [1 / smoke.read.width, 1 / smoke.read.height],
      },
      dt,
    )
    swap(smoke)
  }

  let strength = 0
  const mirrors = new Set<CanvasRenderingContext2D>()
  function draw() {
    run('show', null, { flow: flow.read, smoke: smoke.read, time, strength })
    for (const context of mirrors) {
      const { canvas: copy } = context
      if (copy.width !== canvas.width || copy.height !== canvas.height) {
        copy.width = canvas.width
        copy.height = canvas.height
      } else context.clearRect(0, 0, copy.width, copy.height)
      context.drawImage(canvas, 0, 0)
    }
  }

  let frame = 0
  let last = 0
  let owed = 0
  let idle = 0
  let scroll = scrollY
  let slow = 0

  function loop(now: number) {
    const real = (now - last) / 1000
    const dt = Math.min(real, 1 / 20)
    last = now
    const { calm, paused } = readAir()
    const gusts = drainAir()
    idle = gusts.length || !calm ? 0 : idle + dt
    strength += ((calm ? 0.34 : 0.5) - strength) * (1 - Math.exp(-dt * 2))

    // Máquina que não acompanha: a simulação encolhe uma vez, em vez de travar a página.
    slow = real > 1 / 28 ? slow + 1 : Math.max(0, slow - 0.5)
    if (slow > 50 && quality > 0.5) {
      quality *= 0.7
      slow = 0
      build()
    }

    // A rolagem arrasta o ar junto com a página.
    const moved = scrollY - scroll
    scroll = scrollY
    const drift = Math.max(
      -5,
      Math.min(5, (moved / canvas.clientHeight / Math.max(dt, 0.008)) * 0.9),
    )
    // Perto de assentar, o tempo passa cada vez mais devagar.
    const pace = Math.min(1, Math.max(0, REST + 1 - idle))
    owed = Math.min(owed + dt * pace, STEP * 3)
    let sent: Gust[] = gusts
    while (owed >= STEP) {
      owed -= STEP
      advance(STEP, [...springs(), ...sent], drift)
      sent = []
    }
    if (sent.length) blow(sent)
    draw()
    frame = paused || pace === 0 ? 0 : requestAnimationFrame(loop)
  }
  const wake = () => {
    if (still || frame || readAir().paused) return
    idle = 0
    last = performance.now()
    scroll = scrollY
    frame = requestAnimationFrame(loop)
  }

  const pointer = { x: 0, y: 0, stamp: 0 }
  const listeners = new AbortController()
  const quiet = { signal: listeners.signal, passive: true }
  const stir = (event: PointerEvent) => {
    const elapsed = (event.timeStamp - pointer.stamp) / 1000
    const dx = event.clientX - pointer.x
    const dy = event.clientY - pointer.y
    Object.assign(pointer, { x: event.clientX, y: event.clientY, stamp: event.timeStamp })
    if (elapsed > 0.2 || elapsed <= 0) return
    const speed = Math.hypot(dx, dy) / elapsed
    if (speed < 30) return
    const cap = Math.min(1, 1500 / speed) * 0.8
    pushAir({
      x: event.clientX,
      y: event.clientY,
      dx: (dx / elapsed) * cap,
      dy: (dy / elapsed) * cap,
      radius: 46,
      smoke: Math.min(0.1, speed / 9000),
    })
  }

  const sizes = new ResizeObserver(() => {
    const ratio = canvas.clientWidth / canvas.clientHeight
    // A barra do navegador do celular muda a altura a toda hora: não refaz a fumaça por isso.
    if (made.length && Math.abs(ratio - aspect) / aspect < 0.2) return
    build()
    if (still) strength = 0.3
    draw()
    wake()
  })
  sizes.observe(canvas)
  const unwatch = watchAir(wake)
  if (!still) {
    addEventListener('pointermove', stir, quiet)
    addEventListener('scroll', wake, quiet)
  }

  return {
    /** Repete a fumaça em outra tela, para passar na frente dos objetos. */
    mirror(copy: HTMLCanvasElement) {
      const context = copy.getContext('2d')
      if (!context) return () => {}
      mirrors.add(context)
      return () => {
        mirrors.delete(context)
      }
    },
    dispose() {
      cancelAnimationFrame(frame)
      frame = 1
      listeners.abort()
      sizes.disconnect()
      unwatch()
      for (const { texture, buffer } of made) {
        gl.deleteTexture(texture)
        gl.deleteFramebuffer(buffer)
      }
      for (const { program } of Object.values(programs)) gl.deleteProgram(program)
    },
  }
}
