import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import { getOrganization, brandingImageUrl } from '../services/api'
import { accentCss } from '../utils/accentColor'

const DEFAULT_FAVICON = { href: '/favicon.svg', type: 'image/svg+xml' }
// Mismo texto que el <title> de index.html: es lo que se ve antes de iniciar sesión.
const DEFAULT_TITLE = 'Asistente virtual'
const ACCENT_STYLE_ID = 'organization-accent'

// Aplica la marca de la organización a toda la app. No dibuja nada.
//   - Pestaña del navegador: nombre de la organización y favicon de Identidad del bot.
//   - Color primario: reemplaza el acento del tema (botones, menú activo, mensajes propios en
//     el chat, foco de los campos), ajustado para que se lea en modo claro y oscuro.
// Sin datos (o antes de iniciar sesión) quedan los de index.html e index.css.
//
// Misma query que el formulario y la barra lateral (['organization', id]): al guardar cambios
// en Identidad del bot, todo se actualiza sin recargar. La ruta del favicon trae ?v=... distinto
// en cada subida, así que el navegador no muestra el anterior desde su caché.
export default function OrganizationBranding() {
  const { organizationId } = useAuth()

  const { data: org } = useQuery({
    queryKey: ['organization', organizationId],
    queryFn: async () => {
      const { data } = await getOrganization(organizationId)
      return data
    },
    enabled: !!organizationId,
    staleTime: 5 * 60 * 1000,
    retry: false,
  })

  const href = brandingImageUrl(org?.faviconUrl)
  const name = org?.name?.trim()
  const primaryColor = org?.primaryColor

  useEffect(() => {
    let link = document.querySelector("link[rel='icon']")
    if (!link) {
      link = document.createElement('link')
      link.rel = 'icon'
      document.head.appendChild(link)
    }
    if (href) {
      // El tipo real lo dice el backend al servirlo (PNG, JPG, WebP o ICO).
      link.removeAttribute('type')
      link.href = href
    } else {
      link.type = DEFAULT_FAVICON.type
      link.href = DEFAULT_FAVICON.href
    }
  }, [href])

  useEffect(() => {
    // El nombre va primero: si la pestaña se achica, es lo que sigue a la vista.
    document.title = name ? `${name} · ${DEFAULT_TITLE}` : DEFAULT_TITLE
    // Al cerrar sesión (Layout se desmonta) vuelve el título por defecto.
    return () => {
      document.title = DEFAULT_TITLE
    }
  }, [name])

  useEffect(() => {
    const css = accentCss(primaryColor)
    if (!css) return undefined
    let style = document.getElementById(ACCENT_STYLE_ID)
    if (!style) {
      style = document.createElement('style')
      style.id = ACCENT_STYLE_ID
      document.head.appendChild(style)
    }
    style.textContent = css
    // Al cambiar de color o cerrar sesión se quita: vuelve el acento de index.css.
    return () => style.remove()
  }, [primaryColor])

  return null
}
