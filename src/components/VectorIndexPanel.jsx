import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getVectorIndexStatus, reindexVectors, getErrorMessage } from '../services/api'

// Estado del índice semántico (vector_store) de una organización y botón para regenerarlo.
// Solo para SUPER_ADMIN: los dos endpoints lo exigen. organizationId = la elegida en
// Documentos (sin valor, la propia).
//
// En modo KEYWORD el chat busca por palabras clave y no usa el índice: se informa y el botón
// queda desactivado (el backend respondería 409). En modo VECTOR, si el índice no coincide con
// los documentos (needsReindex) se muestra un aviso: mientras esté vacío el chat cae a la
// búsqueda por palabras clave, y si está incompleto los documentos sin indexar no aparecen.
export default function VectorIndexPanel({ organizationId }) {
  const queryClient = useQueryClient()
  const [message, setMessage] = useState(null) // { kind: 'ok' | 'error', text }

  const { data: status, isLoading, isError, error } = useQuery({
    queryKey: ['vector-index-status', organizationId ?? 'own'],
    queryFn: async () => {
      const { data } = await getVectorIndexStatus(organizationId)
      return data
    },
    retry: false,
  })

  const { mutate: reindex, isPending } = useMutation({
    mutationFn: async () => {
      const { data } = await reindexVectors(organizationId)
      return data
    },
    onSuccess: (data) => {
      setMessage({ kind: 'ok', text: `Índice regenerado: ${data.indexedChunks} fragmentos indexados.` })
      queryClient.invalidateQueries({ queryKey: ['vector-index-status'] })
    },
    onError: (err) => {
      setMessage({ kind: 'error', text: `No se pudo reindexar: ${getErrorMessage(err)}` })
      queryClient.invalidateQueries({ queryKey: ['vector-index-status'] })
    },
  })

  const vectorMode = status?.retrievalMode === 'VECTOR'

  return (
    <div
      className="rounded-[16px] p-4 sm:p-[22px] mb-[22px] bg-[var(--panel)] border border-[var(--border-strong)]"
      style={{ boxShadow: 'var(--shadow-sm)' }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[var(--text)]">Búsqueda semántica</h3>
          {isLoading && <p className="text-[13px] text-[var(--muted)] mt-1">Consultando estado...</p>}
          {isError && (
            <p className="text-[13px] mt-1" style={{ color: 'var(--danger)' }}>
              No se pudo consultar el estado: {getErrorMessage(error)}
            </p>
          )}
          {status && (
            <p className="text-[13px] text-[var(--muted)] mt-1">
              {vectorMode
                ? `${status.indexedChunks} de ${status.chunks} fragmentos indexados`
                : 'Desactivada: el chat busca por palabras clave (modo KEYWORD).'}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setMessage(null)
            reindex()
          }}
          disabled={!vectorMode || isPending}
          title={vectorMode ? undefined : 'Solo disponible con la búsqueda semántica activada (modo VECTOR)'}
          className="rounded-[10px] px-[18px] py-2.5 text-[13.5px] font-semibold cursor-pointer transition hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
          style={{ background: 'var(--accent)', color: 'var(--accent-text)' }}
        >
          {isPending ? 'Reindexando...' : 'Reindexar'}
        </button>
      </div>

      {status?.needsReindex && !isPending && (
        <p
          className="text-[13px] mt-3 rounded-[10px] px-3 py-2"
          style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}
        >
          {status.indexedChunks === 0
            ? 'El índice está vacío: el chat está usando la búsqueda por palabras clave. Reindexá para activar la búsqueda semántica.'
            : 'El índice no coincide con los documentos cargados: algunos no aparecen en las búsquedas. Reindexá para corregirlo.'}
        </p>
      )}

      {isPending && (
        <p className="text-[13px] text-[var(--muted)] mt-3">
          Regenerando el índice. Puede tardar unos minutos si hay muchos documentos; no cierres la página.
        </p>
      )}

      {message && (
        <p
          className="text-[13px] mt-3"
          style={{ color: message.kind === 'error' ? 'var(--danger)' : 'var(--text-2)' }}
        >
          {message.text}
        </p>
      )}
    </div>
  )
}
