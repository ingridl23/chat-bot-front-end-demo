import { useState } from 'react'
import Layout from '../components/Layout'
import PlatformFilters from '../components/platform/PlatformFilters'
import OverviewTab from '../components/platform/OverviewTab'
import UsageTab from '../components/platform/UsageTab'
import UnansweredTab from '../components/platform/UnansweredTab'
import ExportTab from '../components/platform/ExportTab'
import DatabaseTab from '../components/platform/DatabaseTab'
import MaintenanceTab from '../components/platform/MaintenanceTab'
import { EMPTY_FILTERS } from '../components/platform/format'
import { Segmented } from '../components/platform/ui'

// Qué filtros usa cada pestaña. Base de datos y mantenimiento son de toda la plataforma.
const TABS = [
  { value: 'overview', label: 'Resumen', filters: { area: true, user: true, period: true } },
  { value: 'usage', label: 'Uso por área y usuario', filters: { area: true, user: true, period: true } },
  { value: 'unanswered', label: 'Preguntas sin respuesta', filters: { area: true, user: true, period: true } },
  { value: 'export', label: 'Exportar', filters: { area: true, user: true, period: true } },
  { value: 'database', label: 'Base de datos', filters: null },
  { value: 'maintenance', label: 'Mantenimiento', filters: null },
]

const DELIMITER_KEY = 'platformCsvDelimiter'

// Panel de plataforma de Sistemas (solo SUPER_ADMIN, /api/platform): estadísticas de todas las
// organizaciones, descargas CSV y mantenimiento de la base. Los filtros se comparten entre
// pestañas, así que cambiar de pestaña no los pierde.
export default function Platform() {
  const [tab, setTab] = useState('overview')
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [delimiter, setDelimiterState] = useState(() => localStorage.getItem(DELIMITER_KEY) || 'SEMICOLON')

  const setDelimiter = (value) => {
    localStorage.setItem(DELIMITER_KEY, value)
    setDelimiterState(value)
  }

  const current = TABS.find((t) => t.value === tab)

  return (
    <Layout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-9 py-6 sm:py-10">
        <h2 className="text-2xl font-bold text-[var(--text)] mb-1.5 tracking-tight">Plataforma</h2>
        <p className="text-[14.5px] text-[var(--text-2)] mb-6">
          Uso del chatbot en todas las organizaciones, descargas y mantenimiento de la base.
        </p>

        <div className="mb-5">
          <Segmented options={TABS} value={tab} onChange={setTab} size="md" />
        </div>

        {current.filters && <PlatformFilters filters={filters} onChange={setFilters} show={current.filters} />}

        {tab === 'overview' && <OverviewTab filters={filters} />}
        {tab === 'usage' && <UsageTab filters={filters} delimiter={delimiter} />}
        {tab === 'unanswered' && <UnansweredTab filters={filters} />}
        {tab === 'export' && <ExportTab filters={filters} delimiter={delimiter} onDelimiterChange={setDelimiter} />}
        {tab === 'database' && <DatabaseTab />}
        {tab === 'maintenance' && <MaintenanceTab />}
      </div>
    </Layout>
  )
}
