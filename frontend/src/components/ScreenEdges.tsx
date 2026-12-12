// iPhone Safari paints the strip behind the clock and the strip around its bottom toolbar
// with the solid colour of whatever is fixed at the very top and bottom of the page
// (gradients are ignored, so without these it falls back to white). Each screen passes
// the colour its own top and bottom edges actually have, so the page runs edge to edge.
export function ScreenEdges({ top, bottom, className = 'md:hidden' }: { top?: string; bottom?: string; className?: string }) {
  return (
    <>
      {top && (
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed inset-x-0 top-0 z-40 h-[max(env(safe-area-inset-top),2px)] ${className}`}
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
