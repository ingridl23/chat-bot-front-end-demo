import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getPlatformSummary, getPlatformConversations, getPlatformTokens } from '../../services/api'
import DailyBarChart from './DailyBarChart'
import {
  formatCompact, formatDate, formatDateTime, formatDecimal, formatMinutes, formatMs, formatNumber, toParams,
} from './format'
import { Card, DataTable, ErrorText, Loading, Segmented, StatTile } from './ui'
import { buttonSecondary } from './styles'

const SERIES = [
  { value: 'conversations', label: 'Conversaciones' },
  { value: 'userMessages', label: 'Preguntas' },
  { value: 'messages', label: 'Mensajes' },
  { value: 'activeUsers', label: 'Usuarios activos' },
]

// Resumen: totales actuales, actividad diaria del período y tokens por proveedor.
export default function OverviewTab({ filters }) {
  const scope = toParams(filters, { withPeriod: false })
  const params = toParams(filters)

  return (
    <div className="flex flex-col gap-5">
      <SummaryTiles scope={scope} />
      {params ? (
        <>
          <ActivityCard params={params} />
          <TokensCard params={params} />
        </>
      ) : (
        <p className="text-[13px] text-[var(--muted)]">Completá las fechas del rango para ver la actividad.</p>
      )}
    </div>
  )
}

function SummaryTiles({ scope }) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['platform', 'summary', scope],
    queryFn: async () => (await getPlatformSummary(scope)).data,
  })

  if (isLoading) return <Loading />
  if (isError) return <ErrorText error={error} />

  return (
    <div>
      <p className="text-[12.5px] text-[var(--muted)] mb-2">Totales actuales (no dependen del período)</p>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <StatTile
          label="Conversaciones"
          value={formatCompact(data.conversations)}
          detail={`${formatNumber(data.openConversations)} abiertas`}
        />
        <StatTile
          label="Mensajes"
          value={formatCompact(data.messages)}
          detail={`${formatNumber(data.userMessages)} preguntas`}
        />
        <StatTile
          label={`Activos (${data.activeUserDays} días)`}
          value={formatNumber(data.activeUsers)}
          detail={`de ${formatNumber(data.enabledUsers)} habilitados`}
        />
        <StatTile
          label="FAQs"
          value={formatNumber(data.faqs)}
          detail={`${formatNumber(data.activeFaqs)} activas`}
        />
        <StatTile
          label="Consultas sin respuesta"
          value={formatNumber(data.unansweredQueries)}
          detail={`de ${formatNumber(data.queries)} registradas`}
        />
        <StatTile
          label="Archivadas"
          value={formatCompact(data.archivedConversations)}
          detail={`${formatNumber(data.archivedMessages)} mensajes`}
        />
      </div>
    </div>
  )
}

function ActivityCard({ params }) {
  const [series, setSeries] = useState('conversations')
  const [asTable, setAsTable] = useState(false)

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['platform', 'conversations', params],
    queryFn: async () => (await getPlatformConversations(params)).data,
  })

  const seriesLabel = SERIES.find((s) => s.value === series).label

  return (
    <Card
      title="Actividad por día"
      subtitle={data ? `${formatDate(data.from)} al ${formatDate(data.to)}` : undefined}
      actions={
        <>
          {!asTable && <Segmented options={SERIES} value={series} onChange={setSeries} />}
          <button type="button" className={buttonSecondary} onClick={() => setAsTable((v) => !v)}>
            {asTable ? 'Ver gráfico' : 'Ver tabla'}
          </button>
        </>
      }
    >
      {isLoading && <Loading />}
      {isError && <ErrorText error={error} />}
      {data && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
            <Figure label="Conversaciones nuevas" value={formatNumber(data.conversations)} />
            <Figure label="Preguntas" value={formatNumber(data.userMessages)} />
            <Figure label="Duración promedio" value={formatMinutes(data.avgDurationMinutes)} />
            <Figure label="Mensajes por conversación" value={formatDecimal(data.avgMessagesPerConversation)} />
          </div>
          {asTable ? (
            <DataTable
              rowKey={(d) => d.date}
              rows={[...data.daily].reverse()}
              columns={[
                { key: 'date', label: 'Día', render: (d) => formatDate(d.date) },
                { key: 'conversations', label: 'Conversaciones', align: 'right', render: (d) => formatNumber(d.conversations) },
                { key: 'userMessages', label: 'Preguntas', align: 'right', render: (d) => formatNumber(d.userMessages) },
                { key: 'messages', label: 'Mensajes', align: 'right', render: (d) => formatNumber(d.messages) },
                { key: 'activeUsers', label: 'Usuarios activos', align: 'right', render: (d) => formatNumber(d.activeUsers) },
              ]}
            />
          ) : (
            <DailyBarChart data={data.daily.map((d) => ({ date: d.date, value: d[series] }))} label={seriesLabel} />
          )}
        </>
      )}
    </Card>
  )
}

function TokensCard({ params }) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['platform', 'tokens', params],
    queryFn: async () => (await getPlatformTokens(params)).data,
  })

  return (
    <Card
      title="Uso de tokens por proveedor"
      subtitle={
        data?.trackedSince
          ? `Registrado desde el ${formatDateTime(data.trackedSince)}`
          : data
            ? 'Todavía no hay consultas registradas.'
            : undefined
      }
    >
      {isLoading && <Loading />}
      {isError && <ErrorText error={error} />}
      {data && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
            <Figure label="Consultas al modelo" value={formatNumber(data.queries)} />
            <Figure label="Tokens de entrada" value={formatCompact(data.promptTokens)} />
            <Figure label="Tokens de salida" value={formatCompact(data.completionTokens)} />
            <Figure label="Total de tokens" value={formatCompact(data.totalTokens)} />
          </div>
          <DataTable
            rowKey={(p) => `${p.provider}/${p.model}`}
            rows={data.providers}
            empty="No hubo consultas al modelo en el período."
            columns={[
              { key: 'provider', label: 'Proveedor' },
              { key: 'model', label: 'Modelo', render: (p) => <span className="font-mono text-[12px]">{p.model}</span> },
              { key: 'queries', label: 'Consultas', align: 'right', render: (p) => formatNumber(p.queries) },
              { key: 'promptTokens', label: 'Entrada', align: 'right', render: (p) => formatNumber(p.promptTokens) },
              { key: 'completionTokens', label: 'Salida', align: 'right', render: (p) => formatNumber(p.completionTokens) },
              { key: 'totalTokens', label: 'Total', align: 'right', render: (p) => formatNumber(p.totalTokens) },
              { key: 'avgResponseMs', label: 'Respuesta prom.', align: 'right', render: (p) => formatMs(p.avgResponseMs) },
            ]}
          />
          {data.providers.some((p) => p.queriesWithUsage < p.queries) && (
            <p className="text-[12px] text-[var(--muted)] mt-3">
              Algunas consultas no tienen tokens: el proveedor no los informó en esa respuesta.
            </p>
          )}
        </>
      )}
    </Card>
  )
}

function Figure({ label, value }) {
  return (
    <div className="min-w-0">
      <div className="text-[12px] text-[var(--muted)] truncate">{label}</div>
      <div className="text-[18px] font-semibold text-[var(--text)] tabular-nums">{value}</div>
    </div>
  )
}
