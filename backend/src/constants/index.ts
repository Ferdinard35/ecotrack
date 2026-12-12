// the superuser runs the whole platform
export const SYSTEM_ROLES = ['user', 'superuser'] as const;
export type SystemRole = (typeof SYSTEM_ROLES)[number];

// role inside a residence
export const RESIDENCE_ROLES = ['owner', 'admin', 'resident'] as const;
export type ResidenceRole = (typeof RESIDENCE_ROLES)[number];

export const RESIDENT_STATUSES = ['active', 'pending', 'removed', 'left'] as const;
export type ResidentStatus = (typeof RESIDENT_STATUSES)[number];

export const RESIDENCE_LIMITS = {
  nameMin: 3,
  nameMax: 60,
  descriptionMax: 300,
  radiusMin: 100,
  radiusMax: 2000,
  radiusDefault: 300,
  // centres closer than this are probably the same place
  duplicateDistance: 200,
  // how far "near you" looks
  nearbyDistance: 10_000,
  inviteCodeLength: 8,
} as const;

// a category a resident suggests waits for the owner
export const CATEGORY_STATUSES = ['approved', 'pending'] as const;
export type CategoryStatus = (typeof CATEGORY_STATUSES)[number];

export const REPORT_STATUSES = ['pending', 'verified', 'in_progress', 'resolved', 'rejected'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

// sent to the frontend through /api/meta
export const STATUS_INFO: Record<ReportStatus, { label: string; description: string }> = {
  pending: { label: 'Pending', description: 'Submitted and waiting for review' },
  verified: { label: 'Verified', description: 'An administrator has confirmed the problem' },
  in_progress: { label: 'In Progress', description: 'Action is being taken to fix it' },
  resolved: { label: 'Resolved', description: 'The problem has been fixed' },
  rejected: {
    label: 'Rejected',
    description: 'The report was invalid, a duplicate or could not be confirmed',
  },
};

// allowed status moves, anything else gets refused
export const STATUS_TRANSITIONS: Record<ReportStatus, readonly ReportStatus[]> = {
  pending: ['verified', 'in_progress', 'rejected'],
  verified: ['in_progress', 'resolved', 'rejected'],
  in_progress: ['resolved', 'verified'],
  resolved: ['in_progress'], // problem came back
  rejected: ['pending'], // reconsider
};

// the reporter can't edit or delete after this
export const LOCKED_STATUSES: readonly ReportStatus[] = ['resolved'];

// still need attention
export const OPEN_STATUSES: readonly ReportStatus[] = ['pending', 'verified', 'in_progress'];

export const REPORT_SORTS = ['recent', 'oldest', 'upvotes'] as const;

export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const LIMITS = {
  titleMax: 120,
  descriptionMax: 2000,
  locationMax: 160,
  commentMax: 1000,
  noteMax: 500,
  nameMax: 80,
  passwordMin: 8,
  // bcrypt ignores anything past 72 bytes
  passwordMax: 72,
  pageSizeDefault: 12,
  pageSizeMax: 50,
  commentsPageDefault: 50,
  commentsPageMax: 100,
} as const;
