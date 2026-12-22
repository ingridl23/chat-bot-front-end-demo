// Clases y estilos de botones y campos del panel de plataforma (mismos tokens que el resto del front).

export const buttonPrimary =
  'inline-flex items-center justify-center gap-2 rounded-[10px] px-[18px] py-2.5 text-[13.5px] font-semibold ' +
  'cursor-pointer transition hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap'

export const buttonSecondary =
  'inline-flex items-center justify-center gap-2 rounded-[10px] px-3.5 py-2 text-[13px] font-semibold ' +
  'cursor-pointer transition border border-[var(--border-strong)] text-[var(--text-2)] hover:bg-[var(--panel-2)] ' +
  'disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap'

export const fieldClass =
  'rounded-[10px] px-3 py-2 text-[13.5px] bg-[var(--field)] text-[var(--text)] border border-[var(--border-strong)] ' +
  'outline-none focus:ring-4 focus:ring-[var(--focus-ring)] disabled:opacity-50'

export const primaryStyle = { background: 'var(--accent)', color: 'var(--accent-text)' }
