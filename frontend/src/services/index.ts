import { api } from '../lib/api'
import type {
  Account,
  AccountFilter,
  AuthResponse,
  Category,
  Comment,
  ConsoleResidence,
  ConsoleResidenceDetail,
  CurrentResidence,
  DuplicatePair,
  JoinRequest,
  MeResponse,
  Meta,
  OwnCategory,
  Paginated,
  Report,
  ReportInput,
  ReportQuery,
  ReportStatus,
  ResidenceAdminStats,
  ResidenceListItem,
  Resident,
  ResidenceRole,
  Session,
  Stats,
  StatusHistoryEntry,
} from '../types'

// auth
export const authService = {
  register: (body: { name: string; email: string; password: string }) =>
    api.post<{ verificationRequired: true; email: string }>('/auth/register', body).then((r) => r.data),
  verifyEmail: (body: { email: string; code: string }) =>
    api.post<AuthResponse>('/auth/verify-email', body).then((r) => r.data),
  resendCode: (email: string) => api.post('/auth/resend-code', { email }),
  login: (body: { email: string; password: string }) =>
    api.post<AuthResponse>('/auth/login', body).then((r) => r.data),
  me: () => api.get<MeResponse>('/auth/me').then((r) => r.data),
  logout: () => api.post('/auth/logout'),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    api.patch<AuthResponse>('/auth/password', body).then((r) => r.data),
}

// meta & stats
export const metaService = {
  get: () => api.get<Meta>('/meta').then((r) => r.data),
  health: () => api.get<{ status: string; db: string }>('/health').then((r) => r.data),
}

export const statsService = {
  get: () => api.get<Stats>('/stats').then((r) => r.data),
}

// residences
type Point = { lng: number; lat: number }

export const residenceService = {
  // not stored
  nearby: (point: Point) =>
    api.get<{ items: ResidenceListItem[] }>('/residences/nearby', { params: point }).then((r) => r.data.items),
  search: (q: string) =>
    api.get<{ items: ResidenceListItem[] }>('/residences/search', { params: { q } }).then((r) => r.data.items),
  checkDuplicates: (body: { name: string } & Partial<Point>) =>
    api.post<{ items: ResidenceListItem[] }>('/residences/check-duplicates', body).then((r) => r.data.items),
  create: (body: { name: string; description?: string; radiusMeters: number } & Point) =>
    api.post<Session>('/residences', body).then((r) => r.data),
  previewInvite: (code: string) =>
    api
      .get<{ residence: ResidenceListItem }>(`/residences/invite/${encodeURIComponent(code)}`)
      .then((r) => r.data.residence),
  joinWithInvite: (code: string) => api.post<Session>('/residences/join', { code }).then((r) => r.data),
  // joins now if you're inside, otherwise sends a request
  requestToJoin: (id: string, point?: Point) =>
    api.post<Session & { joined: boolean }>(`/residences/${id}/join`, point ?? {}).then((r) => r.data),
  cancelRequest: () => api.delete<Session>('/residences/requests/mine').then((r) => r.data),
}

type CategoryInput = { name: string; description?: string; icon?: string; isActive?: boolean }

// current residence
export const currentResidenceService = {
  get: () => api.get<CurrentResidence>('/residence').then((r) => r.data),
  leave: () => api.post<Session>('/residence/leave').then((r) => r.data),
  // owner living there alone: delete the residence and leave
  close: (confirmName: string) => api.post<Session>('/residence/close', { confirmName }).then((r) => r.data),
  update: (body: { name?: string; description?: string; radiusMeters?: number }) =>
    api.patch<CurrentResidence>('/residence', body).then((r) => r.data),
  regenerateInvite: () => api.post<{ inviteCode: string }>('/residence/invite').then((r) => r.data.inviteCode),
  stats: () => api.get<ResidenceAdminStats>('/residence/stats').then((r) => r.data),
  residents: () => api.get<{ items: Resident[] }>('/residence/residents').then((r) => r.data.items),
  requests: () => api.get<{ items: JoinRequest[] }>('/residence/requests').then((r) => r.data.items),
  approve: (membershipId: string) => api.post(`/residence/requests/${membershipId}/approve`),
  reject: (membershipId: string) => api.post(`/residence/requests/${membershipId}/reject`),
  setRole: (membershipId: string, role: 'admin' | 'resident') =>
    api.patch(`/residence/residents/${membershipId}/role`, { role }),
  remove: (membershipId: string) => api.delete(`/residence/residents/${membershipId}`),
  transfer: (membershipId: string) => api.post('/residence/transfer', { membershipId }),

  // the residence's own categories (owner only)
  categories: () => api.get<{ items: OwnCategory[] }>('/residence/categories').then((r) => r.data.items),
  addCategory: (body: CategoryInput) =>
    api.post<{ category: Category }>('/residence/categories', body).then((r) => r.data.category),
  updateCategory: (id: string, body: Partial<CategoryInput>) =>
    api.patch<{ category: Category }>(`/residence/categories/${id}`, body).then((r) => r.data.category),
  removeCategory: (id: string) => api.delete(`/residence/categories/${id}`),
  approveCategory: (id: string) => api.post(`/residence/categories/${id}/approve`),
  // a suggestion that isn't a real category: its reports move to moveTo
  rejectCategory: (id: string, moveTo: string) => api.post(`/residence/categories/${id}/reject`, { moveTo }),
}

// console
export const consoleService = {
  residences: (params: { verified?: boolean; q?: string; page?: number }) =>
    api
      .get<Paginated<ConsoleResidence>>('/console/residences', {
        params: Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')),
      })
      .then((r) => r.data),
  residence: (id: string) => api.get<ConsoleResidenceDetail>(`/console/residences/${id}`).then((r) => r.data),
  duplicates: () => api.get<{ items: DuplicatePair[] }>('/console/residences/duplicates').then((r) => r.data.items),
  setVerified: (id: string, verified: boolean) =>
    api.patch<{ _id: string; verified: boolean }>(`/console/residences/${id}`, { verified }).then((r) => r.data),
  remove: (id: string, confirmName: string) => api.delete(`/console/residences/${id}`, { data: { confirmName } }),
  residents: (id: string) =>
    api
      .get<{ residents: Resident[]; requests: JoinRequest[] }>(`/console/residences/${id}/residents`)
      .then((r) => r.data),
  setResidentRole: (id: string, membershipId: string, role: ResidenceRole) =>
    api.patch(`/console/residences/${id}/residents/${membershipId}`, { role }),
  removeResident: (id: string, membershipId: string) => api.delete(`/console/residences/${id}/residents/${membershipId}`),
  approve: (id: string, membershipId: string) => api.post(`/console/residences/${id}/requests/${membershipId}/approve`),
  reject: (id: string, membershipId: string) => api.post(`/console/residences/${id}/requests/${membershipId}/reject`),
  categoryUsage: () =>
    api
      .get<{ total: number; byCategory: { _id: string; count: number; open: number }[] }>('/console/categories/usage')
      .then((r) => r.data),
  accounts: (params: { q?: string; filter?: AccountFilter; page?: number }) =>
    api
      .get<Paginated<Account>>('/console/accounts', {
        params: Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')),
      })
      .then((r) => r.data),
  setSuspended: (id: string, suspended: boolean) => api.patch(`/console/accounts/${id}`, { suspended }),
  // when the sign-up code never arrived
  confirmEmail: (id: string) => api.post(`/console/accounts/${id}/confirm-email`),
  deleteAccount: (id: string, confirmEmail: string) =>
    api.delete<{ reportsRemoved: number }>(`/console/accounts/${id}`, { data: { confirmEmail } }).then((r) => r.data),
}

// categories: the shared list (the platform account edits it)

export const categoryService = {
  list: (opts: { includeInactive?: boolean } = {}) =>
    api
      .get<{ items: Category[] }>('/categories', { params: opts.includeInactive ? { all: true } : {} })
      .then((r) => r.data.items),
  create: (body: CategoryInput) =>
    api.post<{ category: Category }>('/categories', body).then((r) => r.data.category),
  update: (id: string, body: Partial<CategoryInput>) =>
    api.patch<{ category: Category }>(`/categories/${id}`, body).then((r) => r.data.category),
  remove: (id: string) => api.delete(`/categories/${id}`),
}

// reports
function toFormData(input: Partial<ReportInput>): FormData {
  const fd = new FormData()
  for (const key of ['title', 'description', 'category', 'location'] as const) {
    const value = input[key]
    if (value !== undefined) fd.append(key, value)
  }
  if (input.newCategory) {
    fd.append('newCategoryName', input.newCategory.name)
    if (input.newCategory.description) fd.append('newCategoryDescription', input.newCategory.description)
    if (input.newCategory.icon) fd.append('newCategoryIcon', input.newCategory.icon)
  }
  if (input.photo) fd.append('photo', input.photo)
  if (input.removePhoto) fd.append('removePhoto', 'true')
  return fd
}

function cleanQuery(query: ReportQuery) {
  return Object.fromEntries(
    Object.entries(query).filter(([, v]) => v !== undefined && v !== '' && v !== false),
  )
}

export const reportService = {
  list: (query: ReportQuery = {}) =>
    api.get<Paginated<Report>>('/reports', { params: cleanQuery(query) }).then((r) => r.data),
  get: (id: string) => api.get<{ report: Report }>(`/reports/${id}`).then((r) => r.data.report),
  create: (input: ReportInput) =>
    api.post<{ report: Report }>('/reports', toFormData(input)).then((r) => r.data.report),
  update: (id: string, input: Partial<ReportInput>) =>
    api.patch<{ report: Report }>(`/reports/${id}`, toFormData(input)).then((r) => r.data.report),
  remove: (id: string) => api.delete(`/reports/${id}`),

  upvote: (id: string) =>
    api.post<{ upvoteCount: number; hasUpvoted: boolean }>(`/reports/${id}/upvote`).then((r) => r.data),
  removeUpvote: (id: string) =>
    api.delete<{ upvoteCount: number; hasUpvoted: boolean }>(`/reports/${id}/upvote`).then((r) => r.data),

  history: (id: string) =>
    api.get<{ items: StatusHistoryEntry[] }>(`/reports/${id}/history`).then((r) => r.data.items),
  updateStatus: (id: string, body: { status: ReportStatus; note?: string }) =>
    api
      .patch<{ report: Pick<Report, '_id' | 'status'>; history: StatusHistoryEntry }>(
        `/reports/${id}/status`,
        body,
      )
      .then((r) => r.data),
  addNote: (id: string, note: string) =>
    api.post<{ history: StatusHistoryEntry }>(`/reports/${id}/notes`, { note }).then((r) => r.data.history),
}

// comments
export const commentService = {
  list: (reportId: string) =>
    api.get<{ items: Comment[] }>(`/reports/${reportId}/comments`).then((r) => r.data.items),
  add: (reportId: string, body: string) =>
    api.post<{ comment: Comment }>(`/reports/${reportId}/comments`, { body }).then((r) => r.data.comment),
  update: (commentId: string, body: string) =>
    api.patch<{ comment: Comment }>(`/comments/${commentId}`, { body }).then((r) => r.data.comment),
  remove: (commentId: string) => api.delete(`/comments/${commentId}`),
}
