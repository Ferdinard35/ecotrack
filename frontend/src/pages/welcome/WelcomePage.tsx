import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { LOGO_PATH } from '../../components/logoPath'
import { env } from '../../config/env'
import { useAuth } from '../../hooks'
import { introStorage } from '../../lib/introStorage'
import { paths } from '../../routes/paths'
import { CONTOURS, Sprigs } from './introArt'
import './intro.css'
import { EDGE, ScreenEdges } from '../../components/ScreenEdges'

// "Eco" bold, the rest lighter, as in the design
const BOLD_PART = 3
const FIRST_LETTER_AT = 2.9
const LETTER_GAP = 0.07

export default function WelcomePage() {
  const { user } = useAuth()
  const next = user ? paths.home : paths.login

  // read once, so marking it seen below doesn't bounce this visit away
  const [alreadySeen] = useState(() => introStorage.seen())

  useEffect(() => {
    // counts as seen once the words are on screen
    const timer = window.setTimeout(introStorage.markSeen, FIRST_LETTER_AT * 1000)
    return () => window.clearTimeout(timer)
  }, [])

  if (alreadySeen) return <Navigate to={next} replace />

  const letters = env.appName.split('')

  return (
    <main className="fixed inset-0 overflow-hidden bg-[#2F7E5C] bg-[radial-gradient(110%_70%_at_85%_0%,rgb(117_185_138/0.6)_0%,rgb(117_185_138/0)_60%),radial-gradient(90%_60%_at_5%_100%,rgb(43_168_154/0.35)_0%,rgb(43_168_154/0)_62%),linear-gradient(160deg,#3F9A73_0%,#2F7E5C_45%,#245C43_100%)] text-white">
      <ScreenEdges top={EDGE.introTop} bottom={EDGE.introBottom} className="" />
      <div aria-hidden="true" className="intro-bg pointer-events-none absolute inset-0 overflow-hidden">
        <svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 opacity-10">
          {CONTOURS.map((d, i) => (
            <path key={i} d={d} fill="none" stroke="#FFFFFF" strokeWidth="1" strokeLinejoin="round" />
          ))}
        </svg>
        <Sprigs />
        <svg width="100%" height="100%" className="absolute inset-0 opacity-[0.14]">
          <filter id="intro-grain" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} stitchTiles="stitch" />
            <feColorMatrix type="matrix" values="0 0 0 0 0.06  0 0 0 0 0.2  0 0 0 0 0.15  1.4 0 0 0 -0.45" />
          </filter>
          <rect width="100%" height="100%" filter="url(#intro-grain)" />
        </svg>
      </div>

      {/* the phone-sized stage from the design, kept centred on any screen */}
      <div className="absolute top-1/2 left-1/2 h-[844px] w-[390px] -translate-x-1/2 -translate-y-1/2">
        <div className="intro-rip" style={{ animationDelay: '1s' }} />
        <div className="intro-rip" style={{ animationDelay: '1.7s' }} />

        <svg aria-hidden="true" width="110" height="110" viewBox="0 0 110 110" className="intro-mark absolute top-[275px] left-[140px] overflow-visible">
          <circle className="intro-disc" cx="55" cy="55" r="45" fill="#FFFFFF" />
          <circle
            className="intro-ring"
            cx="55"
            cy="55"
            r="51"
            fill="none"
            stroke="#00A388"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray="321"
            transform="rotate(-90 55 55)"
          />
          <g transform="translate(29.16 27.00) scale(0.018792)">
            <path className="intro-e" fill="#00A388" fillRule="evenodd" d={LOGO_PATH} />
          </g>
        </svg>

        <h1
          aria-label={env.appName}
          className="absolute inset-x-0 top-[422px] m-0 -translate-y-1/2 text-center font-display text-[60px] leading-[1.14] tracking-[-0.02em] [text-shadow:0_2px_16px_rgb(15_45_33/0.35)]"
        >
          <span aria-hidden="true">
            {letters.map((ch, i) => (
              <span key={i} className="intro-lt">
                <span
                  className="intro-l"
                  style={{ animationDelay: `${(FIRST_LETTER_AT + i * LETTER_GAP).toFixed(2)}s`, fontWeight: i < BOLD_PART ? 800 : 500 }}
                >
                  {ch}
                </span>
              </span>
            ))}
          </span>
        </h1>

        <p className="intro-tag absolute inset-x-0 top-[478px] mx-auto max-w-[270px] text-center text-[19px] leading-[1.35] font-bold [text-shadow:0_1px_10px_rgb(15_45_33/0.4)]">
          Together, let&rsquo;s make our environment better.
        </p>
      </div>

      <span className="intro-hint absolute inset-x-0 bottom-[max(30px,env(safe-area-inset-bottom))] text-center text-[13px] font-semibold tracking-[0.06em] [text-shadow:0_1px_6px_rgb(15_45_33/0.7)]">
        Tap anywhere to continue
      </span>

      {/* the whole screen is the link; Enter works on a focused link, Space is added below */}
      <Link
        to={next}
        replace
        aria-label={user ? 'Continue to EcoTrack' : 'Continue to log in'}
        onClick={introStorage.markSeen}
        onKeyDown={(e) => {
          if (e.key === ' ') {
            e.preventDefault()
            e.currentTarget.click()
          }
        }}
        className="absolute inset-0 z-10 focus-visible:outline-3 focus-visible:outline-offset-[-6px] focus-visible:outline-white"
      />
    </main>
  )
}
