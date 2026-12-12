import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { PageDecor } from '../components/Decor'
import { DesktopNav, MobileNav } from '../components/Nav'
import { EDGE, ScreenEdges } from '../components/ScreenEdges'

// signed-in shell. tabs={false} hides the tab bar on form screens
export function AppLayout({ tabs = true }: { tabs?: boolean }) {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="page-bg relative isolate min-h-dvh">
      <PageDecor />
      <DesktopNav />
      <div className={tabs ? 'pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-14' : 'pb-8 md:pb-14'}>
        <Outlet />
      </div>
      {/* with tabs, the green tab bar is the bottom edge */}
      <ScreenEdges top={EDGE.band} bottom={tabs ? undefined : EDGE.page} />
      {tabs && <MobileNav />}
    </div>
  )
}
