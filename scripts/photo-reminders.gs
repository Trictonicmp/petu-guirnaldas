function sendPhotoReminders() {
  const lock = LockService.getScriptLock()
  if (!lock.tryLock(1000)) throw new Error('Ya se está ejecutando la revisión de fotos.')
  try {
    const properties = PropertiesService.getScriptProperties()
    const url = properties.getProperty('PHOTO_REMINDER_URL')
    const secret = properties.getProperty('PHOTO_REMINDER_SECRET')
    const recipient = properties.getProperty('PHOTO_REMINDER_EMAIL')
    if (!url || !/^https:\/\/[^/?#]+\/functions\/v1\/photo-reminders$/.test(url) ||
        !secret || !/^[0-9a-f]{64}$/.test(secret) || !recipient || !recipient.trim()) {
      throw new Error('Falta configurar la URL, el secreto o el correo de los recordatorios.')
    }

    const call = (payload) => {
      const response = UrlFetchApp.fetch(url, {
        method: 'post',
        contentType: 'application/json',
        headers: { 'x-reminder-secret': secret },
        payload: JSON.stringify(payload),
        muteHttpExceptions: true,
      })
      if (response.getResponseCode() !== 200) throw new Error('Falló la revisión de fotos: HTTP ' + response.getResponseCode())
      return JSON.parse(response.getContentText())
    }

    const batch = call({ action: 'claim' })
    if (batch.status === 'empty') return
    if (batch.status !== 'claimed' || !Array.isArray(batch.orders) || !batch.orders.length || !batch.lease) {
      throw new Error('La revisión devolvió un lote inválido.')
    }
    const lines = batch.orders.map((order) =>
      '- Compra: ' + order.purchaseNumber.replace(/\s+/g, ' ') + '\n  Fecha (UTC): ' + new Date(order.createdAt).toISOString() + '\n  Referencia interna: ' + order.requestKey
    )
    MailApp.sendEmail({
      to: recipient.trim(),
      subject: 'Petu: revisar fotos de pedidos',
      body: 'Estos pedidos tienen al menos 20 días y conservan fotos. Revisa si terminaste la producción antes de borrarlas manualmente.\n\n' +
        lines.join('\n\n') + '\n\nEste aviso no elimina fotos automáticamente.',
    })
    const finished = call({ action: 'finish', lease: batch.lease })
    if (finished.status !== 'finished' || finished.count !== batch.orders.length) {
      throw new Error('No se pudo confirmar el envío completo del recordatorio.')
    }
  } finally {
    lock.releaseLock()
  }
}
