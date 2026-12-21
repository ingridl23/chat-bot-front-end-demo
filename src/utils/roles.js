// Nombres de rol para mostrar. El backend los manda con el nombre técnico (ADMIN, USER...),
// que es lo que se sigue usando para los permisos (AuthContext) y al guardar.
const ROLE_LABELS = {
  SUPER_ADMIN: 'Superadministrador (Sistemas)',
  ADMIN: 'Administrador',
  AREA_ADMIN: 'Administrador de área',
  USER: 'Usuario',
}

// Acepta el rol como objeto ({ id, name }) o como string, igual que llegan del backend. Un rol
// desconocido se muestra tal cual.
export function roleLabel(role) {
  const name = typeof role === 'object' && role !== null ? role.name : role
  if (!name) return ''
  return ROLE_LABELS[String(name).toUpperCase()] ?? name
}

export function roleLabels(roles) {
  return (roles || []).map(roleLabel).filter(Boolean).join(', ')
}
