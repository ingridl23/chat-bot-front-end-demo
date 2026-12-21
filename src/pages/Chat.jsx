import { useState, useRef, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import Layout from '../components/Layout'
import { askChatStream, closeConversation, createConversation, getActiveAISettings, getErrorMessage } from '../services/api'
import { IconSend } from '../components/icons'
import BotAvatar from '../components/BotAvatar'
import { useAuth } from '../context/AuthContext'
import { splitPrompt } from '../utils/systemPrompt'

const DEFAULT_GREETING = 'Hola. Puedo responder preguntas sobre los documentos cargados. ¿En qué te ayudo?'

// Errores con el stream ya abierto (evento "error" del backend o conexión cortada). El backend
// manda el mensaje en inglés, así que se muestra uno propio según el código.
const STREAM_ERROR_TEXT = {
  STREAM_INTERRUPTED: 'La respuesta se interrumpió. Intentá de nuevo.',
  LLM_UNAVAILABLE: 'El asistente no está disponible en este momento. Intentá de nuevo en unos minutos.',
  DISCONNECTED: 'Se perdió la conexión con el servidor. Intentá de nuevo.',
  INTERNAL_ERROR: 'Ocurrió un error al generar la respuesta. Intentá de nuevo.',
}

export default function Chat() {
  const { user, organizationId, areaId } = useAuth()
  // Solo se persiste la conversación real (preguntas/respuestas), nunca el saludo: así el
  // saludo siempre refleja la config vigente en vez de quedar "congelado" desde la primera
  // vez que este usuario abrió el chat. Se guarda por usuario para no mezclar conversaciones
  // si dos personas comparten el navegador.
  const storageKey = `chat_messages_${user?.id ?? 'anon'}`

  const [history, setHistory] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  // Los puntitos de "escribiendo" se muestran solo hasta que llega el primer fragmento;
  // después la respuesta se ve crecer en su propio mensaje.
  const [waitingFirstChunk, setWaitingFirstChunk] = useState(false)
  const bottomRef = useRef()

  // Saludo configurado por el admin (o area-admin) para la organización/área del usuario
  // logueado, con fallback al de organización si el área no tiene uno propio activo.
  const { data: settingsData } = useQuery({
    queryKey: ['aisettings-active', organizationId, areaId],
    queryFn: async () => {
      const { data } = await getActiveAISettings(organizationId, areaId)
      return data
    },
    enabled: !!organizationId,
    retry: false,
  })
  const greeting = splitPrompt(settingsData?.systemPrompt).greeting || DEFAULT_GREETING
  const messages = [{ role: 'bot', text: greeting }, ...history]

  // Recarga el historial guardado cada vez que se conoce el usuario logueado (storageKey
  // pasa de 'chat_messages_anon' al id real apenas resuelve el /me).
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      setHistory(saved ? JSON.parse(saved) : [])
    } catch {
      setHistory([])
    }
  }, [storageKey])

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(history))
  }, [history, storageKey])

  // Con streaming el último mensaje crece sin que cambie la cantidad: también se sigue el
  // largo de su texto para mantener la vista abajo mientras llega la respuesta.
  const lastTextLength = messages[messages.length - 1]?.text?.length ?? 0
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, lastTextLength])

  // El backend exige un conversationId propio del usuario en cada pregunta. Se crea una
  // conversación la primera vez que se pregunta y su id se guarda por usuario; "Limpiar
  // historial" la descarta para que la próxima pregunta arranque una nueva.
  const conversationKey = `chat_conversation_${user?.id ?? 'anon'}`

  const ensureConversation = async (firstQuestion) => {
    const saved = Number(localStorage.getItem(conversationKey))
    if (saved) return saved
    const { data } = await createConversation(firstQuestion.slice(0, 60))
    localStorage.setItem(conversationKey, String(data.id))
    return data.id
  }

  const clearChat = () => {
    // La memoria del modelo es por conversación: al descartar la actual, la próxima pregunta
    // arranca sin historial. Además se cierra en el backend para liberar esa memoria; si
    // falla (p. ej. ya no existe) no importa, igual no se vuelve a usar.
    const current = Number(localStorage.getItem(conversationKey))
    if (current) closeConversation(current).catch(() => {})
    setHistory([])
    localStorage.removeItem(storageKey)
    localStorage.removeItem(conversationKey)
  }

  const handleSend = async (e) => {
    e.preventDefault()
    const question = input.trim()
    if (!question || loading || !user) return

    setHistory((prev) => [...prev, { role: 'user', text: question }])
    setInput('')
    setLoading(true)
    setWaitingFirstChunk(true)

    // La respuesta llega por partes (/chat/ask/stream): el primer fragmento crea el mensaje
    // del bot y los siguientes se van sumando al último. Los updaters de setHistory son puros
    // (StrictMode los ejecuta dos veces); el estado "ya empezó" vive afuera, en started.
    let started = false
    // setText(fn) aplica fn al texto del mensaje del bot de esta respuesta, creándolo si es
    // el primer fragmento.
    const setText = (fn) => {
      if (!started) {
        started = true
        setWaitingFirstChunk(false)
        setHistory((prev) => [...prev, { role: 'bot', text: fn('') }])
      } else {
        setHistory((prev) => {
          const copy = prev.slice()
          const last = copy[copy.length - 1]
          copy[copy.length - 1] = { ...last, text: fn(last.text) }
          return copy
        })
      }
    }
    const handlers = {
      onDelta: (chunk) => setText((current) => current + chunk),
      // La moderación rechazó la respuesta: se reemplaza todo lo mostrado por el aviso.
      onReplace: (text) => setText(() => text),
    }

    try {
      let conversationId = await ensureConversation(question)
      try {
        await askChatStream(question, conversationId, handlers)
      } catch (err) {
        // Antes de empezar, 404 (no existe o no es de este usuario, p. ej. se reinició la
        // base), 409 (está cerrada) o 403 = la conversación guardada ya no sirve: se
        // descarta, se crea una nueva y se reintenta una sola vez.
        if (started || ![403, 404, 409].includes(err?.response?.status)) throw err
        localStorage.removeItem(conversationKey)
        conversationId = await ensureConversation(question)
        await askChatStream(question, conversationId, handlers)
      }
      if (!started) {
        setHistory((prev) => [...prev, { role: 'bot', text: 'No se recibió respuesta. Intentá de nuevo.' }])
      }
    } catch (err) {
      const text = err?.stream
        ? STREAM_ERROR_TEXT[err.stream.code] || STREAM_ERROR_TEXT.INTERNAL_ERROR
        : getErrorMessage(err)
      setHistory((prev) => [...prev, { role: 'bot', text }])
    } finally {
      setLoading(false)
      setWaitingFirstChunk(false)
    }
  }

  return (
    <Layout>
      <div className="max-w-[720px] mx-auto px-4 sm:px-6 lg:px-9 py-4 sm:py-7 h-screen flex flex-col">
        <div className="flex items-center justify-between gap-3 mb-[18px]">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-[var(--text)] tracking-tight truncate">Chat con el agente</h2>
            <p className="text-[12.5px] text-[var(--muted)] mt-0.5 hidden sm:block">Responde según tus documentos cargados</p>
          </div>
          <button
            onClick={clearChat}
            className="rounded-[9px] px-3 py-[7px] text-[12.5px] cursor-pointer transition whitespace-nowrap shrink-0
              bg-[var(--panel)] text-[var(--text-2)] border border-[var(--border-strong)] hover:bg-[var(--panel-2)]"
          >
            Limpiar historial
          </button>
        </div>

        {/* Mensajes */}
        <div
          className="flex-1 min-h-0 overflow-y-auto rounded-[16px] p-5 flex flex-col gap-3.5
            bg-[var(--panel)] border border-[var(--border-strong)]"
          style={{ boxShadow: 'var(--shadow-sm)' }}
        >
          {messages.map((msg, i) => {
            const isUser = msg.role === 'user'
            return (
              <div
                key={i}
                className={`flex gap-2.5 animate-[gfade_.25s_ease] ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && <BotAvatar />}
                <div className="flex flex-col gap-2 max-w-[82%]">
                  <div
                    className="text-[13.5px] leading-relaxed px-3.5 py-2.5 whitespace-pre-wrap"
                    style={{
                      background: isUser ? 'var(--accent)' : 'var(--panel-2)',
                      color: isUser ? 'var(--accent-text)' : 'var(--text)',
                      fontWeight: isUser ? 500 : 400,
                      borderRadius: '14px',
                      borderTopRightRadius: isUser ? '4px' : '14px',
                      borderTopLeftRadius: isUser ? '14px' : '4px',
                    }}
                  >
                    {msg.text}
                  </div>
                  {/* El backend devuelve "sources" (lista); "source" queda por compatibilidad
                      con historiales guardados antes de este cambio. */}
                  {(msg.sources?.length > 0 || msg.source) && (
                    <div
                      className="inline-flex items-center gap-1.5 self-start rounded-[9px] px-2.5 py-1.5 text-[11.5px]
                        bg-[var(--panel-2)] text-[var(--text-2)] border border-[var(--border)]"
                    >
                      {msg.sources?.length > 0 ? msg.sources.join(' · ') : msg.source}
                    </div>
                  )}
                </div>
              </div>
            )
          })}

          {waitingFirstChunk && (
            <div className="flex gap-2.5 items-center">
              <BotAvatar />
              <div
                className="px-3.5 py-3 flex gap-1.5"
                style={{ background: 'var(--panel-2)', borderRadius: '14px', borderTopLeftRadius: '4px' }}
              >
                <span className="w-[7px] h-[7px] rounded-full animate-[gblink_1.2s_infinite]" style={{ background: 'var(--muted)' }} />
                <span className="w-[7px] h-[7px] rounded-full animate-[gblink_1.2s_infinite_0.2s]" style={{ background: 'var(--muted)' }} />
                <span className="w-[7px] h-[7px] rounded-full animate-[gblink_1.2s_infinite_0.4s]" style={{ background: 'var(--muted)' }} />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <form
          onSubmit={handleSend}
          className="flex items-center gap-2.5 mt-3.5 rounded-[14px] pl-4 pr-[7px] py-[7px]
            bg-[var(--panel)] border border-[var(--border-strong)] focus-within:border-[var(--accent)]
            focus-within:shadow-[0_0_0_3px_var(--focus-ring)] transition"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Hacé una pregunta sobre los documentos…"
            className="flex-1 bg-transparent outline-none text-sm text-[var(--text)] placeholder:text-[var(--muted)]"
            disabled={loading}
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="w-10 h-10 rounded-[10px] shrink-0 flex items-center justify-center cursor-pointer transition hover:opacity-90 disabled:opacity-50"
            style={{ background: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            <IconSend />
          </button>
        </form>
      </div>
    </Layout>
  )
}
