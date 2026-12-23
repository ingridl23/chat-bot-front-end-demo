import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import Layout from '../components/Layout'
import LlmProvidersTab from '../components/LlmProvidersTab'
import { useAuth } from '../context/AuthContext'
import { splitPrompt, joinPrompt } from '../utils/systemPrompt'
import { roleLabel, roleLabels } from '../utils/roles'
import {
  getOrganization,
  updateOrganization,
  uploadOrganizationLogo,
  uploadOrganizationFavicon,
  uploadOrganizationAvatar,
  brandingImageUrl,
  getAllAISettings,
  createAISettings,
  getUsers,
  getUsersByArea,
  createUser,
  updateUser,
  setUserEnabled,
  getAreas,
  createArea,
  updateArea,
  getRoles,
  getErrorMessage,
} from '../services/api'

const field =
  'w-full rounded-[10px] px-3.5 py-2.5 text-sm outline-none border transition ' +
  'bg-[var(--field)] text-[var(--text)] border-[var(--border-strong)] ' +
  'placeholder:text-[var(--muted)] focus:border-[var(--accent)] ' +
  'focus:shadow-[0_0_0_3px_var(--focus-ring)]'

const label = 'block text-[13px] font-semibold text-[var(--text-2)] mb-1.5'

const saveButton =
  'rounded-[10px] px-[18px] py-2.5 text-[13.5px] font-semibold cursor-pointer transition hover:opacity-90 disabled:opacity-50'

const ADMIN_TABS = [
  { id: 'branding', label: 'Identidad del bot' },
  { id: 'ai', label: 'Tono del chat' },
  { id: 'members', label: 'Integrantes' },
]

// El tono del chat lo configura únicamente el ADMIN general (el backend rechaza con 403
// cualquier intento de un AREA_ADMIN de crear/editar AISettings), por eso no se le muestra
// esta pestaña.
// Proveedores de IA (API keys) y guardrails: solo SUPER_ADMIN (Sistemas).
const SUPER_ADMIN_TABS = [...ADMIN_TABS, { id: 'providers', label: 'Proveedores de IA' }]

const AREA_ADMIN_TABS = [
  { id: 'members', label: 'Integrantes de mi área' },
]

export default function Company() {
  const { organizationId, isAdmin, isSuperAdmin, areaId, isLoading: authLoading, isError: authError } = useAuth()
  const [tab, setTab] = useState('branding')

  const tabs = isSuperAdmin ? SUPER_ADMIN_TABS : isAdmin ? ADMIN_TABS : AREA_ADMIN_TABS
  const activeTab = tabs.some((t) => t.id === tab) ? tab : tabs[0].id

  return (
    <Layout>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-9 py-6 sm:py-10">
        <h2 className="text-2xl font-bold text-[var(--text)] mb-1.5 tracking-tight">
          {isAdmin ? 'Gestión de la empresa' : 'Mi área'}
        </h2>
        <p className="text-[14.5px] text-[var(--text-2)] mb-7">
          {isAdmin
            ? 'Personalizá el chatbot y administrá el acceso de tu organización.'
            : 'Consultá los integrantes de tu área.'}
        </p>

        <div
          className="inline-flex items-center rounded-[10px] p-[3px] gap-[2px] mb-6 max-w-full overflow-x-auto"
          style={{ background: 'var(--panel-2)' }}
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="px-3.5 py-1.5 rounded-lg text-[12.5px] font-semibold cursor-pointer transition whitespace-nowrap"
              style={
                activeTab === t.id
                  ? // --panel/--text y no los tokens --tg-light-* del ThemeToggle: esos son
                    // transparentes en modo oscuro y la pestaña activa no se distinguía.
                    { background: 'var(--panel)', color: 'var(--text)', boxShadow: 'var(--shadow-sm)' }
                  : { color: 'var(--muted)' }
              }
            >
              {t.label}
            </button>
          ))}
        </div>

        {authLoading ? (
          <p className="text-sm text-[var(--muted)]">Cargando...</p>
        ) : authError || !organizationId ? (
          <p className="text-sm" style={{ color: 'var(--danger)' }}>
            No se pudo determinar tu organización. Verificá tu sesión o intentá de nuevo más tarde.
          </p>
        ) : (
          <>
            {activeTab === 'branding' && isAdmin && <BrandingTab organizationId={organizationId} />}
            {activeTab === 'ai' && (
              <ChatToneTab organizationId={organizationId} isAdmin={isAdmin} fixedAreaId={isAdmin ? null : areaId} />
            )}
            {activeTab === 'members' && (
              <MembersTab organizationId={organizationId} isAdmin={isAdmin} isSuperAdmin={isSuperAdmin} myAreaId={areaId} />
            )}
            {activeTab === 'providers' && isSuperAdmin && <LlmProvidersTab />}
          </>
        )}
      </div>
    </Layout>
  )
}

function BrandingTab({ organizationId }) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const { data: org, isLoading } = useQuery({
    queryKey: ['organization', organizationId],
    queryFn: async () => {
      const { data } = await getOrganization(organizationId)
      return data
    },
  })

  useEffect(() => {
    if (org) {
      // El logo y el favicon no van en este formulario: se suben aparte (BrandingImageField)
      // y el PUT de la organización los ignora.
      setForm({
        name: org.name || '',
        primaryColor: org.primaryColor || '#2b2926',
        secondaryColor: org.secondaryColor || '#efece7',
        domain: org.domain || '',
        supportEmail: org.supportEmail || '',
      })
    }
  }, [org])

  const { mutate: save, isPending } = useMutation({
    mutationFn: () => updateOrganization(organizationId, form),
    onSuccess: () => {
      setSaved(true)
      setError('')
      queryClient.invalidateQueries({ queryKey: ['organization', organizationId] })
      setTimeout(() => setSaved(false), 2500)
    },
    onError: (err) => {
      setError(`No se pudo guardar: ${getErrorMessage(err)}`)
    },
  })

  if (isLoading || !form) {
    return <p className="text-sm text-[var(--muted)]">Cargando datos de la organización...</p>
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        setError('')
        save()
      }}
      className="rounded-[16px] p-4 sm:p-[22px] bg-[var(--panel)] border border-[var(--border-strong)]"
      style={{ boxShadow: 'var(--shadow-sm)' }}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className={label}>Nombre de la organización</label>
          <input type="text" value={form.name} onChange={set('name')} className={field} required />
        </div>
        <div>
          <label className={label}>Dominio</label>
          <input type="text" value={form.domain} onChange={set('domain')} className={field} required />
        </div>
        <BrandingImageField
          title="Logo"
          hint="PNG, JPG o WebP, hasta 2 MB."
          accept="image/png,image/jpeg,image/webp"
          currentPath={org.logoUrl}
          upload={(file) => uploadOrganizationLogo(organizationId, file)}
          organizationId={organizationId}
        />
        <BrandingImageField
          title="Favicon"
          hint="ICO, PNG, JPG o WebP, hasta 2 MB. Idealmente cuadrado (32×32 o 64×64)."
          accept="image/x-icon,image/vnd.microsoft.icon,.ico,image/png,image/jpeg,image/webp"
          currentPath={org.faviconUrl}
          upload={(file) => uploadOrganizationFavicon(organizationId, file)}
          organizationId={organizationId}
        />
        <BrandingImageField
          title="Ícono del bot en el chat"
          hint="Se muestra junto a cada respuesta. PNG, JPG o WebP cuadrado, hasta 2 MB. Si no subís uno, se usa el logo."
          accept="image/png,image/jpeg,image/webp"
          currentPath={org.avatarUrl}
          upload={(file) => uploadOrganizationAvatar(organizationId, file)}
          organizationId={organizationId}
        />
        <div>
          <label className={label}>Color primario</label>
          <div className="flex items-center gap-2">
            <input type="color" value={form.primaryColor} onChange={set('primaryColor')} className="w-10 h-10 rounded-[8px] border border-[var(--border-strong)] cursor-pointer" />
            <input type="text" value={form.primaryColor} onChange={set('primaryColor')} className={field} required />
          </div>
        </div>
        <div>
          <label className={label}>Color secundario</label>
          <div className="flex items-center gap-2">
            <input type="color" value={form.secondaryColor} onChange={set('secondaryColor')} className="w-10 h-10 rounded-[8px] border border-[var(--border-strong)] cursor-pointer" />
            <input type="text" value={form.secondaryColor} onChange={set('secondaryColor')} className={field} required />
          </div>
        </div>
        <div className="md:col-span-2">
          <label className={label}>Email de soporte</label>
          <input type="email" value={form.supportEmail} onChange={set('supportEmail')} className={field} required />
        </div>
      </div>

      {error && <p className="text-sm mt-4" style={{ color: 'var(--danger)' }}>{error}</p>}
      {saved && <p className="text-sm mt-4" style={{ color: 'var(--text-2)' }}>Cambios guardados.</p>}

      <button
        type="submit"
        disabled={isPending}
        className={`${saveButton} mt-5`}
        style={{ background: 'var(--accent)', color: 'var(--accent-text)' }}
      >
        {isPending ? 'Guardando...' : 'Guardar cambios'}
      </button>
    </form>
  )
}

const MAX_BRANDING_BYTES = 2 * 1024 * 1024

// Imagen de marca (logo o favicon): vista previa de la actual y botón para reemplazarla. Se
// sube apenas se elige el archivo, independiente del botón "Guardar cambios" del formulario.
function BrandingImageField({ title, hint, accept, currentPath, upload, organizationId }) {
  const queryClient = useQueryClient()
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  // URL que no cargó (p. ej. el archivo ya no existe en el servidor). Cada subida devuelve
  // una ruta nueva (?v=...), así que la imagen nueva se vuelve a intentar sola.
  const [brokenSrc, setBrokenSrc] = useState(null)

  const { mutate: send, isPending } = useMutation({
    mutationFn: (file) => upload(file),
    onSuccess: () => {
      setError('')
      setDone(true)
      setTimeout(() => setDone(false), 2500)
      // Refresca este formulario y el logo de la barra lateral (misma query).
      queryClient.invalidateQueries({ queryKey: ['organization', organizationId] })
    },
    onError: (err) => setError(`No se pudo subir: ${getErrorMessage(err)}`),
  })

  const onPick = (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // permite volver a elegir el mismo archivo
    if (!file) return
    if (file.size > MAX_BRANDING_BYTES) {
      setError('La imagen supera los 2 MB.')
      return
    }
    setError('')
    send(file)
  }

  const src = brandingImageUrl(currentPath)
  const broken = src !== null && src === brokenSrc

  return (
    <div>
      <label className={label}>{title}</label>
      <div className="flex items-center gap-3">
        <div
          className="w-14 h-14 rounded-[10px] flex items-center justify-center shrink-0 overflow-hidden border border-[var(--border-strong)]"
          style={{ background: 'var(--panel-2)' }}
        >
          {src && !broken ? (
            <img src={src} alt={title} className="max-w-full max-h-full object-contain" onError={() => setBrokenSrc(src)} />
          ) : (
            <span className="text-[11px] text-[var(--muted)]">Sin imagen</span>
          )}
        </div>
        <label
          className={`inline-flex items-center rounded-[9px] px-3.5 py-2.5 text-[13px] font-semibold whitespace-nowrap ${
            isPending ? 'opacity-50 cursor-wait' : 'cursor-pointer hover:opacity-90'
          }`}
          style={{ background: 'var(--panel-2)', color: 'var(--text)' }}
        >
          {isPending ? 'Subiendo...' : src && !broken ? 'Cambiar imagen' : 'Subir imagen'}
          <input type="file" accept={accept} onChange={onPick} disabled={isPending} className="hidden" />
        </label>
      </div>
      <p className="text-[12px] text-[var(--muted)] mt-1.5">{hint}</p>
      {error && <p className="text-[13px] mt-1" style={{ color: 'var(--danger)' }}>{error}</p>}
      {done && <p className="text-[13px] mt-1" style={{ color: 'var(--text-2)' }}>Imagen actualizada.</p>}
    </div>
  )
}

function ChatToneTab({ organizationId, isAdmin, fixedAreaId }) {
  const queryClient = useQueryClient()
  const [scopeAreaId, setScopeAreaId] = useState('')
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const { data: areas = [] } = useQuery({
    queryKey: ['areas'],
    queryFn: async () => {
      const { data } = await getAreas()
      return data
    },
    enabled: !!isAdmin,
  })

  const effectiveAreaId = isAdmin ? (scopeAreaId ? Number(scopeAreaId) : null) : fixedAreaId

  const { data: settingsData, isLoading, isError: settingsError } = useQuery({
    queryKey: ['aisettings', organizationId],
    queryFn: async () => {
      const { data } = await getAllAISettings()
      return data
    },
    retry: false,
  })
  const allSettings = Array.isArray(settingsData) ? settingsData : []
  const activeSetting = allSettings.find((s) => (s.areaId ?? null) === effectiveAreaId && s.active) ?? null

  useEffect(() => {
    const { greeting, tone } = splitPrompt(activeSetting?.systemPrompt)
    setForm({
      temperature: activeSetting?.temperature ?? 0.7,
      maxTokens: activeSetting?.maxTokens ?? 800,
      greeting,
      tone,
      instructions: activeSetting?.adminInstructions || '',
    })
    setSaved(false)
    // effectiveAreaId entra en las deps para recalcular el form al cambiar de área,
    // incluso si la nueva área todavía no tiene configuración propia (activeSetting null).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSetting, effectiveAreaId])

  const { mutate: save, isPending } = useMutation({
    mutationFn: () => createAISettings({
      organizationId,
      areaId: effectiveAreaId,
      // Personalidad (saludo + tono): el modelo la toma solo como nombre, tono y estilo.
      systemPrompt: joinPrompt(form.greeting, form.tone),
      // Instrucciones: información y criterios que el modelo usa al responder, al nivel de
      // los documentos. Ninguno de los dos puede anular las reglas de seguridad.
      adminInstructions: form.instructions.trim(),
      // Proveedor y modelo no se eligen desde el panel: vacíos = la cadena configurada en el
      // backend (Claude primero, Groq de respaldo) con el modelo por defecto de cada uno.
      modelName: '',
      provider: '',
      temperature: Number(form.temperature),
      maxTokens: Number(form.maxTokens),
      active: true,
    }),
    onSuccess: () => {
      setSaved(true)
      setError('')
      queryClient.invalidateQueries({ queryKey: ['aisettings', organizationId] })
      setTimeout(() => setSaved(false), 2500)
    },
    onError: (err) => {
      setError(`No se pudo guardar: ${getErrorMessage(err)}`)
    },
  })

  if (isLoading || !form) {
    return <p className="text-sm text-[var(--muted)]">Cargando configuración del chat...</p>
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        setError('')
        save()
      }}
      className="rounded-[16px] p-4 sm:p-[22px] bg-[var(--panel)] border border-[var(--border-strong)]"
      style={{ boxShadow: 'var(--shadow-sm)' }}
    >
      {isAdmin && (
        <div className="mb-4">
          <label className={label}>Configuración para</label>
          <select
            value={scopeAreaId}
            onChange={(e) => setScopeAreaId(e.target.value)}
            className={field}
          >
            <option value="">Toda la organización (predeterminado)</option>
            {areas.map((area) => (
              <option key={area.id} value={area.id}>{area.name}</option>
            ))}
          </select>
        </div>
      )}

      {settingsError ? (
        <p className="text-[12.5px] mb-4" style={{ color: 'var(--danger)' }}>
          No se pudo cargar la configuración existente. Podés igual crear una nueva al guardar.
        </p>
      ) : !activeSetting ? (
        <p className="text-[12.5px] mb-4" style={{ color: 'var(--muted)' }}>
          {effectiveAreaId
            ? 'Esta área todavía no tiene un tono propio: usa el de la organización hasta que guardes uno acá.'
            : 'Tu organización todavía no tiene un tono configurado. Al guardar se creará uno nuevo.'}
        </p>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className={label}>Temperatura (0 a 1)</label>
          <input type="number" min="0" max="1" step="0.1" value={form.temperature} onChange={set('temperature')} className={field} required />
        </div>
        <div>
          <label className={label}>Máximo de tokens por respuesta</label>
          <input type="number" min="1" value={form.maxTokens} onChange={set('maxTokens')} className={field} required />
        </div>
        <div className="md:col-span-2">
          <label className={label}>Saludo a los integrantes</label>
          <textarea
            value={form.greeting}
            onChange={set('greeting')}
            rows={2}
            className={`${field} resize-y`}
            placeholder="Ej: ¡Hola! Soy el asistente del área de Ventas, ¿en qué te puedo ayudar hoy?"
            required
          />
        </div>
        <div className="md:col-span-2">
          <label className={label}>Personalidad (tono y estilo)</label>
          <textarea
            value={form.tone}
            onChange={set('tone')}
            rows={3}
            className={`${field} resize-y`}
            placeholder="Ej: Sos Sofi, la asistente virtual de la empresa. Respondé de forma clara, cordial y breve."
            required
          />
          <p className="text-[12px] text-[var(--muted)] mt-1.5">
            Cómo habla el bot: nombre, tono y estilo. No pongas acá datos ni indicaciones sobre qué responder.
          </p>
        </div>
        <div className="md:col-span-2">
          <label className={label}>Instrucciones del administrador (opcional)</label>
          <textarea
            value={form.instructions}
            onChange={set('instructions')}
            rows={6}
            maxLength={4000}
            className={`${field} resize-y`}
            placeholder={'Ej:\n- El horario de atención es de lunes a viernes de 9 a 18.\n- Los reclamos de facturación se derivan a Administración (interno 214).\n- Si preguntan por turnos, indicá que se piden desde la web.'}
          />
          <p className="text-[12px] text-[var(--muted)] mt-1.5">
            Información y criterios que el bot usa para responder, igual que los documentos cargados: horarios,
            a qué oficina derivar cada trámite, cómo tratar ciertos temas. No pueden cambiar las reglas de
            seguridad (por ejemplo, no le permiten inventar datos). Máximo 4000 caracteres.
          </p>
          {effectiveAreaId && (
            <p className="text-[12px] text-[var(--text-2)] mt-1">
              Las instrucciones de &quot;Toda la organización&quot; también se aplican en esta área: acá cargá solo
              las propias del área, que se suman a esas.
            </p>
          )}
        </div>
      </div>

      {error && <p className="text-sm mt-4" style={{ color: 'var(--danger)' }}>{error}</p>}
      {saved && <p className="text-sm mt-4" style={{ color: 'var(--text-2)' }}>Cambios guardados.</p>}

      <button
        type="submit"
        disabled={isPending}
        className={`${saveButton} mt-5`}
        style={{ background: 'var(--accent)', color: 'var(--accent-text)' }}
      >
        {isPending ? 'Guardando...' : 'Guardar cambios'}
      </button>
    </form>
  )
}

// Misma regla que el backend (UserController.assertCanChangeEnabled): nadie se deshabilita a sí
// mismo; el SUPER_ADMIN puede con cualquiera y el AREA_ADMIN con los de su área que son solo USER.
function canChangeAccess(member, me, { isSuperAdmin, isAreaAdmin }) {
  if (!me || member.id === me.id) return false
  if (isSuperAdmin) return true
  const roles = (member.roles || []).map((r) => String(r?.name ?? r).toUpperCase())
  return isAreaAdmin && member.areaId === me.areaId && roles.every((r) => r === 'USER')
}

function MembersTab({ organizationId, isAdmin, isSuperAdmin, myAreaId }) {
  const { user: me, isAreaAdmin } = useAuth()
  const queryClient = useQueryClient()
  const [selectedAreaId, setSelectedAreaId] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [showCreateArea, setShowCreateArea] = useState(false)
  const [editingMember, setEditingMember] = useState(null)
  const [accessMember, setAccessMember] = useState(null)

  const { data: areas = [] } = useQuery({
    queryKey: ['areas'],
    queryFn: async () => {
      const { data } = await getAreas()
      return data
    },
    enabled: !!isAdmin,
  })

  const effectiveAreaId = isAdmin ? selectedAreaId : myAreaId

  const { data: users = [], isLoading, isError, error } = useQuery({
    queryKey: ['members', organizationId, effectiveAreaId || 'all'],
    queryFn: async () => {
      const { data } = effectiveAreaId ? await getUsersByArea(effectiveAreaId) : await getUsers()
      return data
    },
    enabled: isAdmin || !!myAreaId,
  })

  const title = isAdmin ? 'Integrantes de la organización' : 'Integrantes de tu área'
  const showAreaColumn = isAdmin

  return (
    <div>
      <div
        className="rounded-[16px] overflow-hidden bg-[var(--panel)] border border-[var(--border-strong)]"
        style={{ boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-[22px] py-4 border-b border-[var(--border)]">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-[var(--text)] whitespace-nowrap">{title}</h3>
            <span className="text-[11px] text-[var(--muted)] font-mono whitespace-nowrap sm:hidden">
              {users.length} integrante{users.length === 1 ? '' : 's'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {isAdmin && (
              <select
                value={selectedAreaId}
                onChange={(e) => setSelectedAreaId(e.target.value)}
                className="rounded-[9px] px-2.5 py-1.5 text-[12.5px] outline-none border bg-[var(--field)] text-[var(--text)] border-[var(--border-strong)]"
              >
                <option value="">Todas las áreas</option>
                {areas.map((area) => (
                  <option key={area.id} value={area.id}>{area.name}</option>
                ))}
              </select>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowCreateArea(true)}
                className="rounded-[9px] px-3 py-1.5 text-[12.5px] font-semibold cursor-pointer transition border border-[var(--border-strong)] text-[var(--text-2)] hover:bg-[var(--panel-2)] whitespace-nowrap"
              >
                Crear área
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="rounded-[9px] px-3 py-1.5 text-[12.5px] font-semibold cursor-pointer transition hover:opacity-90 whitespace-nowrap"
                style={{ background: 'var(--accent)', color: 'var(--accent-text)' }}
              >
                Crear usuario
              </button>
            )}
            <span className="text-[11px] text-[var(--muted)] font-mono whitespace-nowrap hidden sm:inline">
              {users.length} integrante{users.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        {isError ? (
          <p className="text-sm p-6" style={{ color: 'var(--danger)' }}>{getErrorMessage(error)}</p>
        ) : isLoading ? (
          <p className="text-sm text-[var(--muted)] p-6">Cargando integrantes...</p>
        ) : users.length === 0 ? (
          <p className="text-sm text-[var(--muted)] p-6">No hay integrantes todavía.</p>
        ) : (
          <ul>
            {users.map((member) => {
              const roleNames = roleLabels(member.roles)
              return (
                <li
                  key={member.id}
                  className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 px-4 sm:px-[22px] py-[15px] border-t border-[var(--border)]"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--text)] truncate">
                      {member.userName} {member.lastName}
                    </p>
                    <p className="text-xs text-[var(--muted)] mt-0.5 truncate">{member.email}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0 ml-auto sm:ml-0">
                    {showAreaColumn && (
                      <span className="text-[11.5px] text-[var(--muted)]">
                        {member.area?.name ?? member.areaName ?? '—'}
                      </span>
                    )}
                    <span className="text-[11.5px] font-mono text-[var(--muted)]">{roleNames || '—'}</span>
                    <span
                      className="px-2.5 py-1.5 rounded-[9px] text-[11.5px] font-semibold whitespace-nowrap"
                      style={
                        member.enabled
                          ? { background: 'var(--panel-2)', color: 'var(--text)' }
                          : { background: 'var(--danger-bg)', color: 'var(--danger)' }
                      }
                    >
                      {member.enabled ? 'Activo' : 'Inactivo'}
                    </span>
                    {/* Editar usuarios es exclusivo del SUPER_ADMIN (Sistemas); el ADMIN solo da de alta. */}
                    {isSuperAdmin && (
                      <button
                        type="button"
                        onClick={() => setEditingMember(member)}
                        className="text-[11.5px] font-semibold cursor-pointer transition text-[var(--muted)] hover:text-[var(--text)]"
                      >
                        Editar
                      </button>
                    )}
                    {canChangeAccess(member, me, { isSuperAdmin, isAreaAdmin }) && (
                      <button
                        type="button"
                        onClick={() => setAccessMember(member)}
                        className="text-[11.5px] font-semibold cursor-pointer transition text-[var(--muted)] hover:text-[var(--text)]"
                      >
                        {member.enabled ? 'Deshabilitar' : 'Habilitar'}
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {showCreate && (
        <CreateUserModal
          areas={areas}
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            queryClient.invalidateQueries({ queryKey: ['members', organizationId] })
            setShowCreate(false)
          }}
        />
      )}

      {showCreateArea && (
        <CreateAreaModal
          areas={areas}
          onClose={() => setShowCreateArea(false)}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: ['areas'] })
            setShowCreateArea(false)
          }}
        />
      )}

      {accessMember && (
        <MemberAccessModal
          member={accessMember}
          onClose={() => setAccessMember(null)}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: ['members', organizationId] })
            setAccessMember(null)
          }}
        />
      )}

      {editingMember && (
        <EditUserModal
          member={editingMember}
          areas={areas}
          onClose={() => setEditingMember(null)}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: ['members', organizationId] })
            setEditingMember(null)
          }}
        />
      )}
    </div>
  )
}

function MemberAccessModal({ member, onClose, onSaved }) {
  const disabling = !!member.enabled
  const { mutate: save, isPending, error } = useMutation({
    mutationFn: () => setUserEnabled(member.id, !disabling),
    onSuccess: onSaved,
  })

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 bg-black/50 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="member-access-title"
        className="rounded-[20px] p-5 sm:p-7 max-w-md w-[90%] mx-4 bg-[var(--panel)] border border-[var(--border-strong)]"
        style={{ boxShadow: '0 30px 70px -20px rgba(0,0,0,0.5)' }}
      >
        <h2 id="member-access-title" className="text-lg font-bold text-[var(--text)] mb-3">
          {disabling ? 'Deshabilitar' : 'Habilitar'} a {member.userName} {member.lastName}
        </h2>
        <p className="text-sm text-[var(--text-2)] leading-relaxed">
          {disabling
            ? 'Pierde el acceso de inmediato, aunque tenga la sesión abierta. Sus conversaciones se conservan y podés volver a habilitarlo cuando quieras.'
            : 'Va a poder ingresar de nuevo con su cuenta de siempre.'}
        </p>

        {error && <p role="alert" className="text-sm mt-4" style={{ color: 'var(--danger)' }}>{getErrorMessage(error)}</p>}

        <div className="flex gap-2.5 mt-6">
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className="flex-1 rounded-[10px] py-2.5 text-[13.5px] font-semibold cursor-pointer transition border border-[var(--border-strong)] text-[var(--text-2)] hover:bg-[var(--panel-2)]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => save()}
            disabled={isPending}
            className="flex-1 rounded-[10px] py-2.5 text-[13.5px] font-semibold cursor-pointer transition hover:opacity-90 disabled:opacity-50"
            style={disabling
              ? { background: 'var(--danger-bg)', color: 'var(--danger)' }
              : { background: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            {isPending ? 'Guardando...' : disabling ? 'Deshabilitar' : 'Habilitar'}
          </button>
        </div>
      </div>
    </div>
  )
}

function CreateAreaModal({ areas, onClose, onSaved }) {
  const [areaId, setAreaId] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')

  const isEditing = areaId !== ''

  const { mutate: save, isPending } = useMutation({
    mutationFn: () => (isEditing ? updateArea(areaId, { name }) : createArea({ name })),
    onSuccess: onSaved,
    onError: (err) => setError(getErrorMessage(err)),
  })

  const handleSubmit = (e) => {
    e.preventDefault()
    setError('')
    save()
  }

  const handleSelectArea = (e) => {
    const id = e.target.value
    setAreaId(id)
    setName(id ? areas.find((a) => String(a.id) === id)?.name ?? '' : '')
  }

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 bg-black/50 backdrop-blur-[2px]">
      <form
        onSubmit={handleSubmit}
        className="rounded-[20px] p-5 sm:p-7 max-w-md w-[90%] mx-4 max-h-[90vh] overflow-y-auto bg-[var(--panel)] border border-[var(--border-strong)]"
        style={{ boxShadow: '0 30px 70px -20px rgba(0,0,0,0.5)' }}
      >
        <h2 className="text-lg font-bold text-[var(--text)] mb-5">{isEditing ? 'Editar área' : 'Crear área'}</h2>

        <label className={label}>Área a editar</label>
        <select value={areaId} onChange={handleSelectArea} className={`${field} mb-3.5`}>
          <option value="">— Nueva área —</option>
          {areas.map((area) => (
            <option key={area.id} value={area.id}>{area.name}</option>
          ))}
        </select>

        <label className={label}>Nombre del área</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={field}
          placeholder="Ej: Ventas"
          required
          autoFocus
        />

        {error && <p className="text-sm mt-4" style={{ color: 'var(--danger)' }}>{error}</p>}

        <div className="flex gap-2.5 mt-6">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-[10px] py-2.5 text-[13.5px] font-semibold cursor-pointer transition border border-[var(--border-strong)] text-[var(--text-2)] hover:bg-[var(--panel-2)]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="flex-1 rounded-[10px] py-2.5 text-[13.5px] font-semibold cursor-pointer transition hover:opacity-90 disabled:opacity-50"
            style={{ background: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            {isPending ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Crear área'}
          </button>
        </div>
      </form>
    </div>
  )
}

function CreateUserModal({ areas, onClose, onCreated }) {
  const [form, setForm] = useState({
    userName: '',
    lastName: '',
    email: '',
    password: '',
    enabled: true,
    areaId: '',
    roleId: '',
  })
  const [error, setError] = useState('')

  const { data: rolesData, isError: rolesError } = useQuery({
    queryKey: ['roles'],
    queryFn: async () => {
      const { data } = await getRoles()
      return data
    },
    retry: false,
  })
  // El backend puede devolver un payload corrupto (200 con error serializado en el cuerpo)
  // si la relación Role/Permission tiene una referencia circular: nunca confiar en la forma.
  // SUPER_ADMIN no se ofrece en el alta: un ADMIN no puede asignarlo (403) y se otorga
  // desde Sistemas.
  const roles = (Array.isArray(rolesData) ? rolesData : []).filter((r) => r.name !== 'SUPER_ADMIN')

  const { mutate: save, isPending } = useMutation({
    mutationFn: () => createUser({
      userName: form.userName,
      lastName: form.lastName,
      email: form.email,
      password: form.password,
      enabled: form.enabled,
      areaId: Number(form.areaId),
      rolesId: [Number(form.roleId)],
    }),
    onSuccess: onCreated,
    onError: (err) => setError(getErrorMessage(err)),
  })

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  const handleSubmit = (e) => {
    e.preventDefault()
    setError('')
    save()
  }

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 bg-black/50 backdrop-blur-[2px]">
      <form
        onSubmit={handleSubmit}
        className="rounded-[20px] p-5 sm:p-7 max-w-md w-[90%] mx-4 max-h-[90vh] overflow-y-auto bg-[var(--panel)] border border-[var(--border-strong)]"
        style={{ boxShadow: '0 30px 70px -20px rgba(0,0,0,0.5)' }}
      >
        <h2 className="text-lg font-bold text-[var(--text)] mb-5">Crear usuario</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={label}>Usuario</label>
            <input type="text" value={form.userName} onChange={set('userName')} className={field} required />
          </div>
          <div>
            <label className={label}>Apellido</label>
            <input type="text" value={form.lastName} onChange={set('lastName')} className={field} required />
          </div>
        </div>

        <label className={`${label} mt-3`}>Email</label>
        <input type="email" value={form.email} onChange={set('email')} className={field} required />

        <label className={`${label} mt-3`}>Contraseña</label>
        <input type="password" value={form.password} onChange={set('password')} className={field} minLength={8} required />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
          <div>
            <label className={label}>Área</label>
            <select value={form.areaId} onChange={set('areaId')} className={field} required>
              <option value="" disabled>Elegir área</option>
              {areas.map((area) => (
                <option key={area.id} value={area.id}>{area.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={label}>Rol</label>
            <select value={form.roleId} onChange={set('roleId')} className={field} required>
              <option value="" disabled>Elegir rol</option>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>{roleLabel(role)}</option>
              ))}
            </select>
            {rolesError && (
              <p className="text-[11.5px] mt-1" style={{ color: 'var(--danger)' }}>
                No se pudieron cargar los roles disponibles.
              </p>
            )}
          </div>
        </div>

        <label className="flex items-center gap-2 mt-4 cursor-pointer">
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
          />
          <span className="text-[13px] text-[var(--text-2)]">Usuario activo</span>
        </label>

        {error && <p className="text-sm mt-4" style={{ color: 'var(--danger)' }}>{error}</p>}

        <div className="flex gap-2.5 mt-6">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-[10px] py-2.5 text-[13.5px] font-semibold cursor-pointer transition border border-[var(--border-strong)] text-[var(--text-2)] hover:bg-[var(--panel-2)]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="flex-1 rounded-[10px] py-2.5 text-[13.5px] font-semibold cursor-pointer transition hover:opacity-90 disabled:opacity-50"
            style={{ background: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            {isPending ? 'Creando...' : 'Crear usuario'}
          </button>
        </div>
      </form>
    </div>
  )
}

function EditUserModal({ member, areas, onClose, onSaved }) {
  const [form, setForm] = useState({
    userName: member.userName || '',
    lastName: member.lastName || '',
    email: member.email || '',
    enabled: member.enabled ?? true,
    areaId: String(member.areaId ?? member.area?.id ?? ''),
  })
  // null = el usuario todavía no tocó los roles: se usan los que el miembro ya tiene.
  const [roleIds, setRoleIds] = useState(null)
  const [error, setError] = useState('')

  const { data: rolesData, isError: rolesError } = useQuery({
    queryKey: ['roles'],
    queryFn: async () => {
      const { data } = await getRoles()
      return data
    },
    retry: false,
  })
  const roles = Array.isArray(rolesData) ? rolesData : []

  // Roles actuales del miembro, resueltos a ids. Pueden venir como objeto ({id, name}) o
  // como string con el nombre (formato de UserResponse); TODOS se conservan, porque el
  // backend reemplaza el conjunto completo de roles con lo que recibe en rolesId.
  const memberRoles = member.roles || []
  const memberRoleIds = roles
    .filter((r) => memberRoles.some((mr) => (typeof mr === 'object'
      ? mr.id === r.id
      : String(mr).toLowerCase() === r.name?.toLowerCase())))
    .map((r) => String(r.id))
  const selectedRoleIds = roleIds ?? memberRoleIds

  const toggleRole = (id) => {
    const base = roleIds ?? memberRoleIds
    setRoleIds(base.includes(id) ? base.filter((x) => x !== id) : [...base, id])
  }

  const { mutate: save, isPending } = useMutation({
    mutationFn: () => updateUser(member.id, {
      userName: form.userName,
      lastName: form.lastName,
      email: form.email,
      enabled: form.enabled,
      areaId: Number(form.areaId),
      rolesId: selectedRoleIds.map(Number),
    }),
    onSuccess: onSaved,
    onError: (err) => setError(getErrorMessage(err)),
  })

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  const handleSubmit = (e) => {
    e.preventDefault()
    setError('')
    // Sin roles cargados no se puede saber cuáles tiene el miembro: guardar en ese estado
    // le borraría todos.
    if (roles.length === 0) {
      setError('No se pudieron cargar los roles; no se guardaron cambios para no perder los actuales.')
      return
    }
    if (selectedRoleIds.length === 0) {
      setError('Elegí al menos un rol.')
      return
    }
    save()
  }

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 bg-black/50 backdrop-blur-[2px]">
      <form
        onSubmit={handleSubmit}
        className="rounded-[20px] p-5 sm:p-7 max-w-md w-[90%] mx-4 max-h-[90vh] overflow-y-auto bg-[var(--panel)] border border-[var(--border-strong)]"
        style={{ boxShadow: '0 30px 70px -20px rgba(0,0,0,0.5)' }}
      >
        <h2 className="text-lg font-bold text-[var(--text)] mb-5">Editar usuario</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={label}>Usuario</label>
            <input type="text" value={form.userName} onChange={set('userName')} className={field} required />
          </div>
          <div>
            <label className={label}>Apellido</label>
            <input type="text" value={form.lastName} onChange={set('lastName')} className={field} required />
          </div>
        </div>

        <label className={`${label} mt-3`}>Email</label>
        <input type="email" value={form.email} onChange={set('email')} className={field} required />

        <label className={`${label} mt-3`}>Área</label>
        <select value={form.areaId} onChange={set('areaId')} className={field} required>
          <option value="" disabled>Elegir área</option>
          {areas.map((area) => (
            <option key={area.id} value={area.id}>{area.name}</option>
          ))}
        </select>

        {/* Selección múltiple: el backend reemplaza todos los roles del usuario con los
            que se envían, así que se muestran y conservan todos los actuales. */}
        <label className={`${label} mt-3`}>Roles</label>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {roles.map((role) => {
            const id = String(role.id)
            return (
              <label key={role.id} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedRoleIds.includes(id)}
                  onChange={() => toggleRole(id)}
                />
                <span className="text-[13px] text-[var(--text-2)]">{roleLabel(role)}</span>
              </label>
            )
          })}
        </div>
        {rolesError && (
          <p className="text-[11.5px] mt-1" style={{ color: 'var(--danger)' }}>
            No se pudieron cargar los roles disponibles.
          </p>
        )}

        <label className="flex items-center gap-2 mt-4 cursor-pointer">
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
          />
          <span className="text-[13px] text-[var(--text-2)]">Usuario activo</span>
        </label>

        {error && <p className="text-sm mt-4" style={{ color: 'var(--danger)' }}>{error}</p>}

        <div className="flex gap-2.5 mt-6">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-[10px] py-2.5 text-[13.5px] font-semibold cursor-pointer transition border border-[var(--border-strong)] text-[var(--text-2)] hover:bg-[var(--panel-2)]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="flex-1 rounded-[10px] py-2.5 text-[13.5px] font-semibold cursor-pointer transition hover:opacity-90 disabled:opacity-50"
            style={{ background: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            {isPending ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </div>
  )
}
