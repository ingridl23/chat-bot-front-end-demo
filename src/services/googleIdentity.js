// Google Identity Services: el script oficial que dibuja el botón y entrega el ID token.
// El client id es público (no es un secreto) y tiene que ser el mismo que GOOGLE_CLIENT_ID del
// backend. Sin VITE_GOOGLE_CLIENT_ID el login con Google no se muestra.
export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || null

const SCRIPT_URL = 'https://accounts.google.com/gsi/client'

let loading = null

// Carga el script una sola vez. Si falla se puede volver a intentar.
export function loadGoogleIdentity() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id)
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = SCRIPT_URL
      script.async = true
      script.onload = () => resolve(window.google.accounts.id)
      script.onerror = () => {
        script.remove()
        loading = null
        reject(new Error('No se pudo cargar el acceso con Google.'))
      }
      document.head.appendChild(script)
    })
  }
  return loading
}
