import { useMemo } from 'react'

// hills at the bottom of the intro, drawn wide (1200x340) so it fits phones and desktops

const W = 1200
const H = 340

// seeded random so it looks the same every visit
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Layer {
  base: number
  waves: [amp: number, freq: number, phase: number][]
  from: string
  to: string
  grass: string[]
  tufts: number
  tuftSize: number
  flowers: number
  flowerSize: number
  trees?: number[]
}

const LAYERS: Layer[] = [
  { base: 70, waves: [[14, 0.006, 0.4], [6, 0.017, 2]], from: '#D5EBDD', to: '#B3DEC2', grass: ['#9BD3AE', '#B9E3C8'], tufts: 26, tuftSize: 0.7, flowers: 0, flowerSize: 0 },
  { base: 120, waves: [[20, 0.005, 2.2], [8, 0.013, 0.7]], from: '#A6DDB6', to: '#75B98A', grass: ['#8CCB9E', '#B3E3BF'], tufts: 34, tuftSize: 0.85, flowers: 14, flowerSize: 1.1, trees: [150, 520, 930] },
  { base: 180, waves: [[24, 0.0045, 4.1], [9, 0.011, 1.3]], from: '#7FC596', to: '#4FA578', grass: ['#62B788', '#8FD3A8'], tufts: 40, tuftSize: 1.1, flowers: 22, flowerSize: 1.6, trees: [760] },
  { base: 228, waves: [[22, 0.005, 0.9], [8, 0.014, 3.3]], from: '#5BAF82', to: '#398A67', grass: ['#4A9C74', '#75B98A'], tufts: 46, tuftSize: 1.35, flowers: 26, flowerSize: 2.1 },
  { base: 300, waves: [[16, 0.006, 2.8], [6, 0.019, 0.2]], from: '#3C9470', to: '#245C43', grass: ['#2E7A57', '#58A77F', '#1F5A40'], tufts: 60, tuftSize: 1.8, flowers: 22, flowerSize: 3.2 },
]

const PETALS = ['#FFFFFF', '#F28DB2', '#F5C84B', '#FF9E4A', '#7FB8F2', '#9B7FD1', '#E58B70']

function heightAt(layer: Layer, x: number) {
  return layer.waves.reduce((y, [a, f, p]) => y + a * Math.sin(x * f + p), layer.base)
}

function hillPath(layer: Layer) {
  let d = `M-10 ${H + 10}`
  for (let x = -10; x <= W + 10; x += 12) d += ` L${x} ${heightAt(layer, x).toFixed(1)}`
  return `${d} L${W + 10} ${H + 10}Z`
}

function Tuft({ x, y, s, color, delay }: { x: number; y: number; s: number; color: string; delay: number }) {
  const h = 9 * s
  const blade = (dx: number, lean: number) =>
    `M${dx - 1.7 * s} 0 Q${dx + lean * 0.4} ${-h * 0.6} ${dx + lean} ${-h} Q${dx + 0.3 * s} ${-h * 0.5} ${dx + 1.7 * s} 0Z`
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
      <g className="intro-sway" style={{ animationDelay: `${-delay}s`, animationDuration: `${3.4 + delay * 0.4}s` }}>
        <path d={blade(-3 * s, -2.5 * s)} fill={color} />
        <path d={blade(0, 0.5 * s)} fill={color} />
        <path d={blade(3 * s, 3 * s)} fill={color} />
      </g>
    </g>
  )
}

function Flower({ x, y, s, color, delay }: { x: number; y: number; s: number; color: string; delay: number }) {
  const stem = 8 * s
  const r = 1.1 * s
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
      <g className="intro-sway" style={{ animationDelay: `${-delay}s` }}>
        <path d={`M0 0 Q${1.2 * s} ${-stem / 2} 0 ${-stem}`} stroke="#398A67" strokeWidth={Math.max(1, s * 0.45)} fill="none" strokeLinecap="round" />
        {[0, 72, 144, 216, 288].map((deg) => (
          <circle key={deg} cx={Math.sin((deg * Math.PI) / 180) * r} cy={-stem - Math.cos((deg * Math.PI) / 180) * r} r={r} fill={color} />
        ))}
        <circle cx="0" cy={-stem} r={r * 0.75} fill="#FFD84A" />
      </g>
    </g>
  )
}

function Tree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-2.5" y="-14" width="5" height="16" rx="2" fill="#8A6A4A" />
      <g className="intro-sway" style={{ animationDuration: '7s' }}>
        <circle cx="0" cy="-24" r="13" fill="#2F9A5C" />
        <circle cx="-6" cy="-20" r="9" fill="#3FB070" />
        <circle cx="6" cy="-28" r="8" fill="#4CC07C" />
      </g>
    </g>
  )
}

export function Hills() {
  const layers = useMemo(() => {
    const rand = rng(7)
    return LAYERS.map((layer) => {
      const tufts = Array.from({ length: layer.tufts }, () => {
        const x = rand() * W
        return { x, y: heightAt(layer, x) + 6 + rand() * 30, color: layer.grass[Math.floor(rand() * layer.grass.length)], delay: rand() * 5 }
      })
      const flowers = Array.from({ length: layer.flowers }, () => {
        const x = rand() * W
        return { x, y: heightAt(layer, x) + 8 + rand() * 28, color: PETALS[Math.floor(rand() * PETALS.length)], delay: rand() * 5 }
      })
      return { layer, path: hillPath(layer), tufts, flowers }
    })
  }, [])

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-x-0 bottom-0 h-[46%] w-full"
    >
      <defs>
        {layers.map(({ layer }, i) => (
          <linearGradient key={i} id={`hill-${i}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={layer.from} />
            <stop offset="1" stopColor={layer.to} />
          </linearGradient>
        ))}
      </defs>
      {layers.map(({ layer, path, tufts, flowers }, i) => (
        <g key={i} className="intro-rise" style={{ animationDelay: `${0.3 + i * 0.25}s` }}>
          <path d={path} fill={`url(#hill-${i})`} />
          {layer.trees?.map((x) => <Tree key={x} x={x} y={heightAt(layer, x) + 4} s={0.8 + i * 0.15} />)}
          {tufts.map((t, j) => <Tuft key={j} x={t.x} y={t.y} s={layer.tuftSize} color={t.color} delay={t.delay} />)}
          {flowers.map((f, j) => <Flower key={j} x={f.x} y={f.y} s={layer.flowerSize} color={f.color} delay={f.delay} />)}
        </g>
      ))}
    </svg>
  )
}
