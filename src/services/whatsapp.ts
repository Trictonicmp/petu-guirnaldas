import { whatsappConfig } from '../config/whatsapp'

export function getWhatsAppUrl(message: string, phone = whatsappConfig.phone) {
  return `${whatsappConfig.baseUrl}/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`
}
