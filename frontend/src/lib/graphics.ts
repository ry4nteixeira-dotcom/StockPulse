export const isSoftwareRenderer = (name: string) =>
  /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)

let slow: boolean | undefined

/** Sem placa de vídeo, a fumaça e o 3D seriam calculados no processador e travariam a página. */
function drawsOnProcessor() {
  const gl = document
    .createElement('canvas')
    .getContext('webgl2', { failIfMajorPerformanceCaveat: true })
  if (!gl) return true
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '')
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return isSoftwareRenderer(name)
}

/** Lança erro quando não há placa de vídeo; quem chama mostra a versão em CSS. */
export function requireGraphics() {
  slow ??= drawsOnProcessor()
  if (slow) throw new Error('no graphics hardware')
}
