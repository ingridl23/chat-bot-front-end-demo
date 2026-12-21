import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import { getOrganization, brandingImageUrl } from '../services/api'

// Ícono del bot junto a cada respuesta del chat. Usa, en orden: el ícono del bot cargado en
// Identidad del bot, el logo de la organización y, si no hay ninguno (o no cargan), "AI".
//
// Misma query que el formulario de Identidad del bot y la barra lateral
// (['organization', id]): al subir una imagen nueva se actualiza sin recargar.
export default function BotAvatar({ size = 28 }) {
  const { organizationId } = useAuth()
  // URLs que fallaron al cargar: se pasa a la siguiente opción.
  const [broken, setBroken] = useState([])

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

  const src = [org?.avatarUrl, org?.logoUrl]
    .map(brandingImageUrl)
    .find((url) => url && !broken.includes(url))
  const box = { width: size, height: size }

  if (src) {
    return (
      <img
        src={src}
        alt="Asistente"
        style={box}
        className="rounded-lg shrink-0 object-cover"
        onError={() => setBroken((prev) => [...prev, src])}
      />
    )
  }

  return (
    <div
      className="rounded-lg shrink-0 flex items-center justify-center text-[11px] font-bold"
      style={{ ...box, background: 'var(--accent)', color: 'var(--accent-text)' }}
    >
      AI
    </div>
  )
}
