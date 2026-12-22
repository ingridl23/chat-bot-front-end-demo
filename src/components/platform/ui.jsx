import { getErrorMessage } from '../../services/api'

// Piezas visuales comunes del panel de plataforma, con los mismos tokens que el resto del front.

export function Card({ title, subtitle, actions, children, className = '' }) {
  return (
    <section
      className={'rounded-[16px] p-4 sm:p-[22px] bg-[var(--panel)] border border-[var(--border-strong)] ' + className}
      style={{ boxShadow: 'var(--shadow-sm)' }}
    >
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            {title && <h3 className="text-sm font-semibold text-[var(--text)]">{title}</h3>}
            {subtitle && <p className="text-[12.5px] text-[var(--muted)] mt-0.5">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

// Número destacado: etiqueta, valor y una línea de detalle opcional.
export function StatTile({ label, value, detail }) {
  return (
    <div
      className="rounded-[14px] p-4 bg-[var(--panel)] border border-[var(--border-strong)] min-w-0"
      style={{ boxShadow: 'var(--shadow-sm)' }}
    >
      <div className="text-[12.5px] text-[var(--muted)] truncate">{label}</div>
      <div className="text-[24px] font-semibold text-[var(--text)] mt-1 leading-tight tabular-nums">{value}</div>
      {detail && <div className="text-[12px] text-[var(--text-2)] mt-1">{detail}</div>}
    </div>
  )
}

export function Loading({ text = 'Cargando...' }) {
  return <p className="text-[13px] text-[var(--muted)]">{text}</p>
}

export function ErrorText({ error, prefix = 'No se pudieron cargar los datos' }) {
  return (
    <p className="text-[13px]" style={{ color: 'var(--danger)' }}>
      {prefix}: {getErrorMessage(error)}
    </p>
  )
}

export function Empty({ children }) {
  return <p className="text-[13px] text-[var(--muted)] py-2">{children}</p>
}

// Tabla con scroll horizontal en pantallas chicas. columns: [{ key, label, align, render }].
export function DataTable({ columns, rows, rowKey, empty = 'No hay datos para los filtros elegidos.' }) {
  if (!rows?.length) return <Empty>{empty}</Empty>
  return (
    <div className="overflow-x-auto -mx-1">
      <table className="w-full text-[13px] border-collapse">
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={
                  'px-2 py-2 font-semibold text-[12px] text-[var(--muted)] border-b border-[var(--border)] whitespace-nowrap ' +
                  (c.align === 'right' ? 'text-right' : 'text-left')
                }
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={rowKey ? rowKey(row, i) : i} className="hover:bg-[var(--panel-2)]">
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={
                    'px-2 py-2 text-[var(--text-2)] border-b border-[var(--border)] align-top ' +
                    (c.align === 'right' ? 'text-right tabular-nums whitespace-nowrap' : 'text-left')
                  }
                >
                  {c.render ? c.render(row) : row[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// Selector segmentado como las pestañas de Empresa. El activo usa --panel/--text (y no los
// tokens --tg-light-*, que en modo oscuro son transparentes) para que se vea en los dos temas.
export function Segmented({ options, value, onChange, size = 'sm' }) {
  return (
    <div
      className="inline-flex self-start items-center rounded-[10px] p-[3px] gap-[2px] max-w-full overflow-x-auto"
      style={{ background: 'var(--panel-2)' }}
      role="tablist"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={
            (size === 'sm' ? 'px-3 py-1 text-[12px]' : 'px-3.5 py-1.5 text-[12.5px]') +
            ' rounded-lg font-semibold cursor-pointer transition whitespace-nowrap'
          }
          style={
            value === o.value
              ? { background: 'var(--panel)', color: 'var(--text)', boxShadow: 'var(--shadow-sm)' }
              : { color: 'var(--muted)' }
          }
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
