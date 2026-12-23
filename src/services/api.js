import axios from 'axios'
import { translateErrorBody } from './errorMessages'
import { trackRequest } from './serverWake'

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL,
})

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token')
    if (token) config.headers.Authorization = `Bearer ${token}`
    // Aviso de "servidor iniciando" si el pedido tarda (serverWake.js). Los pedidos que
    // tardan por naturaleza (subir y procesar un PDF, reindexar, probar un proveedor)
    // se marcan con skipWakeNotice para no mostrarlo cuando el servidor ya está despierto.
    if (!config.skipWakeNotice) config.wakeDone = trackRequest()
    return config
})

api.interceptors.response.use(
    (response) => {
        response.config.wakeDone?.()
        return response
    },
    (error) => {
        error.config?.wakeDone?.()
        // skipAuthRedirect: pedidos donde un 401 es "contraseña incorrecta" y no una sesión vencida.
        // Sin esto el login recargaba la página y se perdía el mensaje de error.
        if (error.response?.status === 401 && !error.config?.skipAuthRedirect) {
            localStorage.removeItem('token')
            window.location.href = '/login'
        }
        return Promise.reject(error)
    }
)

// Mensajes por código HTTP cuando la respuesta no trae uno propio.
const STATUS_MESSAGES = {
    400: 'La solicitud no es válida.',
    401: 'Tu sesión expiró. Volvé a iniciar sesión.',
    403: 'No tenés permisos para realizar esta acción.',
    404: 'No se encontró lo que buscabas.',
    409: 'Ya existe un registro con esos datos.',
    413: 'El archivo supera el tamaño máximo permitido.',
    429: 'Demasiados intentos. Esperá un minuto y probá de nuevo.',
    503: 'El servicio no está disponible en este momento. Intentá de nuevo en unos minutos.',
}

// Mensaje de error legible, en español, a partir de un error de axios (o de askChatStream,
// que arma la misma forma). Los mensajes del backend llegan en inglés y se traducen en
// errorMessages.js.
export const getErrorMessage = (err, fallback = 'Ocurrió un error inesperado. Intentá de nuevo.') => {
    const status = err?.response?.status
    // El GlobalExceptionHandler del backend responde { status, error, detail, errors? }; se
    // acepta también "message" por si algún endpoint usa el formato por defecto de Spring.
    const serverMsg = translateErrorBody(err?.response?.data)
    if (serverMsg) return serverMsg
    if (status) {
        return STATUS_MESSAGES[status]
            ?? (status >= 500 ? 'Ocurrió un error en el servidor. Intentá de nuevo más tarde.' : `Error ${status}`)
    }
    // Sin respuesta: el servidor no contestó (caído, sin red o tardó demasiado).
    if (err?.code === 'ECONNABORTED' || err?.code === 'ETIMEDOUT') {
        return 'El servidor tardó demasiado en responder. Intentá de nuevo.'
    }
    if (err?.request || err?.message === 'Network Error' || err?.message === 'Failed to fetch') {
        return 'No se pudo conectar con el servidor. Revisá tu conexión e intentá de nuevo.'
    }
    return err?.message || fallback
}

// --- Acceso ---
// login y loginWithGoogle responden { token }, o { requiresTwoFactor: true, tempToken } si el
// usuario tiene la verificación en dos pasos activa; en ese caso el token lo da verifyTwoFactor.
const publicAuth = { skipAuthRedirect: true }

export const login = (userName, password) =>
    api.post('/auth/login', { userName, password }, publicAuth)

// idToken: el "credential" que entrega el botón de Google.
export const loginWithGoogle = (idToken) =>
    api.post('/auth/google', { idToken }, publicAuth)

export const verifyTwoFactor = (tempToken, code) =>
    api.post('/auth/verify-2fa', { tempToken, code }, publicAuth)

// Responde 200 exista o no el email (el backend no revela quién tiene cuenta).
export const requestPasswordReset = (email) =>
    api.post('/auth/forgot-password', { email }, publicAuth)

export const resetPassword = (token, newPassword) =>
    api.post('/auth/reset-password', { token, newPassword }, publicAuth)

// --- Verificación en dos pasos del usuario logueado ---
export const getTwoFactorStatus = () =>
    api.get('/2fa/status')

// Genera una clave nueva: { secret, qrCodeUri }. No se activa hasta confirmar con un código.
export const setupTwoFactor = () =>
    api.post('/2fa/setup')

export const confirmTwoFactor = (code) =>
    api.post('/2fa/confirm', { code })

export const disableTwoFactor = (code) =>
    api.post('/2fa/disable', { code })

export const uploadDocument = (formData) =>
    api.post('/documents/upload', formData, { skipWakeNotice: true })

export const getDocuments = () =>
    api.get('/documents')

// Documentos de una organización puntual (el SUPER_ADMIN puede pedir cualquiera).
export const getDocumentsByOrganization = (organizationId) =>
    api.get(`/documents/organization/${organizationId}`)

export const deleteDocument = (id) =>
    api.delete(`/documents/${id}`)

// --- Índice semántico (solo SUPER_ADMIN) ---
// Sin organizationId: la organización propia; con organizationId, la indicada.
// { retrievalMode: 'KEYWORD' | 'VECTOR', chunks, indexedChunks, needsReindex }
export const getVectorIndexStatus = (organizationId) =>
    api.get('/documents/vector-index-status', organizationId ? { params: { organizationId } } : undefined)

// Regenera los embeddings desde los chunks guardados: { indexedChunks }. 409 en modo KEYWORD.
// Es sincrónico (una llamada al proveedor de embeddings por documento), así que puede tardar.
export const reindexVectors = (organizationId) =>
    api.post('/documents/reindex-vectors', null, {
        timeout: 10 * 60 * 1000,
        skipWakeNotice: true,
        ...(organizationId ? { params: { organizationId } } : {}),
    })

// El backend exige conversationId (400 si falta) y que la conversación sea del usuario
// logueado (403 si no). La organización y el área los toma del token, no del body.
export const askChat = (question, conversationId) =>
    api.post('/chat/ask', { question, conversationId })

// Versión por streaming (SSE sobre POST). axios no expone el stream en el navegador, así
// que se usa fetch y se parsean los eventos a mano.
//
// El backend (ChatStreamEvent) manda eventos con tipo: "event: <tipo>" y en "data:" un JSON.
// Secuencia normal: meta -> delta (uno o más) -> done. Variantes:
//   - replace: la moderación rechazó la respuesta ya mostrada; hay que reemplazarla entera
//     por data.text (llega antes de done).
//   - error: falló con el stream ya abierto (status 200); reemplaza a done y cierra el stream.
//     data = { code, message, partial }, message ya es apto para el usuario.
//
// handlers: { onDelta(text), onReplace(text) }. Devuelve { conversationId, text, provider, model }
// con el texto final (el de replace si hubo uno).
// Errores:
//   - previos al stream (400, 403, ...): se lanzan con la misma forma que los de axios
//     (err.response.status / err.response.data) para que getErrorMessage y el reintento ante
//     403 funcionen igual.
//   - evento error: Error con err.message = mensaje del backend y err.stream = { code, partial }.
//   - stream cortado sin done ni error (red, servidor caído): err.stream = { code: 'DISCONNECTED' }.
export async function askChatStream(question, conversationId, { onDelta, onReplace } = {}) {
    const token = localStorage.getItem('token')
    // El aviso de "servidor iniciando" cubre solo la espera hasta que llegan los headers:
    // después la respuesta va saliendo de a partes.
    const wakeDone = trackRequest()
    let res
    try {
        res = await fetch(`${import.meta.env.VITE_API_URL}/chat/ask/stream`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                // application/json además de text/event-stream: si el backend responde un error,
                // lo manda como JSON (GlobalExceptionHandler) y tiene que ser aceptable.
                Accept: 'text/event-stream, application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ question, conversationId }),
        })
    } finally {
        wakeDone()
    }

    if (!res.ok) {
        if (res.status === 401) {
            localStorage.removeItem('token')
            window.location.href = '/login'
        }
        let data = null
        try { data = await res.json() } catch { /* cuerpo vacío o no JSON */ }
        const err = new Error(data?.error || `Error ${res.status}`)
        err.response = { status: res.status, data }
        throw err
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let text = ''
    let result = null

    const streamError = (message, code, partial) => {
        const err = new Error(message)
        err.stream = { code, partial }
        return err
    }

    // Un bloque SSE: líneas "event:<tipo>" y "data:<json>" (Spring no deja espacio después de
    // los dos puntos; se tolera por si acaso). El texto viaja dentro del JSON, así que los
    // espacios y saltos de línea de cada fragmento se conservan sin tratamiento especial.
    const handleEvent = (raw) => {
        let type = 'message'
        const dataLines = []
        for (const line of raw.split(/\r?\n/)) {
            if (line.startsWith('event:')) type = line.slice(6).trim()
            else if (line.startsWith('data:')) dataLines.push(line.slice(5))
        }
        if (dataLines.length === 0) return
        let data
        try {
            data = JSON.parse(dataLines.join('\n'))
        } catch {
            return // bloque que no es de ChatStreamEvent: se ignora
        }
        switch (type) {
            case 'delta':
                text += data.text ?? ''
                onDelta?.(data.text ?? '')
                break
            case 'replace':
                text = data.text ?? ''
                onReplace?.(text)
                break
            case 'done':
                result = { conversationId: data.conversationId, text, provider: data.provider, model: data.model }
                break
            case 'error':
                throw streamError(data.message || 'Ocurrió un error al generar la respuesta.', data.code, !!data.partial)
            default:
                break // meta y tipos futuros: no cambian el texto
        }
    }

    try {
        for (;;) {
            const { done, value } = await reader.read()
            if (done) break
            buffer += decoder.decode(value, { stream: true })
            let sep
            while ((sep = /\r?\n\r?\n/.exec(buffer)) !== null) {
                handleEvent(buffer.slice(0, sep.index))
                buffer = buffer.slice(sep.index + sep[0].length)
            }
        }
        buffer += decoder.decode()
        if (buffer.trim()) handleEvent(buffer)
    } catch (err) {
        reader.cancel().catch(() => {})
        if (err.stream) throw err
        // Si ya llegó done la respuesta está completa y guardada: un corte justo después (el
        // servidor cerrando la conexión de forma abrupta) no la invalida.
        if (result) {
            console.warn('Stream del chat cerrado con error después de done:', err)
            return result
        }
        // Falla de red mientras se leía. Se deja la causa en la consola para diagnosticar.
        console.error('Stream del chat cortado antes de done:', err)
        throw streamError('Se perdió la conexión con el servidor.', 'DISCONNECTED', text.length > 0)
    }

    if (!result) {
        console.error('Stream del chat terminado sin evento done ni error')
        throw streamError('La respuesta se interrumpió.', 'DISCONNECTED', text.length > 0)
    }
    return result
}

// --- Conversaciones ---
// El backend asigna el usuario desde el token; devuelve la conversación creada (con id).
export const createConversation = (title) =>
    api.post('/conversation', { title, status: true })

// Cierra la conversación; el backend además borra lo que el modelo recordaba de ella.
export const closeConversation = (id) =>
    api.patch(`/conversation/close/${id}`)

// --- Usuario logueado ---
export const getCurrentUser = () =>
    api.get('/users/me')

export const updateCurrentUser = (data) =>
    api.put('/users/me', data)

// 401 también si la contraseña actual es incorrecta: no tiene que cerrar la sesión.
export const updateCurrentUserPassword = (data) =>
    api.put('/users/me/password', data, { skipAuthRedirect: true })

// --- Organización (branding del chatbot) ---
// SUPER_ADMIN: todas las organizaciones; resto: solo la propia.
export const getOrganizations = () =>
    api.get('/organizations')

export const getOrganization = (id) =>
    api.get(`/organizations/${id}`)

export const updateOrganization = (id, data) =>
    api.put(`/organizations/${id}`, data)

// Logo y favicon se suben como archivo (solo SUPER_ADMIN). El backend acepta PNG, JPG y WebP
// (y además ICO, válido para los dos) de hasta 2 MB, verifica el contenido real y los sirve en
// GET /organizations/{id}/logo|favicon (públicos). Devuelve la organización actualizada.
const uploadBrandingImage = (id, kind, file) => {
    const form = new FormData()
    form.append('file', file)
    return api.post(`/organizations/${id}/${kind}`, form)
}
export const uploadOrganizationLogo = (id, file) => uploadBrandingImage(id, 'logo', file)
export const uploadOrganizationFavicon = (id, file) => uploadBrandingImage(id, 'favicon', file)
// Ícono del bot: la imagen que el chat muestra junto a cada respuesta.
export const uploadOrganizationAvatar = (id, file) => uploadBrandingImage(id, 'avatar', file)

// URL para mostrar una imagen de marca. El backend guarda la ruta relativa a la API
// ("/organizations/1/logo"); una URL absoluta (datos viejos de la demo) se usa tal cual.
export const brandingImageUrl = (path) =>
    !path ? null : /^https?:\/\//i.test(path) ? path : `${import.meta.env.VITE_API_URL}${path}`

// --- Configuración de IA de la organización (y, opcionalmente, por área) ---
// Si se pasa areaId, trae la config activa de esa área con fallback automático (del backend)
// a la de la organización si el área no tiene una propia.
export const getActiveAISettings = (organizationId, areaId) =>
    areaId
        ? api.get(`/aisettings/active/${organizationId}/area/${areaId}`)
        : api.get(`/aisettings/active/${organizationId}`)

export const getAISettingsByOrganization = (organizationId) =>
    api.get(`/aisettings/organization/${organizationId}`)

// Lista todas las configuraciones (organización + por área) de la organización del admin logueado.
export const getAllAISettings = () =>
    api.get('/aisettings')

export const createAISettings = (data) =>
    api.post('/aisettings', data)

export const updateAISettings = (id, data) =>
    api.patch(`/aisettings/${id}`, data)

// --- Miembros de la organización ---
export const getUsers = () =>
    api.get('/users')

export const getUsersByArea = (areaId) =>
    api.get(`/users/area/${areaId}`)

export const createUser = (data) =>
    api.post('/users', data)

export const updateUser = (id, data) =>
    api.put(`/users/${id}`, data)

// Corta (false) o devuelve (true) el acceso de un integrante. SUPER_ADMIN a cualquiera;
// AREA_ADMIN solo a los de su área con rol USER.
export const setUserEnabled = (id, enabled) =>
    api.patch(`/users/${id}/enabled`, { enabled })

// --- Roles y áreas (para selects de administración) ---
export const getRoles = () =>
    api.get('/roles')

// Sin organizationId: áreas de la propia organización. Con organizationId (solo SUPER_ADMIN;
// para el resto el backend responde 403 si no es la propia): áreas de esa organización.
export const getAreas = (organizationId) =>
    api.get('/areas', organizationId ? { params: { organizationId } } : undefined)

export const getArea = (id) =>
    api.get(`/areas/${id}`)

export const createArea = (data) =>
    api.post('/areas', data)

export const updateArea = (id, data) =>
    api.put(`/areas/${id}`, data)

// Proveedores de IA y guardrails (solo SUPER_ADMIN). Globales: no llevan organizationId.
export const getLlmProviders = () =>
    api.get('/llm-providers')

export const createLlmProvider = (data) =>
    api.post('/llm-providers', data)

export const updateLlmProvider = (id, data) =>
    api.put(`/llm-providers/${id}`, data)

// Borra la fila del panel: el proveedor vuelve a la configuración del servidor.
export const deleteLlmProvider = (id) =>
    api.delete(`/llm-providers/${id}`)

// Prueba una configuración sin guardarla (la key se usa solo para esta llamada).
export const testLlmProvider = (data) =>
    api.post('/llm-providers/test', data, { skipWakeNotice: true })

export const testSavedLlmProvider = (id) =>
    api.post(`/llm-providers/${id}/test`, null, { skipWakeNotice: true })

export const getGuardrailSettings = () =>
    api.get('/llm-providers/guardrails')

export const updateGuardrailSettings = (data) =>
    api.put('/llm-providers/guardrails', data)

// --- Panel de plataforma (/api/platform, solo SUPER_ADMIN) ---
// Filtros comunes (todos opcionales): organizationId, areaId, userId y el período: days (últimos
// N días contando hoy) o from/to (yyyy-MM-dd, inclusive), nunca los dos. Sin organizationId
// abarca todas las organizaciones.

// Usuarios de una organización (para el filtro por usuario). Sin organizationId, la propia.
export const getUsersByOrganization = (organizationId) =>
    api.get('/users', organizationId ? { params: { organizationId } } : undefined)

// Totales actuales (sin período): solo usa organizationId, areaId y userId.
export const getPlatformSummary = (params) =>
    api.get('/platform/stats/summary', { params })

export const getPlatformConversations = (params) =>
    api.get('/platform/stats/conversations', { params })

export const getPlatformTokens = (params) =>
    api.get('/platform/stats/tokens', { params })

// outcome (opcional): NO_CONTEXT, BLOCKED, MODERATED o ERROR. limit: 1 a 500.
export const getPlatformUnanswered = (params) =>
    api.get('/platform/stats/unanswered', { params })

export const getPlatformAreas = (params) =>
    api.get('/platform/stats/areas', { params })

export const getPlatformUsers = (params) =>
    api.get('/platform/stats/users', { params })

// exact=true cuenta las filas con count(*): exacto pero más lento.
export const getPlatformDatabase = (exact = false) =>
    api.get('/platform/stats/database', { params: { exact } })

export const getMaintenanceStatus = () =>
    api.get('/platform/maintenance/status')

export const getMaintenanceRuns = (limit = 20) =>
    api.get('/platform/maintenance/runs', { params: { limit } })

// Lanza el mantenimiento en segundo plano (202). 409 si ya hay uno en curso.
export const runMaintenance = () =>
    api.post('/platform/maintenance/run')

// Descarga un CSV de /platform/export/<kind> (conversations, messages, faqs, daily-metrics,
// areas, users). Se pide con axios (lleva el token) como blob y se guarda con un link
// temporal. El nombre del archivo se arma acá: leer Content-Disposition por CORS exigiría
// exponer el header en el backend.
//
// Si el backend rechaza los filtros responde JSON (400/404): con responseType 'blob' llega
// como Blob, así que se convierte a objeto para que getErrorMessage lo traduzca.
export async function downloadPlatformCsv(kind, params, fileName) {
    let res
    try {
        res = await api.get(`/platform/export/${kind}`, {
            params,
            responseType: 'blob',
            skipWakeNotice: true,
            timeout: 10 * 60 * 1000,
        })
    } catch (err) {
        const blob = err?.response?.data
        if (blob instanceof Blob) {
            try { err.response.data = JSON.parse(await blob.text()) } catch { /* no era JSON */ }
        }
        throw err
    }
    const url = URL.createObjectURL(res.data)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    link.remove()
    // Se libera después: algunos navegadores todavía están leyendo el blob tras el click.
    setTimeout(() => URL.revokeObjectURL(url), 10000)
}

export default api
