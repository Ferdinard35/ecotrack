// all route paths, use these instead of typing URLs
export const paths = {
  home: '/',
  welcome: '/welcome',
  login: '/login',
  register: '/register',
  verifyEmail: '/verify-email',

  // residences
  residenceStart: '/residence/start',
  residenceCreate: '/residence/create',
  residenceJoin: '/residence/join',
  residenceSettings: '/residence/settings',
  joinInvite: (code = ':code') => `/join/${code}`,

  // reports
  explore: '/reports',
  newReport: '/reports/new',
  report: (id = ':id') => `/reports/${id}`,
  editReport: (id = ':id') => `/reports/${id}/edit`,
  account: '/me',

  // owner / admin
  review: '/review',
  reviewReport: (id = ':id') => `/review/reports/${id}`,

  // platform account
  console: '/residences',
  consoleResidence: (id = ':id') => `/residences/${id}`,
  consoleCategories: '/categories',
  consoleAccounts: '/accounts',
} as const

// shareable invite link
export function inviteUrl(code: string): string {
  return `${window.location.origin}${paths.joinInvite(code)}`
}
