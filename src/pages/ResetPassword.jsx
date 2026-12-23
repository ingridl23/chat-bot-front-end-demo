import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AuthCard from '../components/AuthCard'
import { accent, field, label, submitButton, textLink } from '../components/authStyles'
import { getErrorMessage, resetPassword } from '../services/api'

const MIN_LENGTH = 8

// Paso 2 de la recuperación: el enlace del mail trae ?token=... (un solo uso).
export default function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const [form, setForm] = useState({ password: '', confirm: '' })
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (form.password.length < MIN_LENGTH) {
      setError(`La contraseña debe tener al menos ${MIN_LENGTH} caracteres.`)
      return
    }
    if (form.password !== form.confirm) {
      setError('Las contraseñas no coinciden.')
      return
    }
    setLoading(true)
    try {
      await resetPassword(token, form.password)
      setDone(true)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <AuthCard subtitle="Contraseña actualizada">
        <p role="status" className="text-[13.5px] text-[var(--text-2)] leading-relaxed">
          Ya podés ingresar con tu contraseña nueva.
        </p>
        <Link to="/login" replace className={`${submitButton} block text-center`} style={accent}>
          Ir al inicio de sesión
        </Link>
      </AuthCard>
    )
  }

  if (!token) {
    return (
      <AuthCard subtitle="Restablecer contraseña">
        <p role="alert" className="text-[13.5px] text-[var(--text-2)] leading-relaxed">
          El enlace está incompleto. Abrilo de nuevo desde el mail o pedí uno nuevo.
        </p>
        <Link to="/forgot-password" className={`${submitButton} block text-center`} style={accent}>
          Pedir otro enlace
        </Link>
      </AuthCard>
    )
  }

  return (
    <AuthCard subtitle="Restablecer contraseña">
      <form onSubmit={handleSubmit}>
        <label htmlFor="reset-password" className={label}>Nueva contraseña</label>
        <input
          id="reset-password"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          className={field}
          minLength={MIN_LENGTH}
          autoFocus
          required
        />
        <p className="text-[12px] text-[var(--muted)] mt-1 mb-4">Mínimo {MIN_LENGTH} caracteres.</p>

        <label htmlFor="reset-confirm" className={label}>Repetir contraseña</label>
        <input
          id="reset-confirm"
          type="password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={(e) => setForm({ ...form, confirm: e.target.value })}
          className={field}
          minLength={MIN_LENGTH}
          required
        />

        {error && <p role="alert" className="text-sm mt-3" style={{ color: 'var(--danger)' }}>{error}</p>}

        <button type="submit" disabled={loading} className={submitButton} style={accent}>
          {loading ? 'Guardando...' : 'Guardar contraseña'}
        </button>
      </form>
      <div className="mt-5 text-center">
        <Link to="/forgot-password" className={textLink}>Pedir otro enlace</Link>
      </div>
    </AuthCard>
  )
}
