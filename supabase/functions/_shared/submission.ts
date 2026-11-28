export type Service = { supabaseUrl: string; serviceKey: string; allowedOrigin: string; request: typeof fetch }

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
export const isUuid = (value: string) => uuid.test(value)

export async function hashBytes(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function credentials(request: Request) {
  const requestKey = request.headers.get('x-request-key')
  const secret = request.headers.get('x-session-secret')
  if (!requestKey || !isUuid(requestKey) || !secret || !/^[0-9a-f]{64}$/.test(secret)) {
    throw new HttpError(401, 'Sesión de envío inválida.')
  }
  return { requestKey, secretHash: await hashBytes(new TextEncoder().encode(secret)) }
}

export function responseHelpers(request: Request, allowedOrigin: string) {
  const headers = new Headers({ Vary: 'Origin', 'Cache-Control': 'no-store' })
  if (request.headers.get('origin') === allowedOrigin) {
    headers.set('Access-Control-Allow-Origin', allowedOrigin)
    headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS')
    headers.set('Access-Control-Allow-Headers', 'authorization, apikey, content-type, x-client-info, x-request-key, x-session-secret, x-photo-id')
  }
  return {
    preflight: () => new Response(null, { status: 204, headers }),
    json: (body: unknown, status: number) => {
      const result = new Headers(headers)
      result.set('Content-Type', 'application/json; charset=utf-8')
      return new Response(JSON.stringify(body), { status, headers: result })
    },
  }
}

export async function rpc(service: Service, name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const response = await service.request(new URL(`/rest/v1/rpc/${name}`, service.supabaseUrl), {
    method: 'POST',
    headers: { apikey: service.serviceKey, Authorization: `Bearer ${service.serviceKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(10000),
  })
  if (!response.ok) {
    if (response.status === 409) throw new HttpError(409, 'El pedido no coincide con el envío anterior.')
    console.error(`Error en ${name}: ${response.status}`)
    throw new HttpError(502, 'No se pudo procesar el pedido.')
  }
  const result: unknown = await response.json()
  if (!isRecord(result) || typeof result.status !== 'string') throw new Error(`Respuesta inválida de ${name}.`)
  return result
}

export function assertSessionStatus(status: unknown) {
  if (status === 'unauthorized') throw new HttpError(401, 'La sesión expiró o no es válida.')
  if (status === 'rate_limited') throw new HttpError(429, 'Demasiados intentos. Inténtalo más tarde.')
  if (status === 'photo_limit') throw new HttpError(400, 'El envío admite hasta 10 fotos.')
  if (status === 'conflict') throw new HttpError(409, 'La foto no coincide con la subida anterior.')
}

export function failure(error: unknown, json: (body: unknown, status: number) => Response) {
  if (error instanceof HttpError) return json({ error: error.message }, error.status)
  console.error('Error en el envío:', error)
  return json({ error: 'No se pudo procesar el pedido. Inténtalo de nuevo.' }, 502)
}
