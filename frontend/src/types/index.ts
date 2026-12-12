// match the API responses (see backend/API.md)

export type SystemRole = 'user' | 'superuser'
export type ResidenceRole = 'owner' | 'admin' | 'resident'
export type ReportStatus = 'pending' | 'verified' | 'in_progress' | 'resolved' | 'rejected'
export type ReportSort = 'recent' | 'oldest' | 'upvotes'

export interface User {
  _id: string
  name: string
  email: string
  systemRole: SystemRole
  createdAt: string
}

// residences

export interface ResidenceSummary {
  _id: string
  name: string
  slug: string
  description: string
  verified: boolean
  radiusMeters: number | null
  // owner/admin only
  inviteCode?: string
}

export interface Membership {
  _id: string
  role: ResidenceRole
  joinedAt: string | null
  residence: ResidenceSummary
}

export interface PendingRequest {
  _id: string
  requestedAt: string
  residence: ResidenceSummary
}

// returned by login, register, /auth/me and join/leave
export interface Session {
  membership: Membership | null
  pendingRequest: PendingRequest | null
}

export interface AuthResponse extends Session {
  token: string
  user: User
}

export interface MeResponse extends Session {
  user: User
}

export interface ResidenceListItem extends ResidenceSummary {
  location: { lng: number; lat: number }
  residentCount: number
  // "near you" only
  distanceMeters?: number
  inside?: boolean
  // duplicate check only
  reasons?: string[]
}

export interface CurrentResidence {
  // owner only: suggested categories waiting for approval
  pendingCategoryCount?: number
  residence: ResidenceListItem & { inviteCode?: string }
  role: ResidenceRole
  residentCount: number
  pendingCount: number
}

export interface Resident {
  _id: string
  role: ResidenceRole
  joinedAt: string | null
  user: { _id: string; name: string; email: string }
}

export interface JoinRequest {
  _id: string
  requestedAt: string
  user: { _id: string; name: string; email: string }
}

export interface ResidenceAdminStats {
  residents: number
  admins: number
  pendingRequests: number
  awaitingReview: number
  pendingCategories: number
}

export interface ConsoleResidence {
  _id: string
  name: string
  slug: string
  verified: boolean
  createdAt: string
  owner: { _id: string; name: string; email: string } | null
  residentCount: number
  reportCount: number
}

export interface ConsoleResidenceDetail {
  residence: {
    _id: string
    name: string
    slug: string
    description: string
    verified: boolean
    radiusMeters: number
    location: { lng: number; lat: number }
    inviteCode: string
    createdAt: string
  }
  owner: { _id: string; name: string; email: string } | null
  admins: string[]
  residentCount: number
  reportCount: number
  pendingCount: number
  duplicates: ResidenceListItem[]
}

export interface DuplicatePair {
  a: { _id: string; name: string; verified: boolean }
  b: { _id: string; name: string; verified: boolean }
  distanceMeters: number
}

// approved categories are on everyone's list. pending = a resident's suggestion the owner hasn't approved
export type CategoryStatus = 'approved' | 'pending'

export interface Category {
  _id: string
  name: string
  slug: string
  description: string
  icon: string
  isActive: boolean
  // null for the ones every residence shares
  residence: string | null
  status: CategoryStatus
  createdAt: string
  updatedAt: string
}

// the owner's list of their residence's own categories
export interface OwnCategory extends Category {
  createdBy: { _id: string; name: string } | null
  reportCount: number
}

export interface Photo {
  url: string
  publicId: string
}

export interface Report {
  _id: string
  title: string
  description: string
  category: Pick<Category, '_id' | 'name' | 'slug' | 'icon' | 'status'>
  location: string
  photo: Photo | null
  status: ReportStatus
  reporter: Pick<User, '_id' | 'name'>
  upvoteCount: number
  commentCount: number
  hasUpvoted: boolean
  createdAt: string
  updatedAt: string
}

export interface Comment {
  _id: string
  report: string
  // role in this residence
  author: Pick<User, '_id' | 'name'> & { role: ResidenceRole }
  body: string
  createdAt: string
  updatedAt: string
}

export interface StatusHistoryEntry {
  _id: string
  report: string
  fromStatus: ReportStatus | null
  toStatus: ReportStatus
  note: string
  changedBy: Pick<User, '_id' | 'name'>
  createdAt: string
}

// the platform account's list of everyone else
export type AccountFilter = 'all' | 'active' | 'suspended' | 'unconfirmed'

export interface Account {
  _id: string
  name: string
  email: string
  emailVerified: boolean
  suspended: boolean
  suspendedAt: string | null
  createdAt: string
  residence: { _id: string; name: string; role: ResidenceRole } | null
  reportCount: number
}

export interface Paginated<T> {
  items: T[]
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface StatusInfo {
  value: ReportStatus
  label: string
  description: string
}

export interface Meta {
  statuses: StatusInfo[]
  lockedStatuses: ReportStatus[]
  openStatuses: ReportStatus[]
  statusTransitions: Record<ReportStatus, ReportStatus[]>
  sorts: ReportSort[]
  systemRoles: SystemRole[]
  residenceRoles: ResidenceRole[]
  residence: {
    nameMin: number
    nameMax: number
    descriptionMax: number
    radiusMin: number
    radiusMax: number
    radiusDefault: number
    duplicateDistance: number
    nearbyDistance: number
    inviteCodeLength: number
  }
  limits: {
    titleMax: number
    descriptionMax: number
    locationMax: number
    commentMax: number
    noteMax: number
    nameMax: number
    passwordMin: number
    pageSizeDefault: number
    pageSizeMax: number
  }
  upload: {
    enabled: boolean
    maxSizeMb: number
    acceptedTypes: string[]
  }
}

export interface Stats {
  total: number
  byStatus: Record<ReportStatus, number>
  byCategory: { _id: string; name: string; slug: string; icon: string; count: number; open: number }[]
}

export interface ReportQuery {
  q?: string
  category?: string
  status?: ReportStatus
  location?: string
  mine?: boolean
  sort?: ReportSort
  page?: number
  limit?: number
}

export interface ReportInput {
  title: string
  description: string
  // empty when suggesting a new category instead
  category?: string
  newCategory?: { name: string; description?: string; icon?: string }
  location: string
  photo?: File | null
  removePhoto?: boolean
}
