import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getLlmProviders,
  createLlmProvider,
  updateLlmProvider,
  deleteLlmProvider,
  testLlmProvider,
  testSavedLlmProvider,
  getGuardrailSettings,
  updateGuardrailSettings,
  getErrorMessage,
} from '../services/api'

// Pestaña "Proveedores de IA" (solo SUPER_ADMIN): qué proveedores usa el chat, cargar o
// cambiar API keys, apagarlos y elegir con qué proveedor corren los guardrails.
//
// Regla del backend: lo cargado en el panel gana sobre la configuración del servidor
// (application.properties / variables de entorno). Una fila con el id de un proveedor del
// servidor lo reemplaza (lo que se deja vacío se hereda) o lo apaga; borrarla lo devuelve a
// la configuración del servidor.

const field =
  'w-full rounded-[10px] px-3.5 py-2.5 text-sm outline-none border transition ' +
  'bg-[var(--field)] text-[var(--text)] border-[var(--border-strong)] ' +
  'placeholder:text-[var(--muted)] focus:border-[var(--accent)] ' +
  'focus:shadow-[0_0_0_3px_var(--focus-ring)]'

const label = 'block text-[13px] font-semibold text-[var(--text-2)] mb-1.5'

const hint = 'text-[12.5px] text-[var(--muted)] mt-1'

const card = 'rounded-[16px] p-4 sm:p-[22px] mb-[22px] bg-[var(--panel)] border border-[var(--border-strong)]'

const primaryButton =
  'rounded-[10px] px-[18px] py-2.5 text-[13.5px] font-semibold cursor-pointer transition hover:opacity-90 ' +
  'disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap'

const secondaryButton =
  'rounded-[10px] px-3 py-1.5 text-[12.5px] font-semibold cursor-pointer transition border ' +
  'border-[var(--border-strong)] text-[var(--text-2)] hover:bg-[var(--panel-2)] ' +
  'disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap'

const PROVIDERS_KEY = ['llm-providers']
const GUARDRAILS_KEY = ['llm-guardrails']

// Tipos que ofrece el formulario. providerId fijo para los conocidos; "otro" lo pide.
const PRESETS = {
  openai: { label: 'OpenAI', providerId: 'openai', providerType: 'OPENAI_COMPATIBLE', model: 'gpt-5-mini' },
  groq: { label: 'Groq', providerId: 'groq', providerType: 'OPENAI_COMPATIBLE', model: 'openai/gpt-oss-120b' },
  claude: { label: 'Claude (Anthropic)', providerId: 'claude', providerType: 'ANTHROPIC', model: 'claude-sonnet-5-5' },
  custom: { label: 'Otro compatible con OpenAI', providerId: '', providerType: 'OPENAI_COMPATIBLE', model: '' },
}

// URL base que el backend usa si no se indica una.
const DEFAULT_BASE_URLS = { openai: 'https://api.openai.com', groq: 'https://api.groq.com/openai' }

const PROVIDER_NAMES = { openai: 'OpenAI', groq: 'Groq', claude: 'Claude' }
const providerName = (id) => PROVIDER_NAMES[id] ?? id

export default function LlmProvidersTab() {
  const queryClient = useQueryClient()
  const [modal, setModal] = useState(null) // { row, providerId } | { row: null, providerId: null }
  const [tests, setTests] = useState({}) // providerId -> { ok, message, latencyMs } | { pending: true }
  const [actionError, setActionError] = useState('')

  const { data, isLoading, isError, error } = useQuery({
    queryKey: PROVIDERS_KEY,
    queryFn: async () => (await getLlmProviders()).data,
    retry: false,
  })

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: PROVIDERS_KEY })
    queryClient.invalidateQueries({ queryKey: GUARDRAILS_KEY })
  }

  const { mutate: runAction, isPending: actionPending } = useMutation({
    mutationFn: (action) => action(),
    onSuccess: () => {
      setActionError('')
      refresh()
    },
    onError: (err) => setActionError(getErrorMessage(err)),
  })

  const runTest = async (providerId, row) => {
    setTests((t) => ({ ...t, [providerId]: { pending: true } }))
    try {
      const { data: result } = row ? await testSavedLlmProvider(row.id) : await testLlmProvider({ providerId })
      setTests((t) => ({ ...t, [providerId]: result }))
    } catch (err) {
      setTests((t) => ({ ...t, [providerId]: { ok: false, message: getErrorMessage(err) } }))
    }
  }

  if (isLoading) return <p className="text-sm text-[var(--muted)]">Cargando proveedores...</p>
  if (isError) {
    return (
      <p className="text-sm" style={{ color: 'var(--danger)' }}>
        No se pudieron cargar los proveedores: {getErrorMessage(error)}
      </p>
    )
  }

  const activeChain = data.activeChain ?? []
  const panelRows = data.panelProviders ?? []
  const serverIds = data.propertiesProviders ?? []
  const rowsById = Object.fromEntries(panelRows.map((r) => [r.providerId, r]))
  const ids = [...new Set([...activeChain.map((p) => p.providerId), ...serverIds, ...panelRows.map((r) => r.providerId)])]

  return (
    <div>
      {!data.credentialsKeyConfigured && (
        <p className="text-[13px] mb-[22px] rounded-[10px] px-3 py-2" style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>
          El servidor no tiene configurada la variable LLM_CREDENTIALS_KEY: podés probar API keys, pero no
          guardarlas. Pedile a quien administra el hosting que la agregue.
        </p>
      )}

      {/* Proveedores en uso */}
      <div className={card} style={{ boxShadow: 'var(--shadow-sm)' }}>
        <h3 className="text-sm font-semibold text-[var(--text)]">Proveedores en uso</h3>
        <p className={hint}>
          El chat intenta en este orden: si el primero falla o se queda sin créditos, pasa al siguiente.
        </p>
        <ol className="mt-3 flex flex-col gap-2">
          {activeChain.map((p, i) => (
            <li key={p.providerId} className="flex flex-wrap items-center gap-2 text-[13.5px] text-[var(--text)]">
              <span className="font-semibold">{i + 1}. {providerName(p.providerId)}</span>
              <span className="text-[var(--muted)]">{p.defaultModel}</span>
              <Badge>{p.source === 'PANEL' ? 'Panel' : 'Servidor'}</Badge>
            </li>
          ))}
        </ol>
      </div>

      {/* Proveedores */}
      <div className={card} style={{ boxShadow: 'var(--shadow-sm)' }}>
        <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-[var(--text)]">Proveedores</h3>
            <p className={hint}>
              Lo que cargues acá reemplaza a la configuración del servidor, sin reiniciar ni tocar el hosting.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModal({ row: null, providerId: null })}
            className={primaryButton}
            style={{ background: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            Agregar proveedor
          </button>
        </div>

        <ul className="flex flex-col divide-y divide-[var(--border)]">
          {ids.map((id) => (
            <ProviderRow
              key={id}
              providerId={id}
              row={rowsById[id] ?? null}
              fromServer={serverIds.includes(id)}
              position={activeChain.findIndex((p) => p.providerId === id)}
              test={tests[id]}
              busy={actionPending}
              onEdit={() => setModal({ row: rowsById[id] ?? null, providerId: id })}
              onTest={() => runTest(id, rowsById[id] ?? null)}
              onToggle={() => {
                const row = rowsById[id]
                const turningOff = row ? row.enabled : true
                if (turningOff && !window.confirm(`¿Apagar ${providerName(id)}? El chat dejará de usarlo.`)) return
                runAction(() =>
                  row ? updateLlmProvider(row.id, { enabled: !row.enabled }) : createLlmProvider({ providerId: id, enabled: false }),
                )
              }}
              onRemove={() => {
                const row = rowsById[id]
                const question = serverIds.includes(id)
                  ? `¿Volver a la configuración del servidor para ${providerName(id)}? Se borra lo cargado en el panel (incluida la API key).`
                  : `¿Eliminar ${providerName(id)}? Se borra su API key y el chat deja de usarlo.`
                if (!window.confirm(question)) return
                runAction(() => deleteLlmProvider(row.id))
              }}
            />
          ))}
        </ul>

        {actionError && <p className="text-[13px] mt-3" style={{ color: 'var(--danger)' }}>{actionError}</p>}
      </div>

      <GuardrailsCard activeIds={activeChain.map((p) => p.providerId)} />

      {modal && (
        <ProviderModal
          row={modal.row}
          providerId={modal.providerId}
          fromServer={modal.providerId ? serverIds.includes(modal.providerId) : false}
          existingIds={ids}
          canSaveKeys={data.credentialsKeyConfigured}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null)
            refresh()
          }}
        />
      )}
    </div>
  )
}

function Badge({ children, tone }) {
  const style =
    tone === 'danger'
      ? { background: 'var(--danger-bg)', color: 'var(--danger)' }
      : { background: 'var(--panel-2)', color: 'var(--text-2)' }
  return (
    <span className="rounded-full px-2 py-0.5 text-[11.5px] font-semibold" style={style}>
      {children}
    </span>
  )
}

function ProviderRow({ providerId, row, fromServer, position, test, busy, onEdit, onTest, onToggle, onRemove }) {
  const active = position >= 0

  let status
  if (row && !row.enabled) status = <Badge>Apagado desde el panel</Badge>
  else if (row?.error) status = <Badge tone="danger">Error en lo cargado</Badge>
  else if (row && fromServer) status = <Badge>Reemplazado desde el panel</Badge>
  else if (row) status = <Badge>Agregado desde el panel</Badge>
  else if (active) status = <Badge>Configuración del servidor</Badge>
  else status = <Badge>Apagado en el servidor</Badge>

  // Encender un proveedor apagado en el servidor necesita su API key: se hace desde Configurar.
  const canToggle = row || active

  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex flex-wrap items-center gap-2">
          <span className="text-[14px] font-semibold text-[var(--text)]">{providerName(providerId)}</span>
          {status}
          {active && <span className="text-[12px] text-[var(--muted)]">#{position + 1} en uso</span>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={onTest} disabled={test?.pending} className={secondaryButton}>
            {test?.pending ? 'Probando...' : 'Probar'}
          </button>
          <button type="button" onClick={onEdit} className={secondaryButton}>
            {row ? 'Editar' : 'Configurar'}
          </button>
          {canToggle && (
            <button type="button" onClick={onToggle} disabled={busy} className={secondaryButton}>
              {row && !row.enabled ? 'Encender' : 'Apagar'}
            </button>
          )}
          {row && (
            <button type="button" onClick={onRemove} disabled={busy} className={secondaryButton}>
              {fromServer ? 'Volver a la config. del servidor' : 'Eliminar'}
            </button>
          )}
        </div>
      </div>

      <div className="text-[12.5px] text-[var(--muted)] mt-1">
        {row?.apiKeyMasked && <span className="mr-3">API key: {row.apiKeyMasked}</span>}
        {row?.defaultModel && <span className="mr-3">Modelo: {row.defaultModel}</span>}
        {row?.priority != null && <span>Prioridad: {row.priority}</span>}
      </div>
      {row?.error && row.enabled && (
        <p className="text-[12.5px] mt-1" style={{ color: 'var(--danger)' }}>
          No se puede usar lo cargado ({row.error}).{fromServer ? ' Se sigue usando la configuración del servidor.' : ''}
        </p>
      )}
      {test && !test.pending && <TestResult result={test} />}
    </li>
  )
}

function TestResult({ result }) {
  return (
    <p className="text-[12.5px] mt-1.5" style={{ color: result.ok ? 'var(--text-2)' : 'var(--danger)' }}>
      {result.ok
        ? `✓ Respondió en ${result.latencyMs} ms con ${result.model}.`
        : `✗ ${result.message ?? 'La prueba falló.'}`}
    </p>
  )
}

// Alta o edición. Con providerId de un proveedor del servidor, los campos vacíos se heredan.
function ProviderModal({ row, providerId, fromServer, existingIds, canSaveKeys, onClose, onSaved }) {
  const isEditing = Boolean(row)
  const fixedId = providerId ?? null
  const initialPreset = fixedId ? (PRESETS[fixedId] ? fixedId : 'custom') : 'openai'

  const [preset, setPreset] = useState(initialPreset)
  const [form, setForm] = useState({
    providerId: fixedId ?? PRESETS[initialPreset].providerId,
    providerType: row?.providerType ?? PRESETS[initialPreset].providerType,
    apiKey: '',
    clearApiKey: false,
    baseUrl: row?.baseUrl ?? '',
    defaultModel: row?.defaultModel ?? '',
    allowedModels: (row?.allowedModels ?? []).join(', '),
    priority: row?.priority ?? '',
    supportsTemperature: row?.supportsTemperature == null ? '' : String(row.supportsTemperature),
    maxTokensFloor: row?.maxTokensFloor ?? '',
  })
  const [error, setError] = useState('')
  const [testResult, setTestResult] = useState(null)
  const [testing, setTesting] = useState(false)

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  const choosePreset = (e) => {
    const p = PRESETS[e.target.value]
    setPreset(e.target.value)
    setForm((f) => ({ ...f, providerId: p.providerId, providerType: p.providerType }))
    setTestResult(null)
  }

  const id = form.providerId.trim().toLowerCase()
  // Un proveedor del servidor (o uno conocido que ya existe) hereda lo que se deja vacío.
  const inherits = fromServer
  const openAiCompatible = form.providerType === 'OPENAI_COMPATIBLE'
  const typingKey = form.apiKey.trim() !== ''

  const buildRequest = () => {
    const request = {
      providerId: id,
      providerType: form.providerType,
      baseUrl: openAiCompatible ? form.baseUrl.trim() : '',
      defaultModel: form.defaultModel.trim(),
    }
    if (typingKey) request.apiKey = form.apiKey.trim()
    if (form.clearApiKey) request.clearApiKey = true
    const models = form.allowedModels.split(',').map((m) => m.trim()).filter(Boolean)
    if (models.length > 0 || row?.allowedModels) request.allowedModels = models
    if (form.priority !== '') request.priority = Number(form.priority)
    if (form.supportsTemperature !== '') request.supportsTemperature = form.supportsTemperature === 'true'
    if (form.maxTokensFloor !== '') request.maxTokensFloor = Number(form.maxTokensFloor)
    if (!isEditing) request.enabled = true
    return request
  }

  const { mutate: save, isPending } = useMutation({
    mutationFn: () => (isEditing ? updateLlmProvider(row.id, buildRequest()) : createLlmProvider(buildRequest())),
    onSuccess: onSaved,
    onError: (err) => setError(getErrorMessage(err)),
  })

  const handleTest = async () => {
    setError('')
    setTesting(true)
    setTestResult(null)
    try {
      const { data } = await testLlmProvider(buildRequest())
      setTestResult(data)
    } catch (err) {
      setTestResult({ ok: false, message: getErrorMessage(err) })
    } finally {
      setTesting(false)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    setError('')
    if (!isEditing && !fixedId && existingIds.includes(id)) {
      setError(`${providerName(id)} ya está en la lista: usá Configurar o Editar en su fila.`)
      return
    }
    save()
  }

  const savingBlocked = typingKey && !canSaveKeys
  const defaultUrl = DEFAULT_BASE_URLS[id]

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 bg-black/50 backdrop-blur-[2px]">
      <form
        onSubmit={handleSubmit}
        className="rounded-[20px] p-5 sm:p-7 max-w-lg w-[90%] mx-4 max-h-[90vh] overflow-y-auto bg-[var(--panel)] border border-[var(--border-strong)]"
        style={{ boxShadow: '0 30px 70px -20px rgba(0,0,0,0.5)' }}
      >
        <h2 className="text-lg font-bold text-[var(--text)] mb-1.5">
          {isEditing || fixedId ? `Configurar ${providerName(id)}` : 'Agregar proveedor'}
        </h2>
        {inherits && (
          <p className="text-[13px] text-[var(--text-2)] mb-4">
            Lo que dejes vacío se toma de la configuración del servidor.
          </p>
        )}
        {!inherits && <div className="mb-4" />}

        {!fixedId && (
          <>
            <label className={label}>Proveedor</label>
            <select value={preset} onChange={choosePreset} className={`${field} mb-3.5`}>
              {Object.entries(PRESETS).map(([key, p]) => (
                <option key={key} value={key}>{p.label}</option>
              ))}
            </select>
          </>
        )}

        {preset === 'custom' && !fixedId && (
          <>
            <label className={label}>Identificador</label>
            <input
              type="text"
              value={form.providerId}
              onChange={set('providerId')}
              className={field}
              placeholder="Ej: openrouter"
              required
            />
            <p className={`${hint} mb-3.5`}>Minúsculas, números, guiones. No se puede cambiar después.</p>
          </>
        )}

        <label className={label}>API key</label>
        <input
          type="password"
          value={form.apiKey}
          onChange={set('apiKey')}
          className={field}
          autoComplete="new-password"
          placeholder={
            row?.apiKeyMasked
              ? `Guardada (${row.apiKeyMasked}). Dejá vacío para conservarla.`
              : inherits
                ? 'Vacío = usar la del servidor'
                : 'Pegá la API key del proveedor'
          }
          required={!isEditing && !inherits}
        />
        {row?.apiKeyMasked && fromServer && (
          <label className="flex items-center gap-2 text-[12.5px] text-[var(--text-2)] mt-1.5">
            <input type="checkbox" checked={form.clearApiKey} onChange={set('clearApiKey')} disabled={typingKey} />
            Borrar la key del panel y usar la del servidor
          </label>
        )}
        {savingBlocked && (
          <p className="text-[12.5px] mt-1" style={{ color: 'var(--danger)' }}>
            Podés probarla, pero no guardarla: falta LLM_CREDENTIALS_KEY en el servidor.
          </p>
        )}
        <div className="mb-3.5" />

        {openAiCompatible && (
          <>
            <label className={label}>URL base</label>
            <input
              type="url"
              value={form.baseUrl}
              onChange={set('baseUrl')}
              className={field}
              placeholder={defaultUrl ? `Por defecto: ${defaultUrl}` : 'Ej: https://openrouter.ai/api'}
              required={!defaultUrl && !inherits}
            />
            <div className="mb-3.5" />
          </>
        )}

        <label className={label}>Modelo por defecto</label>
        <input
          type="text"
          value={form.defaultModel}
          onChange={set('defaultModel')}
          className={field}
          placeholder={inherits ? 'Vacío = el del servidor' : `Ej: ${PRESETS[preset]?.model || 'nombre-del-modelo'}`}
          required={!inherits}
        />
        <div className="mb-3.5" />

        <label className={label}>Otros modelos permitidos</label>
        <input
          type="text"
          value={form.allowedModels}
          onChange={set('allowedModels')}
          className={field}
          placeholder="Separados por coma (opcional)"
        />
        <p className={hint}>Los que se pueden elegir en el Tono del chat además del modelo por defecto.</p>

        <details className="mt-4">
          <summary className="text-[13px] font-semibold text-[var(--text-2)] cursor-pointer select-none">
            Opciones avanzadas
          </summary>
          <div className="mt-3">
            <label className={label}>Prioridad</label>
            <input type="number" min="0" value={form.priority} onChange={set('priority')} className={field} placeholder="Vacío = al final" />
            <p className={`${hint} mb-3.5`}>
              Menor = se intenta primero. Los del servidor ocupan 10, 20, 30... Ej: 5 para ponerlo primero.
            </p>

            <label className={label}>Temperatura</label>
            <select value={form.supportsTemperature} onChange={set('supportsTemperature')} className={field}>
              <option value="">{inherits ? 'Como en el servidor' : 'La acepta (por defecto)'}</option>
              <option value="true">La acepta</option>
              <option value="false">No la acepta (no se envía)</option>
            </select>
            <p className={`${hint} mb-3.5`}>Algunos modelos (Claude Opus) rechazan la temperatura.</p>

            <label className={label}>Tokens mínimos por respuesta</label>
            <input type="number" min="1" value={form.maxTokensFloor} onChange={set('maxTokensFloor')} className={field} placeholder="Vacío = por defecto" />
            <p className={hint}>Para modelos que razonan antes de responder (Claude: 4096).</p>
          </div>
        </details>

        {testResult && <TestResult result={testResult} />}
        {error && <p className="text-sm mt-4" style={{ color: 'var(--danger)' }}>{error}</p>}

        <div className="flex flex-wrap gap-2.5 mt-6">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-[10px] py-2.5 text-[13.5px] font-semibold cursor-pointer transition border border-[var(--border-strong)] text-[var(--text-2)] hover:bg-[var(--panel-2)]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleTest}
            disabled={testing || !id}
            className="flex-1 rounded-[10px] py-2.5 text-[13.5px] font-semibold cursor-pointer transition border border-[var(--border-strong)] text-[var(--text)] hover:bg-[var(--panel-2)] disabled:opacity-50"
          >
            {testing ? 'Probando...' : 'Probar conexión'}
          </button>
          <button
            type="submit"
            disabled={isPending || savingBlocked}
            className="flex-1 rounded-[10px] py-2.5 text-[13.5px] font-semibold cursor-pointer transition hover:opacity-90 disabled:opacity-50"
            style={{ background: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            {isPending ? 'Guardando...' : 'Guardar'}
          </button>
        </div>
      </form>
    </div>
  )
}

function GuardrailsCard({ activeIds }) {
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState(null) // null = sin cambios: se muestra lo guardado
  const [message, setMessage] = useState(null)

  const { data, isLoading, isError, error } = useQuery({
    queryKey: GUARDRAILS_KEY,
    queryFn: async () => (await getGuardrailSettings()).data,
    retry: false,
  })

  const { mutate: save, isPending } = useMutation({
    mutationFn: (values) => updateGuardrailSettings(values),
    onSuccess: () => {
      setDraft(null)
      setMessage({ kind: 'ok', text: 'Guardrails actualizados.' })
      queryClient.invalidateQueries({ queryKey: GUARDRAILS_KEY })
    },
    onError: (err) => setMessage({ kind: 'error', text: getErrorMessage(err) }),
  })

  if (isLoading) return <div className={card}><p className="text-sm text-[var(--muted)]">Cargando guardrails...</p></div>
  if (isError) {
    return (
      <div className={card}>
        <p className="text-sm" style={{ color: 'var(--danger)' }}>No se pudieron cargar los guardrails: {getErrorMessage(error)}</p>
      </div>
    )
  }

  const values = draft ?? {
    promptGuardProvider: data.promptGuardProvider ?? '',
    promptGuardModel: data.promptGuardModel ?? '',
    moderationProvider: data.moderationProvider ?? '',
    moderationModel: data.moderationModel ?? '',
  }
  const set = (key) => (e) => setDraft({ ...values, [key]: e.target.value })

  return (
    <div className={card} style={{ boxShadow: 'var(--shadow-sm)' }}>
      <h3 className="text-sm font-semibold text-[var(--text)]">Guardrails</h3>
      <p className={hint}>
        Controles de seguridad que usan su propio modelo. Vacío = lo que diga la configuración del servidor.
      </p>

      <GuardrailBlock
        title="Detección de ataques (Prompt Guard)"
        description="Revisa cada pregunta antes de responderla. Necesita un proveedor que sirva el modelo clasificador: Groq sí, OpenAI y Claude no."
        enabled={data.promptGuardEnabled}
        available={data.promptGuardAvailable}
        effectiveProvider={data.effectivePromptGuardProvider}
        effectiveModel={data.effectivePromptGuardModel}
        provider={values.promptGuardProvider}
        model={values.promptGuardModel}
        onProvider={set('promptGuardProvider')}
        onModel={set('promptGuardModel')}
        activeIds={activeIds}
      />

      <GuardrailBlock
        title="Moderación de respuestas"
        description="Revisa cada respuesta antes de mostrarla. Funciona con cualquier modelo de chat."
        enabled={data.moderationEnabled}
        available={data.moderationAvailable}
        effectiveProvider={data.effectiveModerationProvider}
        effectiveModel={data.effectiveModerationModel}
        provider={values.moderationProvider}
        model={values.moderationModel}
        onProvider={set('moderationProvider')}
        onModel={set('moderationModel')}
        activeIds={activeIds}
      />

      <div className="flex flex-wrap items-center gap-3 mt-4">
        <button
          type="button"
          onClick={() => {
            setMessage(null)
            save(values)
          }}
          disabled={isPending || draft === null}
          className={primaryButton}
          style={{ background: 'var(--accent)', color: 'var(--accent-text)' }}
        >
          {isPending ? 'Guardando...' : 'Guardar guardrails'}
        </button>
        {message && (
          <span className="text-[13px]" style={{ color: message.kind === 'error' ? 'var(--danger)' : 'var(--text-2)' }}>
            {message.text}
          </span>
        )}
      </div>
    </div>
  )
}

function GuardrailBlock({ title, description, enabled, available, effectiveProvider, effectiveModel, provider, model, onProvider, onModel, activeIds }) {
  return (
    <div className="mt-4 pt-4 border-t border-[var(--border)]">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="text-[13.5px] font-semibold text-[var(--text)]">{title}</h4>
        {!enabled ? (
          <Badge>Apagado en el servidor</Badge>
        ) : available ? (
          <Badge>Activo</Badge>
        ) : (
          <Badge tone="danger">Sin proveedor disponible</Badge>
        )}
      </div>
      <p className={hint}>{description}</p>
      <p className="text-[12.5px] text-[var(--text-2)] mt-1.5">
        Ahora usa: {providerName(effectiveProvider)} · {effectiveModel}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
        <div>
          <label className={label}>Proveedor</label>
          <select value={provider} onChange={onProvider} className={field}>
            <option value="">Configuración del servidor</option>
            {activeIds.map((id) => (
              <option key={id} value={id}>{providerName(id)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={label}>Modelo</label>
          <input type="text" value={model} onChange={onModel} className={field} placeholder="Vacío = el del servidor" />
        </div>
      </div>
    </div>
  )
}
