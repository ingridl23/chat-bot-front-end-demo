import ThemeToggle from './ThemeToggle'
import { authCard } from './authStyles'

// Marco común de las pantallas sin sesión: login, recuperar y restablecer contraseña.
export default function AuthCard({ subtitle, children }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] p-6 relative">
      <div className="absolute top-5 right-6">
        <ThemeToggle />
      </div>

      <main className={authCard} style={{ boxShadow: 'var(--shadow)' }}>
        <div className="flex items-center gap-3 mb-7">
          <div
            className="w-10 h-10 rounded-[11px] flex items-center justify-center font-bold text-lg"
            style={{ background: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            C
          </div>
          <div>
            <h1 className="text-lg font-bold text-[var(--text)] leading-none whitespace-nowrap">ChatBot Demo</h1>
            <p className="text-[13px] text-[var(--muted)] mt-1">{subtitle}</p>
          </div>
        </div>
        {children}
      </main>
    </div>
  )
}
