import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getPlatformAreas, getPlatformUsers } from '../../services/api'
import { formatDateTime, formatMinutes, formatMs, formatNumber, toParams } from './format'
import { Card, DataTable, ErrorText, Loading, Segmented } from './ui'
import CsvButton from './CsvButton'

const VIEWS = [
  { value: 'areas', label: 'Por área' },
  { value: 'users', label: 'Por usuario' },
]

// Uso del chat en el período, agrupado por área o por usuario. Conversaciones y mensajes
// cuentan por el área actual del usuario; consultas y tokens por el área que tenía al preguntar.
export default function UsageTab({ filters, delimiter }) {
  const [view, setView] = useState('areas')
  const params = toParams(filters)

  if (!params) {
    return <p className="text-[13px] text-[var(--muted)]">Completá las fechas del rango para ver el uso.</p>
  }

  return (
    <div className="flex flex-col gap-4">
      <Segmented options={VIEWS} value={view} onChange={setView} size="md" />
      {view === 'areas' ? (
        <AreasCard params={params} filters={filters} delimiter={delimiter} />
      ) : (
        <UsersCard params={params} filters={filters} delimiter={delimiter} />
      )}
    </div>
  )
}

const tokens = (row) => formatNumber(row.promptTokens + row.completionTokens)

function AreasCard({ params, filters, delimiter }) {
  // El filtro de usuario no aplica a la vista por área.
  const { userId: _ignored, ...areaParams } = params
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['platform', 'areas', areaParams],
    queryFn: async () => (await getPlatformAreas(areaParams)).data,
  })
  const manyOrgs = !filters.organizationId

  return (
    <Card
      title="Uso por área"
      subtitle={filters.userId ? 'El filtro de usuario no se aplica a esta vista.' : undefined}
      actions={<CsvButton kind="areas" name="estadisticas-areas" filters={{ ...filters, userId: '' }} delimiter={delimiter} />}
    >
      {isLoading && <Loading />}
      {isError && <ErrorText error={error} />}
      {data && (
        <DataTable
          rowKey={(a) => `${a.organizationId}/${a.areaId}`}
          rows={data}
          columns={[
            {
              key: 'areaName',
              label: 'Área',
              render: (a) => (
                <div>
                  <div className="text-[var(--text)] font-medium">{a.areaName}</div>
                  {manyOrgs && <div className="text-[12px] text-[var(--muted)]">{a.organizationName}</div>}
                </div>
              ),
            },
            { key: 'users', label: 'Usuarios', align: 'right', render: (a) => `${formatNumber(a.enabledUsers)} / ${formatNumber(a.users)}` },
            { key: 'activeUsers', label: 'Activos', align: 'right', render: (a) => formatNumber(a.activeUsers) },
            { key: 'conversations', label: 'Conversaciones', align: 'right', render: (a) => formatNumber(a.conversations) },
            { key: 'avgDurationMinutes', label: 'Duración prom.', align: 'right', render: (a) => formatMinutes(a.avgDurationMinutes) },
            { key: 'userMessages', label: 'Preguntas', align: 'right', render: (a) => formatNumber(a.userMessages) },
            { key: 'unanswered', label: 'Sin respuesta', align: 'right', render: (a) => `${formatNumber(a.unanswered)} de ${formatNumber(a.queries)}` },
            { key: 'tokens', label: 'Tokens', align: 'right', render: tokens },
            { key: 'avgResponseMs', label: 'Respuesta prom.', align: 'right', render: (a) => formatMs(a.avgResponseMs) },
          ]}
        />
      )}
      {data?.length > 0 && (
        <p className="text-[12px] text-[var(--muted)] mt-3">Usuarios: habilitados / total.</p>
      )}
    </Card>
  )
}

function UsersCard({ params, filters, delimiter }) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['platform', 'users', params],
    queryFn: async () => (await getPlatformUsers(params)).data,
  })
  const manyOrgs = !filters.organizationId

  return (
    <Card
      title="Uso por usuario"
      subtitle="Ordenado por uso del chat, incluye a quienes no lo usaron."
      actions={<CsvButton kind="users" name="estadisticas-usuarios" filters={filters} delimiter={delimiter} />}
    >
      {isLoading && <Loading />}
      {isError && <ErrorText error={error} />}
      {data && (
        <DataTable
          rowKey={(u) => u.userId}
          rows={data}
          empty="No hay usuarios para los filtros elegidos."
          columns={[
            {
              key: 'userName',
              label: 'Usuario',
              render: (u) => (
                <div>
                  <div className="text-[var(--text)] font-medium">
                    {[u.userName, u.lastName].filter(Boolean).join(' ')}
                    {u.enabled === false && <span className="ml-1.5 text-[11.5px] text-[var(--muted)]">(deshabilitado)</span>}
                  </div>
                  <div className="text-[12px] text-[var(--muted)]">{u.email}</div>
                </div>
              ),
            },
            {
              key: 'areaName',
              label: 'Área',
              render: (u) => (
                <div>
                  <div>{u.areaName}</div>
                  {manyOrgs && <div className="text-[12px] text-[var(--muted)]">{u.organizationName}</div>}
                </div>
              ),
            },
            { key: 'conversations', label: 'Conversaciones', align: 'right', render: (u) => formatNumber(u.conversations) },
            { key: 'userMessages', label: 'Preguntas', align: 'right', render: (u) => formatNumber(u.userMessages) },
            { key: 'unanswered', label: 'Sin respuesta', align: 'right', render: (u) => `${formatNumber(u.unanswered)} de ${formatNumber(u.queries)}` },
            { key: 'tokens', label: 'Tokens', align: 'right', render: tokens },
            { key: 'lastActivityAt', label: 'Última actividad', align: 'right', render: (u) => formatDateTime(u.lastActivityAt) },
          ]}
        />
      )}
    </Card>
  )
}
