import { createStartOrderHandler } from './handler.ts'

const supabaseUrl = Deno.env.get('SUPABASE_URL')
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
const allowedOrigin = Deno.env.get('APP_ORIGIN')
const captchaSecret = Deno.env.get('HCAPTCHA_SECRET')
const captchaSiteKey = Deno.env.get('HCAPTCHA_SITE_KEY')
const hourlyLimit = Deno.env.get('ORDER_SESSIONS_PER_HOUR')
if (!supabaseUrl || !serviceKey || !allowedOrigin || !captchaSecret || !captchaSiteKey || !hourlyLimit || !/^\d+$/.test(hourlyLimit)) {
  throw new Error('Falta configuración para iniciar pedidos.')
}

Deno.serve(createStartOrderHandler({
  supabaseUrl, serviceKey, allowedOrigin, captchaSecret, captchaSiteKey,
  hourlyLimit: Number(hourlyLimit), request: fetch,
}))
