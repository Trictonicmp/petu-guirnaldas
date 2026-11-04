import { christmasDesigns } from '../domain/content/designs'
import type { LayeredSlot } from '../domain/garland/layered'

/** Resumen legible de cada banderín para el mensaje del pedido. */
export function describeLayeredItem(slot: NonNullable<LayeredSlot>): string {
  const design = christmasDesigns.find(({ id }) => id === slot.designId)
  const details: string[] = [design?.name ?? slot.designId]
  const text = Object.values(slot.overrides).find((override) => override.kind === 'text')
  if (text?.kind === 'text' && text.text.trim()) details.push(`texto: ${text.text.trim()}`)
  if (Object.values(slot.overrides).some((override) => override.kind === 'photo')) details.push('con foto')
  return details.join(', ')
}

export function buildLayeredWhatsAppMessage(orderNumber: string, slots: LayeredSlot[]): string {
  const order = orderNumber.trim().replace(/^#/, '')
  const lines = slots.flatMap((slot, index) => slot ? [`${index + 1}. ${describeLayeredItem(slot)}`] : [])
  return [`Pedido: #${order}`, 'Hola, diseñé esta guirnalda:', '', ...lines].join('\n')
}
