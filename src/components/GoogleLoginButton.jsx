import { useEffect, useRef, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { GOOGLE_CLIENT_ID, loadGoogleIdentity } from '../services/googleIdentity'

// Botón oficial de Google. onCredential recibe el ID token, que valida el backend.
export default function GoogleLoginButton({ onCredential }) {
  const { theme } = useTheme()
  const container = useRef(null)
  const callback = useRef(onCredential)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    callback.current = onCredential
  }, [onCredential])

  useEffect(() => {
    let active = true
    const target = container.current
    loadGoogleIdentity()
      .then((google) => {
        if (!active) return
        google.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: ({ credential }) => callback.current(credential),
        })
        target.replaceChildren()
        google.renderButton(target, {
          theme: theme === 'dark' ? 'filled_black' : 'outline',
          size: 'large',
          text: 'continue_with',
          locale: 'es',
          // Google admite entre 200 y 400 px.
          width: Math.min(400, Math.max(200, target.clientWidth)),
        })
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
  }, [theme])

  if (failed) {
    return (
      <p className="text-[13px] text-center text-[var(--muted)]">
        El acceso con Google no está disponible. Ingresá con tu usuario y contraseña.
      </p>
    )
  }
  // color-scheme: sin esto el iframe de Google muestra un recuadro blanco en modo oscuro.
  return <div ref={container} className="min-h-[44px] flex justify-center" style={{ colorScheme: 'light' }} />
}
