import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { PageDecor } from '../components/Decor'
import { DesktopNav, MobileNav } from '../components/Nav'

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
      <div className={tabs ? 'pb-28 md:pb-14' : 'pb-32 md:pb-14'}>
        <Outlet />
      </div>
      {tabs && <MobileNav />}
    </div>
  )
}
