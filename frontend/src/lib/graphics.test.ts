import { expect, test } from 'vitest'

import { isSoftwareRenderer } from './graphics'

test.each([
  'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
  'llvmpipe (LLVM 15.0.7, 256 bits)',
  'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0)',
  'Apple Software Renderer',
])('recognizes drawing on the processor: %s', (name) => {
  expect(isSoftwareRenderer(name)).toBe(true)
})

test.each(['Adreno (TM) 619', 'Mali-G57 MC2', 'Apple GPU', 'ANGLE (Intel, Intel(R) UHD Graphics)', ''])(
  'trusts real graphics hardware and hidden names: "%s"',
  (name) => {
    expect(isSoftwareRenderer(name)).toBe(false)
  },
)
