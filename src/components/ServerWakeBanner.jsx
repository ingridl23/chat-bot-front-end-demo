import { useServerWaking } from '../services/serverWake'

// Aviso fijo arriba de la pantalla mientras algún pedido tarda más de lo normal: casi
// siempre es el backend despertando (plan gratis de Render). Desaparece solo cuando
// responde. Va en App.jsx para que se vea también en el login.
export default function ServerWakeBanner() {
  const waking = useServerWaking()
  if (!waking) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-3 rounded-xl border text-sm max-w-[calc(100%-1.5rem)]"
      style={{
        background: 'var(--panel)',
        borderColor: 'var(--border-strong)',
        color: 'var(--text)',
        boxShadow: 'var(--shadow)',
      }}
    >
      <span
        aria-hidden="true"
        className="inline-block w-4 h-4 shrink-0 rounded-full border-2 animate-spin"
        style={{ borderColor: 'var(--border-strong)', borderTopColor: 'var(--text)' }}
      />
      <span>
        <strong>El servidor se está iniciando.</strong>{' '}
        <span style={{ color: 'var(--text-2)' }}>
          Después de un rato sin uso puede tardar unos minutos; no hace falta recargar.
        </span>
      </span>
    </div>
  )
}
