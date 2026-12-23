import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthCard from '../components/AuthCard'
import { accent, field, label, submitButton, textLink } from '../components/authStyles'
import { getErrorMessage, requestPasswordReset } from '../services/api'

// Paso 1 de la recuperación: pide el email y el backend manda el enlace a /reset-password.
export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await requestPasswordReset(email.trim())
      setSent(true)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthCard subtitle="Recuperar contraseña">
      {sent ? (
        // El backend responde igual exista o no el email, para no revelar quién tiene cuenta:
        // el texto tampoco puede afirmar que el mail salió.
        <div role="status">
          <p className="text-[13.5px] text-[var(--text-2)] leading-relaxed">
            Si <strong className="text-[var(--text)] break-words">{email.trim()}</strong> está registrado,
            vas a recibir un enlace para crear una contraseña nueva. Vence en 30 minutos.
          </p>
          <p className="text-[13px] text-[var(--muted)] mt-3 leading-relaxed">
            Si no llega en unos minutos, revisá el correo no deseado.
          </p>
          <button type="button" onClick={() => setSent(false)} className={`${textLink} mt-4`}>
            Usar otro email o reenviar
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <p className="text-[13.5px] text-[var(--text-2)] mb-5 leading-relaxed">
            Ingresá el email de tu cuenta y te enviamos un enlace para crear una contraseña nueva.
          </p>
          <label htmlFor="forgot-email" className={label}>Email</label>
          <input
            id="forgot-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={field}
            placeholder="nombre@ejemplo.com"
            autoFocus
            required
          />
          {error && <p role="alert" className="text-sm mt-3" style={{ color: 'var(--danger)' }}>{error}</p>}
          <button type="submit" disabled={loading} className={submitButton} style={accent}>
            {loading ? 'Enviando...' : 'Enviar enlace'}
          </button>
        </form>
      )}
      <div className="mt-5 text-center">
        <Link to="/login" className={textLink}>Volver al inicio de sesión</Link>
      </div>
    </AuthCard>
  )
}
