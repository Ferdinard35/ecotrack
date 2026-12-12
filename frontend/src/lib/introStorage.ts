const KEY = 'ecotrack.introSeen'

// the intro only plays on the first visit to this browser
export const introStorage = {
  seen(): boolean {
    try {
      return localStorage.getItem(KEY) === '1'
    } catch {
      return false
    }
  },
  markSeen() {
    try {
      localStorage.setItem(KEY, '1')
    } catch {
      /* private mode, it just plays again */
    }
  },
}
