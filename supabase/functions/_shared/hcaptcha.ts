const VERIFY_URL = 'https://api.hcaptcha.com/siteverify'

export async function verifyHCaptcha(
  token: string,
  secret: string,
  siteKey: string,
  request: typeof fetch = fetch,
): Promise<boolean> {
  if (!token || !secret || !siteKey) {
    throw new Error('Falta configuración para verificar hCaptcha.')
  }
  const body = new URLSearchParams({ response: token, secret, sitekey: siteKey })
  const response = await request(VERIFY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
    signal: AbortSignal.timeout(10000),
  })
  if (!response.ok) throw new Error('No se pudo verificar hCaptcha.')
  const result: unknown = await response.json()
  return typeof result === 'object' && result !== null && 'success' in result && result.success === true
}
