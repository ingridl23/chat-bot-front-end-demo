import { useQuery } from '@tanstack/react-query'
import { getOrganizations, getAreas, getUsersByOrganization } from '../../services/api'
import { PERIOD_PRESETS, toIsoDate } from './format'
import { fieldClass } from './styles'

// Filtros del panel, en una fila arriba del contenido: organización, área, usuario y período.
// Área y usuario dependen de la organización: sin organización elegida quedan desactivados
// (abarcan todas). Cambiar la organización limpia área y usuario; cambiar el área limpia el
// usuario solo si ya no pertenece a ella.
//
// show: qué filtros mostrar en la pestaña activa ({ area, user, period }).
export default function PlatformFilters({ filters, onChange, show = {} }) {
  const { area: showArea = true, user: showUser = true, period: showPeriod = true } = show
  const orgId = filters.organizationId

  const { data: organizations = [] } = useQuery({
    queryKey: ['organizations'],
    queryFn: async () => (await getOrganizations()).data,
  })

  const { data: areas = [] } = useQuery({
    queryKey: ['areas', Number(orgId)],
    queryFn: async () => (await getAreas(orgId)).data,
    enabled: !!orgId,
  })

  const { data: users = [] } = useQuery({
    queryKey: ['users-by-organization', Number(orgId)],
    queryFn: async () => (await getUsersByOrganization(orgId)).data,
    enabled: !!orgId && showUser,
  })

  const visibleUsers = filters.areaId ? users.filter((u) => String(u.areaId) === String(filters.areaId)) : users

  const set = (patch) => onChange({ ...filters, ...patch })

  const changeOrganization = (value) => set({ organizationId: value, areaId: '', userId: '' })

  const changeArea = (value) => {
    const user = users.find((u) => String(u.id) === String(filters.userId))
    const keepUser = !value || (user && String(user.areaId) === String(value))
    set({ areaId: value, userId: keepUser ? filters.userId : '' })
  }

  const changePeriod = (value) => {
    if (value === 'custom' && !filters.from && !filters.to) {
      // Arranca con los últimos 30 días para no dejar el rango vacío.
      const to = new Date()
      const from = new Date()
      from.setDate(to.getDate() - 29)
      set({ period: value, from: toIsoDate(from), to: toIsoDate(to) })
    } else {
      set({ period: value })
    }
  }

  const label = 'flex flex-col gap-1 text-[12px] font-medium text-[var(--muted)] min-w-0'

  return (
    <div className="flex flex-wrap items-end gap-3 mb-6">
      <label className={label}>
        Organización
        <select value={orgId} onChange={(e) => changeOrganization(e.target.value)} className={fieldClass + ' min-w-[180px]'}>
          <option value="">Todas las organizaciones</option>
          {organizations.map((o) => (
            <option key={o.id} value={o.id}>{o.name}</option>
          ))}
        </select>
      </label>

      {showArea && (
        <label className={label}>
          Área
          <select
            value={filters.areaId}
            onChange={(e) => changeArea(e.target.value)}
            disabled={!orgId}
            title={orgId ? undefined : 'Elegí una organización para filtrar por área'}
            className={fieldClass + ' min-w-[160px]'}
          >
            <option value="">Todas las áreas</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </label>
      )}

      {showUser && (
        <label className={label}>
          Usuario
          <select
            value={filters.userId}
            onChange={(e) => set({ userId: e.target.value })}
            disabled={!orgId}
            title={orgId ? undefined : 'Elegí una organización para filtrar por usuario'}
            className={fieldClass + ' min-w-[160px]'}
          >
            <option value="">Todos los usuarios</option>
            {visibleUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {[u.userName, u.lastName].filter(Boolean).join(' ')}
              </option>
            ))}
          </select>
        </label>
      )}

      {showPeriod && (
        <>
          <label className={label}>
            Período
            <select value={filters.period} onChange={(e) => changePeriod(e.target.value)} className={fieldClass}>
              {PERIOD_PRESETS.map((p) => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>
          </label>
          {filters.period === 'custom' && (
            <>
              <label className={label}>
                Desde
                <input
                  type="date"
                  value={filters.from}
                  max={filters.to || undefined}
                  onChange={(e) => set({ from: e.target.value })}
                  className={fieldClass}
                />
              </label>
              <label className={label}>
                Hasta
                <input
                  type="date"
                  value={filters.to}
                  min={filters.from || undefined}
                  onChange={(e) => set({ to: e.target.value })}
                  className={fieldClass}
                />
              </label>
            </>
          )}
        </>
      )}
    </div>
  )
}
