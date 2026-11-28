import { createCompleteOrderHandler } from './handler.ts'

const supabaseUrl = Deno.env.get('SUPABASE_URL')
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
const allowedOrigin = Deno.env.get('APP_ORIGIN')
if (!supabaseUrl || !serviceKey || !allowedOrigin) throw new Error('Falta configuración para confirmar pedidos.')
Deno.serve(createCompleteOrderHandler({ supabaseUrl, serviceKey, allowedOrigin, request: fetch }))
