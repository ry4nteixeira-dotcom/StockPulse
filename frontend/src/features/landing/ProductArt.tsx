import type { ReactNode } from 'react'

export type ArtName = 'gloves' | 'tape' | 'plug' | 'cable' | 'socket' | 'hinge' | 'bolt' | 'glasses'

const stops = (...colors: string[]) =>
  colors.map((color, index) => (
    <stop key={index} offset={index / (colors.length - 1)} stopColor={color} />
  ))

/** Rosca: voltas inclinadas sobre a haste. */
const THREAD = Array.from({ length: 11 }, (_, turn) => 72 + turn * 7)

const ART: Record<ArtName, ReactNode> = {
  tape: (
    <>
      <defs>
        <linearGradient id="tape-side">
          {stops('#8a6400', '#f5c31c', '#ffdf66', '#e0a900', '#7a5600')}
        </linearGradient>
        <linearGradient id="tape-top" x2="1" y2="1">
          {stops('#ffe680', '#f2bd14', '#c99000')}
        </linearGradient>
        <linearGradient id="tape-core">{stops('#5b4024', '#b08a5c', '#6b4c2c')}</linearGradient>
      </defs>
      <path d="M14 66v34c0 20 30 36 66 36s66-16 66-36V66z" fill="url(#tape-side)" />
      <ellipse cx="80" cy="66" rx="66" ry="36" fill="url(#tape-top)" />
      {[58, 50, 42].map((rx) => (
        <ellipse
          key={rx}
          cx="80"
          cy="66"
          rx={rx}
          ry={rx * 0.545}
          fill="none"
          stroke="#a87800"
          strokeOpacity=".45"
        />
      ))}
      <ellipse cx="80" cy="66" rx="35" ry="19" fill="url(#tape-core)" />
      <path d="M49 69c3-9 16-15 31-15s28 6 31 15c-4 8-16 14-31 14s-27-6-31-14z" fill="#1c140c" />
      <path d="M118 128c8-3 15-7 20-12l6 15-18 9z" fill="#ffd94a" />
    </>
  ),
  bolt: (
    <>
      <defs>
        <linearGradient id="bolt-shaft">
          {stops('#49566e', '#dfe7f5', '#a3b0c8', '#3c475e')}
        </linearGradient>
        <linearGradient id="bolt-mid">{stops('#b9c5da', '#f4f8ff', '#a9b6cd')}</linearGradient>
      </defs>
      <path d="M62 52h36v92l-6 8H68l-6-8z" fill="url(#bolt-shaft)" />
      {THREAD.map((y) => (
        <path key={y} d={`M60 ${y + 5}L100 ${y}v3L60 ${y + 8}z`} fill="#26304a" fillOpacity=".62" />
      ))}
      <ellipse cx="80" cy="52" rx="50" ry="8" fill="#68768f" />
      <path d="M36 18l22-4v36l-22-4z" fill="#76849d" />
      <path d="M58 14h44v36H58z" fill="url(#bolt-mid)" />
      <path d="M102 14l22 4v28l-22 4z" fill="#56627a" />
      <path d="M36 18l22-4h44l22 4-22-9H58z" fill="#eef4ff" />
    </>
  ),
  plug: (
    <>
      <defs>
        <linearGradient id="plug-body" y2="1" x2="0">
          {stops('#8a2a22', '#f0685a', '#d8473a', '#7c211a')}
        </linearGradient>
      </defs>
      <path d="M12 62h18v36H12z" fill="url(#plug-body)" />
      <path d="M26 66h110l14 8v12l-14 8H26z" fill="url(#plug-body)" />
      {[44, 58, 72, 86, 100].map((x) => (
        <path key={x} d={`M${x} 60l10 6v28l-10 6z`} fill="url(#plug-body)" />
      ))}
      <path d="M60 78h92v4H60z" fill="#55130e" />
      <ellipse cx="13" cy="80" rx="6" ry="18" fill="#ff9488" />
      <ellipse cx="13" cy="80" rx="3.2" ry="10" fill="#3e0c08" />
      <path d="M110 66l20-16 7 4-13 14zM110 94l20 16 7-4-13-14z" fill="#c23c30" />
    </>
  ),
  cable: (
    <>
      <defs>
        <linearGradient id="cable-coil">
          {stops('#0f4a39', '#2fc394', '#7bf0ca', '#22a47b', '#0c3d2f')}
        </linearGradient>
      </defs>
      {[0, 1, 2, 3, 4].map((turn) => (
        <g key={turn} fill="none">
          <ellipse cx="80" cy={104 - turn * 11} rx="56" ry="30" stroke="#07271e" strokeWidth="14" />
          <ellipse
            cx="80"
            cy={103 - turn * 11}
            rx="56"
            ry="30"
            stroke="url(#cable-coil)"
            strokeWidth="11"
          />
        </g>
      ))}
      <path
        d="M28 52c-6 20-4 48 0 66M132 52c6 20 4 48 0 66"
        stroke="#f1f5ff"
        strokeWidth="7"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M120 78c16 10 24 26 22 46" stroke="url(#cable-coil)" strokeWidth="11" fill="none" />
      <path d="M142 122v17" stroke="#e39a5c" strokeWidth="6" strokeLinecap="round" />
    </>
  ),
  socket: (
    <>
      <defs>
        <linearGradient id="socket-face" x2="1" y2="1">
          {stops('#ffffff', '#e3e9f5', '#b8c3d9')}
        </linearGradient>
        <linearGradient id="socket-well" x2="0" y2="1">
          {stops('#9facc6', '#e8eefb')}
        </linearGradient>
      </defs>
      <rect x="36" y="16" width="100" height="136" rx="14" fill="#7886a2" />
      <rect x="26" y="10" width="102" height="136" rx="14" fill="url(#socket-face)" />
      <rect x="40" y="36" width="74" height="84" rx="8" fill="#cfd8e8" />
      <rect x="40" y="34" width="74" height="84" rx="8" fill="#f6f9ff" />
      <path d="M58 54h38l12 22-12 22H58L46 76z" fill="url(#socket-well)" />
      {[
        [62, 76],
        [77, 80],
        [92, 76],
      ].map(([x, y]) => (
        <g key={x}>
          <circle cx={x} cy={y} r="5" fill="#141d33" />
          <path
            d={`M${x! - 5} ${y}a5 5 0 0 1 10 0`}
            fill="none"
            stroke="#5d6b88"
            strokeWidth="1.5"
          />
        </g>
      ))}
      <circle cx="77" cy="23" r="4" fill="#8f9cb6" />
      <circle cx="77" cy="133" r="4" fill="#8f9cb6" />
    </>
  ),
  hinge: (
    <>
      <defs>
        <linearGradient id="hinge-left" x2="1" y2="1">
          {stops('#ffe2a0', '#c8913a', '#a06d22')}
        </linearGradient>
        <linearGradient id="hinge-right" x2="1" y2="1">
          {stops('#b98232', '#e9bb66', '#8b5b19')}
        </linearGradient>
        <linearGradient id="hinge-pin">
          {stops('#6e4712', '#ffe9b5', '#b67d2c', '#5d3b0d')}
        </linearGradient>
      </defs>
      <path d="M74 20L16 36v100l58 8z" fill="url(#hinge-left)" />
      <path d="M86 20l58 16v100l-58 8z" fill="url(#hinge-right)" />
      {[20, 45, 70, 95, 120].map((y) => (
        <rect key={y} x="70" y={y - 2} width="20" height="23.5" rx="2" fill="url(#hinge-pin)" />
      ))}
      <ellipse cx="80" cy="16" rx="8" ry="5" fill="#ffe9b5" />
      <ellipse cx="80" cy="145" rx="8" ry="4" fill="#8b5b19" />
      {[54, 86, 118].map((y) => (
        <g key={y}>
          <ellipse cx="42" cy={y} rx="7" ry="8" fill="#5d3b0d" />
          <ellipse cx="43" cy={y + 1} rx="4" ry="5" fill="#1a1206" />
          <ellipse cx="118" cy={y} rx="7" ry="8" fill="#5d3b0d" />
          <ellipse cx="117" cy={y + 1} rx="4" ry="5" fill="#1a1206" />
        </g>
      ))}
    </>
  ),
  glasses: (
    <>
      <defs>
        <linearGradient id="glasses-lens" x2="1" y2="1">
          {stops('#dff2ff', '#7fb8e6', '#3f78b4')}
        </linearGradient>
      </defs>
      <path
        d="M14 62C4 54 8 40 24 36l30-8M146 62c10-8 6-22-10-26l-30-8"
        stroke="#2b3b60"
        strokeWidth="8"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M12 62c20-9 46-11 68-4 22-7 48-5 68 4 3 24-5 46-28 49-20 2-31-9-36-23-2-5-6-5-8 0-5 14-16 25-36 23-23-3-31-25-28-49z"
        fill="url(#glasses-lens)"
        fillOpacity=".8"
      />
      <path
        d="M10 60c22-10 48-12 70-5 22-7 48-5 70 5l-1 9c-22-9-47-10-69-3-22-7-47-6-69 3z"
        fill="#22304f"
      />
      <path d="M26 76l20-5-16 28zM98 74l22-3-20 30z" fill="#fff" fillOpacity=".6" />
      <path d="M70 92c2-10 5-14 10-14s8 4 10 14" stroke="#e9f4ff" strokeWidth="3" fill="none" />
    </>
  ),
  gloves: (
    <>
      <defs>
        <linearGradient id="glove" gradientUnits="userSpaceOnUse" x1="30" y1="10" x2="130" y2="150">
          {stops('#9ec4ff', '#4f8df0', '#1f55b4')}
        </linearGradient>
      </defs>
      <g stroke="#153a80" strokeWidth="23" strokeLinecap="round">
        <path d="M58 78L46 34M76 72L73 20M95 72l7-48M112 82l16-38M52 104L26 82" />
      </g>
      <path
        d="M44 76c20-10 56-10 76 0 4 24-2 42-10 54H56c-8-12-16-30-12-54z"
        fill="url(#glove)"
        stroke="#153a80"
        strokeWidth="3"
      />
      <g stroke="url(#glove)" strokeWidth="19" strokeLinecap="round">
        <path d="M60 86L46 34M77 84L73 20M94 84l8-60M108 92l20-48M58 110L26 82" />
      </g>
      <path d="M50 128h66l4 18c-22 8-52 8-74 0z" fill="#2b66c9" />
      <path d="M46 146c22 8 52 8 74 0l1 5c-22 8-54 8-76 0z" fill="#8fb8ff" />
      <path
        d="M42 36l6 22M69 22l2 24M98 28l-3 22"
        stroke="#fff"
        strokeOpacity=".55"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M70 104c10 6 22 6 32-1"
        stroke="#153a80"
        strokeOpacity=".5"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
}

/** Onde cada desenho toca o chão, para todos se apoiarem na mesma linha. */
const GROUND: Record<ArtName, number> = {
  gloves: 156,
  tape: 143,
  plug: 110,
  cable: 139,
  socket: 152,
  hinge: 149,
  bolt: 152,
  glasses: 111,
}

/** Desenho próprio de cada produto da demonstração, com luz vindo da esquerda. */
export function ProductArt({ name, className = '' }: { name: ArtName; className?: string }) {
  return (
    <svg
      viewBox={`0 ${GROUND[name] - 160} 160 160`}
      aria-hidden
      className={`overflow-visible ${className}`}
    >
      {ART[name]}
    </svg>
  )
}
