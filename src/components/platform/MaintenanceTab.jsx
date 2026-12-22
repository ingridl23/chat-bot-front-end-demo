import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getErrorMessage, getMaintenanceRuns, getMaintenanceStatus, runMaintenance } from '../../services/api'
import { formatDate, formatDateTime, formatMs, formatNumber } from './format'
import { Card, DataTable, ErrorText, Loading, StatTile } from './ui'
import { buttonPrimary, buttonSecondary, primaryStyle } from './styles'

const STATUS_LABELS = {
  RUNNING: 'En curso',
  SUCCESS: 'Completado',
  PARTIAL: 'Parcial (falló el VACUUM)',
  FAILED: 'Falló',
}

const TRIGGER_LABELS = { SCHEDULED: 'Programado', MANUAL: 'Manual' }

// Mantenimiento de la base: estado, ejecución manual e historial. Mientras hay una corrida en
// curso el estado y el historial se refrescan cada 3 segundos.
export default function MaintenanceTab() {
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const [message, setMessage] = useState(null) // { kind: 'ok' | 'error', text }

  const status = useQuery({
    queryKey: ['platform', 'maintenance', 'status'],
    queryFn: async () => (await getMaintenanceStatus()).data,
    refetchInterval: (query) => (query.state.data?.running ? 3000 : false),
  })
  const running = !!status.data?.running

  const runs = useQuery({
    queryKey: ['platform', 'maintenance', 'runs'],
    queryFn: async () => (await getMaintenanceRuns(20)).data,
    refetchInterval: running ? 3000 : false,
  })

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['platform'] })

  const { mutate: run, isPending } = useMutation({
    mutationFn: runMaintenance,
    onSuccess: () => {
      setMessage({ kind: 'ok', text: 'Mantenimiento iniciado. El avance se ve abajo.' })
      refresh()
    },
    onError: (err) => {
      setMessage({ kind: 'error', text: `No se pudo iniciar: ${getErrorMessage(err)}` })
      refresh()
    },
  })

  if (status.isLoading) return <Loading />
  if (status.isError) return <ErrorText error={status.error} />

  const s = status.data

  return (
    <div className="flex flex-col gap-5">
      <Card
        title="Mantenimiento automático"
        subtitle={
          s.enabled
            ? `Próxima corrida: ${formatDateTime(s.nextRunAt)} (${s.zone})`
            : 'Desactivado en el servidor (MAINTENANCE_ENABLED=false): solo se puede ejecutar a mano.'
        }
        actions={
          <button
            type="button"
            className={buttonPrimary}
            style={primaryStyle}
            disabled={running || isPending}
            onClick={() => {
              setMessage(null)
              setConfirming(true)
            }}
          >
            {running ? 'En curso...' : 'Ejecutar ahora'}
          </button>
        }
      >
        <ol className="text-[13px] text-[var(--text-2)] leading-relaxed list-decimal pl-5 mb-4">
          <li>Registra las métricas diarias de los días completos que faltan.</li>
          <li>Archiva las conversaciones creadas hace más de {s.archiveAfterDays} días (sus usuarios dejan de verlas).</li>
          <li>
            Borra del archivo lo de más de {s.archiveRetentionDays} días y el registro de consultas de más de{' '}
            {s.queryLogRetentionDays} días.
          </li>
          <li>Ejecuta VACUUM ANALYZE para recuperar espacio y actualizar estadísticas.</li>
        </ol>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatTile label="Para archivar" value={formatNumber(s.conversationsPendingArchive)} detail="conversaciones" />
          <StatTile label="Archivadas" value={formatNumber(s.archivedConversations)} detail={`${formatNumber(s.archivedMessages)} mensajes`} />
          <StatTile label="Métricas registradas hasta" value={s.metricsRecordedThrough ? formatDate(s.metricsRecordedThrough) : '—'} />
          <StatTile
            label="Última corrida"
            value={s.lastRun ? STATUS_LABELS[s.lastRun.status] ?? s.lastRun.status : 'Nunca'}
            detail={s.lastRun ? formatDateTime(s.lastRun.startedAt) : undefined}
          />
        </div>

        {message && (
          <p className="text-[13px] mt-4" style={{ color: message.kind === 'error' ? 'var(--danger)' : 'var(--text-2)' }}>
            {message.text}
          </p>
        )}
      </Card>

      <Card title="Historial" subtitle="Últimas 20 corridas.">
        {runs.isLoading && <Loading />}
        {runs.isError && <ErrorText error={runs.error} />}
        {runs.data && (
          <DataTable
            rowKey={(r) => r.id}
            rows={runs.data}
            empty="Todavía no se ejecutó el mantenimiento."
            columns={[
              { key: 'startedAt', label: 'Inicio', render: (r) => formatDateTime(r.startedAt) },
              {
                key: 'trigger',
                label: 'Origen',
                render: (r) => (
                  <span>
                    {TRIGGER_LABELS[r.triggerType] ?? r.triggerType}
                    {r.triggeredBy && <span className="text-[var(--muted)]"> · {r.triggeredBy}</span>}
                  </span>
                ),
              },
              { key: 'status', label: 'Estado', render: (r) => <RunStatus run={r} /> },
              { key: 'duration', label: 'Duración', align: 'right', render: (r) => formatMs(r.durationMs) },
              {
                key: 'metrics',
                label: 'Métricas',
                align: 'right',
                render: (r) => (r.metricDays ? `${formatNumber(r.metricDays)} días` : '—'),
              },
              {
                key: 'archived',
                label: 'Archivadas',
                align: 'right',
                render: (r) => formatNumber(r.conversationsArchived),
              },
              {
                key: 'purged',
                label: 'Borradas',
                align: 'right',
                render: (r) =>
                  r.archivedConversationsPurged == null && r.queryLogsPurged == null
                    ? '—'
                    : `${formatNumber(r.archivedConversationsPurged ?? 0)} conv. · ${formatNumber(r.queryLogsPurged ?? 0)} consultas`,
              },
            ]}
          />
        )}
      </Card>

      {confirming && (
        <ConfirmDialog
          pending={s.conversationsPendingArchive}
          days={s.archiveAfterDays}
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false)
            run()
          }}
        />
      )}
    </div>
  )
}

function RunStatus({ run }) {
  const failed = run.status === 'FAILED'
  return (
    <div>
      <span style={failed ? { color: 'var(--danger)' } : undefined} className={failed ? 'font-semibold' : 'text-[var(--text)]'}>
        {STATUS_LABELS[run.status] ?? run.status}
      </span>
      {run.errorMessage && <div className="text-[12px] text-[var(--muted)] max-w-[320px]">{run.errorMessage}</div>}
    </div>
  )
}

function ConfirmDialog({ pending, days, onCancel, onConfirm }) {
  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 bg-black/50 backdrop-blur-[2px] animate-[gfade_.2s_ease]">
      <div
        role="dialog"
        aria-modal="true"
        className="rounded-[20px] p-7 max-w-md w-[90%] mx-4 bg-[var(--panel)] border border-[var(--border-strong)]"
        style={{ boxShadow: '0 30px 70px -20px rgba(0,0,0,0.5)' }}
      >
        <h2 className="text-lg font-bold text-[var(--text)] mb-2">¿Ejecutar el mantenimiento ahora?</h2>
        <p className="text-sm text-[var(--text-2)] mb-6 leading-relaxed">
          {pending > 0
            ? `Se van a archivar ${formatNumber(pending)} conversaciones creadas hace más de ${days} días: sus usuarios dejan de verlas. `
            : 'No hay conversaciones para archivar. '}
          También se borra lo vencido del archivo. Corre en segundo plano y puede tardar unos minutos.
        </p>
        <div className="flex gap-2.5">
          <button type="button" onClick={onCancel} className={buttonSecondary + ' flex-1 py-2.5'}>
            Cancelar
          </button>
          <button type="button" onClick={onConfirm} className={buttonPrimary + ' flex-1'} style={primaryStyle}>
            Ejecutar
          </button>
        </div>
      </div>
    </div>
  )
}
