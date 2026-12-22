import { useState } from 'react'
import { downloadPlatformCsv, getErrorMessage } from '../../services/api'
import { IconDownload } from '../icons'
import { periodRange, toIsoDate, toParams } from './format'
import { buttonSecondary } from './styles'

// Botón que descarga un CSV de /api/platform/export/<kind> con los filtros actuales.
//
// withPeriod=false (FAQs): sin período ni usuario. extraParams: opciones propias de la
// exportación (includeArchived, activeOnly). El error, si lo hay, se muestra debajo.
export default function CsvButton({ kind, name, filters, delimiter, withPeriod = true, extraParams, label = 'Descargar CSV' }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const base = toParams(filters, { withPeriod })
  const disabled = !base || loading

  const download = async () => {
    setError('')
    setLoading(true)
    try {
      const params = { ...base, ...extraParams, delimiter }
      if (!withPeriod) delete params.userId
      const range = periodRange(filters)
      const fileName = withPeriod
        ? `${name}_${range.from}_${range.to}.csv`
        : `${name}_${toIsoDate(new Date())}.csv`
      await downloadPlatformCsv(kind, params, fileName)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button type="button" className={buttonSecondary} onClick={download} disabled={disabled}>
        <IconDownload /> {loading ? 'Generando...' : label}
      </button>
      {error && (
        <span className="text-[12px] max-w-[280px] text-right" style={{ color: 'var(--danger)' }}>
          {error}
        </span>
      )}
    </div>
  )
}
