import { createUploadPhotoHandler } from './handler.ts'

const supabaseUrl = Deno.env.get('SUPABASE_URL')
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
const allowedOrigin = Deno.env.get('APP_ORIGIN')
const attemptLimit = Deno.env.get('ORDER_PHOTO_ATTEMPTS')
if (!supabaseUrl || !serviceKey || !allowedOrigin || !attemptLimit || !/^\d+$/.test(attemptLimit)) {
  throw new Error('Falta configuración para subir fotos.')
}
Deno.serve(createUploadPhotoHandler({ supabaseUrl, serviceKey, allowedOrigin, attemptLimit: Number(attemptLimit), request: fetch }))
