const SESSION_KEY = 'admin_auth'

// Hardcoded credentials — change these to your own
export const ADMIN_EMAIL = 'varun30ec4@gmail.com'
export const ADMIN_PASSWORD = 'chvarun@2004'

export function login(email: string, password: string): boolean {
  if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
    sessionStorage.setItem(SESSION_KEY, 'true')
    return true
  }
  return false
}

export function logout() {
  sessionStorage.removeItem(SESSION_KEY)
}

export function isAuthenticated(): boolean {
  return sessionStorage.getItem(SESSION_KEY) === 'true'
}
