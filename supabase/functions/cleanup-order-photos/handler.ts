import { failure, HttpError, isUuid, rpc, type Service } from '../_shared/submission.ts'

type Dependencies = Omit<Service, 'allowedOrigin'> & { cleanupSecret: string }
const objectNamePattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/

export function createCleanupHandler(deps: Dependencies) {
  if (!deps.supabaseUrl || !deps.serviceKey || !/^[0-9a-f]{64}$/.test(deps.cleanupSecret)) {
    throw new Error('Falta configuración válida para la limpieza de fotos.')
  }
  const service: Service = { ...deps, allowedOrigin: '' }
  const json = (body: unknown, status: number) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
  return async (request: Request): Promise<Response> => {
    if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405)
    const secret = request.headers.get('x-cleanup-secret') ?? ''
    let difference = secret.length ^ deps.cleanupSecret.length
    for (let i = 0; i < deps.cleanupSecret.length; i++) difference |= (secret.charCodeAt(i) || 0) ^ deps.cleanupSecret.charCodeAt(i)
    if (difference !== 0) return json({ error: 'No autorizado.' }, 401)
    try {
      let cleaned = 0
      while (cleaned < 20) {
        const claimed = await rpc(service, 'claim_order_photo_cleanup', {})
        if (claimed.status === 'empty') return json({ cleaned }, 200)
        if (claimed.status !== 'claimed' || typeof claimed.requestKey !== 'string' || !isUuid(claimed.requestKey) ||
            typeof claimed.lease !== 'string' || !isUuid(claimed.lease) || !Array.isArray(claimed.paths) ||
            claimed.paths.length > 10 || !claimed.paths.every((path: unknown) => typeof path === 'string' && objectNamePattern.test(path))) {
          throw new Error('La base devolvió una limpieza inválida.')
        }
        if (claimed.paths.length) {
          const response = await deps.request(new URL('/storage/v1/object/order-photos', deps.supabaseUrl), {
            method: 'DELETE',
            headers: { apikey: deps.serviceKey, Authorization: `Bearer ${deps.serviceKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ prefixes: claimed.paths }),
            signal: AbortSignal.timeout(30000),
          })
          if (!response.ok) {
            console.error('Error al limpiar fotos:', response.status)
            throw new HttpError(502, 'No se pudieron eliminar las fotos.')
          }
        }
        const finished = await rpc(service, 'finish_order_photo_cleanup', {
          p_request_key: claimed.requestKey, p_lease: claimed.lease,
        })
        if (finished.status !== 'finished') throw new Error('No se pudo confirmar la limpieza.')
        cleaned++
      }
      return json({ cleaned }, 200)
    } catch (error) {
      return failure(error, json)
    }
  }
}
