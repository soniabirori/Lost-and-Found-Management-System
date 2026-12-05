export function formatDate(value) {
  if (!value) return ''
  const date = typeof value === 'string' && value.length === 10 ? new Date(value + 'T00:00:00') : new Date(value)
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateTime(value) {
  return new Date(value).toLocaleString(undefined, {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
  })
}
