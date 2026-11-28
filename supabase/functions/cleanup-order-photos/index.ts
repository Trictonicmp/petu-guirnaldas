import { createCleanupHandler } from './handler.ts'

const supabaseUrl = Deno.env.get('SUPABASE_URL')
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
const cleanupSecret = Deno.env.get('ORDER_CLEANUP_SECRET')
if (!supabaseUrl || !serviceKey || !cleanupSecret) throw new Error('Falta configuración para limpiar fotos.')
Deno.serve(createCleanupHandler({ supabaseUrl, serviceKey, cleanupSecret, request: fetch }))
