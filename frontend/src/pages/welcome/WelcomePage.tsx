import { Link } from 'react-router-dom'
import { env } from '../../config/env'
import { useAuth } from '../../hooks'
import { paths } from '../../routes/paths'
import { Hills } from './Hills'
import './intro.css'

const CLOUDS = [
  { top: '9%', scale: 0.9, duration: 88, delay: -30 },
  { top: '24%', scale: 0.6, duration: 120, delay: -58 },
  { top: '4%', scale: 0.55, duration: 140, delay: -10 },
  { top: '36%', scale: 0.75, duration: 104, delay: -75 },
]

const BIRDS = [
  { top: '20%', scale: 1, duration: 19, delay: -3, color: '#24566F' },
  { top: '28%', scale: 0.75, duration: 26, delay: -11, color: '#2B6784' },
  { top: '15%', scale: 0.6, duration: 31, delay: -17, color: '#2B6784' },
  { top: '33%', scale: 0.9, duration: 22, delay: -8, color: '#24566F' },
  { top: '24%', scale: 0.5, duration: 34, delay: -23, color: '#3A7A96' },
]

function Cloud({ scale }: { scale: number }) {
  const puffs = (
    <>
      <circle cx="34" cy="56" r="34" />
      <circle cx="72" cy="44" r="44" />
      <circle cx="120" cy="52" r="38" />
      <circle cx="158" cy="62" r="28" />
      <circle cx="96" cy="66" r="34" />
      <rect x="34" y="56" width="124" height="34" rx="17" />
    </>
  )
  return (
    <svg viewBox="0 0 200 110" width={200 * scale} height={110 * scale} aria-hidden="true">
      <defs>
        <linearGradient id="cloud-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#EAF6FF" />
        </linearGradient>
      </defs>
      <g fill="#BFDDF2" transform="translate(0 7)">{puffs}</g>
      <g fill="url(#cloud-fill)">{puffs}</g>
    </svg>
  )
}

function Bird({ color }: { color: string }) {
  return (
    <svg viewBox="-16 -14 32 20" width="32" height="20" aria-hidden="true" className="overflow-visible">
      <g className="intro-flap">
        <path d="M-13 -2 Q-7 -11 0 0 Q7 -11 13 -2" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <circle cx="0" cy="1" r="2.6" fill={color} />
    </svg>
  )
}

function Sun() {
  return (
    <svg viewBox="-130 -130 260 260" aria-hidden="true" className="intro-fade absolute top-[2%] right-[-6%] w-[62vmin] max-w-[340px] sm:right-[6%]" style={{ animationDelay: '0.1s' }}>
      <defs>
        <radialGradient id="sun-glow">
          <stop offset="0" stopColor="#FFF3A6" stopOpacity="0.95" />
          <stop offset="0.45" stopColor="#FFE98A" stopOpacity="0.4" />
          <stop offset="1" stopColor="#FFE98A" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sun-core" cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#FFF176" />
          <stop offset="0.7" stopColor="#FFD43B" />
          <stop offset="1" stopColor="#FFBF2E" />
        </radialGradient>
      </defs>
      <circle r="120" fill="url(#sun-glow)" className="intro-breathe" />
      <g className="intro-spin">
        {Array.from({ length: 12 }, (_, i) => (
          <rect key={i} x="-5" y="-92" width="10" height="26" rx="5" transform={`rotate(${i * 30})`} fill="#FFE46B" opacity="0.55" />
        ))}
      </g>
      <circle r="40" fill="url(#sun-core)" className="intro-breathe" style={{ animationDuration: '5s', animationDelay: '-2s' }} />
    </svg>
  )
}

export default function WelcomePage() {
  const { user } = useAuth()
  const next = user ? paths.home : paths.login

  return (
    <main
      className="relative h-dvh w-full overflow-hidden"
      style={{ background: 'linear-gradient(180deg, #2F9BEA 0%, #6CC2F4 32%, #B5E5F7 58%, #E6F6E8 72%)' }}
    >
      <Sun />

      {CLOUDS.map((c, i) => (
        <div
          key={i}
          aria-hidden="true"
          className="intro-drift absolute left-0"
          style={{ top: c.top, animationDuration: `${c.duration}s`, animationDelay: `${c.delay}s` }}
        >
          <Cloud scale={c.scale * 1.15} />
        </div>
      ))}

      {BIRDS.map((b, i) => (
        <div
          key={i}
          aria-hidden="true"
          className="intro-fly absolute left-0"
          style={{ top: b.top, animationDuration: `${b.duration}s`, animationDelay: `${b.delay}s` }}
        >
          <div className="intro-bob" style={{ animationDelay: `${-i * 0.7}s` }}>
            <div style={{ transform: `scale(${b.scale})` }}>
              <Bird color={b.color} />
            </div>
          </div>
        </div>
      ))}

      <Hills />

      {/* stacked so they don't overlap */}
      <div className="absolute inset-x-0 top-[40%] flex -translate-y-1/2 flex-col items-center gap-3 px-6 text-center text-forest-800">
        <h1
          className="intro-title font-display text-[clamp(56px,17vw,104px)] leading-none font-extrabold tracking-[-0.03em]"
          style={{ textShadow: '0 0 22px rgb(255 255 255 / 0.9), 0 0 6px rgb(255 255 255 / 0.8), 0 3px 0 rgb(255 255 255 / 0.55)' }}
        >
          {env.appName}
        </h1>
        <p
          className="intro-tag max-w-[280px] text-[19px] leading-snug font-bold sm:max-w-md sm:text-[22px]"
          style={{ textShadow: '0 0 14px rgb(255 255 255 / 0.95), 0 0 4px rgb(255 255 255 / 0.85)' }}
        >
          Together, let&rsquo;s make our environment better.
        </p>
      </div>

      <span className="intro-hint absolute inset-x-0 bottom-[max(2rem,env(safe-area-inset-bottom))] text-center text-[13px] font-semibold tracking-[0.06em] text-[#F3F2E9]">
        <span className="intro-hint-pulse inline-block" style={{ textShadow: '0 1px 6px rgb(11 42 32 / 0.7)' }}>
          Tap anywhere to begin
        </span>
      </span>

      {/* tap anywhere to continue */}
      <Link
        to={next}
        aria-label={`Continue to ${user ? 'the app' : 'log in'}`}
        className="absolute inset-0 z-10 focus-visible:outline-offset-[-6px]"
      />
    </main>
  )
}
