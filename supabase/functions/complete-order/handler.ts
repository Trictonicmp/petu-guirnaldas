import { validateSubmittedOrder } from '../../../src/domain/order/validateOrder'
import { BodyTooLarge, readBoundedBody } from '../_shared/boundedBody.ts'
import { orderCatalog } from '../_shared/orderCatalog.generated'
import { assertSessionStatus, credentials, failure, HttpError, isRecord, responseHelpers, rpc, type Service } from '../_shared/submission.ts'

const objectNamePattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/
const templates = new Map(orderCatalog.templates.map((template) => [template.id, template]))

export function createCompleteOrderHandler(deps: Service) {
  if (!deps.supabaseUrl || !deps.serviceKey || !deps.allowedOrigin) {
    throw new Error('Falta configuración para confirmar pedidos.')
  }
  return async (request: Request): Promise<Response> => {
    const { json, preflight } = responseHelpers(request, deps.allowedOrigin)
    if (request.method === 'OPTIONS') return preflight()
    if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405)
    try {
      const { requestKey, secretHash } = await credentials(request)
      if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
        throw new HttpError(415, 'Se requiere JSON.')
      }
      let data: unknown
      try {
        data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await readBoundedBody(request, 100000)))
      } catch (error) {
        if (error instanceof BodyTooLarge) throw new HttpError(413, 'El pedido es demasiado grande.')
        if (error instanceof SyntaxError || error instanceof TypeError) throw new HttpError(400, 'Pedido inválido.')
        throw error
      }
      if (!isRecord(data) || Object.keys(data).some((key) => !['collectionSlug', 'purchaseNumber', 'items'].includes(key)) ||
          data.collectionSlug !== 'navidad-2026' || typeof data.purchaseNumber !== 'string' ||
          data.purchaseNumber.trim().length < 1 || data.purchaseNumber.trim().length > 100) {
        throw new HttpError(400, 'Pedido inválido.')
      }
      const auth = { p_request_key: requestKey, p_secret_hash: secretHash }
      const session = await rpc(deps, 'get_order_submission', auth)
      assertSessionStatus(session.status)
      if (!['active', 'completed'].includes(String(session.status)) || !isRecord(session.photos)) {
        throw new Error('La base devolvió una sesión inválida.')
      }
      const photos = new Map<string, string>()
      for (const [photoId, objectName] of Object.entries(session.photos)) {
        if (typeof objectName !== 'string' || !objectNamePattern.test(objectName)) throw new Error('Ruta de foto inválida.')
        photos.set(photoId, new URL(`/storage/v1/object/public/order-photos/${objectName}`, deps.supabaseUrl).toString())
      }
      let items
      try {
        items = validateSubmittedOrder(data.items, templates, orderCatalog.palettes, photos)
      } catch (error) {
        if (error instanceof Error) throw new HttpError(400, error.message)
        throw error
      }
      const result = await rpc(deps, 'finish_order_submission', {
        ...auth, p_collection_slug: data.collectionSlug, p_purchase_number: data.purchaseNumber.trim(), p_items: items,
      })
      assertSessionStatus(result.status)
      if (result.status !== 'completed' || typeof result.orderId !== 'string' || !/^[0-9a-f]{32}$/.test(result.orderId)) {
        throw new Error('La base no confirmó el pedido.')
      }
      return json({ orderId: result.orderId }, 200)
    } catch (error) {
      return failure(error, json)
    }
  }
}
