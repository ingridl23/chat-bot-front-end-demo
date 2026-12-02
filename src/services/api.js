import axios from 'axios'

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL,
})

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token')
    if (token) config.headers.Authorization = `Bearer ${token}`
    return config
})

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem('token')
            window.location.href = '/login'
        }
        return Promise.reject(error)
    }
)

// Mensaje de error legible a partir de una respuesta de axios.
// 403 se traduce a un mensaje de permisos por defecto para no dejar la UI en silencio.
export const getErrorMessage = (err, fallback = 'Error desconocido') => {
    const status = err?.response?.status
    // El GlobalExceptionHandler del backend responde { status, error, timestamp }; se
    // acepta también "message" por si algún endpoint usa el formato por defecto de Spring.
    const serverMsg = err?.response?.data?.error || err?.response?.data?.message
    if (status === 403) return serverMsg || 'No tenés permisos para realizar esta acción.'
    return serverMsg || (status ? `Error ${status}` : err?.message) || fallback
}

export const login = (userName, password) =>
    api.post('/auth/login', { userName, password })

export const uploadDocument = (formData) =>
    api.post('/documents/upload', formData)

export const getDocuments = () =>
    api.get('/documents')

// Documentos de una organización puntual (el SUPER_ADMIN puede pedir cualquiera).
export const getDocumentsByOrganization = (organizationId) =>
    api.get(`/documents/organization/${organizationId}`)

export const deleteDocument = (id) =>
    api.delete(`/documents/${id}`)

// El backend exige conversationId (400 si falta) y que la conversación sea del usuario
// logueado (403 si no). La organización y el área los toma del token, no del body.
export const askChat = (question, conversationId) =>
    api.post('/chat/ask', { question, conversationId })

// Versión por streaming (SSE sobre POST). axios no expone el stream en el navegador, así
// que se usa fetch y se parsean los eventos a mano. Llama a onChunk con cada fragmento a
// medida que llega y devuelve la respuesta completa.
// Los errores previos al stream (400, 403, ...) se lanzan con la misma forma que los de
// axios (err.response.status / err.response.data) para que getErrorMessage y el reintento
// ante 403 funcionen igual.
export async function askChatStream(question, conversationId, onChunk) {
    const token = localStorage.getItem('token')
    const res = await fetch(`${import.meta.env.VITE_API_URL}/chat/ask/stream`, {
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
    let full = ''

    // Spring escribe cada fragmento como "data:<texto>" (sin espacio tras los dos puntos) y
    // parte en varias líneas "data:" los fragmentos que traen saltos de línea. Por eso no se
    // recorta el espacio inicial (sería parte del texto) y las líneas se unen con "\n".
    const handleEvent = (raw) => {
        const dataLines = raw.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5))
        if (dataLines.length === 0) return
        const chunk = dataLines.join('\n')
        full += chunk
        onChunk(chunk)
    }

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
    return full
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

export const updateCurrentUserPassword = (data) =>
    api.put('/users/me/password', data)

// --- Organización (branding del chatbot) ---
// SUPER_ADMIN: todas las organizaciones; resto: solo la propia.
export const getOrganizations = () =>
    api.get('/organizations')

export const getOrganization = (id) =>
    api.get(`/organizations/${id}`)

export const updateOrganization = (id, data) =>
    api.put(`/organizations/${id}`, data)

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

export default api
