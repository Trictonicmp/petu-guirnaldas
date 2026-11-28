import { createPhotoRemindersHandler } from './handler.ts'

const supabaseUrl = Deno.env.get('SUPABASE_URL')
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
const reminderSecret = Deno.env.get('PHOTO_REMINDER_SECRET')
if (!supabaseUrl || !serviceKey || !reminderSecret) throw new Error('Falta configuración para los recordatorios de fotos.')
Deno.serve(createPhotoRemindersHandler({ supabaseUrl, serviceKey, reminderSecret, request: fetch }))
