import { useEffect, useRef, useState } from 'react'
import { formatCompact, formatDate, formatNumber, formatShortDate } from './format'

// PAD.top deja lugar arriba para el tooltip: así no tapa las columnas.
const HEIGHT = 250
const PAD = { top: 62, right: 8, bottom: 24, left: 44 }
const MAX_BAR = 24
const GAP = 2

// Tope "redondo" del eje Y (1, 2, 5 x 10^n) y sus marcas.
function niceTicks(max) {
  if (max <= 0) return { top: 4, ticks: [0, 1, 2, 3, 4] }
  const rough = max / 4
  const pow = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= rough)
  const stepInt = Math.max(1, step)
  const top = Math.ceil(max / stepInt) * stepInt
  const ticks = []
  for (let v = 0; v <= top; v += stepInt) ticks.push(v)
  return { top, ticks }
}

// Columnas por día de una sola serie (sin leyenda: el título dice qué se grafica). Cada día
// es el área de hover/foco de su columna y muestra fecha y valor; la misma información está
// en la vista de tabla, así que el tooltip nunca es el único camino al dato.
//
// data: [{ date: 'yyyy-MM-dd', value }]. label: nombre del valor para el tooltip.
export default function DailyBarChart({ data, label }) {
  const wrapRef = useRef(null)
  const [width, setWidth] = useState(0)
  const [hover, setHover] = useState(null) // índice del día

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const max = Math.max(0, ...data.map((d) => d.value))
  const { top, ticks } = niceTicks(max)
  const plotW = Math.max(0, width - PAD.left - PAD.right)
  const plotH = HEIGHT - PAD.top - PAD.bottom
  const band = data.length ? plotW / data.length : 0
  const barW = Math.max(1, Math.min(MAX_BAR, band - GAP))
  const y = (v) => PAD.top + plotH - (v / top) * plotH

  // Fechas del eje X: primera, última y hasta 3 intermedias, sin que se pisen.
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(plotW / 70))))
  const xLabels = data
    .map((d, i) => ({ i, date: d.date }))
    .filter(({ i }) => i % labelEvery === 0 || i === data.length - 1)
    .filter(({ i }, k, arr) => !(k === arr.length - 2 && data.length - 1 - i < labelEvery / 2))

  const hovered = hover != null ? data[hover] : null
  const tooltipLeft = hovered ? PAD.left + band * hover + band / 2 : 0

  return (
    <div ref={wrapRef} className="relative w-full select-none" onPointerLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" aria-label={`${label} por día`}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth="1" />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill="var(--muted)">
                {formatCompact(t)}
              </text>
            </g>
          ))}

          {data.map((d, i) => {
            const x = PAD.left + band * i + (band - barW) / 2
            const h = Math.max(0, y(0) - y(d.value))
            const r = Math.min(4, barW / 2, h)
            const top0 = y(d.value)
            // Extremo de datos redondeado (4px), base recta.
            const path =
              h <= 0
                ? null
                : `M${x},${y(0)} V${top0 + r} Q${x},${top0} ${x + r},${top0} H${x + barW - r} ` +
                  `Q${x + barW},${top0} ${x + barW},${top0 + r} V${y(0)} Z`
            return (
              <g key={d.date}>
                {path && (
                  <path d={path} fill="var(--accent)" opacity={hover == null || hover === i ? 1 : 0.55} />
                )}
                {/* Área de hover: todo el ancho del día y todo el alto del gráfico. */}
                <rect
                  x={PAD.left + band * i}
                  y={PAD.top}
                  width={band}
                  height={plotH}
                  fill="transparent"
                  onPointerEnter={() => setHover(i)}
                  onPointerMove={() => setHover(i)}
                />
              </g>
            )
          })}

          <line x1={PAD.left} x2={width - PAD.right} y1={y(0)} y2={y(0)} stroke="var(--border-strong)" strokeWidth="1" />

          {xLabels.map(({ i, date }) => (
            <text
              key={date}
              x={PAD.left + band * i + band / 2}
              y={HEIGHT - 6}
              textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}
              fontSize="11"
              fill="var(--muted)"
            >
              {formatShortDate(date)}
            </text>
          ))}
        </svg>
      )}

      {hovered && (
        <div
          className="absolute pointer-events-none rounded-[10px] px-3 py-2 text-[12px] whitespace-nowrap bg-[var(--panel)] border border-[var(--border-strong)]"
          style={{
            left: Math.min(Math.max(tooltipLeft, 70), width - 70),
            top: 0,
            transform: 'translateX(-50%)',
            boxShadow: 'var(--shadow)',
          }}
        >
          <div className="text-[15px] font-semibold text-[var(--text)] tabular-nums">{formatNumber(hovered.value)}</div>
          <div className="text-[var(--muted)]">
            {label} · {formatDate(hovered.date)}
          </div>
        </div>
      )}
    </div>
  )
}
