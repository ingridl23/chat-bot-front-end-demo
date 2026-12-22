import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getPlatformDatabase } from '../../services/api'
import { formatBytes, formatNumber } from './format'
import { Card, DataTable, ErrorText, Loading, StatTile } from './ui'
import { buttonSecondary } from './styles'

// Tamaño de la base y de cada tabla. Por defecto las filas son la estimación de Postgres
// (rápida); "Contar filas exactas" hace count(*) de cada tabla.
export default function DatabaseTab() {
  const [exact, setExact] = useState(false)

  const { data, isLoading, isFetching, isError, error } = useQuery({
    queryKey: ['platform', 'database', exact],
    queryFn: async () => (await getPlatformDatabase(exact)).data,
  })

  if (isLoading) return <Loading />
  if (isError) return <ErrorText error={error} />

  const totalRows = data.tables.reduce((sum, t) => sum + t.rows, 0)

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <StatTile label="Espacio usado" value={data.databaseSize} detail={`Base ${data.database}`} />
        <StatTile label="Tablas" value={formatNumber(data.tables.length)} />
        <StatTile
          label="Filas"
          value={formatNumber(totalRows)}
          detail={data.exactRowCounts ? 'Conteo exacto' : 'Estimación de Postgres'}
        />
      </div>

      <Card
        title="Tablas"
        subtitle="Ordenadas por tamaño. El tamaño total incluye índices."
        actions={
          <button type="button" className={buttonSecondary} onClick={() => setExact(true)} disabled={exact || isFetching}>
            {isFetching && exact ? 'Contando...' : exact ? 'Filas exactas' : 'Contar filas exactas'}
          </button>
        }
      >
        <DataTable
          rowKey={(t) => t.name}
          rows={data.tables}
          columns={[
            { key: 'name', label: 'Tabla', render: (t) => <span className="font-mono text-[12px] text-[var(--text)]">{t.name}</span> },
            { key: 'rows', label: 'Filas', align: 'right', render: (t) => formatNumber(t.rows) },
            { key: 'totalBytes', label: 'Total', align: 'right', render: (t) => formatBytes(t.totalBytes) },
            { key: 'tableBytes', label: 'Datos', align: 'right', render: (t) => formatBytes(t.tableBytes) },
            { key: 'indexBytes', label: 'Índices', align: 'right', render: (t) => formatBytes(t.indexBytes) },
            { key: 'deadRows', label: 'Filas muertas', align: 'right', render: (t) => formatNumber(t.deadRows) },
          ]}
        />
        <p className="text-[12px] text-[var(--muted)] mt-3">
          Filas muertas: espacio de filas borradas o actualizadas que todavía no se recuperó; el mantenimiento semanal
          lo libera con VACUUM.
        </p>
      </Card>
    </div>
  )
}
