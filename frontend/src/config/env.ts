const apiUrl = import.meta.env.VITE_API_URL?.trim()

if (!apiUrl) {
  throw new Error(
    'VITE_API_URL is not set. Copy .env.example to .env and set it to your backend URL.',
  )
}

// every API route lives under /api, so add it if the URL was given without it
const base = apiUrl.replace(/\/+$/, '')

export const env = {
  apiUrl: base.endsWith('/api') ? base : `${base}/api`,
  appName: import.meta.env.VITE_APP_NAME?.trim() || 'EcoTrack',
} as const
