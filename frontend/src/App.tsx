import { RouterProvider } from 'react-router-dom'
import { ServerGate } from './components/ServerGate'
import { AuthProvider } from './context/AuthProvider'
import { MetaProvider } from './context/MetaProvider'
import { ToastProvider } from './context/ToastProvider'
import { router } from './routes/router'

export default function App() {
  return (
    <ServerGate>
      <MetaProvider>
        <AuthProvider>
          <ToastProvider>
            {/* every screen starts with a green header, so the phone's status bar area matches it */}
            <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-40 h-[env(safe-area-inset-top)] bg-[#2f7558]" />
            <RouterProvider router={router} />
          </ToastProvider>
        </AuthProvider>
      </MetaProvider>
    </ServerGate>
  )
}
