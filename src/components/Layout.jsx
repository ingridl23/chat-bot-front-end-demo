import { NavLink, useNavigate, useLocation } from 'react-router-dom'
import { useEffect, useRef, useState, useCallback } from 'react'
import ThemeToggle from './ThemeToggle'
import BrandMark from './BrandMark'
import OrganizationBranding from './OrganizationBranding'
import { useAuth } from '../context/AuthContext'
import { IconHome, IconDoc, IconChat, IconUser, IconBuilding, IconLogout, IconClock, IconMenu, IconX, IconChart } from './icons'

const INACTIVITY_MS = 10 * 60 * 1000
const WARNING_SECS = 60

const dashboardItem = { to: '/dashboard', label: 'Dashboard', Icon: IconHome }
const chatItem = { to: '/chat', label: 'Chat', Icon: IconChat }
const profileItem = { to: '/profile', label: 'Mi perfil', Icon: IconUser }

export default function Layout({ children }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAdmin, isStaff, isSuperAdmin, user, logout: authLogout } = useAuth()
  const orgName = user?.organization?.name ?? user?.organizationName
  const [showWarning, setShowWarning] = useState(false)
  const [countdown, setCountdown] = useState(WARNING_SECS)
  const [navOpen, setNavOpen] = useState(false)
  const inactivityTimer = useRef(null)
  const countdownTimer = useRef(null)

  // Cierra el drawer móvil cada vez que se navega a otra sección.
  useEffect(() => {
    setNavOpen(false)
  }, [location.pathname])

  const logout = useCallback(() => {
    authLogout()
    navigate('/login')
  }, [navigate, authLogout])

  const resetInactivity = useCallback(() => {
    if (showWarning) return
    clearTimeout(inactivityTimer.current)
    inactivityTimer.current = setTimeout(() => setShowWarning(true), INACTIVITY_MS)
  }, [showWarning])

  const handleContinue = () => {
    setShowWarning(false)
    setCountdown(WARNING_SECS)
    clearInterval(countdownTimer.current)
    resetInactivity()
  }

  useEffect(() => {
    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll']
    events.forEach((e) => window.addEventListener(e, resetInactivity))
    resetInactivity()
    return () => {
      events.forEach((e) => window.removeEventListener(e, resetInactivity))
      clearTimeout(inactivityTimer.current)
    }
  }, [resetInactivity])

  useEffect(() => {
    if (!showWarning) return
    setCountdown(WARNING_SECS)
    countdownTimer.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(countdownTimer.current)
          logout()
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(countdownTimer.current)
  }, [showWarning, logout])

  const navClass = ({ isActive }) =>
    'flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-[13.5px] w-full transition ' +
    (isActive
      ? 'font-semibold bg-[var(--accent)] text-[var(--accent-text)]'
      : 'font-medium text-[var(--text-2)] hover:bg-[var(--panel-2)]')

  return (
    <div className="flex min-h-screen bg-[var(--bg)]">
      <OrganizationBranding />
      {/* Topbar solo en móvil/tablet */}
      <div className="lg:hidden fixed top-0 inset-x-0 z-30 flex items-center justify-between px-4 py-3 bg-[var(--panel)] border-b border-[var(--border)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandMark size={32} />
          <div className="min-w-0">
            <div className="text-[15px] font-bold text-[var(--text)] leading-none">ChatBot</div>
            {orgName && (
              <div className="text-[11.5px] text-[var(--muted)] mt-0.5 truncate" title={orgName}>{orgName}</div>
            )}
          </div>
        </div>
        <button
          onClick={() => setNavOpen(true)}
          aria-label="Abrir menú"
          className="shrink-0 w-9 h-9 rounded-[9px] flex items-center justify-center text-[var(--text-2)] hover:bg-[var(--panel-2)] transition"
        >
          <IconMenu />
        </button>
      </div>

      {/* Overlay del drawer en móvil/tablet */}
      {navOpen && (
        <div
          onClick={() => setNavOpen(false)}
          className="lg:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px]"
        />
      )}

      <aside
        className={
          'w-[212px] shrink-0 flex flex-col px-3.5 py-4 bg-[var(--panel)] border-r border-[var(--border)] ' +
          'fixed inset-y-0 left-0 z-50 transition-transform duration-200 lg:static lg:translate-x-0 ' +
          (navOpen ? 'translate-x-0' : '-translate-x-full')
        }
      >
        <div className="flex items-center justify-between px-2 pt-1 pb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark size={34} />
            <div className="min-w-0">
              <div className="text-[15px] font-bold text-[var(--text)] leading-none whitespace-nowrap">ChatBot</div>
              {/* Hasta dos líneas: un nombre largo (p. ej. "Cooperativa de Servicios Públicos") no se sale
                  del ancho de la barra; si no entra, se corta con "..." y se ve completo al pasar el mouse. */}
              <div
                className="text-[11.5px] text-[var(--muted)] mt-0.5 leading-[14px] line-clamp-2 break-words"
                title={orgName ?? undefined}
              >
                {orgName}
              </div>
            </div>
          </div>
          <button
            onClick={() => setNavOpen(false)}
            aria-label="Cerrar menú"
            className="lg:hidden w-7 h-7 rounded-[8px] flex items-center justify-center text-[var(--muted)] hover:bg-[var(--panel-2)] transition"
          >
            <IconX size={16} />
          </button>
        </div>

        <nav className="flex flex-col gap-0.5 mt-1">
          {[
            dashboardItem,
            { to: '/documents', label: 'Documentos', Icon: IconDoc },
            chatItem,
            profileItem,
            ...(isStaff ? [{ to: '/company', label: isAdmin ? 'Empresa' : 'Mi área', Icon: IconBuilding }] : []),
            // Estadísticas, exportaciones y mantenimiento de toda la plataforma: solo Sistemas.
            ...(isSuperAdmin ? [{ to: '/platform', label: 'Plataforma', Icon: IconChart }] : []),
          ].map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} className={navClass}>
              <Icon /> {label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto flex flex-col gap-2.5">
          <ThemeToggle />
          <button
            onClick={logout}
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-[13.5px] text-[var(--muted)] w-full text-left transition hover:bg-[var(--danger-bg)] hover:text-[var(--danger)]"
          >
            <IconLogout /> Cerrar sesión
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto h-screen pt-[57px] lg:pt-0">
        {children}
      </main>

      {showWarning && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-black/50 backdrop-blur-[2px] animate-[gfade_.2s_ease]">
          <div
            className="rounded-[20px] p-8 max-w-sm w-[90%] mx-4 text-center bg-[var(--panel)] border border-[var(--border-strong)]"
            style={{ boxShadow: '0 30px 70px -20px rgba(0,0,0,0.5)' }}
          >
            <div
              className="w-[52px] h-[52px] rounded-[14px] flex items-center justify-center mx-auto mb-4"
              style={{ background: 'var(--panel-2)', color: 'var(--text)' }}
            >
              <IconClock />
            </div>
            <h2 className="text-lg font-bold text-[var(--text)] mb-2">¿Seguís ahí?</h2>
            <p className="text-sm text-[var(--text-2)] mb-6 leading-relaxed">
              Tu sesión se cerrará por inactividad en{' '}
              <span className="font-bold text-[var(--text)]">{countdown}</span> segundos.
            </p>
            <div className="flex gap-2.5">
              <button
                onClick={logout}
                className="flex-1 rounded-[10px] py-2.5 text-[13.5px] font-semibold cursor-pointer transition border border-[var(--border-strong)] text-[var(--text-2)] hover:bg-[var(--panel-2)]"
              >
                Cerrar sesión
              </button>
              <button
                onClick={handleContinue}
                className="flex-1 rounded-[10px] py-2.5 text-[13.5px] font-semibold cursor-pointer transition hover:opacity-90"
                style={{ background: 'var(--accent)', color: 'var(--accent-text)' }}
              >
                Seguir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
