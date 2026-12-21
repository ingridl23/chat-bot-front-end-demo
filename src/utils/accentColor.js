// Convierte el color primario de la organización en las variables de acento del tema
// (--accent, --accent-text, --focus-ring), una versión para el modo claro y otra para el
// oscuro.
//
// El color se ajusta para que se distinga del fondo: uno muy claro (p. ej. "white") se
// oscurece en el modo claro y uno muy oscuro (p. ej. un azul marino) se aclara en el oscuro.
// El texto encima del acento queda blanco o casi negro, el que más contraste tenga.

// Fondos de index.css (--bg) de cada tema.
const LIGHT_BG = [0xec, 0xe8, 0xe2]
const DARK_BG = [0x1c, 0x1b, 0x19]
const WHITE = [255, 255, 255]
const BLACK = [0, 0, 0]
const DARK_TEXT = [0x1c, 0x1b, 0x19]
// --accent del modo claro de index.css (y valor por defecto del formulario en Company.jsx).
const THEME_DEFAULT_ACCENT = '#2b2926'

// Contraste mínimo del acento contra el fondo (criterio WCAG para componentes de interfaz).
const MIN_CONTRAST = 3

// Acepta cualquier color CSS ("blue", "#1d4ed8", "rgb(...)"): el navegador lo normaliza.
// Devuelve [r, g, b] o null si no es un color válido.
export function parseColor(value) {
  if (!value || typeof value !== 'string') return null
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) return null
  // Un color inválido no cambia fillStyle: se compara contra dos valores de partida distintos.
  ctx.fillStyle = '#000000'
  ctx.fillStyle = value.trim()
  const first = ctx.fillStyle
  ctx.fillStyle = '#ffffff'
  ctx.fillStyle = value.trim()
  if (ctx.fillStyle !== first) return null
  const hex = /^#([0-9a-f]{6})$/i.exec(first)
  if (hex) {
    const n = parseInt(hex[1], 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  // Colores con transparencia vuelven como rgba(...): se ignora la transparencia.
  const rgb = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(first)
  return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : null
}

function luminance([r, g, b]) {
  const lin = (c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

function contrast(a, b) {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

function mix(color, target, t) {
  return color.map((c, i) => Math.round(c + (target[i] - c) * t))
}

// Acerca el color al blanco o al negro lo justo para que contraste con el fondo.
function ensureContrast(color, bg, towards) {
  for (let t = 0; t <= 1; t += 0.05) {
    const candidate = mix(color, towards, t)
    if (contrast(candidate, bg) >= MIN_CONTRAST) return candidate
  }
  return towards
}

function toHex(color) {
  return '#' + color.map((c) => c.toString(16).padStart(2, '0')).join('')
}

function variablesFor(accent) {
  const text = contrast(accent, WHITE) >= contrast(accent, DARK_TEXT) ? WHITE : DARK_TEXT
  return {
    '--accent': toHex(accent),
    '--accent-text': toHex(text),
    '--focus-ring': `rgba(${accent.join(', ')}, 0.2)`,
  }
}

// CSS con las variables de acento para los dos temas, o null si el color no es válido.
export function accentCss(value) {
  const color = parseColor(value)
  // El valor inicial del formulario es el acento original del tema: se deja el de index.css,
  // que en modo oscuro usa su propio color claro.
  if (!color || toHex(color) === THEME_DEFAULT_ACCENT) return null
  const light = variablesFor(ensureContrast(color, LIGHT_BG, BLACK))
  const dark = variablesFor(ensureContrast(color, DARK_BG, WHITE))
  const block = (vars) => Object.entries(vars).map(([k, v]) => `  ${k}: ${v};`).join('\n')
  // html:root y html[data-theme] ganan en especificidad a los de index.css, sin importar el
  // orden en que el navegador cargue las hojas de estilo.
  return `html:root {\n${block(light)}\n}\nhtml[data-theme="dark"] {\n${block(dark)}\n}\n`
}
