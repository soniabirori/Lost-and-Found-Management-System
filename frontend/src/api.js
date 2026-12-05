// One place that talks to the Web API.
// - Keeps the short-lived access token in memory only (never in localStorage).
// - When it expires (401), silently asks for a new one ONCE using the secure cookie.

let accessToken = null
let refreshPromise = null
let sessionListener = () => {}

export function setAccessToken(token) {
  accessToken = token
}

export function onSessionChange(listener) {
  sessionListener = listener
}

export class ApiError extends Error {
  constructor(status, message, errors) {
    super(message)
    this.status = status
    this.errors = errors || {}
  }
}

async function readBody(response) {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

// Only one refresh at a time, even if several requests fail together.
export function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) {
          accessToken = null
          sessionListener(null)
          return null
        }
        const data = await response.json()
        accessToken = data.accessToken
        sessionListener(data)
        return data
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

export async function request(path, { method = 'GET', body, form, retry = true } = {}) {
  const headers = {}
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`

  let payload
  if (form) {
    payload = form
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }

  const response = await fetch(path, { method, headers, body: payload, credentials: 'include' })

  if (response.status === 401 && retry && accessToken && !path.startsWith('/api/auth/')) {
    const refreshed = await refreshSession()
    if (refreshed) return request(path, { method, body, form, retry: false })
  }

  const data = await readBody(response)
  if (!response.ok) {
    let message = data && (data.message || data.title)
    if (response.status === 429) message = 'Too many attempts. Please wait a minute and try again.'
    if (response.status === 404 && !message) message = 'Not found.'
    throw new ApiError(response.status, message || 'Something went wrong. Please try again.', data && data.errors)
  }
  return data
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  del: (path) => request(path, { method: 'DELETE' }),
  upload: (path, form, method = 'POST') => request(path, { method, form })
}

// Turns API validation errors into { field: "message" } for the forms.
export function fieldErrors(error) {
  const result = {}
  if (!error || !error.errors) return result
  for (const [key, value] of Object.entries(error.errors)) {
    const field = key.charAt(0).toLowerCase() + key.slice(1)
    result[field] = Array.isArray(value) ? value.join(' ') : String(value)
  }
  return result
}
