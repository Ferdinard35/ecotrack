// iPhone Safari colours the strip behind the clock and the strip around its bottom toolbar
// from the solid colour fixed at the very top and bottom of the page (gradients are ignored,
// so without these it falls back to white). The top one is a hairline so the header's own
// design still shows behind the clock; each screen passes the colours of its own edges.
export function ScreenEdges({ top, bottom, className = 'md:hidden' }: { top?: string; bottom?: string; className?: string }) {
  return (
    <>
      {top && (
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed inset-x-0 top-0 z-40 h-0.5 ${className}`}
          style={{ backgroundColor: top }}
        />
      )}
      {bottom && (
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed inset-x-0 bottom-0 z-40 h-[max(env(safe-area-inset-bottom),4px)] ${className}`}
          style={{ backgroundColor: bottom }}
        />
      )}
    </>
  )
}

// colours of the app's edges, matched to the header band and the light page background
export const EDGE = {
  band: '#2F7558',
  page: '#F1F8F3',
  card: '#EAF5ED',
  introTop: '#4A9A74',
  introBottom: '#2A6B4F',
} as const
