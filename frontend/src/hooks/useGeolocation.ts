import { useCallback, useState } from 'react'

export type GeoStatus = 'idle' | 'locating' | 'ready' | 'denied' | 'unavailable'

export interface Coords {
  lng: number
  lat: number
  accuracy: number
}

// one-off location lookup, only kept in state (the API doesn't store it either)
export function useGeolocation() {
  const [status, setStatus] = useState<GeoStatus>('idle')
  const [coords, setCoords] = useState<Coords | null>(null)

  const locate = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setStatus('unavailable')
      return Promise.resolve(null)
    }
    setStatus('locating')
    return new Promise<Coords | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const c = { lng: pos.coords.longitude, lat: pos.coords.latitude, accuracy: Math.round(pos.coords.accuracy) }
          setCoords(c)
          setStatus('ready')
          resolve(c)
        },
        (err) => {
          setStatus(err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable')
          resolve(null)
        },
        { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
      )
    })
  }, [])

  return { status, coords, locate }
}
