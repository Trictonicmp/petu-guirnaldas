import { verifyHCaptcha } from '../_shared/hcaptcha.ts'
import { BodyTooLarge, readBoundedBody } from '../_shared/boundedBody.ts'

type Dependencies = {
  supabaseUrl: string
  serviceKey: string
  allowedOrigin: string
  captchaSecret: string
  captchaSiteKey: string
  hourlyLimit: number
  request: typeof fetch
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export function createStartOrderHandler(deps: Dependencies) {
  if (!deps.supabaseUrl || !deps.serviceKey || !deps.allowedOrigin || !deps.captchaSecret || !deps.captchaSiteKey ||
      !Number.isInteger(deps.hourlyLimit) || deps.hourlyLimit < 1 || deps.hourlyLimit > 10000) {
    throw new Error('Falta configuración válida para iniciar pedidos.')
  }
  const rpcUrl = new URL('/rest/v1/rpc/start_order_submission', deps.supabaseUrl).toString()

  return async (request: Request): Promise<Response> => {
    const origin = request.headers.get('origin')
    const headers = new Headers({ Vary: 'Origin', 'Cache-Control': 'no-store' })
    if (origin === deps.allowedOrigin) {
      headers.set('Access-Control-Allow-Origin', origin)
      headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS')
      headers.set('Access-Control-Allow-Headers', 'authorization, apikey, content-type, x-client-info')
    }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    const json = (body: unknown, status: number) => {
      const resultHeaders = new Headers(headers)
      resultHeaders.set('Content-Type', 'application/json; charset=utf-8')
      return new Response(JSON.stringify(body), { status, headers: resultHeaders })
    }
    if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405)
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return json({ error: 'Se requiere JSON.' }, 415)
    }
    let data: unknown
    try {
      const bytes = await readBoundedBody(request, 4096)
      data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    } catch (error) {
      if (error instanceof BodyTooLarge) return json({ error: 'Solicitud demasiado grande.' }, 413)
      if (error instanceof SyntaxError || error instanceof TypeError) return json({ error: 'Solicitud inválida.' }, 400)
      console.error('Error al leer la solicitud:', error)
      return json({ error: 'No se pudo leer la solicitud.' }, 500)
    }
    if (!record(data) || Object.keys(data).some((key) => !['requestKey', 'sessionSecret', 'captchaToken'].includes(key)) ||
        typeof data.requestKey !== 'string' || !uuid.test(data.requestKey) ||
        typeof data.sessionSecret !== 'string' || !/^[0-9a-f]{64}$/.test(data.sessionSecret) ||
        typeof data.captchaToken !== 'string' || !data.captchaToken || data.captchaToken.length > 2048) {
      return json({ error: 'Solicitud inválida.' }, 400)
    }

    try {
      if (!await verifyHCaptcha(data.captchaToken, deps.captchaSecret, deps.captchaSiteKey, deps.request)) {
        return json({ error: 'No se pudo validar hCaptcha.' }, 403)
      }
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data.sessionSecret))
      const secretHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
      const response = await deps.request(rpcUrl, {
        method: 'POST',
        headers: {
          apikey: deps.serviceKey,
          Authorization: `Bearer ${deps.serviceKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ p_request_key: data.requestKey, p_secret_hash: secretHash, p_hourly_limit: deps.hourlyLimit }),
        signal: AbortSignal.timeout(10000),
      })
      if (!response.ok) {
        console.error('Error al iniciar el pedido:', response.status)
        return json({ error: 'No se pudo iniciar el pedido.' }, 502)
      }
      const result: unknown = await response.json()
      if (!record(result)) throw new Error('Respuesta inválida de la base de datos.')
      if (result.status === 'rate_limited') return json({ error: 'Demasiados envíos. Inténtalo más tarde.' }, 429)
      if (result.status === 'conflict') return json({ error: 'No se pudo recuperar el envío.' }, 409)
      if (result.status === 'expired') return json({ error: 'El envío expiró. Inicia uno nuevo.' }, 409)
      if (result.status === 'active' && typeof result.expiresAt === 'string') return json(result, 200)
      if (result.status === 'completed' && typeof result.orderId === 'string') return json(result, 200)
      throw new Error('Respuesta inválida de la base de datos.')
    } catch (error) {
      console.error('Error al iniciar el pedido:', error)
      return json({ error: 'No se pudo iniciar el pedido. Inténtalo de nuevo.' }, 502)
    }
  }
}
