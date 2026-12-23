import { field } from './authStyles'

// Código de 6 dígitos de la app de autenticación. autoComplete="one-time-code" deja que el
// teclado o el gestor de contraseñas lo sugieran. onChange recibe solo dígitos.
export default function OtpInput({ id, value, onChange, autoFocus = false }) {
  return (
    <input
      id={id}
      type="text"
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={7}
      pattern="[0-9]{6}"
      title="6 dígitos"
      value={value}
      // Algunas apps copian el código con un espacio en el medio ("123 456").
      onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
      className={`${field} font-mono text-center text-lg tracking-[0.35em]`}
      placeholder="000000"
      autoFocus={autoFocus}
      required
    />
  )
}
