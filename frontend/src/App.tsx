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
            <RouterProvider router={router} />
          </ToastProvider>
        </AuthProvider>
      </MetaProvider>
    </ServerGate>
  )
}
