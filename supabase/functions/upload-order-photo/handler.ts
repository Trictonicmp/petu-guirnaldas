import { BodyTooLarge, readBoundedBody } from '../_shared/boundedBody.ts'
import { checkPhotoSignature, InvalidPhoto, MAX_PHOTO_BYTES } from '../_shared/photoValidation.ts'
import { assertSessionStatus, credentials, failure, hashBytes, HttpError, isUuid, responseHelpers, rpc, type Service } from '../_shared/submission.ts'

type Dependencies = Service & { attemptLimit: number }
const objectNamePattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/

export function createUploadPhotoHandler(deps: Dependencies) {
  if (!deps.supabaseUrl || !deps.serviceKey || !deps.allowedOrigin ||
      !Number.isInteger(deps.attemptLimit) || deps.attemptLimit < 10 || deps.attemptLimit > 500) {
    throw new Error('Falta configuración válida para subir fotos.')
  }
  return async (request: Request): Promise<Response> => {
    const { json, preflight } = responseHelpers(request, deps.allowedOrigin)
    if (request.method === 'OPTIONS') return preflight()
    if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405)
    try {
      const { requestKey, secretHash } = await credentials(request)
      const photoId = request.headers.get('x-photo-id')
      const contentType = request.headers.get('content-type')
      if (!photoId || !isUuid(photoId) || !contentType ||
          !['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) {
        throw new HttpError(400, 'Identificador o tipo de foto inválido.')
      }
      const auth = { p_request_key: requestKey, p_secret_hash: secretHash, p_photo_id: photoId }
      const authorized = await rpc(deps, 'authorize_order_photo', { ...auth, p_mime_type: contentType, p_attempt_limit: deps.attemptLimit })
      assertSessionStatus(authorized.status)
      if (authorized.status !== 'authorized' || typeof authorized.objectName !== 'string' || !objectNamePattern.test(authorized.objectName)) {
        throw new Error('La base devolvió una ruta de foto inválida.')
      }
      let bytes: Uint8Array<ArrayBuffer>
      try {
        bytes = await readBoundedBody(request, MAX_PHOTO_BYTES)
        checkPhotoSignature(bytes, contentType)
      } catch (error) {
        if (error instanceof BodyTooLarge) throw new HttpError(413, 'La foto debe pesar como máximo 15 MB.')
        if (error instanceof InvalidPhoto) throw new HttpError(400, error.message)
        throw error
      }
      const digest = await hashBytes(bytes)
      const claimed = await rpc(deps, 'claim_order_photo', { ...auth, p_content_hash: digest, p_byte_size: bytes.byteLength })
      assertSessionStatus(claimed.status)
      if (claimed.status === 'ready') return json({ status: 'ready' }, 200)
      if (claimed.status !== 'upload') throw new Error('La base devolvió un estado de foto inválido.')
      const response = await deps.request(new URL(`/storage/v1/object/order-photos/${authorized.objectName}`, deps.supabaseUrl), {
        method: 'POST',
        headers: {
          apikey: deps.serviceKey, Authorization: `Bearer ${deps.serviceKey}`,
          'Content-Type': contentType, 'x-upsert': 'true',
        },
        body: bytes,
        signal: AbortSignal.timeout(120000),
      })
      if (!response.ok) {
        console.error('Error al subir foto:', response.status)
        throw new HttpError(502, 'No se pudo subir la foto. Inténtalo de nuevo.')
      }
      const finished = await rpc(deps, 'finish_order_photo', { ...auth, p_content_hash: digest })
      assertSessionStatus(finished.status)
      if (finished.status !== 'ready') throw new Error('La base no confirmó la foto.')
      return json({ status: 'ready' }, 200)
    } catch (error) {
      return failure(error, json)
    }
  }
}
