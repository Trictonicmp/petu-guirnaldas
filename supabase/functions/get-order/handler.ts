type Dependencies = {
  supabaseUrl: string
  anonKey: string
  allowedOrigin: string
  request: typeof fetch
}

export function createGetOrderHandler(deps: Dependencies) {
  if (!deps.supabaseUrl || !deps.anonKey || !deps.allowedOrigin) {
    throw new Error('Falta configuración para consultar pedidos.')
  }
  const url = new URL('/rest/v1/rpc/get_order', deps.supabaseUrl).toString()

  return async (request: Request): Promise<Response> => {
    const origin = request.headers.get('origin')
    const cors = new Headers({ Vary: 'Origin', 'Cache-Control': 'no-store' })
    if (origin === deps.allowedOrigin) {
      cors.set('Access-Control-Allow-Origin', origin)
      cors.set('Access-Control-Allow-Methods', 'GET, OPTIONS')
      cors.set('Access-Control-Allow-Headers', 'authorization, apikey, content-type, x-client-info')
    }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    const json = (body: unknown, status: number) => {
      const headers = new Headers(cors)
      headers.set('Content-Type', 'application/json; charset=utf-8')
      return new Response(JSON.stringify(body), { status, headers })
    }
    if (request.method !== 'GET') return json({ error: 'Método no permitido.' }, 405)
    const id = new URL(request.url).searchParams.get('id')
    if (!id || !/^(?:[0-9a-f]{16}|[0-9a-f]{32})$/.test(id)) {
      return json({ error: 'Identificador de pedido inválido.' }, 400)
    }

    try {
      const response = await deps.request(url, {
        method: 'POST',
        headers: {
          apikey: deps.anonKey,
          Authorization: `Bearer ${deps.anonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ p_id: id }),
        signal: AbortSignal.timeout(10000),
      })
      if (!response.ok) {
        console.error('Error al consultar el pedido:', response.status)
        return json({ error: 'No se pudo consultar el pedido.' }, 502)
      }
      const items: unknown = await response.json()
      if (items === null) return json({ error: 'Pedido no encontrado.' }, 404)
      if (!Array.isArray(items)) {
        console.error('Respuesta de pedido inválida.')
        return json({ error: 'No se pudo consultar el pedido.' }, 502)
      }
      return json({ items }, 200)
    } catch (error) {
      console.error('Error al consultar el pedido:', error)
      return json({ error: 'No se pudo consultar el pedido.' }, 502)
    }
  }
}
