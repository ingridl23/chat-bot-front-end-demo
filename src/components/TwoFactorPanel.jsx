import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QRCodeSVG } from 'qrcode.react'
import OtpInput from './OtpInput'
import { accent, label } from './authStyles'
import {
  confirmTwoFactor,
  disableTwoFactor,
  getErrorMessage,
  getTwoFactorStatus,
  setupTwoFactor,
} from '../services/api'

const STATUS_KEY = ['twoFactorStatus']

const button =
  'rounded-[10px] px-[18px] py-2.5 text-[13.5px] font-semibold cursor-pointer transition hover:opacity-90 disabled:opacity-50'
const secondaryButton =
  'rounded-[10px] px-[18px] py-2.5 text-[13.5px] font-semibold cursor-pointer transition disabled:opacity-50 ' +
  'border border-[var(--border-strong)] text-[var(--text-2)] hover:bg-[var(--panel-2)]'

// Verificación en dos pasos (TOTP) del usuario logueado, en Mi perfil.
//   inactiva -> setup (QR + clave) -> confirm con un código -> activa
//   activa -> disable, también con un código
export default function TwoFactorPanel() {
  const queryClient = useQueryClient()
  // { secret, qrCodeUri } mientras se configura; null el resto del tiempo.
  const [setup, setSetup] = useState(null)
  const [disabling, setDisabling] = useState(false)

  const { data: enabled, isLoading, isError, refetch } = useQuery({
    queryKey: STATUS_KEY,
    queryFn: async () => (await getTwoFactorStatus()).data.twoFactorEnabled,
    retry: false,
  })

  const start = useMutation({
    mutationFn: async () => (await setupTwoFactor()).data,
    onSuccess: setSetup,
  })

  const close = (nowEnabled) => {
    queryClient.setQueryData(STATUS_KEY, nowEnabled)
    setSetup(null)
    setDisabling(false)
  }

  return (
    <section
      className="mt-[22px] rounded-[16px] p-4 sm:p-[22px] bg-[var(--panel)] border border-[var(--border-strong)]"
      style={{ boxShadow: 'var(--shadow-sm)' }}
    >
      <div className="flex items-center justify-between gap-3 mb-2">
        <h3 className="text-sm font-semibold text-[var(--text)]">Verificación en dos pasos</h3>
        {enabled !== undefined && (
          <span className="text-[12px] font-semibold rounded-full px-2.5 py-1 bg-[var(--panel-2)] text-[var(--text)]">
            {enabled ? 'Activada' : 'Desactivada'}
          </span>
        )}
      </div>
      <p className="text-[13px] text-[var(--text-2)] mb-4 leading-relaxed">
        Además de tu contraseña o tu cuenta de Google, al ingresar se pide un código de una app como Google
        Authenticator, Microsoft Authenticator o Authy.
      </p>

      {isLoading && <p className="text-sm text-[var(--muted)]">Cargando...</p>}

      {isError && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm" style={{ color: 'var(--danger)' }}>No se pudo consultar el estado.</p>
          <button type="button" onClick={() => refetch()} className={secondaryButton}>Reintentar</button>
        </div>
      )}

      {enabled === false && !setup && (
        <>
          {start.isError && (
            <p role="alert" className="text-sm mb-3" style={{ color: 'var(--danger)' }}>{getErrorMessage(start.error)}</p>
          )}
          <button
            type="button"
            onClick={() => start.mutate()}
            disabled={start.isPending}
            className={button}
            style={accent}
          >
            {start.isPending ? 'Preparando...' : 'Activar'}
          </button>
        </>
      )}

      {enabled === false && setup && (
        <>
          <ol className="list-decimal pl-5 text-[13px] text-[var(--text-2)] space-y-1 mb-4">
            <li>Escaneá el código QR con tu app de autenticación.</li>
            <li>Ingresá el código de 6 dígitos que muestra la app.</li>
          </ol>
          {/* Fondo blanco también en modo oscuro: muchas cámaras no leen un QR invertido. */}
          <div className="inline-block rounded-[12px] p-3 bg-white mb-3">
            <QRCodeSVG value={setup.qrCodeUri} size={176} title="Código QR para la app de autenticación" />
          </div>
          <p className="text-[12.5px] text-[var(--muted)] mb-4">
            ¿No podés escanearlo? Cargá esta clave a mano:{' '}
            <code className="font-mono text-[var(--text)] break-all select-all">{setup.secret}</code>
          </p>
          <CodeForm
            id="two-factor-confirm"
            request={confirmTwoFactor}
            submitText="Confirmar y activar"
            onSuccess={() => close(true)}
            onCancel={() => setSetup(null)}
          />
          <p className="text-[12px] text-[var(--muted)] mt-3 leading-relaxed">
            Guardá la clave en un lugar seguro: si perdés el teléfono, es la forma de recuperar el acceso.
          </p>
        </>
      )}

      {enabled && !disabling && (
        <button type="button" onClick={() => setDisabling(true)} className={secondaryButton}>Desactivar</button>
      )}

      {enabled && disabling && (
        <CodeForm
          id="two-factor-disable"
          request={disableTwoFactor}
          submitText="Desactivar"
          onSuccess={() => close(false)}
          onCancel={() => setDisabling(false)}
        />
      )}
    </section>
  )
}

function CodeForm({ id, request, submitText, onSuccess, onCancel }) {
  const [code, setCode] = useState('')
  const { mutate, isPending, error } = useMutation({
    mutationFn: () => request(code),
    onSuccess,
    onError: () => setCode(''),
  })

  const handleSubmit = (e) => {
    e.preventDefault()
    mutate()
  }

  return (
    <form onSubmit={handleSubmit}>
      <label htmlFor={id} className={label}>Código de verificación</label>
      <div className="max-w-[220px] mb-4">
        <OtpInput id={id} value={code} onChange={setCode} autoFocus />
      </div>
      {error && <p role="alert" className="text-sm mb-3" style={{ color: 'var(--danger)' }}>{getErrorMessage(error)}</p>}
      <div className="flex flex-wrap gap-2.5">
        <button type="submit" disabled={isPending || code.length !== 6} className={button} style={accent}>
          {isPending ? 'Verificando...' : submitText}
        </button>
        <button type="button" onClick={onCancel} disabled={isPending} className={secondaryButton}>Cancelar</button>
      </div>
    </form>
  )
}
