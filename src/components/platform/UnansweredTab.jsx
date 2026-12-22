import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getPlatformUnanswered } from '../../services/api'
import { formatDateTime, formatNumber, outcomeLabel, toParams } from './format'
import { Card, DataTable, ErrorText, Loading } from './ui'
import { fieldClass } from './styles'

const UNANSWERED_OUTCOMES = ['NO_CONTEXT', 'BLOCKED', 'MODERATED', 'ERROR']

// Preguntas que el chat no respondió bien: sin información en los documentos, bloqueadas,
// moderadas o con error. Se agrupan por texto (las repetidas primero): sirven para saber qué
// documentos o FAQs faltan.
export default function UnansweredTab({ filters }) {
  const [outcome, setOutcome] = useState('')
  const base = toParams(filters)
  const params = base ? { ...base, ...(outcome ? { outcome } : {}), limit: 100 } : null

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['platform', 'unanswered', params],
    queryFn: async () => (await getPlatformUnanswered(params)).data,
    enabled: !!params,
  })

  if (!params) {
    return <p className="text-[13px] text-[var(--muted)]">Completá las fechas del rango para ver las preguntas.</p>
  }

  return (
    <div className="flex flex-col gap-5">
      <Card title="Resultado de las consultas">
        {isLoading && <Loading />}
        {isError && <ErrorText error={error} />}
        {data && <OutcomeBreakdown data={data} />}
      </Card>

      <Card
        title="Preguntas sin respuesta"
        subtitle="Agrupadas por texto, las más repetidas primero (hasta 100)."
        actions={
          <select value={outcome} onChange={(e) => setOutcome(e.target.value)} className={fieldClass} aria-label="Motivo">
            <option value="">Todos los motivos</option>
            {UNANSWERED_OUTCOMES.map((o) => (
              <option key={o} value={o}>{outcomeLabel(o)}</option>
            ))}
          </select>
        }
      >
        {data && (
          <DataTable
            rowKey={(q, i) => `${i}-${q.question}`}
            rows={data.questions}
            empty="No hubo preguntas sin respuesta en el período."
            columns={[
              { key: 'question', label: 'Pregunta', render: (q) => <span className="text-[var(--text)]">{q.question}</span> },
              { key: 'times', label: 'Veces', align: 'right', render: (q) => formatNumber(q.times) },
              { key: 'users', label: 'Usuarios', align: 'right', render: (q) => formatNumber(q.users) },
              {
                key: 'outcomes',
                label: 'Motivo',
                render: (q) => (q.outcomes || '').split(',').filter(Boolean).map(outcomeLabel).join(', '),
              },
              { key: 'lastAskedAt', label: 'Última vez', align: 'right', render: (q) => formatDateTime(q.lastAskedAt) },
            ]}
          />
        )}
      </Card>
    </div>
  )
}

// Cantidad por resultado con una barra de proporción (una sola serie, sin colores de estado:
// el texto dice qué es cada fila).
function OutcomeBreakdown({ data }) {
  if (!data.queries) {
    return <p className="text-[13px] text-[var(--muted)]">No hubo consultas en el período.</p>
  }
  const rows = ['ANSWERED', ...UNANSWERED_OUTCOMES].map((o) => ({ outcome: o, count: data.byOutcome?.[o] ?? 0 }))
  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-[13px] text-[var(--text-2)]">
        <span className="font-semibold text-[var(--text)]">{formatNumber(data.unanswered)}</span> de{' '}
        {formatNumber(data.queries)} consultas no se respondieron bien (
        {Math.round((data.unanswered / data.queries) * 100)}%).
      </p>
      {rows.map(({ outcome, count }) => {
        const pct = (count / data.queries) * 100
        return (
          <div key={outcome} className="grid grid-cols-[minmax(0,240px)_1fr_auto] items-center gap-3 text-[13px]">
            <span className="text-[var(--text-2)] truncate">{outcomeLabel(outcome)}</span>
            <div className="h-2.5 rounded-full bg-[var(--panel-2)] overflow-hidden">
              {count > 0 && (
                <div className="h-full rounded-full" style={{ width: `${Math.max(pct, 1)}%`, background: 'var(--accent)' }} />
              )}
            </div>
            <span className="tabular-nums text-[var(--text)] text-right min-w-[90px]">
              {formatNumber(count)} <span className="text-[var(--muted)]">({Math.round(pct)}%)</span>
            </span>
          </div>
        )
      })}
    </div>
  )
}
