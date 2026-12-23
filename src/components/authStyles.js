// Clases compartidas por las pantallas de acceso y la verificación en dos pasos.
export const authCard =
  'w-full max-w-sm rounded-[18px] p-7 sm:p-9 bg-[var(--panel)] border border-[var(--border-strong)]'

export const field =
  'w-full rounded-[10px] px-3.5 py-2.5 text-sm outline-none border transition ' +
  'bg-[var(--field)] text-[var(--text)] border-[var(--border-strong)] ' +
  'placeholder:text-[var(--muted)] focus:border-[var(--accent)] ' +
  'focus:shadow-[0_0_0_3px_var(--focus-ring)]'

export const label = 'block text-[13px] font-semibold text-[var(--text-2)] mb-1.5'

export const submitButton =
  'w-full mt-5 rounded-[10px] py-3 text-sm font-semibold cursor-pointer transition hover:opacity-90 disabled:opacity-50'

export const accent = { background: 'var(--accent)', color: 'var(--accent-text)' }

export const textLink =
  'text-[13px] font-medium text-[var(--text-2)] underline underline-offset-2 cursor-pointer hover:text-[var(--text)]'
