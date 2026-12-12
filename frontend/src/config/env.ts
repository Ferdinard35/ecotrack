const apiUrl = import.meta.env.VITE_API_URL?.trim()

if (!apiUrl) {
  throw new Error(
    'VITE_API_URL is not set. Copy .env.example to .env and set it to your backend URL.',
  )
}

export const env = {
  apiUrl: apiUrl.replace(/\/$/, ''),
  appName: import.meta.env.VITE_APP_NAME?.trim() || 'EcoTrack',
} as const
