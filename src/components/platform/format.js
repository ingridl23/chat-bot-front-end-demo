// Formatos y filtros compartidos por las pestañas del panel de plataforma.

const numberFmt = new Intl.NumberFormat('es-AR')
const compactFmt = new Intl.NumberFormat('es-AR', { notation: 'compact', maximumFractionDigits: 1 })
const decimalFmt = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 })

export const formatNumber = (n) => (n == null ? '—' : numberFmt.format(n))

// 12.900 -> "12,9 mil". Para valores grandes en tarjetas y ejes.
export const formatCompact = (n) => (n == null ? '—' : n < 10000 ? numberFmt.format(n) : compactFmt.format(n))

export const formatDecimal = (n) => (n == null ? '—' : decimalFmt.format(n))

export const formatMinutes = (min) => {
  if (min == null) return '—'
  if (min < 1) return `${Math.round(min * 60)} s`
  if (min < 60) return `${decimalFmt.format(min)} min`
  return `${decimalFmt.format(min / 60)} h`
}

export const formatMs = (ms) => {
  if (ms == null) return '—'
  return ms < 1000 ? `${Math.round(ms)} ms` : `${decimalFmt.format(ms / 1000)} s`
}

export const formatBytes = (bytes) => {
  if (bytes == null) return '—'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let value = bytes
  let i = 0
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024
    i++
  }
  return `${decimalFmt.format(value)} ${units[i]}`
}

// Las fechas del backend (LocalDate, "2026-12-22") se parten a mano: new Date("2026-12-22")
// las toma como UTC y en Argentina mostraría el día anterior.
export const parseDate = (iso) => {
  if (!iso) return null
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const formatDate = (iso) =>
  iso ? parseDate(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'

export const formatShortDate = (iso) =>
  iso ? parseDate(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' }) : ''

// LocalDateTime ("2026-12-22T10:30:00", hora del servidor) u OffsetDateTime (con zona).
export const formatDateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString('es-AR', {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
      })
    : '—'

// Date -> "yyyy-MM-dd" en la hora local.
export const toIsoDate = (date) => {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

// ===================== Filtros =====================

export const PERIOD_PRESETS = [
  { value: '7', label: 'Últimos 7 días' },
  { value: '30', label: 'Últimos 30 días' },
  { value: '90', label: 'Últimos 90 días' },
  { value: '365', label: 'Último año' },
  { value: 'custom', label: 'Rango de fechas' },
]

export const EMPTY_FILTERS = { organizationId: '', areaId: '', userId: '', period: '30', from: '', to: '' }

// Filtros de la pantalla -> query params del backend. null si el rango personalizado está
// incompleto (las consultas esperan a que se complete).
export function toParams(filters, { withPeriod = true } = {}) {
  const params = {}
  if (filters.organizationId) params.organizationId = filters.organizationId
  if (filters.areaId) params.areaId = filters.areaId
  if (filters.userId) params.userId = filters.userId
  if (!withPeriod) return params
  if (filters.period === 'custom') {
    if (!filters.from || !filters.to) return null
    params.from = filters.from
    params.to = filters.to
  } else {
    params.days = Number(filters.period)
  }
  return params
}

// Período efectivo [from, to] en fechas ISO, para nombres de archivo y textos.
export function periodRange(filters) {
  if (filters.period === 'custom') return { from: filters.from, to: filters.to }
  const to = new Date()
  const from = new Date()
  from.setDate(to.getDate() - Number(filters.period) + 1)
  return { from: toIsoDate(from), to: toIsoDate(to) }
}

// Resultados de una consulta del chat (QueryOutcome del backend).
export const OUTCOME_LABELS = {
  ANSWERED: 'Respondidas',
  NO_CONTEXT: 'Sin información en documentos',
  BLOCKED: 'Bloqueadas por seguridad',
  MODERATED: 'Rechazadas por moderación',
  ERROR: 'Con error',
}

export const outcomeLabel = (outcome) => OUTCOME_LABELS[outcome] ?? outcome
