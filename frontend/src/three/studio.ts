import {
  BackSide,
  BoxGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
  Scene,
  type MeshStandardMaterial,
  type Vector2,
} from 'three'

/**
 * Estúdio de fotografia de produto: sala escura com difusores. São eles que aparecem refletidos
 * no metal e no verniz, e dão o recorte claro na borda de cada objeto.
 */
export function createStudio() {
  const scene = new Scene()
  const box = new BoxGeometry(1, 1, 1)
  const add = (color: string, power: number, at: number[], size: number[], inside = false) => {
    const material = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) })
    if (inside) material.side = BackSide
    const panel = new Mesh(box, material)
    panel.position.fromArray(at)
    panel.scale.fromArray(size)
    scene.add(panel)
  }
  add('#33456e', 0.55, [0, 0, 0], [24, 16, 24], true)
  // Chão claro rebate luz por baixo; o teto é o difusor principal.
  add('#8ea6d8', 0.5, [0, -7.6, 0], [20, 0.2, 20])
  add('#ffffff', 11, [-2, 7.4, 3], [9, 0.2, 6])
  // Faixas altas dos lados: o reflexo comprido que se lê como metal.
  add('#ffffff', 13, [-11, 1.5, 4], [0.2, 9, 2.4])
  add('#a9c4ff', 9, [11, 1, 0], [0.2, 10, 1.6])
  add('#ffe9d2', 5, [6, 3, 11], [4, 3, 0.2])
  add('#7ea2ff', 7, [3, 2, -11], [12, 1.4, 0.2])
  return {
    scene,
    dispose() {
      box.dispose()
      scene.traverse((part) => {
        if (part instanceof Mesh) (part.material as MeshBasicMaterial).dispose()
      })
    },
  }
}

const NOISE = `
float grainHash(vec3 p) { p = fract(p * vec3(.1031, .1130, .1370)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float grainNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(
    mix(mix(grainHash(i), grainHash(i + vec3(1,0,0)), f.x), mix(grainHash(i + vec3(0,1,0)), grainHash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(grainHash(i + vec3(0,0,1)), grainHash(i + vec3(1,0,1)), f.x), mix(grainHash(i + vec3(0,1,1)), grainHash(i + 1.), f.x), f.y), f.z);
}
`

/** Cada receita devolve `height` (relevo), `rough` (soma na aspereza) e `tone` (multiplica a cor). */
const SURFACES = {
  /** Metal torneado: riscos finos em volta do eixo e marcas de manuseio. */
  turned: `
    float smudge = grainNoise(p * 3.1);
    height = .0011 * grainNoise(vec3(p.x * 2., p.y * 60., p.z * 2.));
    rough = .2 * (smudge - .45) + .07 * grainNoise(vec3(p.x * 2., p.y * 50., p.z * 2.));
    tone = .9 + .14 * smudge;`,
  /** Chapa escovada no comprimento. */
  brushed: `
    float smudge = grainNoise(p * 2.6);
    height = .0016 * grainNoise(vec3(p.x * 110., p.y * 2., p.z * 20.));
    rough = .22 * (smudge - .4) + .14 * grainNoise(vec3(p.x * 100., p.y * 2., p.z * 20.));
    tone = .9 + .14 * smudge;`,
  /** Plástico injetado: casca de laranja e leve desgaste. */
  molded: `
    height = .0009 * grainNoise(p * 46.) + .0005 * grainNoise(p * 110.);
    rough = .14 * (grainNoise(p * 4.) - .4);
    tone = .95 + .08 * grainNoise(p * 5.);`,
  /** Borracha fina: poro, rugas perto do punho e palma com textura de aderência. */
  rubber: `
    float cuff = smoothstep(-.2, -1.1, p.y);
    float crease = grainNoise(vec3(p.x * 5., p.y * 17. + 2. * grainNoise(p * 3.), p.z * 5.));
    float grip = smoothstep(.1, .5, p.y) * smoothstep(.35, .8, sin(p.x * 90.) * sin(p.y * 90.));
    height = .003 * grainNoise(p * 70.) + (.006 + .03 * cuff) * crease + .005 * grip;
    rough = .16 * (grainNoise(p * 6.) - .3);
    tone = .9 + .16 * crease;`,
  /** Rolo: as voltas aparecem como sulcos na face. */
  wound: `
    float ring = length(p.xz);
    float face = smoothstep(.225, .238, abs(p.y));
    height = face * .012 * grainNoise(vec3(ring * 95., 0., 0.)) + .0012 * grainNoise(p * 60.);
    rough = .3 * face + .1 * (grainNoise(p * 5.) - .5);
    tone = mix(1., .74 + .36 * grainNoise(vec3(ring * 95., 0., 0.)), face);`,
  /** Papelão do miolo. */
  card: `
    float fibre = grainNoise(vec3(p.x * 30., p.y * 120., p.z * 30.));
    height = .006 * fibre;
    rough = 0.;
    tone = .8 + .3 * fibre;`,
  /** Caixa plástica de estoque, em pixels: moldura rebaixada, nervuras e alça. */
  tote: `
    vec2 half_ = totem * .5, q = abs(p.xy);
    float edge = min(half_.x - q.x, half_.y - q.y);
    float room = smoothstep(12., 20., min(totem.x, totem.y));
    float inset = smoothstep(3., 5.5, edge) * room;
    float ribs = smoothstep(.55, .9, abs(sin(p.x * 3.14159 / max(9., totem.x / 8.)))) * smoothstep(7., 9., edge) * step(34., totem.x) * step(20., totem.y);
    vec2 slot = vec2(min(totem.x * .16, 15.), 2.6);
    vec2 hole = abs(vec2(p.x, p.y - half_.y * .42)) - slot;
    float handle = (1. - smoothstep(-.6, .9, length(max(hole, 0.)) + min(max(hole.x, hole.y), 0.) - 1.6)) * step(52., totem.x) * step(28., totem.y) * front;
    height = -1.5 * inset + 1.1 * ribs * inset + .05 * grainNoise(p * .9);
    rough = .18 * (grainNoise(p * .11) - .4) + .3 * handle;
    tone = (1. - .1 * inset) * (.95 + .08 * grainNoise(p * .07)) * (1. - .72 * handle);`,
}

export type Surface = keyof typeof SURFACES

/** Relevo, aspereza e tom calculados na própria placa de vídeo: nada para baixar. */
export function texture<M extends MeshStandardMaterial>(
  material: M,
  surface: Surface,
  size?: Vector2,
): M {
  material.onBeforeCompile = (shader) => {
    if (size) shader.uniforms.totem = { value: size }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGrain; varying float vFront;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvGrain = position; vFront = normal.z;',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vGrain; varying float vFront;${size ? ' uniform vec2 totem;' : ''}\n${NOISE}`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float height = 0., rough = 0., tone = 1.;
        { vec3 p = vGrain; float front = step(.9, vFront); ${SURFACES[surface]} }
        diffuseColor.rgb *= tone;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + rough, .05, 1.);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          // O relevo está na unidade do objeto: a escala do modelo entra pela derivada da posição.
          float unit = length(dFdx(vGrain)) / max(length(dFdx(vViewPosition)), 1e-9);
          vec3 sx = dFdx(-vViewPosition) * unit, sy = dFdy(-vViewPosition) * unit;
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float area = dot(sx, r1);
          vec3 slope = sign(area) * (dFdx(height) * r1 + dFdy(height) * r2);
          normal = normalize(abs(area) * normal - clamp(slope, -abs(area), abs(area)));
        }`,
      )
  }
  material.customProgramCacheKey = () => surface
  return material
}
