import { BodyTooLarge, readBoundedBody } from '../_shared/boundedBody.ts'
import { failure, isRecord, isUuid, rpc, type Service } from '../_shared/submission.ts'

type Dependencies = Omit<Service, 'allowedOrigin'> & { reminderSecret: string }

function isReminderOrder(order: unknown): order is { requestKey: string; purchaseNumber: string; createdAt: string } {
  return isRecord(order) &&
    typeof order.requestKey === 'string' && isUuid(order.requestKey) &&
    typeof order.purchaseNumber === 'string' && order.purchaseNumber.trim().length > 0 && order.purchaseNumber.length <= 100 &&
    typeof order.createdAt === 'string' && Number.isFinite(Date.parse(order.createdAt))
}

export function createPhotoRemindersHandler(deps: Dependencies) {
  if (!deps.supabaseUrl || !deps.serviceKey || !/^[0-9a-f]{64}$/.test(deps.reminderSecret)) {
    throw new Error('Falta configuración válida para los recordatorios de fotos.')
  }
  const service: Service = { ...deps, allowedOrigin: '' }
  const json = (body: unknown, status: number) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
  return async (request: Request): Promise<Response> => {
    if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405)
    const secret = request.headers.get('x-reminder-secret') ?? ''
    let difference = secret.length ^ deps.reminderSecret.length
    for (let i = 0; i < deps.reminderSecret.length; i++) difference |= (secret.charCodeAt(i) || 0) ^ deps.reminderSecret.charCodeAt(i)
    if (difference !== 0) return json({ error: 'No autorizado.' }, 401)

    try {
      const body = await readBoundedBody(request, 1024)
      let payload: unknown
      try {
        payload = JSON.parse(new TextDecoder().decode(body))
      } catch {
        return json({ error: 'Solicitud inválida.' }, 400)
      }
      if (!isRecord(payload)) return json({ error: 'Solicitud inválida.' }, 400)

      if (payload.action === 'claim') {
        const result = await rpc(service, 'claim_order_photo_reminders', {})
        if (result.status === 'empty') return json({ status: 'empty' }, 200)
        if (result.status !== 'claimed' || typeof result.lease !== 'string' || !isUuid(result.lease) ||
            !Array.isArray(result.orders) || result.orders.length < 1 || result.orders.length > 100 ||
            !result.orders.every(isReminderOrder)) {
          throw new Error('La base devolvió recordatorios inválidos.')
        }
        const orders = result.orders.map(({ requestKey, purchaseNumber, createdAt }) => ({ requestKey, purchaseNumber, createdAt }))
        return json({ status: 'claimed', lease: result.lease, orders }, 200)
      }

      if (payload.action === 'finish' && typeof payload.lease === 'string' && isUuid(payload.lease)) {
        const result = await rpc(service, 'finish_order_photo_reminders', { p_lease: payload.lease })
        if (result.status === 'conflict') return json({ error: 'El lote ya no está disponible.' }, 409)
        if (result.status !== 'finished' || typeof result.count !== 'number' || !Number.isInteger(result.count) || result.count < 1 || result.count > 100) {
          throw new Error('La base no confirmó los recordatorios.')
        }
        return json({ status: 'finished', count: result.count }, 200)
      }
      return json({ error: 'Solicitud inválida.' }, 400)
    } catch (error) {
      if (error instanceof BodyTooLarge) return json({ error: 'Solicitud demasiado grande.' }, 413)
      return failure(error, json)
    }
  }
}
