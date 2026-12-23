// Traducción al español de los mensajes de error del backend, que llegan en inglés.
//
// El backend responde { status, error, detail, errors? } (GlobalExceptionHandler). Acá se
// traduce "error" (y, en las validaciones, la lista "errors"). Un mensaje que no está en las
// tablas se muestra tal cual: los que el backend ya manda en español (p. ej. "Ya existe un
// integrante con el email ...") pasan sin cambios.
//
// Si el backend agrega o cambia un mensaje, hay que sumarlo acá.

// Mensajes fijos.
const EXACT = {
  // GlobalExceptionHandler
  'Internal server error': 'Ocurrió un error en el servidor. Intentá de nuevo más tarde.',
  'Access denied': 'No tenés permisos para realizar esta acción.',
  'Authentication required': 'Tu sesión expiró. Volvé a iniciar sesión.',
  'No authenticated user': 'Tu sesión expiró. Volvé a iniciar sesión.',
  'Invalid username or password': 'Usuario o contraseña incorrectos.',
  'Account is disabled': 'La cuenta está deshabilitada.',
  'User account is disabled': 'La cuenta está deshabilitada.',
  'The request conflicts with existing data': 'Ya existe un registro con esos datos.',
  'The AI service is temporarily unavailable. Try again later.':
    'El asistente no está disponible en este momento. Intentá de nuevo en unos minutos.',
  'Validation error': 'Hay datos inválidos en el formulario.',

  // Usuarios y áreas
  'Current password is incorrect': 'La contraseña actual es incorrecta.',
  'areaId and at least one role (rolesId) are required': 'Elegí un área y al menos un rol.',
  'Area does not belong to the specified organization': 'El área elegida no pertenece a la organización.',
  "Area does not belong to the user's organization": 'El área elegida no pertenece a la organización.',
  'You cannot change your own access': 'No podés deshabilitar tu propia cuenta.',
  'One or more areaIds not found': 'Una o más de las áreas elegidas no existen.',

  // Archivos (documentos e imágenes de marca)
  'Empty file': 'El archivo está vacío.',
  'File is empty': 'El archivo está vacío.',
  'File content is not a valid PDF': 'El archivo no es un PDF válido.',
  'File must have .pdf extension': 'El archivo tiene que tener extensión .pdf.',
  'Image exceeds maximum size of 2MB': 'La imagen supera los 2 MB.',
  'Maximum upload size exceeded': 'El archivo supera el tamaño máximo permitido.',

  // Chat y configuración del chat
  'Conversation is closed; start a new one': 'La conversación está cerrada. Empezá una nueva.',
  'Active AI settings not found': 'Todavía no hay un tono del chat configurado.',
  'AI settings not found': 'No se encontró la configuración del chat.',
  'Semantic retrieval is disabled (app.rag.retrieval-mode=KEYWORD)':
    'La búsqueda semántica está desactivada en el servidor (modo KEYWORD).',

  // Panel de plataforma (estadísticas, exportación y mantenimiento)
  'Use either days or from/to, not both': 'Elegí un período predefinido o un rango de fechas, no los dos.',
  'from must be on or before to': 'La fecha "desde" tiene que ser anterior o igual a la fecha "hasta".',
  'The area does not belong to the organization': 'El área elegida no pertenece a la organización.',
  'The user does not belong to the organization': 'El usuario elegido no pertenece a la organización.',
  'A maintenance run is already in progress': 'Ya hay un mantenimiento en curso. Esperá a que termine.',

  // Contraseña, Google y verificación en dos pasos
  'Invalid or expired reset token': 'El enlace para restablecer la contraseña no es válido o venció.',
  'Reset token has expired': 'El enlace para restablecer la contraseña venció.',
  'Invalid or expired temporary token': 'La verificación venció. Volvé a iniciar sesión.',
  'Invalid 2FA code': 'El código de verificación no es correcto.',
  'Invalid verification code': 'El código de verificación no es correcto.',
  'Code is required': 'Ingresá el código de verificación.',
  'Temp token is required': 'La verificación venció. Volvé a iniciar sesión.',
  'No 2FA setup in progress.Call setup first': 'Primero iniciá la configuración de la verificación en dos pasos.',
  'Two-factor authentication is already enabled': 'La verificación en dos pasos ya está activada.',
  'Two-factor authentication is not enabled': 'La verificación en dos pasos no está activada.',
  'Invalid Google token': 'No se pudo validar la cuenta de Google.',
  'Google ID token is required': 'No se pudo validar la cuenta de Google.',
  'Google account has no email': 'La cuenta de Google no tiene un email asociado.',
  'Google account is not registered':
    'Esa cuenta de Google no está registrada. Pedile a un administrador que te dé de alta con ese email.',
  'Google account email is not verified': 'El email de la cuenta de Google no está verificado.',
  'Too many login attempts. Try again later.': 'Demasiados intentos. Esperá un minuto y probá de nuevo.',
  'Too many attempts. Try again later.': 'Demasiados intentos. Esperá un minuto y probá de nuevo.',
  'Too many chat requests. Try again later.': 'Hiciste muchas preguntas seguidas. Esperá un minuto y probá de nuevo.',

  // Errores propios de Spring (pedido mal armado, ruta inexistente)
  'Failed to read request': 'La solicitud no es válida.',
}

// Mensajes que terminan con un valor variable (tipo de archivo, límites...).
const PREFIXES = [
  [/^File exceeds maximum size of (\d+)\s*MB$/i, (m) => `El archivo supera el tamaño máximo de ${m[1]} MB.`],
  [/^Only PDF files are allowed/i, () => 'Solo se permiten archivos PDF.'],
  [/^Unsupported image type/i, () => 'Formato de imagen no admitido. Usá PNG, JPG o WebP (o ICO para el favicon).'],
  [/^File content does not match declared type/i, () => 'El contenido del archivo no coincide con su formato.'],
  [/^temperature must be between (\S+) and (\S+)$/i, (m) => `La temperatura tiene que estar entre ${m[1]} y ${m[2]}.`],
  [/^maxTokens must be between (\S+) and (\S+)$/i, (m) => `El máximo de tokens por respuesta tiene que estar entre ${m[1]} y ${m[2]}.`],
  [/^Unknown provider/i, () => 'El proveedor de IA elegido no está configurado en el servidor.'],
  [/^Model not allowed for provider/i, () => 'El modelo elegido no está permitido para ese proveedor.'],
  [/^No (static resource|endpoint)/i, () => 'No se encontró el recurso pedido.'],
  [/^Request method .* not supported/i, () => 'Operación no permitida.'],
  [/^Content-Type .* not supported/i, () => 'Formato de envío no admitido.'],
  [/^Required (request|part|parameter)/i, () => 'Faltan datos en la solicitud.'],
  [/^The period cannot be longer than (\d+) days$/i, (m) => `El período no puede superar los ${m[1]} días.`],
  [/^days must be between 1 and (\d+)$/i, (m) => `El período tiene que ser de 1 a ${m[1]} días.`],
]

// "<Recurso> not found" (con o sin ": <id>").
const NOT_FOUND = /^(.+?) not found(?::.*)?$/i
const RESOURCES = {
  area: 'el área',
  category: 'la categoría',
  conversation: 'la conversación',
  document: 'el documento',
  'document status': 'el estado del documento',
  faq: 'la pregunta frecuente',
  integration: 'la integración',
  'integration type': 'el tipo de integración',
  message: 'el mensaje',
  'maintenance run': 'la corrida de mantenimiento',
  organization: 'la organización',
  permission: 'el permiso',
  role: 'el rol',
  rol: 'el rol',
  sendertype: 'el tipo de remitente',
  status: 'el estado',
  system: 'el sistema',
  user: 'el usuario',
}

// Nombres de campo de los formularios, para los errores de validación ("campo: mensaje").
const FIELDS = {
  userName: 'Usuario',
  lastName: 'Apellido',
  email: 'Email',
  password: 'Contraseña',
  currentPassword: 'Contraseña actual',
  newPassword: 'Contraseña nueva',
  enabled: 'Usuario activo',
  areaId: 'Área',
  rolesId: 'Rol',
  name: 'Nombre',
  domain: 'Dominio',
  supportEmail: 'Email de soporte',
  primaryColor: 'Color primario',
  secondaryColor: 'Color secundario',
  organizationId: 'Organización',
  systemPrompt: 'Personalidad',
  adminInstructions: 'Instrucciones del administrador',
  temperature: 'Temperatura',
  maxTokens: 'Máximo de tokens por respuesta',
  active: 'Activo',
  question: 'Pregunta',
  title: 'Título',
  code: 'Código',
  token: 'Enlace',
}

// Mensajes por defecto de Bean Validation en inglés (según el idioma del servidor y del
// navegador pueden venir ya en español; esos pasan sin cambios).
const VALIDATION = [
  [/^must not be (blank|empty|null)$/i, () => 'es un campo obligatorio'],
  [/^must be a well-formed email address$/i, () => 'no es un email válido'],
  [/^size must be between 0 and (\d+)$/i, (m) => `admite hasta ${m[1]} caracteres`],
  [/^size must be between (\d+) and 2147483647$/i, (m) => `tiene que tener al menos ${m[1]} caracteres`],
  [/^size must be between (\d+) and (\d+)$/i, (m) => `tiene que tener entre ${m[1]} y ${m[2]} caracteres`],
  [/^must be greater than or equal to (\S+)$/i, (m) => `tiene que ser mayor o igual a ${m[1]}`],
  [/^must be less than or equal to (\S+)$/i, (m) => `tiene que ser menor o igual a ${m[1]}`],
  [/^invalid$/i, () => 'no es válido'],
]

function matchTable(table, text) {
  for (const [regex, build] of table) {
    const m = regex.exec(text)
    if (m) return build(m)
  }
  return null
}

function fieldLabel(field) {
  if (!field) return ''
  // "rolesId[0]" o "user.email": se toma el último tramo sin índices.
  const key = String(field).replace(/\[\d+\]/g, '').split('.').pop()
  return FIELDS[key] ?? key
}

function translateValidation({ field, message }) {
  const text = matchTable(VALIDATION, String(message ?? '').trim()) ?? message
  const label = fieldLabel(field)
  return label ? `${label}: ${text}` : text
}

// Traduce un mensaje suelto del backend. Devuelve el original si no lo conoce.
export function translateServerMessage(message) {
  if (!message || typeof message !== 'string') return message
  const text = message.trim()
  if (EXACT[text]) return EXACT[text]
  const byPrefix = matchTable(PREFIXES, text)
  if (byPrefix) return byPrefix
  const notFound = NOT_FOUND.exec(text)
  if (notFound) {
    const resource = RESOURCES[notFound[1].trim().toLowerCase()]
    if (resource) return `No se encontró ${resource}.`
  }
  return message
}

// Mensaje en español a partir del cuerpo de una respuesta de error del backend, o null si
// el cuerpo no trae ninguno.
export function translateErrorBody(data) {
  if (!data || typeof data !== 'object') return null
  // Validación: se muestran todos los campos con error, no solo el primero.
  if (Array.isArray(data.errors) && data.errors.length > 0) {
    return data.errors.map(translateValidation).join(' · ')
  }
  const message = data.error || data.message || data.detail
  return message ? translateServerMessage(message) : null
}
