import { createGetOrderHandler } from './handler.ts'

const supabaseUrl = Deno.env.get('SUPABASE_URL')
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
const allowedOrigin = Deno.env.get('APP_ORIGIN')
if (!supabaseUrl || !anonKey || !allowedOrigin) {
  throw new Error('Falta configuración para consultar pedidos.')
}

Deno.serve(createGetOrderHandler({ supabaseUrl, anonKey, allowedOrigin, request: fetch }))
