import { whatsappConfig } from "../config/whatsapp";

export function getWhatsAppUrl(message: string, phone = whatsappConfig.phone) {
  return `${whatsappConfig.baseUrl}/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}

export function buildSilhouetteRequestMessage(dogName: string) {
  return `Hola, estoy diseñando una guirnalda y no encuentro la silueta de "${dogName.trim()}". ¿Podrían ayudarme a agregarla? Puedo enviar una imagen de referencia por este chat.`;
}
