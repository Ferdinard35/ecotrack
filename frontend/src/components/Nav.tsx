import { Link, NavLink } from 'react-router-dom'
import { env } from '../config/env'
import { useAuth } from '../hooks'
import { paths } from '../routes/paths'
import { Contours } from './Decor'
import { Icon, type IconName } from './Icon'

interface NavItem {
  to: string
  label: string
  icon: IconName
  // gold button
  accent?: boolean
  end?: boolean
  // left off the phone tab bar to keep it at 5 items
  desktopOnly?: boolean
}

// resident: Home, Explore, Report, Account
// owner/admin: + Review
// platform account: Residences, Accounts, Categories, Account (no residence of their own)
function useNavItems(): NavItem[] {
  const { isSuperuser, isResidenceAdmin, membership } = useAuth()
  if (isSuperuser) {
    return [
      { to: paths.console, label: 'Residences', icon: 'dashboard', end: true },
      { to: paths.consoleAccounts, label: 'Accounts', icon: 'users' },
      { to: paths.consoleCategories, label: 'Categories', icon: 'tag' },
      { to: paths.account, label: 'Account', icon: 'user' },
    ]
  }
  const items: NavItem[] = []
  if (membership) {
    items.push(
      { to: paths.home, label: 'Home', icon: 'home', end: true },
      { to: paths.explore, label: 'Explore', icon: 'search', end: true },
      { to: paths.newReport, label: 'Report', icon: 'plus', accent: true },
    )
  }
  if (isResidenceAdmin) items.push({ to: paths.review, label: 'Review', icon: 'list' })
  items.push({ to: paths.account, label: 'Account', icon: 'user' })
  return items
}

// phones
export function MobileNav() {
  const items = useNavItems().filter((item) => !item.desktopOnly)
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 isolate overflow-hidden border-t border-forest-600/20 bg-forest-800 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgb(36_92_67/0.12)] md:hidden"
    >
      <Contours cx={200} cy={60} rings={6} gap={26} color="#398A67" opacity={0.25} className="-z-10" />
      <ul className="flex h-[76px] items-start justify-around px-3 pt-2">
        {items.map((item) => (
          <li key={item.to}>
            <NavLink to={item.to} end={item.end} className="flex min-h-14 w-[72px] flex-col items-center justify-center gap-1 text-[11px]">
              {({ isActive }) => (
                <>
                  {item.accent ? (
                    <span className="btn-press flex h-[30px] w-12 items-center justify-center rounded-xl bg-gradient-to-br from-gold-soft to-gold text-forest-900 shadow-[0_4px_10px_rgb(242_183_60/0.4)]">
                      <Icon name={item.icon} size={18} stroke={2.4} />
                    </span>
                  ) : (
                    <span
                      className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-200 ${
                        isActive ? 'bg-gradient-to-br from-forest-500 to-forest-650 text-white shadow-[0_4px_10px_rgb(0_0_0/0.18)]' : 'text-mint-100/70'
                      }`}
                    >
                      <Icon name={item.icon} size={isActive ? 20 : 22} stroke={isActive ? 2 : 1.8} />
                    </span>
                  )}
                  <span className={isActive ? 'font-bold text-white' : 'font-medium text-mint-100/70'}>{item.label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

// tablet and up
export function DesktopNav() {
  const items = useNavItems()
  const { user, isSuperuser } = useAuth()
  return (
    <nav aria-label="Main" className="sticky top-0 z-30 hidden border-b border-forest-600/20 bg-forest-800 md:block">
      <div className="mx-auto flex h-16 max-w-5xl items-center gap-2 px-8">
        <Link to={items[0].to} className="mr-3 flex shrink-0 items-center gap-2.5 text-white lg:mr-6">
          <span className="flex size-9 items-center justify-center rounded-[10px] bg-gradient-to-br from-leaf-300 to-leaf-400 text-forest-900">
            <Icon name="leaf" size={20} />
          </span>
          <span className="font-display text-xl font-bold tracking-tight">{env.appName}</span>
        </Link>
        {items
          .filter((item) => !item.accent)
          .map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex h-10 shrink-0 items-center gap-2 rounded-full px-3 text-sm font-semibold whitespace-nowrap transition-colors lg:px-4 ${
                  isActive ? 'bg-white/15 text-white' : 'text-mint-100/80 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon name={item.icon} size={18} />
              {item.label}
            </NavLink>
          ))}
        <span className="flex-1" />
        {items
          .filter((item) => item.accent)
          .map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="btn-press flex h-10 shrink-0 items-center gap-2 rounded-xl bg-gradient-to-br from-gold-soft to-gold px-4 text-sm font-bold whitespace-nowrap text-forest-900"
            >
              <Icon name={item.icon} size={16} stroke={2.4} />
              <span>
                Report<span className="hidden lg:inline"> an issue</span>
              </span>
            </Link>
          ))}
        {/* the platform account's name isn't shown, it would only read as a role */}
        {user && !isSuperuser && items.length <= 4 && (
          <span className="ml-3 hidden max-w-40 truncate text-sm whitespace-nowrap text-mint-100 lg:inline">{user.name}</span>
        )}
      </div>
    </nav>
  )
}
