import { useEffect, useState, type ReactNode } from 'react'
import { env } from '../config/env'
import { Button, Spinner } from './Button'
import { Icon } from './Icon'

// the free server sleeps when nobody uses it and takes up to a minute to wake.
// check /health first: awake, the app opens straight away; asleep, people see why they're waiting
const SHOW_AFTER_MS = 1200
const RETRY_EVERY_MS = 3000
const GIVE_UP_AFTER_MS = 120_000

type State = 'checking' | 'waking' | 'ready' | 'down'

async function isUp(signal: AbortSignal) {
  try {
    const res = await fetch(`${env.apiUrl}/health`, { cache: 'no-store', signal })
    return res.ok
  } catch {
    return false
  }
}

export function ServerGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>('checking')
  const [attempt, setAttempt] = useState(0)
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const started = Date.now()
    let retry: number | undefined
    // only show the waiting screen if the first answer is slow
    const reveal = window.setTimeout(() => setState((s) => (s === 'checking' ? 'waking' : s)), SHOW_AFTER_MS)
    const tick = window.setInterval(() => setSeconds(Math.round((Date.now() - started) / 1000)), 1000)

    const check = async () => {
      if (await isUp(controller.signal)) return setState('ready')
      if (controller.signal.aborted) return
      if (Date.now() - started > GIVE_UP_AFTER_MS) return setState('down')
      setState('waking')
      retry = window.setTimeout(check, RETRY_EVERY_MS)
    }
    void check()

    return () => {
      controller.abort()
      window.clearTimeout(reveal)
      window.clearTimeout(retry)
      window.clearInterval(tick)
    }
  }, [attempt])

  if (state === 'ready') return children
  if (state === 'checking') return null

  return (
    <main className="page-bg flex min-h-dvh items-center justify-center px-4">
      <div role="status" aria-live="polite" className="card flex w-full max-w-sm flex-col items-center gap-4 p-8 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-leaf-300 to-leaf-400 text-forest-900">
          <Icon name="leaf" size={28} />
        </span>
        {state === 'waking' ? (
          <>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-forest-800">Waking up {env.appName}</h1>
            <p className="text-sm leading-relaxed text-muted">
              The server naps when nobody&rsquo;s around. It&rsquo;s starting now and usually takes under a minute.
            </p>
            <span className="flex items-center gap-2 text-sm font-semibold text-forest-650">
              <Spinner className="size-4" />
              {seconds < 5 ? 'Connecting…' : `Still starting… ${seconds}s`}
            </span>
          </>
        ) : (
          <>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-forest-800">Can&rsquo;t reach {env.appName}</h1>
            <p className="text-sm leading-relaxed text-muted">The server didn&rsquo;t answer. Check your connection and try again.</p>
            <Button
              onClick={() => {
                setSeconds(0)
                setState('waking')
                setAttempt((n) => n + 1)
              }}
            >
              Try again
            </Button>
          </>
        )}
      </div>
    </main>
  )
}
