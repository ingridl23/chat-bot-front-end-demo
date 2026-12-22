import { useState } from 'react'
import { Card, Segmented } from './ui'
import CsvButton from './CsvButton'

const DELIMITERS = [
  { value: 'SEMICOLON', label: 'Punto y coma (Excel en español)' },
  { value: 'COMMA', label: 'Coma' },
]

// Descargas CSV con los filtros de arriba. Topes de período del backend: 366 días para
// conversaciones, mensajes y uso por área/usuario; unos 10 años para las métricas diarias
// (conversation_metrics no se borra). Las FAQs no usan período ni usuario.
export default function ExportTab({ filters, delimiter, onDelimiterChange }) {
  const [includeArchived, setIncludeArchived] = useState(false)
  const [activeOnly, setActiveOnly] = useState(true)

  return (
    <div className="flex flex-col gap-5">
      <Card title="Formato" subtitle="Excel en español abre bien el punto y coma; otras herramientas esperan coma.">
        <Segmented options={DELIMITERS} value={delimiter} onChange={onDelimiterChange} size="md" />
      </Card>

      <Card title="Archivos disponibles" subtitle="Se descargan con la organización, el área, el usuario y el período elegidos arriba.">
        <div className="flex flex-col divide-y divide-[var(--border)]">
          <ExportRow
            title="Conversaciones"
            description="Una fila por conversación: usuario, área, fechas, duración y cantidad de mensajes. Hasta 366 días."
            option={
              <Check checked={includeArchived} onChange={setIncludeArchived}>
                Incluir archivadas
              </Check>
            }
            button={
              <CsvButton kind="conversations" name="conversaciones" filters={filters} delimiter={delimiter}
                extraParams={{ includeArchived }} />
            }
          />
          <ExportRow
            title="Mensajes"
            description="Una fila por mensaje, con el texto de la pregunta o la respuesta. Hasta 366 días."
            option={
              <Check checked={includeArchived} onChange={setIncludeArchived}>
                Incluir archivados
              </Check>
            }
            button={
              <CsvButton kind="messages" name="mensajes" filters={filters} delimiter={delimiter}
                extraParams={{ includeArchived }} />
            }
          />
          <ExportRow
            title="Métricas diarias"
            description="Resumen de uso por día, organización y área: conversaciones, preguntas, resultados y tokens. Hasta 10 años."
            button={<CsvButton kind="daily-metrics" name="metricas-diarias" filters={filters} delimiter={delimiter} />}
          />
          <ExportRow
            title="Uso por área"
            description="Lo mismo que la pestaña Uso, por área. Hasta 366 días."
            button={<CsvButton kind="areas" name="estadisticas-areas" filters={{ ...filters, userId: '' }} delimiter={delimiter} />}
          />
          <ExportRow
            title="Uso por usuario"
            description="Lo mismo que la pestaña Uso, por usuario. Hasta 366 días."
            button={<CsvButton kind="users" name="estadisticas-usuarios" filters={filters} delimiter={delimiter} />}
          />
          <ExportRow
            title="Preguntas frecuentes"
            description="Las FAQs cargadas hoy. Usa la organización y el área; no depende del período ni del usuario."
            option={
              <Check checked={activeOnly} onChange={setActiveOnly}>
                Solo activas
              </Check>
            }
            button={
              <CsvButton kind="faqs" name="faqs" filters={filters} delimiter={delimiter} withPeriod={false}
                extraParams={{ activeOnly }} />
            }
          />
        </div>
      </Card>
    </div>
  )
}

function ExportRow({ title, description, option, button }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1 basis-[280px]">
        <div className="text-[13.5px] font-semibold text-[var(--text)]">{title}</div>
        <p className="text-[12.5px] text-[var(--text-2)] mt-0.5 leading-relaxed">{description}</p>
        {option && <div className="mt-2">{option}</div>}
      </div>
      {button}
    </div>
  )
}

function Check({ checked, onChange, children }) {
  return (
    <label className="inline-flex items-center gap-2 text-[12.5px] text-[var(--text-2)] cursor-pointer">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  )
}
