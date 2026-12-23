import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthCard from '../components/AuthCard'
import GoogleLoginButton from '../components/GoogleLoginButton'
import OtpInput from '../components/OtpInput'
import { accent, field, label, submitButton, textLink } from '../components/authStyles'
import { useAuth } from '../context/AuthContext'
import { getErrorMessage, login, loginWithGoogle, verifyTwoFactor } from '../services/api'
import { GOOGLE_CLIENT_ID } from '../services/googleIdentity'

export default function Login() {
  // Token temporal (5 min) que da el backend cuando el usuario tiene la verificación en dos
  // pasos activa. Se guarda solo en memoria: no es una sesión.
  const [tempToken, setTempToken] = useState(null)
  const [notice, setNotice] = useState('')
  const navigate = useNavigate()
  const { setToken } = useAuth()

  // El login con contraseña y el de Google responden igual: { token } o
  // { requiresTwoFactor: true, tempToken }.
  const handleLoginResponse = (data) => {
    if (data.requiresTwoFactor) {
      setNotice('')
      setTempToken(data.tempToken)
      return
    }
    // setToken tira la cache de la sesión anterior y dispara un GET /users/me
    // fresco con el token nuevo (ver AuthContext).
    setToken(data.token)
    navigate('/dashboard')
  }

  const restart = (message = '') => {
    setNotice(message)
    setTempToken(null)
  }

  return (
    <AuthCard subtitle={tempToken ? 'Verificación en dos pasos' : 'Ingresá a tu cuenta'}>
      {tempToken ? (
        <TwoFactorStep tempToken={tempToken} onSuccess={handleLoginResponse} onRestart={restart} />
      ) : (
        <CredentialsStep notice={notice} onSuccess={handleLoginResponse} />
      )}
    </AuthCard>
  )
}

function CredentialsStep({ notice, onSuccess }) {
  const [form, setForm] = useState({ userName: '', password: '' })
  const [error, setError] = useState(notice)
  const [loading, setLoading] = useState(false)

  const run = async (request) => {
    setError('')
    setLoading(true)
    try {
      const { data } = await request()
      onSuccess(data)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    run(() => login(form.userName, form.password))
  }

  return (
    <>
      <form onSubmit={handleSubmit}>
        <label htmlFor="login-user" className={label}>Usuario</label>
        <input
          id="login-user"
          type="text"
          autoComplete="username"
          value={form.userName}
          onChange={(e) => setForm({ ...form, userName: e.target.value })}
          className={`${field} mb-4`}
          placeholder="admin"
          required
        />

        <label htmlFor="login-password" className={label}>Contraseña</label>
        <input
          id="login-password"
          type="password"
          autoComplete="current-password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          className={field}
          placeholder="••••••"
          required
        />
        <div className="mt-2 text-right">
          <Link to="/forgot-password" className={textLink}>¿Olvidaste tu contraseña?</Link>
        </div>

        {error && <p role="alert" className="text-sm mt-3" style={{ color: 'var(--danger)' }}>{error}</p>}

        <button type="submit" disabled={loading} className={submitButton} style={accent}>
          {loading ? 'Ingresando...' : 'Ingresar'}
        </button>
      </form>

      {GOOGLE_CLIENT_ID && (
        <>
          <div className="flex items-center gap-3 my-5 text-[12px] text-[var(--muted)]">
            <span className="flex-1 h-px bg-[var(--border-strong)]" />
            o
            <span className="flex-1 h-px bg-[var(--border-strong)]" />
          </div>
          <GoogleLoginButton onCredential={(idToken) => run(() => loginWithGoogle(idToken))} />
        </>
      )}
    </>
  )
}

function TwoFactorStep({ tempToken, onSuccess, onRestart }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data } = await verifyTwoFactor(tempToken, code)
      onSuccess(data)
    } catch (err) {
      const message = getErrorMessage(err)
      // Pasaron los 5 minutos: hay que volver a poner la contraseña.
      if (err?.response?.data?.error === 'Invalid or expired temporary token') {
        onRestart(message)
        return
      }
      setError(message)
      setCode('')
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <p className="text-[13.5px] text-[var(--text-2)] mb-5 leading-relaxed">
        Abrí tu app de autenticación e ingresá el código de 6 dígitos de esta cuenta.
      </p>
      <label htmlFor="login-code" className={label}>Código de verificación</label>
      <OtpInput id="login-code" value={code} onChange={setCode} autoFocus />

      {error && <p role="alert" className="text-sm mt-3" style={{ color: 'var(--danger)' }}>{error}</p>}

      <button type="submit" disabled={loading || code.length !== 6} className={submitButton} style={accent}>
        {loading ? 'Verificando...' : 'Verificar'}
      </button>
      <div className="mt-4 text-center">
        <button type="button" onClick={() => onRestart()} className={textLink}>Volver al inicio de sesión</button>
      </div>
    </form>
  )
}
