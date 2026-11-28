import { expect, test } from 'bun:test'
import { verifyHCaptcha } from '../supabase/functions/_shared/hcaptcha'

test('verifica el token en el servidor para la clave del sitio configurado', async () => {
  const request: typeof fetch = async (input, init) => {
    expect(String(input)).toBe('https://api.hcaptcha.com/siteverify')
    expect(init?.method).toBe('POST')
    expect(init?.body?.toString()).toBe('response=token&secret=secret&sitekey=site-key')
    return Response.json({ success: true, hostname: 'petu-guirnaldas.vercel.app' })
  }
  expect(await verifyHCaptcha('token', 'secret', 'site-key', request)).toBe(true)
})

test('rechaza respuestas inválidas', async () => {
  const failed: typeof fetch = async () => Response.json({ success: false, hostname: 'petu-guirnaldas.vercel.app' })
  const malformed: typeof fetch = async () => Response.json(null)
  expect(await verifyHCaptcha('token', 'secret', 'site-key', failed)).toBe(false)
  expect(await verifyHCaptcha('token', 'secret', 'site-key', malformed)).toBe(false)
})

test('propaga errores de configuración y verificación sin autorizar el envío', async () => {
  const unavailable: typeof fetch = async () => new Response(null, { status: 503 })
  await expect(verifyHCaptcha('', 'secret', 'site-key', unavailable)).rejects.toThrow()
  await expect(verifyHCaptcha('token', 'secret', 'site-key', unavailable)).rejects.toThrow()
})
