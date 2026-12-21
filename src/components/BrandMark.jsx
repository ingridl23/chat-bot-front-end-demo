import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import { getOrganization, brandingImageUrl } from '../services/api'

// Logo de la organización para la barra lateral y la barra superior en móvil. Si no hay
// logo cargado (o no se puede mostrar) se usa el cuadrado con la "C" de siempre.
//
// Usa la misma query que el formulario de Identidad del bot (['organization', id]): al subir
// un logo nuevo se invalida y acá aparece sin recargar. La ruta trae ?v=... distinto en cada
// subida, así que el navegador no muestra el anterior desde su caché.
export default function BrandMark({ size }) {
  const { organizationId } = useAuth()
  const [brokenSrc, setBrokenSrc] = useState(null)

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

  const src = brandingImageUrl(org?.logoUrl)
  const box = { width: size, height: size }

  if (src && src !== brokenSrc) {
    return (
      <img
        src={src}
        alt={org?.name ? `Logo de ${org.name}` : 'Logo'}
        style={box}
        className="rounded-[9px] object-contain shrink-0"
        onError={() => setBrokenSrc(src)}
      />
    )
  }

  return (
    <div
      className="rounded-[9px] flex items-center justify-center font-bold shrink-0"
      style={{ ...box, fontSize: Math.round(size * 0.44), background: 'var(--accent)', color: 'var(--accent-text)' }}
    >
      C
    </div>
  )
}
