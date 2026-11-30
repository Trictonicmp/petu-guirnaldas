import type { OrderSubmission } from './prepareOrderSubmission'

type Settings = { supabaseUrl: string; anonKey: string }
type Session = { requestKey: string; sessionSecret: string }
type Dependencies = {
  settings: Settings
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  request: typeof fetch
}
export type OrderSubmissionProgress =
  | { stage: 'starting' }
  | { stage: 'uploading'; current: number; total: number }
  | { stage: 'confirming' }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const orderIdPattern = /^[0-9a-f]{32}$/
const hex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')

class EndpointError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

export class OrderSubmissionError extends Error {}

function submissionFailure(error: unknown, stage: 'starting' | 'uploading' | 'confirming', positions = ''): OrderSubmissionError {
  console.error(`Error al enviar el pedido (${stage}):`, error)
  const verify = 'Complete nuevamente la verificación y vuelva a guardar el pedido.'
  if (error instanceof EndpointError) {
    if (error.status === 429) return new OrderSubmissionError(`Se alcanzó el límite de intentos. Espere un momento; después ${verify.toLowerCase()}`)
    if (stage === 'starting' && error.status === 403) return new OrderSubmissionError(`No se pudo validar la verificación. ${verify}`)
    if (stage === 'uploading' && (error.status === 413 ||
      (error.status === 400 && ['El tipo o la firma de la foto no está permitido.', 'La foto debe tener contenido y pesar como máximo 15 MB.'].includes(error.message)))) {
      return new OrderSubmissionError(`La foto de los banderines ${positions} no es válida o supera los 15 MB. Cierre esta ventana y seleccione una imagen JPG, PNG o WebP válida en esos banderines.`)
    }
    if (stage === 'uploading' && error.status === 409 && error.message === 'La foto no coincide con la subida anterior.') {
      return new OrderSubmissionError(`La foto de los banderines ${positions} no coincide con la del intento anterior. Cierre esta ventana y seleccione de nuevo la foto en esos banderines.`)
    }
    if (error.status >= 400 && error.status < 500) {
      return new OrderSubmissionError(`El servidor rechazó el envío (${error.status}). ${error.message} Si vuelve a ocurrir, contacte a Petu sin borrar su diseño.`)
    }
  }
  if (stage === 'confirming') return new OrderSubmissionError(`No pudimos confirmar si el pedido se guardó. No cambie su diseño ni número de pedido; ${verify.toLowerCase()} Así podremos recuperar el envío anterior.`)
  const problem = stage === 'uploading' ? `No se pudo subir la foto de los banderines ${positions}.` : 'No se pudo iniciar el envío.'
  return new OrderSubmissionError(`${problem} Revise su conexión. ${verify}`)
}

export function orderBackendSettings(): Settings {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
  if (!supabaseUrl || !anonKey) throw new Error('Falta configurar la conexión pública con Supabase.')
  const url = new URL(supabaseUrl)
  if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('La URL de Supabase no es válida.')
  }
  return { supabaseUrl: url.origin, anonKey }
}

async function callEndpoint(
  deps: Dependencies,
  endpoint: string,
  init: RequestInit,
  timeout: number,
): Promise<Record<string, unknown>> {
  const headers = new Headers(init.headers)
  headers.set('apikey', deps.settings.anonKey)
  headers.set('Authorization', `Bearer ${deps.settings.anonKey}`)
  const request = deps.request
  const response = await request(new URL(`/functions/v1/${endpoint}`, deps.settings.supabaseUrl), {
    ...init, headers, signal: AbortSignal.timeout(timeout),
  })
  const data: unknown = await response.json().catch(() => undefined)
  if (!response.ok) {
    const message = isRecord(data) && typeof data.error === 'string' ? data.error : 'No se pudo procesar el pedido.'
    throw new EndpointError(response.status, message)
  }
  if (!isRecord(data)) throw new Error('El servidor devolvió una respuesta inválida.')
  return data
}

async function sessionFor(
  deps: Dependencies,
  payload: { collectionSlug: string; purchaseNumber: string; items: OrderSubmission['items'] },
): Promise<{ key: string; session: Session }> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(payload)))
  const key = `petu-order-submission:${hex(new Uint8Array(digest))}`
  const saved = deps.storage.getItem(key)
  if (saved !== null) {
    const value: unknown = JSON.parse(saved)
    if (!isRecord(value) || typeof value.requestKey !== 'string' || !uuid.test(value.requestKey) ||
        typeof value.sessionSecret !== 'string' || !/^[0-9a-f]{64}$/.test(value.sessionSecret)) {
      throw new Error('No se pudo recuperar el envío anterior en este navegador.')
    }
    return { key, session: { requestKey: value.requestKey, sessionSecret: value.sessionSecret } }
  }
  const session = { requestKey: crypto.randomUUID(), sessionSecret: hex(crypto.getRandomValues(new Uint8Array(32))) }
  deps.storage.setItem(key, JSON.stringify(session))
  return { key, session }
}

export async function submitOrder(
  submission: OrderSubmission,
  purchaseNumber: string,
  captchaToken: string,
  deps: Dependencies = { settings: orderBackendSettings(), storage: localStorage, request: fetch },
  onProgress?: (progress: OrderSubmissionProgress) => void,
): Promise<string> {
  const number = purchaseNumber.trim()
  if (!number || number.length > 100 || !captchaToken) throw new Error('Completa el número de pedido y la verificación.')
  const payload = { collectionSlug: 'navidad-2026', purchaseNumber: number, items: submission.items }
  onProgress?.({ stage: 'starting' })
  let key: string
  let session: Session
  try {
    ({ key, session } = await sessionFor(deps, payload))
  } catch (error) {
    console.error('No se pudo preparar la sesión de envío:', error)
    throw new OrderSubmissionError('No se pudo preparar el envío en este navegador. Compruebe que el almacenamiento esté disponible y vuelva a intentarlo; si continúa, contacte a Petu sin borrar su diseño.')
  }
  let started: Record<string, unknown>
  try {
    started = await callEndpoint(deps, 'start-order', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...session, captchaToken }),
    }, 20000)
  } catch (error) {
    if (error instanceof EndpointError && error.status === 409 && error.message === 'El envío expiró. Inicia uno nuevo.') {
      deps.storage.removeItem(key)
      throw new OrderSubmissionError('El envío anterior expiró. Complete nuevamente la verificación y guarde el pedido para iniciar uno nuevo.')
    }
    throw submissionFailure(error, 'starting')
  }
  if (started.status === 'completed' && typeof started.orderId === 'string' && orderIdPattern.test(started.orderId)) {
    return started.orderId
  }
  if (started.status !== 'active') throw new Error('El servidor devolvió una sesión inválida.')
  const auth = { 'x-request-key': session.requestKey, 'x-session-secret': session.sessionSecret }
  let current = 0
  for (const [photoId, photo] of submission.photos) {
    onProgress?.({ stage: 'uploading', current: ++current, total: submission.photos.size })
    const positions = submission.items.flatMap((item, index) =>
      Object.values(item.overrides).some((override) => override.kind === 'photo' && override.photoId === photoId)
        ? [index + 1] : []).join(', ')
    try {
      const uploaded = await callEndpoint(deps, 'upload-order-photo', {
        method: 'POST', headers: { ...auth, 'x-photo-id': photoId, 'Content-Type': photo.type }, body: photo,
      }, 150000)
      if (uploaded.status !== 'ready') throw new Error('El servidor no confirmó la foto.')
    } catch (error) {
      throw submissionFailure(error, 'uploading', positions)
    }
  }
  onProgress?.({ stage: 'confirming' })
  try {
    const completed = await callEndpoint(deps, 'complete-order', {
      method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }, 20000)
    if (typeof completed.orderId !== 'string' || !orderIdPattern.test(completed.orderId)) {
      throw new Error('El servidor no confirmó el pedido.')
    }
    return completed.orderId
  } catch (error) {
    throw submissionFailure(error, 'confirming')
  }
}

export class OrderLookupError extends Error {
  constructor(message: string, public retryable: boolean, cause?: unknown) { super(message, { cause }) }
}

export async function fetchOrder(id: string, settings: Settings = orderBackendSettings(), request: typeof fetch = fetch): Promise<unknown> {
  if (!/^(?:[0-9a-f]{16}|[0-9a-f]{32})$/.test(id)) throw new OrderLookupError('El enlace del pedido no es válido. Revise que esté completo o solicite el enlace nuevamente.', false)
  const url = new URL('/functions/v1/get-order', settings.supabaseUrl)
  url.searchParams.set('id', id)
  let response: Response
  try {
    response = await request(url, {
      headers: { apikey: settings.anonKey, Authorization: `Bearer ${settings.anonKey}` },
      signal: AbortSignal.timeout(20000),
    })
  } catch (error) {
    throw new OrderLookupError('No se pudo conectar para consultar el pedido. Revise su conexión y vuelva a intentarlo.', true, error)
  }
  if (response.status === 404) throw new OrderLookupError('No se encontró el pedido. Revise el enlace o solicítelo nuevamente.', false)
  if (!response.ok) throw new OrderLookupError('No se pudo consultar el pedido. Vuelva a intentarlo; si continúa, contacte a Petu.', true)
  let data: unknown
  try {
    data = await response.json()
  } catch (error) {
    throw new OrderLookupError('La respuesta del pedido no es válida. Vuelva a intentarlo; si continúa, contacte a Petu.', true, error)
  }
  if (!isRecord(data) || !Array.isArray(data.items)) throw new OrderLookupError('La respuesta del pedido no es válida. Vuelva a intentarlo; si continúa, contacte a Petu.', true)
  return data.items
}
