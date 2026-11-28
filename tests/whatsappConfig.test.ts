import { expect, test } from 'bun:test'

test('el mensaje de Navidad usa el número configurado para WhatsApp', () => {
  const result = Bun.spawnSync({
    cmd: [process.execPath, '-e', "import { getWhatsAppUrl } from './src/services/whatsapp.ts'; console.log(getWhatsAppUrl('Hola'))"],
    env: { ...process.env, VITE_WHATSAPP_PHONE: '5215512345678' },
    cwd: process.cwd(),
  })
  expect(result.exitCode).toBe(0)
  expect(result.stdout.toString().trim()).toBe('https://wa.me/5215512345678?text=Hola')
})
