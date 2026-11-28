import { whatsappConfig } from '../config/whatsapp'
import type { GarlandSlot } from '../domain/garland/types'
import { dayOfTheDeadText as text } from '../../config/collectionText'

export function buildWhatsAppMessage(orderNumber: string, items: GarlandSlot[], shareUrl?: string) {
  const order = orderNumber.trim().replace(/^#/, '')
  const header = `${text.orderHeader(order)}${shareUrl ? `\n${shareUrl}` : ''}`
  const requests = items.flatMap((item, index) =>
    item?.designId === 'otro' && item.customization?.name?.trim()
      ? [text.orderSilhouette(index + 1, item.customization.name.trim())]
      : [],
  )
  return requests.length ? `${header}\n\n${requests.join('\n')}` : header
}

export function getWhatsAppUrl(message: string, phone = whatsappConfig.phone) {
  return `${whatsappConfig.baseUrl}/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`
}