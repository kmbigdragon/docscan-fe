const numberFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })
const relativeFormat = new Intl.RelativeTimeFormat('vi', { numeric: 'auto' })
const dateFormat = new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'short', year: 'numeric' })

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 ** 2) return `${numberFormat.format(bytes / 1024)} KB`
  if (bytes < 1024 ** 3) return `${numberFormat.format(bytes / 1024 ** 2)} MB`
  return `${numberFormat.format(bytes / 1024 ** 3)} GB`
}

export function formatRelative(timestamp: number, now = Date.now()): string {
  const seconds = Math.round((timestamp - now) / 1000)
  if (Math.abs(seconds) < 45) return 'vừa xong'
  const minutes = Math.round(seconds / 60)
  if (Math.abs(minutes) < 60) return relativeFormat.format(minutes, 'minute')
  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 24) return relativeFormat.format(hours, 'hour')
  const days = Math.round(hours / 24)
  if (Math.abs(days) < 7) return relativeFormat.format(days, 'day')
  return dateFormat.format(timestamp)
}

/** e.g. "Scan 08-10-2026 09h13": readable, day first, and already a valid file name. */
export function defaultDocumentName(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const day = `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`
  return `Scan ${day} ${pad(date.getHours())}h${pad(date.getMinutes())}`
}

/** Replaces characters that are not allowed in file names on common systems. */
export function safeFileName(name: string): string {
  const cleaned = name
    .replace(/[\\/]+/g, '-')
    .replace(/:/g, '.')
    // oxlint-disable-next-line no-control-regex
    .replace(/[*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return cleaned.slice(0, 120) || 'tai-lieu'
}
