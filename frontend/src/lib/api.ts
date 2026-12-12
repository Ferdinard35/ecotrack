import axios, { AxiosError } from 'axios'
import { env } from '../config/env'
import { tokenStorage } from './tokenStorage'

// base URL from VITE_API_URL
export const api = axios.create({
  baseURL: env.apiUrl,
  timeout: 30_000,
})

api.interceptors.request.use((config) => {
  const token = tokenStorage.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

type UnauthorizedListener = () => void
let onUnauthorized: UnauthorizedListener | null = null

// expired token -> log out
export function setUnauthorizedHandler(listener: UnauthorizedListener | null) {
  onUnauthorized = listener
}

let onNoResidence: (() => void) | null = null

// removed from the residence -> refresh
export function setNoResidenceHandler(listener: (() => void) | null) {
  onNoResidence = listener
}

api.interceptors.response.use(
  (res) => res,
  (error: AxiosError<{ details?: { code?: string } }>) => {
    if (error.response?.status === 401 && tokenStorage.get()) {
      tokenStorage.clear()
      onUnauthorized?.()
    }
    if (error.response?.status === 403 && error.response.data?.details?.code === 'NO_RESIDENCE') {
      onNoResidence?.()
    }
    return Promise.reject(error)
  },
)

interface ApiErrorBody {
  message?: string
  details?: Record<string, string>
}

export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.') {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    if (error.response?.data?.message) return error.response.data.message
    if (error.code === 'ECONNABORTED') return 'The server took too long to respond. Please try again.'
    if (!error.response) return 'Cannot reach the server. Check your connection and try again.'
  }
  if (error instanceof Error && error.message) return error.message
  return fallback
}

// the machine-readable code some errors carry, e.g. EMAIL_NOT_VERIFIED
export function getErrorCode(error: unknown): string | undefined {
  if (axios.isAxiosError<ApiErrorBody>(error)) return error.response?.data?.details?.code
  return undefined
}

// field errors from a 400
export function getFieldErrors(error: unknown): Record<string, string> {
  if (axios.isAxiosError<ApiErrorBody>(error)) return error.response?.data?.details ?? {}
  return {}
}
