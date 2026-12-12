import { useMemo } from 'react'

// background art: contour rings and leaves, all aria-hidden

// wobbly contour ring
function ringPath(cx: number, cy: number, r: number, seed: number) {
  const steps = 72
  let d = ''
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2
    const wobble =
      1 + 0.12 * Math.sin(a * 3 + seed) + 0.07 * Math.sin(a * 5 - seed * 1.7) + 0.04 * Math.cos(a * 2 + seed * 0.5)
    const x = cx + Math.cos(a) * r * wobble * 1.25
    const y = cy + Math.sin(a) * r * wobble
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`
  }
  return d + 'Z'
}

interface ContoursProps {
  cx: number
  cy: number
  rings?: number
  gap?: number
  seed?: number
  color?: string
  opacity?: number
  className?: string
}

export function Contours({ cx, cy, rings = 6, gap = 26, seed = 1, color = '#A9C8A7', opacity = 0.2, className = '' }: ContoursProps) {
  const paths = useMemo(
    () => Array.from({ length: rings }, (_, i) => ringPath(cx, cy, 22 + i * gap, seed + i * 0.35)),
    [cx, cy, rings, gap, seed],
  )
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 390 300"
      preserveAspectRatio="xMidYMid slice"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      style={{ opacity }}
    >
      {paths.map((d, i) => (
        <path key={i} d={d} fill="none" stroke={color} strokeWidth="1" />
      ))}
    </svg>
  )
}

const LEAF = 'M0 0C-9 -9 -9 -22 0 -32C9 -22 9 -9 0 0Z M0 0V-26'
const LEAVES: [number, number, number][] = [
  [4, -18, -58], [7, -34, 52], [10, -52, -52], [9, -68, 50], [5, -84, -46], [2, -98, 4],
]

// leaf stem, sways unless reduced motion is on
export function Sprig({ x, y, rotate = 0, scale = 1, color = '#fff', sway = true }: {
  x: number
  y: number
  rotate?: number
  scale?: number
  color?: string
  sway?: boolean
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}>
      <g
        className={sway ? 'animate-sway' : undefined}
        style={{ transformBox: 'fill-box', transformOrigin: '50% 100%', animationDelay: `${-x % 5}s` }}
      >
        <path d="M0 0C12 -28 12 -62 2 -98" fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
        {LEAVES.map(([lx, ly, r], i) => (
          <path
            key={i}
            d={LEAF}
            transform={`translate(${lx} ${ly}) rotate(${r})`}
            fill="none"
            stroke={color}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        ))}
      </g>
    </g>
  )
}

export function Waves() {
  return (
    <svg aria-hidden="true" viewBox="0 0 390 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 w-full">
      <path d="M0 38 C90 14 190 70 390 30 V100 H0Z" fill="rgb(117 185 138 / 0.2)" />
      <path d="M0 64 C110 40 240 86 390 52 V100 H0Z" fill="rgb(43 168 154 / 0.16)" />
      <path d="M0 86 C80 72 220 96 390 80 V100 H0Z" fill="rgb(255 255 255 / 0.08)" />
    </svg>
  )
}

// faint background for the light pages
export function PageDecor() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <Contours cx={60} cy={280} rings={8} gap={30} seed={2} color="#398A67" opacity={0.12} />
      <svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full opacity-10">
        <Sprig x={350} y={840} rotate={-12} scale={1.6} color="#245C43" />
        <Sprig x={20} y={560} rotate={14} scale={1.1} color="#245C43" />
      </svg>
    </div>
  )
}
